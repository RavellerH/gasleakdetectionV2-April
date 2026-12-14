'use client';

import { useEffect, useState } from 'react';
import { Moon, RefreshCw, Sun } from 'lucide-react';
import { fetchSiteRu, fetchSystemStatus, type Device, type LinkStatus, type SystemStatus } from './api';
import { ConfigProvider, useConfig, type DashboardConfig } from './config';
import { useAuth, useDashboardData } from './useDashboardData';
import { PulseDot } from './ui';
import { LoginScreen } from './shell/LoginScreen';
import { Sidebar } from './shell/Sidebar';
import { Header } from './shell/Header';
import { AlarmBanner } from './shell/AlarmBanner';
import { OverviewTab } from './tabs/OverviewTab';
import { DevicesTab } from './tabs/DevicesTab';
import { MapTab, LayoutTab } from './tabs/MapTab';
import { AlertsTab } from './tabs/AlertsTab';
import { EventsTab } from './tabs/EventsTab';
import { AnalyticsTab } from './tabs/AnalyticsTab';
import { SettingsTab } from './tabs/SettingsTab';

export function Dashboard({ config }: { config: DashboardConfig }) {
  const [site, setSite] = useState<{ ru: string | null; error?: string } | null>(null);
  useEffect(() => {
    if (!config.siteFromServer) return;
    fetchSiteRu().then(ru => setSite({ ru }), () => setSite({ ru: null, error: 'Cannot reach the GLD server. Check that the backend is running.' }));
  }, [config.siteFromServer]);

  if (config.siteFromServer) {
    if (!site) return <SiteMessage text="Connecting to the GLD server…" />;
    if (!site.ru) return <SiteMessage text={site.error ?? 'This server has no refinery unit set. Set RU_ID in the backend configuration and restart it.'} />;
  }
  const effective = config.siteFromServer && site?.ru ? { ...config, ruIds: [site.ru] } : config;
  return (
    <ConfigProvider value={effective}>
      <DashboardApp />
    </ConfigProvider>
  );
}

function SiteMessage({ text }: { text: string }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#08101C', color: '#EEF3FA', fontFamily: "'Geist Mono', monospace", fontSize: 14, padding: 24, textAlign: 'center' }}>
      {text}
    </div>
  );
}

function useTheme() {
  const [darkMode, setDarkMode] = useState(true);
  useEffect(() => {
    try { const t = localStorage.getItem('gld_theme'); if (t === 'light' || t === 'dark') setDarkMode(t === 'dark'); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    try { localStorage.setItem('gld_theme', darkMode ? 'dark' : 'light'); } catch { /* storage unavailable */ }
  }, [darkMode]);
  return [darkMode, setDarkMode] as const;
}

function useSystemStatus(): SystemStatus | null {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  useEffect(() => {
    const load = () => fetchSystemStatus().then(setStatus).catch(() => setStatus(null));
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, []);
  return status;
}

function linkColor(l: LinkStatus | undefined) {
  return !l || !l.enabled ? 'var(--t4)' : l.ok ? 'var(--green)' : '#E3242B';
}

function StatusFooter({ status }: { status: SystemStatus | null }) {
  const live = !!status && (!status.mqtt.enabled || status.mqtt.ok) && (!status.nodeRed.enabled || status.nodeRed.ok);
  const link = (name: string, l: LinkStatus | undefined) => (
    <span title={!l ? '' : !l.enabled ? `${name} not configured` : l.ok ? `${name} connected` : `${name} not connected: ${l.error ?? ''}`}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: linkColor(l), display: 'inline-block' }} />{name}
    </span>
  );
  return (
    <div className="gld-mono" style={{ display: 'flex', alignItems: 'center', gap: 14, paddingTop: 12, borderTop: '1px solid var(--divider)', marginTop: 'auto', fontSize: 11, color: 'var(--t4)' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        {live ? <PulseDot color="var(--green)" /> : <span style={{ width: 8, height: 8, borderRadius: '50%', background: status ? '#f59e0b' : '#E3242B', display: 'inline-block' }} />}
        {!status ? 'Backend not reachable' : live ? 'System live' : 'Live data link down — see Settings'}
      </span>
      {link('MQTT', status?.mqtt)}
      {link('Node-RED', status?.nodeRed)}
      <span style={{ marginLeft: 'auto' }}>GasGuard {status ? `v${status.version}` : ''}</span>
    </div>
  );
}

function DashboardApp() {
  const config = useConfig();
  const { currentUser, isCheckingAuth, signIn, signOut } = useAuth();
  const userRu = currentUser && currentUser.ruId && currentUser.ruId !== 'ALL' ? currentUser.ruId.toUpperCase() : null;
  const sites = userRu ? [userRu] : config.allowAllSites ? ['ALL', ...config.ruIds] : config.ruIds;
  const siteLabel = userRu ?? (config.ruIds.length === 1 ? config.ruIds[0] : 'HQ');
  const [darkMode, setDarkMode] = useTheme();
  const [tab, setTab] = useState('map');
  const [activeRU, setActiveRU] = useState(sites[0]);
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState('');
  const [deviceType, setDeviceType] = useState('ALL');
  const [sortCol, setSortCol] = useState('health');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selected, setSelected] = useState<Device | null>(null);
  const [mapTime, setMapTime] = useState<number | null>(null);
  useEffect(() => { setActiveRU(sites[0]); setSelected(null); }, [userRu]);

  const data = useDashboardData(currentUser, activeRU);
  const system = useSystemStatus();

  const themeToggle = (
    <button onClick={() => setDarkMode(m => !m)}
      title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
      style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 999, padding: '6px 12px', cursor: 'pointer', color: 'var(--t2)', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
      {darkMode ? <Sun size={14} color="#F2A50C" /> : <Moon size={14} color="#0055B8" />}
      {darkMode ? 'Light' : 'Dark'}
    </button>
  );

  if (isCheckingAuth) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <RefreshCw size={24} style={{ color: 'var(--green)', animation: 'spin 1s linear infinite' }} />
    </div>
  );

  if (!currentUser) return <LoginScreen onLogin={signIn} themeToggle={themeToggle} version={system?.version} />;

  const { devices, alerts, settings } = data;
  const siteAlerts = alerts.filter(a => activeRU === 'ALL' || a.ru === activeRU);
  const activeAlarms = siteAlerts.filter(a => a.status === 'ACTIVE');
  const topAlarm = activeAlarms.find(a => a.severity === 'CRITICAL') ?? activeAlarms[0];
  const globalActive = alerts.filter(a => a.status === 'ACTIVE').length;
  const onStatus = config.readOnly ? undefined : data.updateAlertStatus;

  const showOnMap = (mac: string, time?: string) => {
    const d = devices.find(x => x.macAddress === mac);
    if (d) setSelected(d);
    setMapTime(time ? Date.parse(time) + 60000 : null);
    setTab('map');
  };

  const listDevices = devices
    .filter(d => {
      if (deviceType !== 'ALL' && d.type !== deviceType) return false;
      if (!search) return true;
      const s = search.toLowerCase();
      return d.name.toLowerCase().includes(s) || d.id.toLowerCase().includes(s) || d.ruId.toLowerCase().includes(s);
    })
    .sort((a, b) => {
      const v = sortDir === 'asc' ? 1 : -1;
      if (sortCol === 'health')  return (a.healthScore - b.healthScore) * v;
      if (sortCol === 'battery') return (a.battery.soc - b.battery.soc) * v;
      if (sortCol === 'rssi')    return (a.network.rssi - b.network.rssi) * v;
      return 0;
    });

  const sidebarWidth = collapsed ? 64 : 220;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', fontFamily: "'DM Sans', sans-serif", color: 'var(--t2)', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'fixed', top: -150, right: -150, width: 600, height: 600, borderRadius: '50%', background: 'radial-gradient(circle,rgba(0,85,184,0.08) 0%,transparent 65%)', pointerEvents: 'none', zIndex: 0 }} />

      {!data.backendReady && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 999, background: 'linear-gradient(90deg,#00479A,#0055B8)', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center', fontSize: 13, color: '#bae6fd', boxShadow: '0 2px 12px rgba(0,0,0,0.4)' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#2E7AE0', animation: 'pulse 1.2s ease-in-out infinite', flexShrink: 0 }} />
          Connecting to server — please wait while the backend starts up...
        </div>
      )}

      <Sidebar width={sidebarWidth} collapsed={collapsed} onToggleCollapsed={() => setCollapsed(c => !c)} siteLabel={siteLabel}
        tab={tab} onTab={setTab} search={search} onSearch={setSearch} alertCount={globalActive}
        user={currentUser} onLogout={signOut} darkMode={darkMode} setDarkMode={setDarkMode} readOnly={config.readOnly} />

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, zIndex: 10, marginLeft: sidebarWidth, transition: 'margin-left 0.3s ease' }}>
        <Header demo={config.demo} lastUpdated={data.lastUpdated} onRefresh={data.loadDashboard} themeToggle={themeToggle}
          tab={tab} onTab={setTab} sites={sites} activeRU={activeRU} onSite={ru => { setActiveRU(ru); setSelected(null); }} readOnly={config.readOnly} />

        {topAlarm && (
          <AlarmBanner alarm={topAlarm} activeCount={activeAlarms.length} devices={devices} onShowOnMap={showOnMap}
            onAcknowledge={onStatus && (id => onStatus(id, 'ACKNOWLEDGED'))} />
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {tab === 'overview' && (
            <OverviewTab activeRU={activeRU} devices={devices} alerts={siteAlerts} stats={data.stats} timeline={data.timeline}
              settings={settings} onShowOnMap={showOnMap} onTab={setTab} />
          )}
          {tab === 'devices' && (
            <DevicesTab activeRU={activeRU} sites={sites} devices={listDevices} selected={selected} onSelect={setSelected}
              settings={settings} readOnly={config.readOnly} currentUser={currentUser} onChanged={data.loadDevices}
              type={deviceType} onType={setDeviceType}
              onSort={col => { setSortDir(sortCol === col && sortDir === 'asc' ? 'desc' : 'asc'); setSortCol(col); }} />
          )}
          {tab === 'map' && (
            <MapTab activeRU={activeRU} devices={devices} timeline={data.timeline} settings={settings} selected={selected}
              onSelect={setSelected} onChanged={data.loadDevices} readOnly={config.readOnly}
              mapTime={mapTime} onMapTime={setMapTime} />
          )}
          {tab === 'layout' && (
            <LayoutTab activeRU={activeRU} devices={devices} listDevices={listDevices} onSelect={setSelected} mesh={config.mesh} currentUser={currentUser} />
          )}
          {tab === 'alerts' && (
            <AlertsTab alerts={siteAlerts} activeCount={globalActive} devices={devices} onShowOnMap={showOnMap} onStatus={onStatus} />
          )}
          {tab === 'events' && <EventsTab currentUser={currentUser} activeRU={activeRU} readOnly={config.readOnly} />}
          {tab === 'analytics' && (
            <AnalyticsTab activeRU={activeRU} warningThreshold={settings?.warningThreshold ?? 50} criticalThreshold={settings?.criticalThreshold ?? 80} />
          )}
          {tab === 'settings' && !config.readOnly && (
            <SettingsTab site={siteLabel} settings={settings} setSettings={data.setSettings} users={data.users}
              currentUser={currentUser} onChanged={data.loadDashboard} system={system} />
          )}

          <StatusFooter status={system} />
        </div>
      </main>
    </div>
  );
}
