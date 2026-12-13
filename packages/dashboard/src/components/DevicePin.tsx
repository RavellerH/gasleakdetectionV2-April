'use client';

import { Wifi, Network, Radio } from 'lucide-react';

interface DevicePinProps {
  type?: string;
  healthScore: number;
  confidence?: number;
  warningThreshold?: number;
  criticalThreshold?: number;
  size?: number;
}

const ANIM = `
  @keyframes gw-ring   { 0% { transform:scale(1); opacity:.7; } 100% { transform:scale(2.2); opacity:0; } }
  @keyframes pulse-ring { 0%,100% { transform:scale(1); opacity:.7; } 50% { transform:scale(1.9); opacity:0; } }
`;

function HealthBar({ pct, w }: { pct: number; w: number }) {
  const bg = pct >= 70 ? 'var(--accent)' : pct >= 40 ? 'var(--warning)' : 'var(--danger)';
  return (
    <div style={{ position:'absolute', bottom:-7, left:'50%', transform:'translateX(-50%)', width:w, height:3, background:'var(--card-border)', borderRadius:2, overflow:'hidden', zIndex:5, boxShadow:'0 0 0 1px var(--sidebar-bg)' }}>
      <div style={{ width:`${pct}%`, height:'100%', background:bg }} />
    </div>
  );
}

export function DevicePin({
  type = 'SENSOR',
  healthScore,
  confidence = 0,
  warningThreshold = 0.70,
  criticalThreshold = 0.80,
  size = 20,
}: DevicePinProps) {
  const t = type.toUpperCase();
  const isCritical = confidence >= criticalThreshold;
  const isWarning  = !isCritical && confidence >= warningThreshold;
  const isAlert    = isCritical || isWarning;
  const status = isCritical ? 'var(--danger)' : isWarning ? 'var(--warning)' : t === 'SENSOR' && healthScore < 40 ? 'var(--t4)' : 'var(--accent)';

  const body = (s: number, radius: number | string, rotate = false) => ({
    width: s, height: s, borderRadius: radius,
    background: isAlert ? status : 'var(--sidebar-bg)',
    border: `2px solid ${status}`,
    boxShadow: `0 0 0 1px rgba(0,0,0,.35), 0 4px 10px rgba(0,0,0,.55), 0 0 12px color-mix(in srgb, ${status} 55%, transparent)`,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    position: 'relative' as const, zIndex: 2,
    transform: rotate ? 'rotate(45deg)' : undefined,
  });
  const iconColor = isAlert ? '#fff' : status;
  const pulse = (radius: number | string, rotate = false) => isAlert && (
    <div style={{ position:'absolute', inset:-3, borderRadius:radius, border:`2px solid ${status}`, animation:'gw-ring 1.6s ease-out infinite', transform: rotate ? 'rotate(45deg)' : undefined, pointerEvents:'none' }} />
  );

  if (t === 'GATEWAY') {
    const s = Math.round(size * 1.7);
    return (
      <div style={{ position:'relative', width:s, height:s, cursor:'pointer' }}>
        <style>{ANIM}</style>
        {pulse(10)}
        <div style={body(s, 10)}>
          <Wifi size={Math.round(s * 0.5)} color={iconColor} strokeWidth={2.4} />
        </div>
        <HealthBar pct={healthScore} w={s * 0.8} />
      </div>
    );
  }

  if (t === 'CLUSTER') {
    const s = Math.round(size * 1.2);
    return (
      <div style={{ position:'relative', width:s, height:s, cursor:'pointer' }}>
        <style>{ANIM}</style>
        {pulse(5, true)}
        <div style={body(s, 5, true)}>
          <div style={{ transform:'rotate(-45deg)', display:'flex' }}>
            <Network size={Math.round(s * 0.55)} color={iconColor} strokeWidth={2.4} />
          </div>
        </div>
        <HealthBar pct={healthScore} w={s * 0.9} />
      </div>
    );
  }

  return (
    <div style={{ position:'relative', width:size, height:size, cursor:'pointer' }}>
      <style>{ANIM}</style>
      {pulse('50%')}
      <div style={body(size, '50%')}>
        <Radio size={Math.round(size * 0.58)} color={iconColor} strokeWidth={2.4} />
      </div>
      <HealthBar pct={healthScore} w={size * 0.9} />
    </div>
  );
}
