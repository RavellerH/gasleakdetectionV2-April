'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { History, Network, RefreshCw } from 'lucide-react';
import { fetchEventLogs, fetchReadingsAt } from '../api';
import type { Device, EventLog, ReadingAt, SensorTimeline, SystemSettings, User } from '../api';
import { RU_CENTERS } from '../ui';
import { UnitLayoutMap } from '../components/UnitLayoutMap';
import { SensorListPanel } from '../components/SensorListPanel';
import { MeshPanel } from '../components/MeshPanel';

const DeviceMap = dynamic(() => import('../components/DeviceMap').then((m) => m.DeviceMap), {
  ssr: false,
  loading: () => (
    <div className="gld-mono" style={{ height: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--card-bg)', borderRadius: 12, border: '1px solid var(--card-border)', color: 'var(--t3)', fontSize: 13 }}>
      <RefreshCw size={18} style={{ marginRight: 10, animation: 'spin 1s linear infinite' }} />
      INITIALIZING MAP…
    </div>
  ),
});

interface MapProps {
  activeRU: string;
  devices: Device[];
  timeline: SensorTimeline[];
  settings: SystemSettings | null;
  selected: Device | null;
  onSelect: (d: Device | null) => void;
  onChanged: () => void;
  readOnly: boolean;
  mapTime: number | null;
  onMapTime: (t: number | null) => void;
}

const MIN_MS = 60000;
const HOUR_MS = 60 * MIN_MS;
const DAY_MS = 24 * HOUR_MS;
const RANGES = [
  { label: '1H', span: HOUR_MS, step: MIN_MS, tick: 10 * MIN_MS },
  { label: '6H', span: 6 * HOUR_MS, step: MIN_MS, tick: HOUR_MS },
  { label: '24H', span: DAY_MS, step: 5 * MIN_MS, tick: 3 * HOUR_MS },
  { label: '7D', span: 7 * DAY_MS, step: 15 * MIN_MS, tick: DAY_MS },
  { label: '30D', span: 30 * DAY_MS, step: HOUR_MS, tick: 5 * DAY_MS },
];
const fmtTime = (t: number) => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtTick = (t: number, span: number) => span <= DAY_MS
  ? new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  : new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
const fmtAgo = (ms: number) => {
  const m = Math.round(ms / MIN_MS);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ${m % 60} min ago`;
  return `${Math.floor(h / 24)} d ${h % 24} h ago`;
};

export function MapTab({ activeRU, devices, timeline, settings, selected, onSelect, onChanged, readOnly, mapTime, onMapTime }: MapProps) {
  const [readings, setReadings] = useState<Map<string, ReadingAt> | null>(null);
  const [alarms, setAlarms] = useState<EventLog[]>([]);

  useEffect(() => {
    let alive = true;
    fetchEventLogs({ ruId: activeRU, limit: 300 })
      .then(es => { if (alive) setAlarms(es.filter(e => e.type === 'GAS_ALARM' || e.type === 'THRESHOLD_BREACH')); })
      .catch(() => {});
    return () => { alive = false; };
  }, [activeRU]);

  useEffect(() => {
    if (mapTime === null) { setReadings(null); return; }
    let alive = true;
    const id = setTimeout(() => {
      fetchReadingsAt(activeRU, new Date(mapTime))
        .then(rs => { if (alive) setReadings(new Map(rs.map(r => [r.deviceId, r]))); })
        .catch(() => {});
    }, 250);
    return () => { alive = false; clearTimeout(id); };
  }, [activeRU, mapTime]);

  const shown = useMemo(() => !readings ? devices : devices.map(d => {
    if (d.type !== 'SENSOR') return d;
    const r = readings.get(d.id);
    return { ...d, latestConfidence: r?.confidence ?? 0, latestGasClass: r?.aiClass ?? null, latestGasName: r ? r.gasName : 'No data' };
  }), [devices, readings]);

  const [rangeIdx, setRangeIdx] = useState(2);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (mapTime === null) return;
    const age = Date.now() - mapTime;
    setRangeIdx(i => RANGES[i].span >= age ? i : Math.max(RANGES.findIndex(r => r.span >= age), 0) || RANGES.length - 1);
  }, [mapTime]);

  const range = RANGES[rangeIdx];
  const now = Date.now();
  const min = now - range.span;
  const value = mapTime ?? now;
  const frac = (t: number) => (t - min) / (now - min);
  const pos = (t: number) => `${frac(t) * 100}%`;
  const off = -new Date().getTimezoneOffset() * MIN_MS;
  const ticks: number[] = [];
  for (let t = Math.ceil((min + off) / range.tick) * range.tick - off; t < now; t += range.tick) if (frac(t) < 0.94) ticks.push(t);
  const alarmTimes = alarms.map(e => Date.parse(e.timestamp)).sort((a, b) => a - b);
  const prevAlarm = [...alarmTimes].reverse().find(t => t + MIN_MS < value);
  const nextAlarm = alarmTimes.find(t => t + MIN_MS > value && t < now);
  const step = (dir: number) => { const t = value + dir * range.step; onMapTime(t >= now ? null : Math.max(t, min)); };
  const navBtn = (label: string, title: string, onClick: () => void, disabled = false) => (
    <button title={title} onClick={onClick} disabled={disabled} className="gld-mono"
      style={{ padding: '5px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700, border: '1px solid var(--card-border)', background: 'var(--card-bg)',
        color: disabled ? 'var(--t4)' : 'var(--t2)', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1 }}>{label}</button>
  );

  return (
    <div className="gld-fade" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="gld-panel" style={{ padding: '18px 20px' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)', marginBottom: 4 }}>RU Map — {activeRU}</div>
        <div className="gld-mono" style={{ fontSize: 11, color: 'var(--t3)', marginBottom: 14 }}>Interactive physical positioning</div>
        <DeviceMap devices={shown} ruId={activeRU} ruCenter={RU_CENTERS[activeRU]} sensorTimeline={timeline} selectedDevice={selected} onDeviceSelect={onSelect}
          warningThreshold={settings?.warningThreshold} criticalThreshold={settings?.criticalThreshold} onDeviceUpdate={onChanged} readOnly={readOnly} />

        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 14 }}>
          <button onClick={() => onMapTime(null)} className="gld-mono"
            style={{ flexShrink: 0, padding: '6px 12px', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer',
              border: `1px solid ${mapTime === null ? '#6E9E1F' : 'var(--card-border)'}`, background: mapTime === null ? 'rgba(110,158,31,0.15)' : 'var(--card-bg)', color: mapTime === null ? '#8BC34A' : 'var(--t2)' }}>
            ● LIVE
          </button>
          <div style={{ display: 'flex', gap: 2, flexShrink: 0, padding: 2, borderRadius: 8, border: '1px solid var(--card-border)' }}>
            {RANGES.map((r, i) => (
              <button key={r.label} onClick={() => { setRangeIdx(i); if (mapTime !== null && now - mapTime > r.span) onMapTime(null); }} className="gld-mono"
                style={{ padding: '4px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700, border: 'none', cursor: 'pointer',
                  background: i === rangeIdx ? 'var(--accent)' : 'transparent', color: i === rangeIdx ? '#fff' : 'var(--t3)' }}>{r.label}</button>
            ))}
          </div>
          <div style={{ flex: 1, position: 'relative', paddingTop: 16 }}
            onMouseMove={e => { const b = e.currentTarget.getBoundingClientRect(); setHover(min + Math.min(Math.max((e.clientX - b.left) / b.width, 0), 1) * (now - min)); }}
            onMouseLeave={() => setHover(null)}>
            {alarms.filter(e => Date.parse(e.timestamp) >= min).map(e => {
              const t = Date.parse(e.timestamp);
              const col = e.type === 'GAS_ALARM' ? '#E3242B' : '#F2A50C';
              return (
                <button key={e.id} title={`${fmtTime(t)} — ${e.message}`} onClick={() => onMapTime(t + MIN_MS)}
                  style={{ position: 'absolute', top: 0, left: pos(t), transform: 'translateX(-50%)', width: 6, height: 12, padding: 0, border: 'none', borderRadius: 2, background: col, cursor: 'pointer', zIndex: 1 }} />
              );
            })}
            {hover !== null && (
              <div className="gld-mono" style={{ position: 'absolute', top: -14, left: pos(hover), transform: 'translateX(-50%)', padding: '2px 6px', borderRadius: 4, fontSize: 10,
                background: 'var(--sidebar-bg)', border: '1px solid var(--card-border)', color: 'var(--t1)', whiteSpace: 'nowrap', pointerEvents: 'none', zIndex: 2 }}>
                {fmtTime(Math.round(hover / range.step) * range.step)}
              </div>
            )}
            <input type="range" min={min} max={now} step={range.step} value={Math.max(value, min)} aria-label="Map time"
              onChange={e => { const t = Number(e.target.value); onMapTime(now - t < range.step ? null : t); }}
              style={{ width: '100%', accentColor: mapTime === null ? '#6E9E1F' : '#2E7AE0', cursor: 'pointer', margin: 0 }} />
            <div className="gld-mono" style={{ position: 'relative', height: 22, fontSize: 10, color: 'var(--t4)' }}>
              {ticks.map(t => (
                <div key={t} style={{ position: 'absolute', left: pos(t), transform: 'translateX(-50%)', textAlign: 'center', whiteSpace: 'nowrap' }}>
                  <div style={{ width: 1, height: 5, background: 'var(--t4)', margin: '0 auto 2px' }} />
                  {fmtTick(t, range.span)}
                </div>
              ))}
              <div style={{ position: 'absolute', right: 0, textAlign: 'right' }}>
                <div style={{ width: 1, height: 5, background: 'var(--t4)', marginLeft: 'auto', marginBottom: 2 }} />now
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            {navBtn('⏮', 'Previous alarm', () => prevAlarm !== undefined && onMapTime(prevAlarm + MIN_MS), prevAlarm === undefined)}
            {navBtn('◀', `Back ${range.step / MIN_MS} min`, () => step(-1), value <= min)}
            {navBtn('▶', `Forward ${range.step / MIN_MS} min`, () => step(1), mapTime === null)}
            {navBtn('⏭', 'Next alarm', () => nextAlarm !== undefined && onMapTime(nextAlarm + MIN_MS), nextAlarm === undefined)}
          </div>
          <div className="gld-mono" style={{ flexShrink: 0, minWidth: 170, textAlign: 'right', fontSize: 12, color: mapTime === null ? 'var(--t3)' : '#2E7AE0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
              {mapTime !== null && <History size={14} />}
              {mapTime === null ? 'Live readings' : fmtTime(mapTime)}
            </div>
            {mapTime !== null && <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 2 }}>{fmtAgo(now - mapTime)}</div>}
          </div>
        </div>
        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--t3)' }}>
          {mapTime === null
            ? 'Drag the slider, or use ◀ ▶ and ⏮ ⏭, to replay the map. Red and amber ticks are alarms and warnings; click one to jump to it.'
            : `Each sensor shows its latest reading at or before ${fmtTime(mapTime)} (readings older than 1 hour show as No data). Arrow keys on the slider move ${range.step / MIN_MS} min.`}
        </div>
      </div>
      {activeRU !== 'ALL' && (
        <div className="gld-panel" style={{ padding: '18px 20px' }}><UnitLayoutMap devices={devices} onNodeClick={d => onSelect(d)} /></div>
      )}
    </div>
  );
}

interface LayoutProps {
  activeRU: string;
  devices: Device[];
  listDevices: Device[];
  onSelect: (d: Device) => void;
  mesh: boolean;
  currentUser: User;
}

export function LayoutTab({ activeRU, devices, listDevices, onSelect, mesh, currentUser }: LayoutProps) {
  if (activeRU === 'ALL') return (
    <div className="gld-fade gld-panel" style={{ padding: '60px 20px', textAlign: 'center' }}>
      <Network size={36} color="var(--t4)" style={{ margin: '0 auto 12px' }} />
      <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--t1)' }}>Select an RU to view its topology</div>
      <div style={{ fontSize: 13, color: 'var(--t3)', marginTop: 6 }}>Use the RU filters above</div>
    </div>
  );
  return (
    <div className="gld-fade" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {mesh && <MeshPanel isAdmin={currentUser.role === 'ADMIN'} />}
      <SensorListPanel devices={listDevices} />
      <UnitLayoutMap devices={devices} onNodeClick={d => { onSelect(d); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
    </div>
  );
}
