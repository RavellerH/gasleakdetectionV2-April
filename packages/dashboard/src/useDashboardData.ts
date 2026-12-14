'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchDevices, fetchDashboardStats, fetchSettings, fetchUsers, fetchSensorTimeline,
  createEventLog, acknowledgeEvent, login, setAuthToken,
  type Device, type DashboardStats, type SystemSettings, type User, type Alert, type SensorTimeline,
} from './api';
import { useConfig } from './config';

function heardAgo(iso?: string | null): string {
  if (!iso) return 'never';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60 ? `${s} s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
}

export function useAuth() {
  const { ruIds } = useConfig();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('gld_user');
    const storedToken = localStorage.getItem('gld_token');
    if (stored && storedToken) {
      try { setAuthToken(storedToken); setCurrentUser(JSON.parse(stored)); }
      catch { localStorage.removeItem('gld_user'); localStorage.removeItem('gld_token'); }
    }
    setIsCheckingAuth(false);
  }, []);

  const signIn = async (email: string, password: string): Promise<string | null> => {
    try {
      const res = await login(email, password);
      if (!res.user || !res.token) return res.error || 'Invalid email or password';
      const ru = (res.user.ruId || 'ALL').toUpperCase();
      if (ru !== 'ALL' && !ruIds.includes(ru)) return `This account belongs to ${ru}, not this dashboard`;
      setAuthToken(res.token);
      localStorage.setItem('gld_token', res.token);
      localStorage.setItem('gld_user', JSON.stringify(res.user));
      setCurrentUser(res.user);
      return null;
    } catch { return 'Server connection failed'; }
  };

  const signOut = () => {
    setCurrentUser(null); setAuthToken(null);
    localStorage.removeItem('gld_user'); localStorage.removeItem('gld_token');
  };

  return { currentUser, isCheckingAuth, signIn, signOut };
}

export function useDashboardData(currentUser: User | null, activeRU: string) {
  const { pollMs, readOnly } = useConfig();
  const [devices, setDevices] = useState<Device[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [timeline, setTimeline] = useState<SensorTimeline[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [backendReady, setBackendReady] = useState(false);
  const backendReadyRef = useRef(false);
  const prevStatuses = useRef<Record<string, string>>({});

  const loadDashboard = useCallback(async () => {
    try {
      const [s, st, uList] = await Promise.all([
        fetchDashboardStats(),
        fetchSettings(),
        currentUser?.role === 'ADMIN' && !readOnly ? fetchUsers() : Promise.resolve([]),
      ]);
      setStats(s); setSettings(st); setUsers(uList);
      if (s.recentAlerts) setAlerts(s.recentAlerts);
      setLastUpdated(new Date());
      if (!backendReadyRef.current) { backendReadyRef.current = true; setBackendReady(true); }
    } catch (err) {
      console.error('[Dashboard] fetch error:', err);
      if (backendReadyRef.current) { backendReadyRef.current = false; setBackendReady(false); }
    }
  }, [currentUser?.role, readOnly]);

  const loadDevices = useCallback(async () => {
    try {
      const fresh = await fetchDevices(activeRU);
      const prev = prevStatuses.current;
      if (!readOnly && Object.keys(prev).length > 0) {
        fresh.forEach(d => {
          const was = prev[d.id];
          if (was && was !== d.status) {
            const isOffline = d.status === 'OFFLINE';
            createEventLog({
              type: isOffline ? 'DEVICE_OFFLINE' : 'DEVICE_ONLINE',
              severity: isOffline ? 'WARNING' : 'INFO',
              deviceId: d.id,
              ruId: d.ruId,
              message: `${d.name} (${d.ruId}) changed status: ${was} → ${d.status}${isOffline ? ` (last heard ${heardAgo(d.lastSeenAt)})` : ''}`,
              details: JSON.stringify({ macAddress: d.macAddress }),
            }).catch(() => {});
          }
        });
      }
      prevStatuses.current = Object.fromEntries(fresh.map(d => [d.id, d.status]));
      setDevices(fresh);
    } catch { setDevices([]); }
  }, [activeRU, readOnly]);

  const loadTimeline = useCallback(async () => {
    try { setTimeline(await fetchSensorTimeline(activeRU)); } catch { /* non-critical */ }
  }, [activeRU]);

  /* fast probe: retry every 2s until backend responds */
  useEffect(() => {
    if (!currentUser || backendReady) return;
    loadDashboard();
    const id = setInterval(loadDashboard, 2000);
    return () => clearInterval(id);
  }, [currentUser, backendReady, loadDashboard]);

  useEffect(() => {
    if (!currentUser || !backendReady) return;
    loadDevices(); loadTimeline();
    const id = setInterval(() => { loadDashboard(); loadDevices(); loadTimeline(); }, pollMs);
    return () => clearInterval(id);
  }, [currentUser, backendReady, loadDashboard, loadDevices, loadTimeline, pollMs]);

  const updateAlertStatus = async (alertId: string, status: string) => {
    setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status } : a));
    try {
      await acknowledgeEvent(alertId, status === 'RESOLVED' ? 'RESOLVED' : '', currentUser?.id ?? '', currentUser?.email ?? '');
    } catch (err) { console.error(err); }
    loadDashboard();
  };

  return {
    devices, stats, settings, setSettings, users, alerts, timeline, lastUpdated, backendReady,
    loadDashboard, loadDevices, updateAlertStatus,
  };
}

export type DashboardData = ReturnType<typeof useDashboardData>;
