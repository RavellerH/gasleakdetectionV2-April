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

function HealthBadge({ pct }: { pct: number }) {
  if (pct >= 70) return null;
  return (
    <div
      title={`Health ${pct}%`}
      style={{ position:'absolute', top:-3, right:-3, width:9, height:9, borderRadius:'50%', zIndex:6, background: pct >= 40 ? 'var(--warning)' : 'var(--danger)', boxShadow:'0 0 0 2px var(--pin-bg)' }}
    />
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
    background: isAlert ? status : 'var(--pin-bg)',
    border: `2px solid ${status}`,
    boxShadow: `0 0 0 1.5px var(--pin-halo), var(--pin-shadow), 0 0 ${isAlert ? '14px' : 'var(--pin-glow)'} color-mix(in srgb, ${status} 55%, transparent)`,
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
        <HealthBadge pct={healthScore} />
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
        <HealthBadge pct={healthScore} />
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
      <HealthBadge pct={healthScore} />
    </div>
  );
}
