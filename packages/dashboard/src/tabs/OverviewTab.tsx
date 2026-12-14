'use client';

import { HardDrive, MapPin } from 'lucide-react';
import type { Alert, Device, DashboardStats, SensorTimeline, SystemSettings } from '../api';
import { gasAlertConfidence } from '../gasClass';
import { AnimNum, PulseDot, RU_COLORS, SectionTitle, heatmapColor } from '../ui';

interface Props {
  activeRU: string;
  devices: Device[];
  alerts: Alert[];
  stats: DashboardStats | null;
  timeline: SensorTimeline[];
  settings: SystemSettings | null;
  onShowOnMap: (mac: string, time?: string) => void;
  onTab: (key: string) => void;
}

const card = { padding: '18px 20px', minWidth: 0 } as const;
const td = { padding: '8px' } as const;

function heatRows(activeRU: string, timeline: SensorTimeline[]) {
  if (activeRU !== 'ALL') {
    return timeline.map(s => ({ key: s.deviceId, label: s.deviceName, color: 'var(--t2)', bold: false, hourMap: new Map(s.data.map(d => [d.hour, d.confidence])) }));
  }
  const byRu = new Map<string, Map<string, number[]>>();
  timeline.forEach(s => {
    const hours = byRu.get(s.ruId) ?? new Map<string, number[]>();
    byRu.set(s.ruId, hours);
    s.data.forEach(d => hours.set(d.hour, [...(hours.get(d.hour) ?? []), d.confidence]));
  });
  return Array.from(byRu, ([ru, hours]) => ({
    key: ru, label: ru, color: RU_COLORS[ru] || '#38bdf8', bold: true,
    hourMap: new Map(Array.from(hours, ([h, v]) => [h, v.reduce((a, b) => a + b, 0) / v.length])),
  }));
}

function HealthBars({ battery, rssi, signalText }: { battery: number; rssi: number | null; signalText: string }) {
  const batCol = battery >= 60 ? '#2E7AE0' : battery >= 30 ? '#f59e0b' : '#E3242B';
  const connCol = rssi === null ? 'var(--t4)' : rssi > -60 ? '#2E7AE0' : rssi > -75 ? '#f59e0b' : '#E3242B';
  const bar = (pct: number, color: string) => (
    <div style={{ height: 3, background: 'var(--card-border)', borderRadius: 2, overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 2, transition: 'width 0.8s ease' }} />
    </div>
  );
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
          <span style={{ fontSize: 10, color: 'var(--t4)' }}>Battery</span>
          <span className="gld-mono" style={{ fontSize: 10, fontWeight: 700, color: batCol }}>{battery}%</span>
        </div>
        {bar(battery, batCol)}
      </div>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
          <span style={{ fontSize: 10, color: 'var(--t4)' }}>Signal</span>
          <span className="gld-mono" style={{ fontSize: 10, fontWeight: 700, color: connCol }}>{signalText}</span>
        </div>
        {bar(rssi === null ? 0 : Math.min(100, Math.max(0, ((rssi + 100) / 50) * 100)), connCol)}
      </div>
    </div>
  );
}

function healthChip(health: number | null) {
  const [label, color, bg] = health === null ? ['No devices', 'var(--t4)', 'var(--card-border)'] : health >= 80 ? ['Healthy', '#2E7AE0', 'rgba(46,122,224,0.1)'] : health >= 50 ? ['Warning', '#f59e0b', 'rgba(245,158,11,0.1)'] : ['Bad', '#E3242B', 'rgba(227,36,43,0.1)'];
  return <span className="gld-mono" style={{ fontSize: 10, fontWeight: 700, color, background: bg, padding: '2px 8px', borderRadius: 20 }}>{label}</span>;
}

const avg = (xs: number[], empty: number) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : empty;
/** Signal is averaged over online devices only; null when none is online. */
const onlineRssi = (ds: Device[]) => {
  const xs = ds.filter(d => d.status === 'ONLINE').map(d => d.network.rssi);
  return xs.length ? avg(xs, 0) : null;
};
const connLabel = (rssi: number | null) => rssi === null ? 'No signal' : rssi > -60 ? 'Strong' : rssi > -75 ? 'Fair' : 'Weak';

export function OverviewTab({ activeRU, devices, alerts, stats, timeline, settings, onShowOnMap, onTab }: Props) {
  const warn = settings?.warningThreshold ?? 0.70;
  const crit = settings?.criticalThreshold ?? 0.85;
  const total = devices.length || stats?.totalDevices || 0;
  const online = devices.length ? devices.filter(d => d.status === 'ONLINE').length : (stats?.onlineDevices || 0);
  const avgHealth = devices.length ? avg(devices.map(d => d.healthScore), 0) : (stats?.avgHealth || 0);
  const avgBattery = devices.length ? avg(devices.map(d => d.battery.soc), 0) : 78;
  const activeAlerts = alerts.filter(a => a.status === 'ACTIVE').length;
  const ruData = (stats?.ruData || []).filter(r => activeRU === 'ALL' || r.ru === activeRU).slice(0, 6);
  const byMac = (mac: string) => devices.find(d => d.macAddress === mac);
  const rows = heatRows(activeRU, timeline);

  return (
    <div className="gld-fade" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="gld-panel" style={{ padding: '16px 20px', backdropFilter: 'blur(12px)' }}>
          <div style={{ fontSize: 11, color: 'var(--t3)', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
            <HardDrive size={11} /> Total Devices
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 3, marginBottom: 2 }}>
            <span style={{ fontSize: 36, fontWeight: 700, color: 'var(--t1)', letterSpacing: -1.5, lineHeight: 1 }}><AnimNum value={total} /></span>
            <span className="gld-mono" style={{ fontSize: 11, color: 'var(--t4)', marginLeft: 2 }}>NODES</span>
            <span style={{ fontSize: 10, color: 'var(--t4)', marginLeft: 6 }}>Last 30 days</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
            {[{ label: 'Online', value: online }, { label: 'Offline', value: total - online }].map(({ label, value }) => (
              <div key={label} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--card-border)', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--t1)' }}>
                  {value}<span className="gld-mono" style={{ fontSize: 9, color: 'var(--t4)', marginLeft: 4 }}>NODES</span>
                </div>
                <div style={{ height: 2, borderRadius: 2, background: 'var(--card-border)', marginTop: 6 }}>
                  <div style={{ height: '100%', width: `${total > 0 ? (value / total) * 100 : 0}%`, background: '#2E7AE0', borderRadius: 2, transition: 'width 1s ease' }} />
                </div>
                <div className="gld-mono" style={{ fontSize: 10, color: 'var(--t4)', marginTop: 4 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {[
            { label: 'AVG Health', value: avgHealth, unit: '%', sub: activeRU },
            { label: 'Compliance Rate', value: Math.min(100, Math.round(online / Math.max(1, total) * 100)), unit: '%', sub: 'Online / Total' },
            { label: 'Active Alerts', value: activeAlerts, unit: '', sub: activeRU },
            { label: 'Avg Battery', value: avgBattery, unit: '%', sub: activeRU },
          ].map(({ label, value, unit, sub }) => (
            <div key={label} className="gld-panel" style={{ borderRadius: 18, padding: '14px 18px', backdropFilter: 'blur(12px)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 11, color: 'var(--t3)', marginBottom: 4 }}>{label}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                <span style={{ fontSize: 28, fontWeight: 700, color: 'var(--t1)', letterSpacing: -1 }}>{value}</span>
                <span className="gld-mono" style={{ fontSize: 12, color: 'var(--t3)' }}>{unit}</span>
              </div>
              <span style={{ fontSize: 10, color: 'var(--t4)', marginTop: 6 }}>{sub}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16 }}>
        <div className="gld-panel" style={card}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--t1)', marginBottom: 10 }}>Sensor Status</div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead><tr>{['Sensor', 'Area', 'Status', 'AI Result', 'Confidence', 'Level'].map(h => <th key={h} className="gld-th" style={{ padding: '6px 8px' }}>{h}</th>)}</tr></thead>
              <tbody>
                {devices.filter(d => d.type === 'SENSOR').map(d => {
                  const conf = gasAlertConfidence(d);
                  const lvl = conf >= (settings?.criticalThreshold ?? 0.8) ? 2 : conf >= (settings?.warningThreshold ?? 0.7) ? 1 : 0;
                  const lvlCol = lvl === 2 ? '#E3242B' : lvl === 1 ? '#F2A50C' : 'var(--green)';
                  return (
                    <tr key={d.id} onClick={() => onShowOnMap(d.macAddress)} style={{ cursor: 'pointer', borderBottom: '1px solid var(--divider)', background: lvl === 2 ? 'rgba(227,36,43,0.06)' : 'transparent' }}>
                      <td style={td}><div style={{ fontWeight: 600, color: 'var(--t1)' }}>{d.name}</div><div className="gld-mono" style={{ fontSize: 10, color: 'var(--t4)' }}>{d.macAddress}</div></td>
                      <td style={{ ...td, color: 'var(--t2)' }}>{d.area || '—'}</td>
                      <td style={td}><span className="gld-mono" style={{ fontSize: 11, fontWeight: 700, color: d.status === 'ONLINE' ? 'var(--green)' : 'var(--t4)' }}>● {d.status}</span></td>
                      <td style={{ ...td, color: 'var(--t1)' }}>{d.latestGasName ?? '—'}</td>
                      <td className="gld-mono" style={{ ...td, color: 'var(--t2)' }}>{d.latestGasClass != null ? `${Math.round((d.latestConfidence ?? 0) * 100)}%` : '—'}</td>
                      <td style={td}><span className="gld-mono" style={{ fontSize: 11, fontWeight: 800, color: '#fff', background: lvlCol, padding: '2px 8px', borderRadius: 6 }}>{lvl}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="gld-mono" style={{ fontSize: 10, color: 'var(--t4)', marginTop: 8 }}>Level: 0 = Normal · 1 = Warning (≥{settings?.warningThreshold ?? 0.7}) · 2 = Alarm (≥{settings?.criticalThreshold ?? 0.8}) · click a row to show it on the map</div>
        </div>
        <div className="gld-panel" style={card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--t1)' }}>Alarm Timeline (latest)</div>
            <button onClick={() => onTab('alerts')} style={{ fontSize: 12, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>All alarms →</button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead><tr>{['Time', 'Sensor', 'Area', 'Level', 'Status'].map(h => <th key={h} className="gld-th" style={{ padding: '6px 8px' }}>{h}</th>)}</tr></thead>
              <tbody>
                {alerts.slice(0, 6).map(a => {
                  const d = byMac(a.device);
                  const isCrit = a.severity === 'CRITICAL';
                  const stCol = a.status === 'ACTIVE' ? '#E3242B' : a.status === 'ACKNOWLEDGED' ? 'var(--accent)' : 'var(--green)';
                  return (
                    <tr key={a.id} onClick={() => onShowOnMap(a.device, a.time)} style={{ cursor: 'pointer', borderBottom: '1px solid var(--divider)' }}>
                      <td className="gld-mono" style={{ ...td, color: 'var(--t3)', whiteSpace: 'nowrap' }}>{new Date(a.time).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                      <td style={td}><div style={{ fontWeight: 600, color: 'var(--t1)' }}>{d?.name ?? a.device}</div><div className="gld-mono" style={{ fontSize: 10, color: 'var(--t4)' }}>{a.device}</div></td>
                      <td style={{ ...td, color: 'var(--t2)' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MapPin size={11} color={isCrit ? '#E3242B' : '#F2A50C'} />{d?.area || '—'}</span></td>
                      <td style={td}><span className="gld-mono" style={{ fontSize: 10, fontWeight: 800, color: isCrit ? '#E3242B' : '#F2A50C', border: `1px solid ${isCrit ? '#E3242B' : '#F2A50C'}`, padding: '1px 6px', borderRadius: 5 }}>{isCrit ? 'ALARM' : 'WARNING'}</span></td>
                      <td className="gld-mono" style={{ ...td, color: stCol, fontWeight: 700, fontSize: 11 }}>{a.status}</td>
                    </tr>
                  );
                })}
                {alerts.length === 0 && <tr><td colSpan={5} style={{ padding: 16, textAlign: 'center', color: 'var(--t4)' }}>No alarms yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="gld-panel" style={{ padding: '20px 24px', backdropFilter: 'blur(12px)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)' }}>Gas / Environment Trend</div>
            <div className="gld-mono" style={{ fontSize: 11, color: 'var(--t3)', marginTop: 2 }}>
              24h · {activeRU === 'ALL' ? 'per RU' : 'per sensor'} · {activeRU} &nbsp;·&nbsp; {timeline.length} sensor{timeline.length !== 1 ? 's' : ''}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 20, height: 2, borderTop: '2px dashed #f59e0b', display: 'inline-block' }} />
              <span className="gld-mono" style={{ fontSize: 10, color: 'var(--t4)' }}>MIDDLE ≥{warn}</span>
            </div>
            <PulseDot color="#93c5fd" />
            <span className="gld-mono" style={{ fontSize: 11, color: 'var(--t3)' }}>Live</span>
          </div>
        </div>
        {rows.length > 0 ? (
          <div style={{ maxHeight: 400, overflowY: 'auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '108px repeat(24, 1fr)', gap: 2, marginBottom: 4, position: 'sticky', top: 0, background: 'var(--card-bg)', zIndex: 2, paddingBottom: 4 }}>
              <div className="gld-mono" style={{ fontSize: 9, color: 'var(--t4)', display: 'flex', alignItems: 'center', paddingLeft: 4 }}>{activeRU === 'ALL' ? 'RU' : 'SENSOR'}</div>
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} className="gld-mono" style={{ fontSize: 9, color: 'var(--t4)', textAlign: 'center' }}>{String(h).padStart(2, '0')}</div>
              ))}
            </div>
            {rows.map(row => (
              <div key={row.key} style={{ display: 'grid', gridTemplateColumns: '108px repeat(24, 1fr)', gap: 2, marginBottom: 2 }}>
                <div className="gld-mono" style={{ fontSize: 10, color: row.color, fontWeight: row.bold ? 700 : 400, display: 'flex', alignItems: 'center', paddingLeft: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.label}</div>
                {Array.from({ length: 24 }, (_, h) => {
                  const hourKey = `${String(h).padStart(2, '0')}:00`;
                  const conf = row.hourMap.get(hourKey) ?? null;
                  return (
                    <div key={h} title={`${row.label} @ ${hourKey}: ${conf !== null ? (conf * 100).toFixed(1) + '%' : '—'}`}
                      style={{ height: 20, borderRadius: 3, background: heatmapColor(conf, warn, crit), border: '1px solid rgba(255,255,255,0.04)', cursor: 'default' }} />
                  );
                })}
              </div>
            ))}
            <div className="gld-mono" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 10, color: 'var(--t4)' }}>
              <span>Low</span>
              <div style={{ display: 'flex', gap: 2 }}>
                {[0, 0.2, 0.4, 0.6, 0.8, 1.0].map((r, i) => <div key={i} style={{ width: 18, height: 10, borderRadius: 2, background: heatmapColor(r, 0.999, 1) }} />)}
              </div>
              <span>High</span>
              <div style={{ marginLeft: 8, display: 'flex', gap: 10 }}>
                <span style={{ color: '#f59e0b' }}>▪ MIDDLE ≥{warn}</span>
                <span style={{ color: '#E3242B' }}>▪ HIGH ≥{crit}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="gld-mono" style={{ minHeight: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--t4)', fontSize: 12 }}>
            NO SENSOR READINGS IN LAST 24H
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="gld-panel" style={{ padding: '20px 22px', backdropFilter: 'blur(12px)' }}>
          <SectionTitle>Refinery Unit Health</SectionTitle>
          {ruData.map((r, i) => {
            const ruDevices = devices.filter(d => d.ruId === r.ru);
            const rssi = onlineRssi(ruDevices);
            return (
              <div key={r.ru} style={{ padding: '11px 0', borderBottom: i < ruData.length - 1 ? '1px solid var(--divider)' : 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)' }}>{r.ru}</span>
                    <span style={{ fontSize: 11, color: 'var(--t4)', marginLeft: 6 }}>{r.total} devices</span>
                  </div>
                  {healthChip(r.total ? r.health : null)}
                </div>
                {ruDevices.length > 0 && <HealthBars battery={avg(ruDevices.map(d => d.battery.soc), 0)} rssi={rssi} signalText={connLabel(rssi)} />}
              </div>
            );
          })}
        </div>

        <div className="gld-panel" style={{ padding: '20px 22px', backdropFilter: 'blur(12px)' }}>
          <SectionTitle>Health by Device Type</SectionTitle>
          {[
            { label: 'Sensor',       sub: 'End nodes',     typeKey: 'SENSOR'  },
            { label: 'Routing Node', sub: 'Cluster heads', typeKey: 'CLUSTER' },
            { label: 'Gateway',      sub: 'Root nodes',    typeKey: 'GATEWAY' },
          ].map(({ label, sub, typeKey }, i) => {
            const group = devices.filter(d => d.type === typeKey);
            const rssi = onlineRssi(group);
            return (
              <div key={typeKey} style={{ padding: '14px 0', borderBottom: i < 2 ? '1px solid var(--divider)' : 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)' }}>{label}</span>
                    <span style={{ fontSize: 11, color: 'var(--t4)', marginLeft: 6 }}>{sub} · {group.length} nodes</span>
                  </div>
                  {healthChip(group.length ? avg(group.map(d => d.healthScore), 0) : null)}
                </div>
                {group.length > 0 && <HealthBars battery={avg(group.map(d => d.battery.soc), 0)} rssi={rssi} signalText={rssi === null ? connLabel(rssi) : `${rssi} dBm · ${connLabel(rssi)}`} />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
