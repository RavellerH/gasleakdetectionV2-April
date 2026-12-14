'use client';

import { useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { createUser, deleteUser, updateSettings, type LinkStatus, type SystemSettings, type SystemStatus, type User } from '../api';
import { Modal } from '../ui';

interface Props {
  site: string;
  settings: SystemSettings | null;
  setSettings: (fn: (s: SystemSettings | null) => SystemSettings | null) => void;
  users: User[];
  currentUser: User;
  onChanged: () => void;
  system: SystemStatus | null;
}

const ago = (iso?: string | null) => {
  if (!iso) return 'never';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60 ? `${s} s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
};

function LinkRow({ name, what, link, lastLabel }: { name: string; what: string; link?: LinkStatus; lastLabel: string }) {
  const [text, color] = !link ? ['Unknown', 'var(--t4)'] : !link.enabled ? ['Not configured', 'var(--t4)'] : link.ok ? ['Connected', 'var(--green)'] : ['Not connected', '#E3242B'];
  return (
    <tr style={{ borderBottom: '1px solid var(--divider)' }}>
      <td style={{ padding: '10px' }}><div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{name}</div><div style={{ fontSize: 11, color: 'var(--t4)' }}>{what}</div></td>
      <td style={{ padding: '10px' }}><span className="gld-mono" style={{ fontSize: 11, fontWeight: 700, color }}>{text}</span>{link?.error && <div className="gld-mono" style={{ fontSize: 11, color: 'var(--t4)' }}>{link.error}</div>}</td>
      <td className="gld-mono" style={{ padding: '10px', fontSize: 12, color: 'var(--t3)' }}>{link?.enabled ? `${lastLabel}: ${ago(link.lastAt)}` : '—'}</td>
    </tr>
  );
}

const emptyUser = (ruId: string) => ({ email: '', name: '', password: '', ruId, role: 'ADMIN' });

export function SettingsTab({ site, settings, setSettings, users, currentUser, onChanged, system }: Props) {
  const [saving, setSaving] = useState(false);
  const [newUser, setNewUser] = useState<ReturnType<typeof emptyUser> | null>(null);

  const save = async () => {
    setSaving(true);
    try {
      const u = await updateSettings({ warningThreshold: settings?.warningThreshold, criticalThreshold: settings?.criticalThreshold, refreshInterval: settings?.refreshInterval });
      setSettings(() => u); onChanged();
    } catch (err) { console.error(err); } finally { setSaving(false); }
  };

  const addUser = async (e: React.FormEvent) => {
    e.preventDefault(); if (!newUser) return;
    setSaving(true);
    try { await createUser(newUser, currentUser.id); setNewUser(null); onChanged(); }
    catch (err) { console.error(err); } finally { setSaving(false); }
  };

  const removeUser = async (id: string) => {
    if (!confirm('Delete this user?')) return;
    try { await deleteUser(id); onChanged(); } catch (err) { console.error(err); }
  };

  return (
    <div className="gld-fade" style={{ maxWidth: 780, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="gld-panel" style={{ padding: '24px 26px' }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--t1)', marginBottom: 4 }}>System Configuration</div>
        <div style={{ fontSize: 13, color: 'var(--t3)', marginBottom: 24 }}>Global parameters for sensors and alerting logic.</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t2)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}><AlertTriangle size={14} color="var(--yellow)" /> Gas Alert Thresholds</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              {([
                { label: 'MIDDLE Risk Threshold', key: 'warningThreshold', color: 'var(--yellow)', desc: 'confidence ≥ this → MIDDLE' },
                { label: 'HIGH Risk Threshold',   key: 'criticalThreshold', color: 'var(--red)',   desc: 'confidence ≥ this → HIGH' },
              ] as const).map(({ label, key, color, desc }) => (
                <div key={key} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--card-border)', borderRadius: 12, padding: '14px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 13, color: 'var(--t3)' }}>{label}</span>
                    <span className="gld-mono" style={{ fontSize: 16, fontWeight: 700, color }}>{(settings?.[key] ?? 0).toFixed(2)}</span>
                  </div>
                  <div className="gld-mono" style={{ fontSize: 10, color: 'var(--t4)', marginBottom: 10 }}>{desc}</div>
                  <input type="range" min="0.50" max="0.99" step="0.01" value={settings?.[key] ?? 0}
                    onChange={e => setSettings(s => s ? { ...s, [key]: parseFloat(e.target.value) } : null)}
                    style={{ width: '100%', accentColor: color }} />
                </div>
              ))}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t2)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}><RefreshCw size={14} color="var(--green)" /> Data Refresh Rate</div>
            <select value={settings?.refreshInterval || 10} onChange={e => setSettings(s => s ? { ...s, refreshInterval: parseInt(e.target.value) } : null)}
              style={{ background: 'var(--input-bg)', border: '1px solid var(--card-border)', borderRadius: 10, padding: '9px 14px', color: 'var(--t1)', fontSize: 13, maxWidth: 280 }}>
              <option value={5}>Every 5 seconds (Real-time)</option>
              <option value={10}>Every 10 seconds (Balanced)</option>
              <option value={30}>Every 30 seconds (Power Save)</option>
              <option value={60}>Every 1 minute (Low Data)</option>
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 12, borderTop: '1px solid var(--divider)' }}>
            <button onClick={save} disabled={saving} className="gld-btn" style={{ padding: '10px 22px', fontSize: 14 }}>
              {saving ? 'Saving…' : 'Save Configuration'}
            </button>
          </div>
        </div>
      </div>

      <div className="gld-panel" style={{ padding: '22px 24px' }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--t1)' }}>System Status</div>
        <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 2, marginBottom: 12 }}>
          GasGuard {system ? `v${system.version}` : '(backend not reachable)'} · links to the field network, refreshed every 15 s
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            <LinkRow name="MQTT broker" what="Live readings, alarms and device status" link={system?.mqtt} lastLabel="Last message" />
            <LinkRow name="Node-RED" what="Gateway and cluster-head topology" link={system?.nodeRed} lastLabel="Last update" />
          </tbody>
        </table>
        <div style={{ fontSize: 11, color: 'var(--t4)', marginTop: 10 }}>
          A sensor is marked offline after {system ? Math.round(system.offlineAfterSec / 60) : 15} minutes without a message. A gateway is offline after 30 seconds without a status report, and a cluster head after 16 minutes without being heard by Node-RED.
        </div>
      </div>

      <div className="gld-panel" style={{ padding: '22px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--t1)' }}>User Management</div>
            <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 2 }}>Administrators and RU-specific operators</div>
          </div>
          <button onClick={() => setNewUser(emptyUser(site))} className="gld-btn" style={{ padding: '8px 16px', fontSize: 13 }}>+ Add User</button>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>{['User', 'RU Access', 'Role', 'Created', 'Actions'].map(h => <th key={h} className="gld-th" style={{ padding: '8px 10px', letterSpacing: 1, borderBottom: '1px solid var(--divider)' }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {users.filter(u => u.ruId === site).map(u => (
              <tr key={u.id} style={{ borderBottom: '1px solid var(--divider)' }}>
                <td style={{ padding: '12px 10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'linear-gradient(135deg,#00479A,#0055B8)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#fff' }}>{u.email[0].toUpperCase()}</div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{u.name || 'No Name'}</div>
                      <div className="gld-mono" style={{ fontSize: 11, color: 'var(--t4)' }}>{u.email}</div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: '12px 10px' }}><span className="gld-mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--green)', background: 'rgba(46,122,224,0.1)', padding: '2px 8px', borderRadius: 6 }}>{u.ruId}</span></td>
                <td style={{ padding: '12px 10px', fontSize: 13, color: 'var(--t3)' }}>{u.role}</td>
                <td className="gld-mono" style={{ padding: '12px 10px', fontSize: 12, color: 'var(--t4)' }}>{new Date(u.createdAt).toLocaleDateString('en-CA')}</td>
                <td style={{ padding: '12px 10px' }}>
                  <button onClick={() => removeUser(u.id)} style={{ background: 'transparent', border: 'none', color: 'var(--red)', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {newUser && (
        <Modal title="Add New Administrator" maxWidth={400}>
          <form onSubmit={addUser} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input className="gld-input" placeholder="Email" type="email" value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })} />
            <input className="gld-input" placeholder="Full Name" type="text" value={newUser.name} onChange={e => setNewUser({ ...newUser, name: e.target.value })} />
            <input className="gld-input" required minLength={8} placeholder="Temporary password (8+ characters)" type="password" value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <select className="gld-input" value={site} disabled style={{ color: 'var(--t3)', opacity: 0.7, cursor: 'not-allowed' }}>
                <option value={site}>{site}</option>
              </select>
              <select className="gld-input" value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value })}>
                <option value="ADMIN">ADMIN</option>
                <option value="OPERATOR">OPERATOR</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button type="button" onClick={() => setNewUser(null)} className="gld-btn-ghost" style={{ flex: 1, padding: 10, fontSize: 13 }}>Cancel</button>
              <button type="submit" disabled={saving} className="gld-btn" style={{ flex: 1, padding: 10, fontSize: 13 }}>
                {saving ? 'Creating…' : 'Create User'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
