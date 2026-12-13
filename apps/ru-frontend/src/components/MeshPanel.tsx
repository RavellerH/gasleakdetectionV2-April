'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw, Trash2 } from 'lucide-react';
import { fetchMeshTopology, forgetMeshNode, requestChPull, type MeshNode, type MeshTopology } from '@/lib/graphql';

// Node-RED recommends polling /topology every 3-5 s; the backend caches its own 4 s poll.
const MESH_POLL_MS = 4000;

const REASON_TEXT: Record<string, string> = {
  'route-not-installed': 'CH has no installed route yet',
  'route-stale': 'Route is stale (no HELLO for over 16 min)',
  'gateway-offline-or-stale': 'Gateway offline',
  'gateway-request-queue-full': 'Gateway queue full, try again shortly',
  'request-id-pool-exhausted': 'No request IDs left, try again shortly',
  'invalid-ch-id': 'Invalid CH ID',
  'nodered-unreachable': 'Node-RED not responding',
  'nodered-timeout': 'Node-RED timed out',
  'nodered-disabled': 'Node-RED integration is disabled',
};

const mono = "'Geist Mono', monospace";
const fmtAge = (s?: number | null) => (s == null ? '—' : s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
const fmtDbm = (v?: number | null) => (v == null ? '—' : `${Math.round(v)} dBm`);

function statusChip(n: MeshNode): { text: string; color: string } {
  if (n.status === 'installed' && !n.stale) return { text: 'ONLINE', color: '#22c55e' };
  if (n.status === 'installed') return { text: 'STALE', color: '#f59e0b' };
  if (n.status === 'discovery') return { text: 'DISCOVERY', color: '#94a3b8' };
  return { text: n.status.toUpperCase(), color: '#94a3b8' };
}

export function MeshPanel({ isAdmin }: { isAdmin: boolean }) {
  const [mesh, setMesh] = useState<MeshTopology | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setMesh(await fetchMeshTopology());
      setLoadError(null);
    } catch (e: any) {
      setLoadError(e?.message ?? 'Backend not responding');
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, MESH_POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  async function pull(n: MeshNode) {
    setBusy(n.id);
    try {
      const r = await requestChPull(n.id);
      setMessage(r.ok
        ? { ok: true, text: `Pull requested from ${n.id} (request ${r.requestId ?? '?'}). Data arrives with the next records.` }
        : { ok: false, text: `${n.id}: ${REASON_TEXT[r.reason ?? ''] ?? r.reason ?? 'request failed'}` });
    } catch (e: any) {
      setMessage({ ok: false, text: e?.message ?? 'Request failed' });
    } finally {
      setBusy(null);
    }
  }

  async function forget(n: MeshNode) {
    if (!window.confirm(`Remove ${n.id} from the Node-RED topology?\n\nIts routes and the routes through it are deleted. The CH reappears if it is still transmitting.`)) return;
    setBusy(n.id);
    try {
      const r = await forgetMeshNode(n.id);
      setMessage(r.ok ? { ok: true, text: `${n.id} removed from the topology.` } : { ok: false, text: `${n.id}: ${REASON_TEXT[r.reason ?? ''] ?? r.reason}` });
      await load();
    } catch (e: any) {
      setMessage({ ok: false, text: e?.message ?? 'Remove failed' });
    } finally {
      setBusy(null);
    }
  }

  const card = { background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 20, padding: '18px 20px', boxShadow: 'var(--shadow-card)' };
  const banner = (color: string, text: string) => (
    <div style={{ border: `1px solid ${color}55`, background: `${color}14`, color, borderRadius: 12, padding: '10px 14px', fontSize: 12, marginBottom: 12 }}>{text}</div>
  );

  if (mesh && !mesh.enabled) return null;

  const chNodes = (mesh?.nodes ?? []).filter(n => n.type === 'ch')
    .sort((a, b) => (a.status === b.status ? a.id.localeCompare(b.id) : a.status === 'installed' ? -1 : 1));
  const gw = mesh?.gateways ?? [];
  const actionsOn = !!mesh?.reachable && !!mesh?.gatewayOnline;

  return (
    <div style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>LoRa Mesh — Node-RED</div>
          <div style={{ fontSize: 11, color: 'var(--t3)', fontFamily: mono }}>
            {gw.length ? gw.map(g => `GW ${g.id} ${g.online ? 'online' : 'offline'} · ${fmtAge(g.ageSec)} ago`).join(' · ') : 'No gateway reported'}
            {mesh?.fetchedAt ? ` · updated ${new Date(mesh.fetchedAt).toLocaleTimeString()}` : ''}
          </div>
        </div>
        <button onClick={load} title="Refresh" style={{ background: 'transparent', border: '1px solid var(--card-border)', borderRadius: 8, padding: '5px 8px', color: 'var(--t2)', cursor: 'pointer' }}>
          <RefreshCw size={13} />
        </button>
      </div>

      {loadError && banner('#ef4444', `Backend not responding: ${loadError}`)}
      {mesh && !mesh.reachable && banner('#ef4444', `Node-RED not responding${mesh.error ? ` (${mesh.error})` : ''}. Mesh data below may be out of date.`)}
      {mesh?.reachable && !mesh.gatewayOnline && banner('#f59e0b', 'Gateway not connected. Data requests are disabled.')}

      {message && (
        <div style={{ fontSize: 12, color: message.ok ? '#22c55e' : '#ef4444', marginBottom: 10, fontFamily: mono }}>{message.text}</div>
      )}

      {chNodes.length === 0 ? (
        <div style={{ fontSize: 12, color: 'var(--t3)', padding: '8px 0' }}>{mesh ? 'No Cluster Head reported by Node-RED yet.' : 'Loading…'}</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ color: 'var(--t3)', textAlign: 'left', fontFamily: mono, fontSize: 10, textTransform: 'uppercase' }}>
                {['CH', 'Status', 'Route', 'Hops', 'RSSI GW', 'RSSI link', 'Battery', 'Last seen', ''].map(h => (
                  <th key={h} style={{ padding: '6px 8px', borderBottom: '1px solid var(--card-border)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chNodes.map(n => {
                const chip = statusChip(n);
                return (
                  <tr key={n.id} style={{ borderBottom: '1px solid var(--card-border)', color: 'var(--t1)', opacity: n.status === 'discovery' ? 0.75 : 1 }}>
                    <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>
                      <div style={{ fontFamily: mono }}>{n.id}</div>
                      <div style={{ fontSize: 10, color: n.registered ? 'var(--t3)' : '#f59e0b' }}>{n.registered ? n.deviceName : 'not in device register'}</div>
                    </td>
                    <td style={{ padding: '8px' }}>
                      <span style={{ fontSize: 10, fontFamily: mono, color: chip.color, border: `1px solid ${chip.color}55`, borderRadius: 6, padding: '2px 6px' }}>{chip.text}</span>
                      {n.status === 'discovery' && n.pendingReason && (
                        <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 4, maxWidth: 280 }}>{n.pendingReason}</div>
                      )}
                    </td>
                    <td style={{ padding: '8px', fontFamily: mono, fontSize: 11, color: 'var(--t2)' }}>{n.routeText || '—'}</td>
                    <td style={{ padding: '8px', fontFamily: mono }}>{n.depth ?? '—'}</td>
                    <td style={{ padding: '8px', fontFamily: mono, whiteSpace: 'nowrap' }}>{fmtDbm(n.gatewayRssi)}</td>
                    <td style={{ padding: '8px', fontFamily: mono, whiteSpace: 'nowrap' }}>{fmtDbm(n.linkRssi)}</td>
                    <td style={{ padding: '8px', fontFamily: mono, whiteSpace: 'nowrap' }}>{n.batteryMv ? `${(n.batteryMv / 1000).toFixed(2)} V` : '—'}</td>
                    <td style={{ padding: '8px', fontFamily: mono, whiteSpace: 'nowrap' }}>{fmtAge(n.lastSeenAgeSec)}</td>
                    <td style={{ padding: '8px', whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <button
                        onClick={() => pull(n)}
                        disabled={!actionsOn || !n.requestReady || busy !== null}
                        title={!actionsOn ? 'Gateway or Node-RED offline' : !n.requestReady ? 'No installed route to this CH' : 'Ask this CH to send its stored records now'}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: '4px 8px', borderRadius: 7, border: '1px solid var(--card-border)', background: 'transparent', color: 'var(--t1)', cursor: 'pointer', opacity: !actionsOn || !n.requestReady || busy !== null ? 0.4 : 1 }}
                      >
                        <Download size={12} /> {busy === n.id ? '…' : 'Request data'}
                      </button>
                      {isAdmin && (
                        <button
                          onClick={() => forget(n)}
                          disabled={!mesh?.reachable || busy !== null}
                          title="Remove this CH from the Node-RED topology"
                          style={{ marginLeft: 6, display: 'inline-flex', alignItems: 'center', fontSize: 11, padding: '4px 6px', borderRadius: 7, border: '1px solid #ef444455', background: 'transparent', color: '#ef4444', cursor: 'pointer', opacity: !mesh?.reachable || busy !== null ? 0.4 : 1 }}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
