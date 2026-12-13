'use client';

import { AlertTriangle, Clock, MapPin, Shield } from 'lucide-react';
import type { Alert, Device } from '../api';
import { MiniLocationMap, locationText } from '../components/MiniLocationMap';
import { severityColor } from '../ui';

interface Props {
  alerts: Alert[];
  activeCount: number;
  devices: Device[];
  onShowOnMap: (mac: string, time?: string) => void;
  onStatus?: (id: string, status: string) => void;
}

function ago(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 0 || isNaN(m)) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

const actionBtn = { background: 'rgba(0,85,184,0.08)', padding: '5px 12px', border: '1px solid rgba(46,122,224,0.2)', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer' } as const;

export function AlertsTab({ alerts, activeCount, devices, onShowOnMap, onStatus }: Props) {
  return (
    <div className="gld-fade" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ marginBottom: 4 }}>
        <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--t1)' }}>Alarm Console</div>
        <div className="gld-mono" style={{ fontSize: 12, color: 'var(--t3)' }}>Active: {activeCount}</div>
      </div>
      {alerts.map(a => {
        const col = severityColor(a.severity);
        return (
          <div key={a.id} style={{ background: 'var(--card-bg)', border: `1px solid ${col}20`, borderRadius: 14, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: `${col}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={15} color={col} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{a.ru} — {a.device}</span>
                  <span className="gld-mono" style={{ fontSize: 10, color: '#5B9BEF', background: 'rgba(91,155,239,0.1)', padding: '1px 6px', borderRadius: 4 }}>{a.type}</span>
                  <span className="gld-mono" style={{ fontSize: 11, color: 'var(--t4)', display: 'flex', alignItems: 'center', gap: 3 }}><Clock size={10} />{ago(a.time)}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--t3)' }}>{a.message}</div>
                <div style={{ fontSize: 12, color: 'var(--t2)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={12} color={col} /> {locationText(devices.find(d => d.macAddress === a.device))}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexShrink: 0, alignItems: 'center' }}>
              {a.status !== 'RESOLVED' && <MiniLocationMap devices={devices} focusMac={a.device} width={150} height={84} />}
              <button onClick={() => onShowOnMap(a.device, a.time)} style={{ background: 'var(--card-bg)', color: 'var(--t1)', padding: '5px 12px', border: '1px solid var(--card-border)', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}><MapPin size={12} /> Peta</button>
              {onStatus && a.status === 'ACTIVE' && <button onClick={() => onStatus(a.id, 'ACKNOWLEDGED')} style={{ ...actionBtn, color: '#2E7AE0' }}>Acknowledge</button>}
              {a.status === 'RESOLVED' && <span className="gld-mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--green)', padding: '5px 4px' }}>RESOLVED{a.notes ? ` · ${a.notes.replace(/^Resolved by /, '')}` : ''}</span>}
              {onStatus && a.status !== 'RESOLVED' && <button onClick={() => onStatus(a.id, 'RESOLVED')} style={{ ...actionBtn, color: 'var(--green)' }}>Resolve</button>}
            </div>
          </div>
        );
      })}
      {alerts.length === 0 && (
        <div className="gld-panel" style={{ padding: '60px 20px', textAlign: 'center' }}>
          <Shield size={36} color="var(--green)" style={{ margin: '0 auto 12px', opacity: 0.5 }} />
          <div className="gld-mono" style={{ fontSize: 14, color: 'var(--t3)' }}>SYSTEM CLEAR — NO ACTIVE ALERTS</div>
        </div>
      )}
    </div>
  );
}
