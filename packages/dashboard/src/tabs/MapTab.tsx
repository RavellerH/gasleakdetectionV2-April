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

const DAY_MS = 86400000;
const STEP_MS = 10 * 60000;
const fmtTime = (t: number) => new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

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

  const now = Date.now();
  const min = Math.min(now - 30 * DAY_MS, ...(mapTime !== null ? [mapTime - DAY_MS] : []));
  const value = mapTime ?? now;
  const pos = (t: number) => `${((t - min) / (now - min)) * 100}%`;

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
          <div style={{ flex: 1, position: 'relative', paddingTop: 14 }}>
            {alarms.filter(e => Date.parse(e.timestamp) >= min).map(e => {
              const t = Date.parse(e.timestamp);
              const col = e.type === 'GAS_ALARM' ? '#E3242B' : '#F2A50C';
              return (
                <button key={e.id} title={`${fmtTime(t)} — ${e.message}`} onClick={() => onMapTime(t + 60000)}
                  style={{ position: 'absolute', top: 0, left: pos(t), transform: 'translateX(-50%)', width: 8, height: 12, padding: 0, border: 'none', borderRadius: 2, background: col, cursor: 'pointer' }} />
              );
            })}
            <input type="range" min={min} max={now} step={STEP_MS} value={value} aria-label="Map time"
              onChange={e => { const t = Number(e.target.value); onMapTime(now - t < STEP_MS ? null : t); }}
              style={{ width: '100%', accentColor: mapTime === null ? '#6E9E1F' : '#2E7AE0', cursor: 'pointer' }} />
            <div className="gld-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--t4)' }}>
              <span>{fmtTime(min)}</span><span>now</span>
            </div>
          </div>
          <div className="gld-mono" style={{ flexShrink: 0, minWidth: 190, textAlign: 'right', fontSize: 12, color: mapTime === null ? 'var(--t3)' : '#2E7AE0', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
            {mapTime !== null && <History size={14} />}
            {mapTime === null ? 'Live readings' : fmtTime(mapTime)}
          </div>
        </div>
        {mapTime !== null && (
          <div style={{ marginTop: 8, fontSize: 12, color: 'var(--t3)' }}>
            Showing each sensor&apos;s reading in the hour up to {fmtTime(mapTime)}. Red and amber ticks are alarms; click one to jump to it.
          </div>
        )}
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
