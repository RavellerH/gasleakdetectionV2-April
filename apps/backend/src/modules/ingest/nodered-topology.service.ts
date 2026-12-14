import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { idHex, isClusterHeadId, isGatewayId, socFromMv } from './pertamina-gld.contract';
import { redactUrl } from './redact';

// HTTP API of the PertaminaGLD Node-RED flow (API.md section 3, openapi.yaml):
//   GET  /topology            full gateway/CH/route state, poll every 3-5 s
//   POST /topology/request    pull data from one CH
//   POST /topology/delete     forget one CH (no auth on Node-RED; guarded here)
// Node-RED listens on 127.0.0.1 only, so this backend must run on the same RU server PC.

const GATEWAY_FRESH_MS = 30 * 1000; // gateway.status arrives about every 10 s
const ROUTE_STALE_SEC = 960;        // Node-RED marks a route stale after 960 s without HELLO
const BATTERY_NOT_REPORTED = 65535;
const REQUEST_TIMEOUT_MS = 3000;

export interface MeshActionResult {
  ok: boolean;
  status: number;
  requestId?: number;
  reason?: string;
}

@Injectable()
export class NodeRedTopologyService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('NodeRedTopology');
  readonly baseUrl = (process.env.NODERED_URL || '').replace(/\/+$/, '');
  private readonly pollMs = Math.max(1000, Number(process.env.NODERED_POLL_MS) || 4000);
  private timer?: NodeJS.Timeout;
  private polling = false;
  private reachable = false;
  private lastError: string | null = null;
  lastOkAt: Date | null = null;
  snapshot: { fetchedAt: Date; topology: any } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  get enabled(): boolean {
    return this.baseUrl !== '';
  }

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.log('Node-RED topology polling disabled (NODERED_URL not set)');
      return;
    }
    this.logger.log(`polling ${redactUrl(this.baseUrl)}/topology every ${this.pollMs} ms`);
    this.timer = setInterval(() => void this.poll(), this.pollMs);
    void this.poll();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  state() {
    return { enabled: this.enabled, reachable: this.reachable, error: this.lastError, snapshot: this.snapshot };
  }

  async poll(): Promise<void> {
    if (this.polling) return;
    this.polling = true;
    try {
      const res = await fetch(`${this.baseUrl}/topology`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const topology = await res.json();
      if (!topology || !Array.isArray(topology.nodes)) throw new Error('unexpected /topology response');
      this.snapshot = { fetchedAt: new Date(), topology };
      if (!this.reachable) this.logger.log('Node-RED topology reachable');
      this.reachable = true;
      this.lastOkAt = this.snapshot.fetchedAt;
      this.lastError = null;
      await this.applyToDevices(topology, this.snapshot.fetchedAt);
    } catch (err: any) {
      const message = err?.name === 'TimeoutError' ? 'timeout' : (err?.message ?? String(err));
      if (this.reachable || this.lastError !== message) this.logger.warn(`GET /topology failed: ${message}`);
      this.reachable = false;
      this.lastError = message;
    } finally {
      this.polling = false;
    }
  }

  /** Mirrors gateway/CH health from Node-RED into the registered devices. Unregistered IDs are ignored. */
  private async applyToDevices(topology: any, now: Date): Promise<void> {
    const gateways: Record<string, { receivedAt?: string }> = topology.gateways ?? {};
    const devices = await this.prisma.device.findMany({
      where: { deviceType: { in: ['GATEWAY', 'CLUSTER', 'CLUSTER_HEAD'] }, isDummy: false },
    });
    const byMac = new Map(devices.map(d => [d.macAddress, d]));
    const reported = new Set<string>();

    for (const [id, gw] of Object.entries(gateways)) {
      const device = byMac.get(idHex(id) ?? '');
      const receivedAt = gw?.receivedAt ? new Date(gw.receivedAt) : null;
      if (!device || !receivedAt || isNaN(receivedAt.getTime())) continue;
      reported.add(device.id);
      const fresh = now.getTime() - receivedAt.getTime() < GATEWAY_FRESH_MS;
      await this.prisma.device.update({
        where: { id: device.id },
        data: {
          status: fresh ? 'ONLINE' : 'OFFLINE',
          healthScore: fresh ? 100 : 0,
          lastSeenAt: later(device.lastSeenAt, receivedAt),
        },
      });
    }

    for (const node of topology.nodes as any[]) {
      const id = idHex(node?.id);
      if (node?.type !== 'ch' || !isClusterHeadId(id)) continue;
      const device = byMac.get(id);
      if (!device) continue;
      reported.add(device.id);
      const ageSec = typeof node.lastSeenAgeSec === 'number' ? node.lastSeenAgeSec : null;
      // Heard recently = online, whatever the route state; a route not yet installed (discovery) lowers health only.
      const online = ageSec !== null && ageSec <= ROUTE_STALE_SEC;
      const health = !online ? 0 : node.status === 'installed' ? 100 : 60;
      const seenAt = ageSec !== null ? new Date(now.getTime() - ageSec * 1000) : null;
      const parentHex = idHex(node.parent);
      const parent = parentHex ? byMac.get(parentHex) : undefined;
      const linkRssi = node.parentLinkMetricValid !== false && typeof node.rssi === 'number' && node.rssi < 0 && node.rssi > -200 ? node.rssi : null;
      const rssi = linkRssi ?? (typeof node.gatewayRssi === 'number' ? node.gatewayRssi : null);
      const network = {
        ...json(device.networkStats),
        ...(rssi !== null ? { rssi, rssiMesh: rssi } : {}),
        ...(typeof node.depth === 'number' ? { hopsToGateway: node.depth } : {}),
        ...(parentHex && (isGatewayId(parentHex) || isClusterHeadId(parentHex)) ? { parentMac: parentHex } : {}),
        routeStatus: typeof node.status === 'string' ? node.status : null,
      };
      const batteryMv = typeof node.batteryMv === 'number' && node.batteryMv > 0 && node.batteryMv !== BATTERY_NOT_REPORTED
        ? node.batteryMv : null;
      await this.prisma.device.update({
        where: { id: device.id },
        data: {
          status: online ? 'ONLINE' : 'OFFLINE',
          healthScore: health,
          ...(seenAt ? { lastSeenAt: later(device.lastSeenAt, seenAt) } : {}),
          networkStats: JSON.stringify(network),
          ...(batteryMv ? { batteryStats: JSON.stringify({ voltage: batteryMv / 1000, soc: socFromMv(batteryMv) }) } : {}),
          ...(parent ? { parentId: parent.id } : {}),
        },
      });
    }

    // Node-RED does not know these (never heard, deleted, or after /topology/reset): not reachable now.
    const missing = devices.filter(d => !reported.has(d.id) && d.status === 'ONLINE').map(d => d.id);
    if (missing.length) {
      await this.prisma.device.updateMany({ where: { id: { in: missing } }, data: { status: 'OFFLINE', healthScore: 0 } });
    }
  }

  requestPull(chHex: string): Promise<MeshActionResult> {
    return this.post(`/topology/request?ch=${encodeURIComponent(chHex)}`);
  }

  async forget(chHex: string): Promise<MeshActionResult> {
    const result = await this.post(`/topology/delete?ch=${encodeURIComponent(chHex)}`);
    if (result.ok) void this.poll();
    return result;
  }

  private async post(path: string): Promise<MeshActionResult> {
    if (!this.enabled) return { ok: false, status: 0, reason: 'nodered-disabled' };
    try {
      const res = await fetch(`${this.baseUrl}${path}`, { method: 'POST', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      const body: any = await res.json().catch(() => ({}));
      return {
        ok: res.ok && body.ok !== false,
        status: res.status,
        requestId: Number.isInteger(body.requestId) ? body.requestId : undefined,
        reason: res.ok ? undefined : (body.reason ?? body.error ?? `HTTP ${res.status}`),
      };
    } catch (err: any) {
      return { ok: false, status: 0, reason: err?.name === 'TimeoutError' ? 'nodered-timeout' : 'nodered-unreachable' };
    }
  }
}

function json(s: string | null | undefined): Record<string, unknown> {
  try { return JSON.parse(s || '{}'); } catch { return {}; }
}

function later(a: Date | null, b: Date): Date {
  return a && a > b ? a : b;
}
