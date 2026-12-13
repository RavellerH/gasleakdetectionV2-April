'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Activity, Network, Radio, Wifi } from 'lucide-react';

export const RU_CENTERS: Record<string, { lat: number; lng: number }> = {
  RU2: { lat: 1.6785, lng: 101.4725 },  // Dumai, Riau
  RU3: { lat: -2.9782, lng: 104.7994 }, // Plaju, Palembang
  RU4: { lat: -7.7026, lng: 108.9972 }, // Cilacap, Central Java (site centroid)
  RU5: { lat: -1.2627, lng: 116.8162 }, // Balikpapan, East Kalimantan
  RU6: { lat: -6.3717, lng: 108.3881 }, // Balongan, Indramayu
  RU7: { lat: -1.3157, lng: 131.0332 }, // Kasim, Sorong
};

export const RU_COLORS: Record<string, string> = { RU2: '#38bdf8', RU3: '#34d399', RU4: '#f59e0b', RU5: '#3b82f6', RU6: '#fb7185', RU7: '#22d3ee' };

export function statusColor(s: string) {
  return s === 'ONLINE' ? '#2E7AE0' : s === 'OFFLINE' ? '#E3242B' : '#f59e0b';
}
export function batteryColor(b: number | null) {
  return b === null ? '#3d5249' : b >= 60 ? '#2E7AE0' : b >= 30 ? '#f59e0b' : '#E3242B';
}
export function severityColor(s: string) {
  return s === 'CRITICAL' ? '#E3242B' : s === 'WARNING' ? '#f59e0b' : '#2E7AE0';
}
export function heatmapColor(conf: number | null, warning: number, critical: number): string {
  if (conf === null) return 'rgba(0,85,184,0.04)';
  if (conf >= critical) return 'rgba(227,36,43,0.75)';
  if (conf >= warning) return 'rgba(245,158,11,0.65)';
  const r = Math.min(conf / Math.max(warning, 0.01), 1);
  return `rgba(0,85,184,${0.08 + r * 0.50})`;
}
export function typeIcon(t: string) {
  switch (t.toUpperCase()) {
    case 'GATEWAY': return Wifi;
    case 'CLUSTER': return Network;
    case 'SENSOR':  return Radio;
    default:        return Activity;
  }
}

export function LiveClock() {
  const [t, setT] = useState('—:—:—');
  useEffect(() => {
    const upd = () => setT(new Date().toLocaleTimeString('en-GB'));
    upd();
    const id = setInterval(upd, 1000);
    return () => clearInterval(id);
  }, []);
  return <span suppressHydrationWarning className="gld-mono" style={{ fontSize: 12, color: 'var(--t3)' }}>{t} WIB</span>;
}

export function AnimNum({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [d, setD] = useState(0);
  useEffect(() => {
    let s = 0; const step = Math.max(1, Math.floor(value / 30));
    const id = setInterval(() => { s += step; if (s >= value) { setD(value); clearInterval(id); } else setD(s); }, 20);
    return () => clearInterval(id);
  }, [value]);
  return <>{d}{suffix}</>;
}

export function PulseDot({ color = '#2E7AE0' }: { color?: string }) {
  return (
    <span style={{ position: 'relative', display: 'inline-block', width: 7, height: 7 }}>
      <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: color, animation: 'pulse-ring 2s cubic-bezier(0.4,0,0.6,1) infinite', opacity: 0.35 }} />
      <span style={{ position: 'absolute', inset: 1, borderRadius: '50%', background: color }} />
    </span>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)', marginBottom: 14 }}>{children}</div>;
}

export function Modal({ title, maxWidth, children }: { title: string; maxWidth: number; children: ReactNode }) {
  return (
    <div className="gld-backdrop">
      <div className="gld-modal" style={{ maxWidth }}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}
