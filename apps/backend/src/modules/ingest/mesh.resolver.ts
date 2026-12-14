import { Args, Context, Field, Float, Int, Mutation, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { BadRequestException, UseGuards } from '@nestjs/common';
import { AdminGuard, AuthTokenPayload, GqlAuthGuard, allowedRu } from '../auth/auth';
import { PrismaService } from '../prisma/prisma.service';
import { NodeRedTopologyService } from './nodered-topology.service';
import { idHex, isClusterHeadId, isGatewayId, isGldId } from './pertamina-gld.contract';

@ObjectType()
export class MeshGateway {
  @Field() id!: string;
  @Field({ nullable: true }) receivedAt?: string;
  @Field(() => Float, { nullable: true }) ageSec?: number;
  @Field() online!: boolean;
}

@ObjectType()
export class MeshNode {
  @Field() id!: string;
  @Field() label!: string;
  @Field() type!: string;
  @Field() status!: string;
  @Field(() => Int, { nullable: true }) depth?: number;
  @Field({ nullable: true }) parent?: string;
  @Field({ nullable: true }) parentAlt?: string;
  @Field({ nullable: true }) routeText?: string;
  @Field() requestReady!: boolean;
  @Field(() => Float, { nullable: true }) gatewayRssi?: number;
  @Field(() => Float, { nullable: true }) gatewaySnr?: number;
  @Field(() => Float, { nullable: true }) linkRssi?: number;
  @Field(() => Int, { nullable: true }) batteryMv?: number;
  @Field(() => Float, { nullable: true }) lastSeenAgeSec?: number;
  @Field() stale!: boolean;
  @Field({ nullable: true }) pendingReason?: string;
  @Field() registered!: boolean;
  @Field({ nullable: true }) deviceName?: string;
}

@ObjectType()
export class MeshEdge {
  @Field() from!: string;
  @Field() to!: string;
  @Field({ nullable: true }) role?: string;
  @Field(() => Float, { nullable: true }) rssi?: number;
  @Field(() => Float, { nullable: true }) snr?: number;
}

@ObjectType()
export class MeshTopology {
  @Field() enabled!: boolean;
  @Field() reachable!: boolean;
  @Field({ nullable: true }) error?: string;
  @Field({ nullable: true }) fetchedAt?: string;
  @Field({ nullable: true }) updatedAt?: string;
  @Field() gatewayOnline!: boolean;
  @Field(() => [MeshGateway]) gateways!: MeshGateway[];
  @Field(() => [MeshNode]) nodes!: MeshNode[];
  @Field(() => [MeshEdge]) edges!: MeshEdge[];
}

@ObjectType()
export class MeshActionResult {
  @Field() ok!: boolean;
  @Field(() => Int) status!: number;
  @Field(() => Int, { nullable: true }) requestId?: number;
  @Field({ nullable: true }) reason?: string;
}

@ObjectType()
export class UnclaimedDevice {
  @Field() nodeId!: string;
  @Field() deviceType!: string;
  @Field() lastSeen!: string;
  @Field() source!: string;
}

const UNCLAIMED_WINDOW_MS = 7 * 24 * 3600 * 1000;
const typeOf = (id: string) => (isGatewayId(id) ? 'GATEWAY' : isClusterHeadId(id) ? 'CLUSTER' : isGldId(id) ? 'SENSOR' : 'UNKNOWN');

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown) => (typeof v === 'string' && v !== '' ? v : undefined);

@Resolver()
export class MeshResolver {
  constructor(private readonly nodered: NodeRedTopologyService, private readonly prisma: PrismaService) {}

  @Query(() => MeshTopology)
  @UseGuards(GqlAuthGuard)
  async meshTopology(): Promise<MeshTopology> {
    const { enabled, reachable, error, snapshot } = this.nodered.state();
    const empty = { enabled, reachable, error: error ?? undefined, gatewayOnline: false, gateways: [], nodes: [], edges: [] };
    if (!snapshot) return empty;

    const t = snapshot.topology;
    const now = snapshot.fetchedAt.getTime();
    const gateways: MeshGateway[] = Object.entries<any>(t.gateways ?? {}).map(([id, g]) => {
      const at = g?.receivedAt ? new Date(g.receivedAt).getTime() : NaN;
      const ageSec = Number.isFinite(at) ? Math.max(0, (now - at) / 1000) : undefined;
      return { id: idHex(id) ?? id, receivedAt: str(g?.receivedAt), ageSec, online: ageSec !== undefined && ageSec < 30 };
    });

    const registered = await this.prisma.device.findMany({ select: { macAddress: true, name: true } });
    const names = new Map(registered.map(d => [d.macAddress, d.name]));
    const nodes: MeshNode[] = (t.nodes as any[]).map(n => {
      const id = idHex(n.id) ?? String(n.id);
      const lastSeenAgeSec = num(n.lastSeenAgeSec);
      return {
        id,
        label: str(n.label) ?? id,
        type: str(n.type) ?? 'unknown',
        status: str(n.status) ?? 'unknown',
        depth: num(n.depth),
        parent: str(n.parent),
        parentAlt: str(n.parentAlt),
        routeText: str(n.routeText),
        requestReady: typeof n.requestReady === 'boolean' ? n.requestReady : n.requestPayload != null,
        gatewayRssi: num(n.gatewayRssi),
        gatewaySnr: num(n.gatewaySnr),
        linkRssi: n.parentLinkMetricValid === false || !(Number(n.rssi) < 0 && Number(n.rssi) > -200) ? undefined : num(n.rssi),
        batteryMv: num(n.batteryMv) && n.batteryMv !== 65535 ? Math.round(n.batteryMv) : undefined,
        lastSeenAgeSec,
        stale: n.status !== 'root' && (lastSeenAgeSec === undefined || lastSeenAgeSec > 960),
        pendingReason: translateReason(str(n.pendingReason)),
        registered: names.has(id),
        deviceName: names.get(id),
      };
    });
    const edges: MeshEdge[] = (Array.isArray(t.edges) ? t.edges : []).map((e: any) => ({
      from: idHex(e.from) ?? String(e.from),
      to: idHex(e.to) ?? String(e.to),
      role: str(e.role),
      rssi: num(e.rssi),
      snr: num(e.snr),
    }));

    return {
      ...empty,
      fetchedAt: snapshot.fetchedAt.toISOString(),
      updatedAt: str(t.updatedAt),
      gatewayOnline: gateways.some(g => g.online),
      gateways,
      nodes,
      edges,
    };
  }

  /** Nodes that sent data (MQTT) or appear in the Node-RED topology but are not registered yet. */
  @Query(() => [UnclaimedDevice])
  @UseGuards(GqlAuthGuard)
  async unclaimedDevices(@Context('user') user: AuthTokenPayload): Promise<UnclaimedDevice[]> {
    const ru = allowedRu(user);
    const registered = new Set((await this.prisma.device.findMany({ select: { macAddress: true } })).map(d => d.macAddress));
    const found = new Map<string, UnclaimedDevice>();
    const add = (raw: unknown, at: Date, source: string) => {
      const id = idHex(raw);
      if (!id || registered.has(id)) return;
      const prev = found.get(id);
      const seen = at.toISOString();
      found.set(id, {
        nodeId: id,
        deviceType: typeOf(id),
        lastSeen: prev && prev.lastSeen > seen ? prev.lastSeen : seen,
        source: prev && !prev.source.includes(source) ? `${prev.source} + ${source}` : prev?.source ?? source,
      });
    };

    const events = await this.prisma.eventLog.findMany({
      where: { type: 'UNKNOWN_DEVICE', timestamp: { gte: new Date(Date.now() - UNCLAIMED_WINDOW_MS) }, ...(ru === 'ALL' ? {} : { ruId: ru }) },
      orderBy: { timestamp: 'asc' },
      take: 5000,
    });
    for (const e of events) {
      let d: any = {};
      try { d = JSON.parse(e.details || '{}'); } catch { /* ignore */ }
      add(d.nodeIdHex ?? d.clusterIdHex, e.timestamp, 'MQTT');
    }

    const snapshot = this.nodered.state().snapshot;
    if (snapshot) {
      const t = snapshot.topology;
      const at = (ageSec: unknown) => new Date(snapshot.fetchedAt.getTime() - (num(ageSec) ?? 0) * 1000);
      for (const [id, g] of Object.entries<any>(t.gateways ?? {})) add(id, g?.receivedAt ? new Date(g.receivedAt) : snapshot.fetchedAt, 'Node-RED');
      for (const n of (Array.isArray(t.nodes) ? t.nodes : [])) add(n.id, at(n.lastSeenAgeSec), 'Node-RED');
    }
    return [...found.values()].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
  }

  @Mutation(() => MeshActionResult)
  @UseGuards(GqlAuthGuard)
  async requestChPull(@Args('ch') ch: string): Promise<MeshActionResult> {
    return this.nodered.requestPull(this.chId(ch));
  }

  @Mutation(() => MeshActionResult)
  @UseGuards(GqlAuthGuard, AdminGuard)
  async forgetMeshNode(@Args('ch') ch: string, @Context('user') user: AuthTokenPayload): Promise<MeshActionResult> {
    const id = this.chId(ch);
    const result = await this.nodered.forget(id);
    await this.prisma.eventLog.create({
      data: {
        type: 'MESH_ADMIN',
        severity: 'INFO',
        operatorId: user.sub,
        operatorEmail: user.email,
        ruId: user.ruId,
        message: result.ok
          ? `${user.email} removed CH ${id} from the Node-RED topology`
          : `${user.email} tried to remove CH ${id} from the Node-RED topology: ${result.reason}`,
      },
    });
    return result;
  }

  private chId(ch: string): string {
    const id = idHex(/^0x/i.test(ch.trim()) ? ch.trim() : `0x${ch.trim()}`);
    if (!isClusterHeadId(id)) throw new BadRequestException('ch must be a Cluster Head ID 0x0010-0x0FFF');
    return id;
  }
}

// Node-RED writes some route notes in Indonesian; show them in English.
const REASONS: Record<string, string> = {
  'route dua arah belum tervalidasi': 'two-way route not yet validated',
};
function translateReason(r: string | undefined): string | undefined {
  return r === undefined ? r : REASONS[r.trim().toLowerCase()] ?? r;
}
