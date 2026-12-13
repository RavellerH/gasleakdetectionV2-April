'use client';

import dynamic from 'next/dynamic';
import { Network, RefreshCw } from 'lucide-react';
import type { Device, SensorTimeline, SystemSettings, User } from '../api';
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
}

export function MapTab({ activeRU, devices, timeline, settings, selected, onSelect, onChanged, readOnly }: MapProps) {
  return (
    <div className="gld-fade" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="gld-panel" style={{ padding: '18px 20px' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)', marginBottom: 4 }}>RU Map — {activeRU}</div>
        <div className="gld-mono" style={{ fontSize: 11, color: 'var(--t3)', marginBottom: 14 }}>Interactive physical positioning</div>
        <DeviceMap devices={devices} ruId={activeRU} ruCenter={RU_CENTERS[activeRU]} sensorTimeline={timeline} selectedDevice={selected} onDeviceSelect={onSelect}
          warningThreshold={settings?.warningThreshold} criticalThreshold={settings?.criticalThreshold} onDeviceUpdate={onChanged} readOnly={readOnly} />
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
