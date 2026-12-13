'use client';

import type { ReactNode } from 'react';
import { Download, Filter, MoreHorizontal, RotateCcw } from 'lucide-react';
import { LiveClock } from '../ui';
import { NAV_GROUPS } from './Sidebar';

const TAB_KEYS = ['overview', 'devices', 'map', 'alerts', 'events', 'analytics', 'settings'];
const TABS = NAV_GROUPS.flatMap(g => g.items).filter(n => TAB_KEYS.includes(n.key));

interface Props {
  demo: boolean;
  lastUpdated: Date | null;
  onRefresh: () => void;
  themeToggle: ReactNode;
  tab: string;
  onTab: (key: string) => void;
  sites: string[];
  activeRU: string;
  onSite: (ru: string) => void;
  readOnly: boolean;
}

export function Header({ demo, lastUpdated, onRefresh, themeToggle, tab, onTab, sites, activeRU, onSite, readOnly }: Props) {
  const minutes = lastUpdated ? Math.floor((Date.now() - lastUpdated.getTime()) / 60000) : null;
  const bar = { borderBottom: '1px solid var(--card-border)', background: 'var(--header-bg)' } as const;
  const iconBtn = { background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', color: 'var(--t3)', display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 } as const;

  return (
    <>
      <header style={{ ...bar, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 24px', backdropFilter: 'blur(16px)' }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--t1)', letterSpacing: -0.5, display: 'flex', alignItems: 'center', gap: 10 }}>
          Dashboard
          {demo && (
            <span className="gld-mono" style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.5, color: '#F5A524', background: 'rgba(245,165,36,0.12)', border: '1px solid rgba(245,165,36,0.4)', padding: '3px 10px', borderRadius: 20 }}>
              DEMO — DATA SIMULASI
            </span>
          )}
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {minutes !== null && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--t3)' }}>
              <span>Updated<br /><span className="gld-mono">{minutes === 0 ? 'just now' : `${minutes}m ago`}</span></span>
              <button onClick={onRefresh} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--t3)', display: 'flex' }}>
                <RotateCcw size={14} />
              </button>
            </div>
          )}
          {themeToggle}
          <button onClick={() => onTab('events')} title="Event Log & Export" style={iconBtn}>
            <Download size={14} /> Export
          </button>
          <button style={iconBtn}><MoreHorizontal size={14} /></button>
        </div>
      </header>

      <div style={{ ...bar, display: 'flex', alignItems: 'center', padding: '0 24px', backdropFilter: 'blur(16px)' }}>
        {TABS.filter(t => !(readOnly && t.key === 'settings')).map(({ label, key }) => (
          <button key={key} onClick={() => onTab(key)}
            style={{ padding: '12px 16px', fontSize: 13, fontWeight: tab === key ? 600 : 400, color: tab === key ? 'var(--primary)' : 'var(--t3)', background: 'transparent', border: 'none', cursor: 'pointer', borderBottom: tab === key ? '2px solid var(--primary)' : '2px solid transparent', marginBottom: -1, transition: 'all 0.15s', whiteSpace: 'nowrap' }}>
            {label}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <LiveClock />
      </div>

      <div style={{ ...bar, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 24px', backdropFilter: 'blur(12px)' }}>
        <button style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px', background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 8, cursor: 'pointer', color: 'var(--t2)', fontSize: 12, fontWeight: 500 }}>
          <Filter size={12} /> Filters
        </button>
        {sites.map(ru => {
          const active = ru === activeRU;
          return (
            <span key={ru} onClick={sites.length > 1 ? () => onSite(ru) : undefined} className="gld-mono"
              style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: sites.length > 1 ? 'pointer' : 'default', background: active ? 'rgba(0,85,184,0.12)' : 'transparent', border: active ? '1px solid rgba(0,85,184,0.3)' : '1px solid var(--card-border)', color: active ? 'var(--green)' : 'var(--t3)' }}>
              {sites.length > 1 ? ru : `Site: ${ru}`}
            </span>
          );
        })}
      </div>
    </>
  );
}
