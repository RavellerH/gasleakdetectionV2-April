'use client';

import { useState } from 'react';
import {
  AlertTriangle, ChevronLeft, ChevronRight, ClipboardList, Flame, HardDrive, LayoutDashboard,
  LogOut, Map as MapIcon, Moon, Network, Search, Settings, Shield, Sun, TrendingUp,
} from 'lucide-react';
import type { User } from '../api';

export const NAV_GROUPS = [
  {
    label: 'GENERAL',
    items: [
      { icon: MapIcon,         label: 'Map View',    key: 'map' },
      { icon: LayoutDashboard, label: 'Overview',    key: 'overview' },
      { icon: HardDrive,       label: 'Devices',     key: 'devices' },
      { icon: Network,         label: 'Unit Layout', key: 'layout' },
    ],
  },
  {
    label: 'MONITORING',
    items: [
      { icon: AlertTriangle, label: 'Alerts',    key: 'alerts' },
      { icon: ClipboardList, label: 'Events',    key: 'events' },
      { icon: TrendingUp,    label: 'Analytics', key: 'analytics' },
    ],
  },
  {
    label: 'SYSTEM',
    items: [
      { icon: Settings, label: 'Settings', key: 'settings' },
    ],
  },
];

interface Props {
  width: number;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  siteLabel: string;
  tab: string;
  onTab: (key: string) => void;
  search: string;
  onSearch: (s: string) => void;
  alertCount: number;
  user: User;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  readOnly: boolean;
}

function HoverRow({ active, hoverBg, style, onClick, children }: { active?: boolean; hoverBg: string; style: React.CSSProperties; onClick: () => void; children: React.ReactNode }) {
  const [hover, setHover] = useState(false);
  return (
    <div onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ ...style, background: active ? style.background : hover ? hoverBg : 'transparent' }}>
      {children}
    </div>
  );
}

export function Sidebar({ width, collapsed, onToggleCollapsed, siteLabel, tab, onTab, search, onSearch, alertCount, user, onLogout, darkMode, setDarkMode, readOnly }: Props) {
  const themeBtn = (dark: boolean) => {
    const on = darkMode === dark;
    return (
      <button onClick={() => setDarkMode(dark)} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '7px 0', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, background: on ? 'var(--card-bg)' : 'transparent', color: on ? 'var(--t1)' : 'var(--t4)', boxShadow: on ? '0 1px 4px rgba(0,0,0,0.15)' : 'none' }}>
        {dark ? <><Moon size={13} /> Dark</> : <><Sun size={13} /> Light</>}
      </button>
    );
  };

  return (
    <aside style={{ width, height: '100vh', background: 'var(--sidebar-bg)', borderRight: '1px solid var(--card-border)', display: 'flex', flexDirection: 'column', transition: 'width 0.3s ease', zIndex: 50, flexShrink: 0, position: 'fixed', left: 0, top: 0 }}>
      <div style={{ padding: collapsed ? '18px 0' : '18px 16px', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--card-border)', justifyContent: collapsed ? 'center' : 'flex-start' }}>
        <div style={{ width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg,#00479A,#0055B8)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Flame size={16} color="#FFFFFF" />
        </div>
        {!collapsed && (
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', letterSpacing: -0.3 }}>GLD System</div>
            <div className="gld-mono" style={{ fontSize: 9, color: 'var(--green)', letterSpacing: 2 }}>{siteLabel}</div>
          </div>
        )}
      </div>
      {/* Pertamina brand band: logo colour proportions blue / red / green */}
      <div aria-hidden="true" style={{ display: 'flex', height: 3 }}>
        <div style={{ flex: 5, background: 'var(--brand-blue)' }} />
        <div style={{ flex: 2, background: 'var(--brand-red)' }} />
        <div style={{ flex: 3, background: 'var(--brand-green)' }} />
      </div>
      {!collapsed && (
        <div style={{ padding: '10px 14px 2px' }}>
          <div style={{ background: '#FFFFFF', borderRadius: 8, padding: '6px 10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/pertamina-patra-niaga.png" alt="Pertamina Patra Niaga" style={{ height: 26, width: 'auto', display: 'block' }} />
          </div>
        </div>
      )}

      {!collapsed && (
        <div style={{ padding: '12px 12px 4px', position: 'relative' }}>
          <Search size={13} style={{ position: 'absolute', left: 22, top: '50%', transform: 'translateY(-18%)', color: 'var(--t4)' }} />
          <input placeholder="Search…" value={search} onChange={e => onSearch(e.target.value)}
            style={{ width: '100%', background: 'var(--input-bg)', border: '1px solid var(--card-border)', borderRadius: 8, padding: '7px 10px 7px 32px', color: 'var(--t1)', fontSize: 13, outline: 'none' }} />
        </div>
      )}

      <nav style={{ flex: 1, padding: '8px 8px', display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
        {NAV_GROUPS.filter(g => !(readOnly && g.label === 'SYSTEM')).map(group => (
          <div key={group.label} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {!collapsed && <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, color: 'var(--t4)', padding: '0 12px 4px' }}>{group.label}</div>}
            {group.items.filter(i => !(readOnly && i.key === 'settings')).map(({ icon: Icon, label, key }) => {
              const active = tab === key;
              return (
                <HoverRow key={key} active={active} hoverBg="rgba(255,255,255,0.04)" onClick={() => onTab(key)}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: collapsed ? '10px 0' : '9px 12px', justifyContent: collapsed ? 'center' : 'flex-start', borderRadius: 10, cursor: 'pointer', color: active ? '#fff' : 'var(--t3)', background: active ? 'var(--primary)' : 'transparent', boxShadow: active ? '0 4px 10px rgba(0,85,184,0.3)' : 'none', transition: 'all 0.15s' }}>
                  <Icon size={16} strokeWidth={active ? 2.5 : 1.8} />
                  {!collapsed && <span style={{ fontSize: 13, fontWeight: active ? 600 : 400 }}>{label}</span>}
                  {key === 'alerts' && alertCount > 0 && (
                    <span className="gld-mono" style={{ position: collapsed ? 'absolute' : 'relative', top: collapsed ? 6 : 'auto', right: collapsed ? 6 : 'auto', marginLeft: collapsed ? 0 : 'auto', background: active ? 'rgba(255,255,255,0.25)' : '#E3242B', color: '#fff', fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 8 }}>{alertCount}</span>
                  )}
                </HoverRow>
              );
            })}
          </div>
        ))}
      </nav>

      <div style={{ padding: '12px 8px', borderTop: '1px solid var(--card-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: collapsed ? '8px 0' : '8px 12px', justifyContent: collapsed ? 'center' : 'flex-start' }}>
          <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg,#00479A,#0055B8)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Shield size={12} color="var(--green)" />
          </div>
          {!collapsed && (
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name || 'Admin'}</div>
              <div className="gld-mono" style={{ fontSize: 10, color: 'var(--t4)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
            </div>
          )}
        </div>
        <HoverRow hoverBg="rgba(227,36,43,0.07)" onClick={onLogout}
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: collapsed ? '8px 0' : '8px 12px', justifyContent: collapsed ? 'center' : 'flex-start', borderRadius: 9, cursor: 'pointer', color: '#E3242B', marginTop: 2 }}>
          <LogOut size={15} />
          {!collapsed && <span style={{ fontSize: 13, fontWeight: 500 }}>Sign Out</span>}
        </HoverRow>
      </div>

      <div style={{ padding: collapsed ? '0 8px 14px' : '0 12px 14px' }}>
        {collapsed ? (
          <button onClick={() => setDarkMode(!darkMode)} style={{ width: '100%', display: 'flex', justifyContent: 'center', padding: '8px 0', borderRadius: 9, background: 'var(--input-bg)', border: '1px solid var(--card-border)', cursor: 'pointer', color: 'var(--t3)' }}>
            {darkMode ? <Moon size={14} /> : <Sun size={14} />}
          </button>
        ) : (
          <div style={{ display: 'flex', background: 'var(--input-bg)', border: '1px solid var(--card-border)', borderRadius: 10, padding: 3, gap: 2 }}>
            {themeBtn(false)}
            {themeBtn(true)}
          </div>
        )}
      </div>

      <button onClick={onToggleCollapsed}
        style={{ position: 'absolute', right: -12, top: 72, width: 24, height: 24, borderRadius: '50%', background: 'var(--card-bg)', border: '1px solid var(--card-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 60 }}>
        {collapsed ? <ChevronRight size={12} color="var(--t3)" /> : <ChevronLeft size={12} color="var(--t3)" />}
      </button>
    </aside>
  );
}
