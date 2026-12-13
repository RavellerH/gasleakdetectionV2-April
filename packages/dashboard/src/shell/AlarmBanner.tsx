'use client';

import { MapPin } from 'lucide-react';
import type { Alert, Device } from '../api';
import { MiniLocationMap, locationText } from '../components/MiniLocationMap';

export function agoText(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1 || isNaN(m)) return 'baru saja';
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} jam lalu` : `${Math.floor(h / 24)} hari lalu`;
}

interface Props {
  alarm: Alert;
  activeCount: number;
  devices: Device[];
  onShowOnMap: (mac: string, time?: string) => void;
  onAcknowledge?: (id: string) => void;
}

export function AlarmBanner({ alarm, activeCount, devices, onShowOnMap, onAcknowledge }: Props) {
  const d = devices.find(x => x.macAddress === alarm.device);
  const crit = alarm.severity === 'CRITICAL';
  const col = crit ? '#E3242B' : '#F2A50C';
  return (
    <div role="alert" style={{ margin: '14px 24px 0', display: 'flex', alignItems: 'center', gap: 16, padding: '12px 16px', borderRadius: 14, border: `1.5px solid ${col}`, background: crit ? 'rgba(227,36,43,0.10)' : 'rgba(242,165,12,0.10)', flexWrap: 'wrap' }}>
      <MiniLocationMap devices={devices} focusMac={alarm.device} width={170} height={96} />
      <div style={{ flex: 1, minWidth: 240 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="gld-mono" style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: '#fff', background: col, padding: '3px 9px', borderRadius: 6 }}>{crit ? 'ALARM' : 'PERINGATAN'}</span>
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--t1)' }}>{d?.name ?? alarm.device}</span>
          <span className="gld-mono" style={{ fontSize: 12, color: 'var(--t3)' }}>{alarm.device} · {alarm.ru} · {agoText(alarm.time)}</span>
          {activeCount > 1 && <span style={{ fontSize: 11, color: 'var(--t3)' }}>+{activeCount - 1} alarm aktif lain</span>}
        </div>
        <div style={{ fontSize: 13, color: 'var(--t2)', marginTop: 4 }}>{alarm.message}</div>
        <div style={{ fontSize: 13, color: 'var(--t1)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
          <MapPin size={14} color={col} /> {locationText(d)}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => onShowOnMap(alarm.device, alarm.time)} style={{ background: col, color: '#fff', padding: '8px 14px', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={14} /> Lihat lokasi</button>
        {onAcknowledge && (
          <button onClick={() => onAcknowledge(alarm.id)} style={{ background: 'var(--card-bg)', color: 'var(--t1)', padding: '8px 14px', border: '1px solid var(--card-border)', borderRadius: 9, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Acknowledge</button>
        )}
      </div>
    </div>
  );
}
