'use client';

import { useCallback, useEffect, useState } from 'react';
import { createDevice, deleteDevice, fetchUnclaimedDevices, updateDevice, type Device, type SystemSettings, type UnclaimedDevice, type User } from '../api';
import { gasAlertConfidence } from '../gasClass';
import { Modal, PulseDot, RU_CENTERS, batteryColor, statusColor, typeIcon } from '../ui';

interface Props {
  activeRU: string;
  sites: string[];
  devices: Device[];
  selected: Device | null;
  onSelect: (d: Device) => void;
  settings: SystemSettings | null;
  readOnly: boolean;
  currentUser: User;
  onChanged: () => void;
  type: string;
  onType: (t: string) => void;
  onSort: (col: string) => void;
}

type Form = { macAddress: string; name: string; deviceType: string; ruId: string; status: string; area: string; lat: string; lng: string };

const SORTABLE = ['battery', 'rssi', 'health'];
const COLUMNS = [{ l: 'Device', k: 'id' }, { l: 'Type', k: 'type' }, { l: 'Site', k: 'ru' }, { l: 'Area', k: 'area' }, { l: 'Last Gas', k: 'gas' }, { l: 'Battery', k: 'battery' }, { l: 'Signal', k: 'rssi' }, { l: 'Health', k: 'health' }, { l: 'Status', k: 'status' }];
const cell = { padding: '11px 16px' } as const;
const TYPE_PREFIX: Record<string, string> = { SENSOR: 'GLD', CLUSTER: 'CH', GATEWAY: 'GW' };
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`;
};

export function DevicesTab({ activeRU, sites, devices, selected, onSelect, settings, readOnly, currentUser, onChanged, type, onType, onSort }: Props) {
  const [mode, setMode] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Device | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [unclaimed, setUnclaimed] = useState<UnclaimedDevice[]>([]);
  const site = sites.find(s => s !== 'ALL') ?? activeRU;

  const loadUnclaimed = useCallback(() => { fetchUnclaimedDevices().then(setUnclaimed).catch(() => {}); }, []);
  useEffect(() => {
    loadUnclaimed();
    const id = setInterval(loadUnclaimed, 15000);
    return () => clearInterval(id);
  }, [loadUnclaimed]);

  const openCreate = (claim?: UnclaimedDevice) => {
    const ru = activeRU === 'ALL' ? site : activeRU;
    const c = RU_CENTERS[ru] ?? { lat: 0, lng: 0 };
    const type = claim && TYPE_PREFIX[claim.deviceType] ? claim.deviceType : 'SENSOR';
    setForm({ macAddress: claim?.nodeId ?? '', name: claim ? `${ru} ${TYPE_PREFIX[type]} ${claim.nodeId}` : '', deviceType: type, ruId: ru, status: 'ONLINE', area: '', lat: String(c.lat), lng: String(c.lng) });
    setMode('create');
  };
  const openEdit = (d: Device) => {
    setForm({ macAddress: d.macAddress, name: d.name, deviceType: d.type, ruId: d.ruId, status: d.status, area: d.area ?? '', lat: String(d.location.lat), lng: String(d.location.lng) });
    setEditing(d);
    setMode('edit');
  };
  const close = () => { setMode(null); setEditing(null); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!form) return;
    setSaving(true);
    try {
      if (mode === 'create') {
        await createDevice({
          macAddress: form.macAddress || `AUTO-${Date.now()}`, name: form.name, deviceType: form.deviceType, ruId: form.ruId, area: form.area.trim(),
          location: { lat: parseFloat(form.lat) || 0, lng: parseFloat(form.lng) || 0 }, registeredBy: currentUser.id,
        });
      } else if (editing) {
        await updateDevice(editing.id, { name: form.name, deviceType: form.deviceType, ruId: form.ruId, status: form.status, area: form.area.trim() });
      }
      close(); onChanged(); loadUnclaimed();
    } catch (err) { console.error(err); } finally { setSaving(false); }
  };

  const remove = async (d: Device) => {
    if (!confirm(`Delete device "${d.name}" (${d.macAddress})?`)) return;
    try { await deleteDevice(d.id); onChanged(); } catch (err) { console.error(err); }
  };

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => f && { ...f, [k]: e.target.value });
  const rowBg = (d: Device, i: number) => selected?.id === d.id ? 'rgba(46,122,224,0.04)' : i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)';

  return (
    <div className="gld-fade" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="gld-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: 18, padding: '14px 18px' }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--t1)' }}>Device Fleet</div>
          <div className="gld-mono" style={{ fontSize: 11, color: 'var(--t3)' }}>{devices.length} NODES — {activeRU}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {['ALL', 'GATEWAY', 'CLUSTER', 'SENSOR'].map(t => (
            <button key={t} onClick={() => onType(t)} className="gld-mono" style={{ padding: '5px 12px', borderRadius: 20, fontSize: 11, fontWeight: type === t ? 600 : 400, cursor: 'pointer', background: type === t ? 'var(--primary-soft)' : 'var(--input-bg)', border: type === t ? '1px solid var(--primary-border)' : '1px solid var(--card-border)', color: type === t ? 'var(--primary)' : 'var(--t3)' }}>
              {t}
            </button>
          ))}
          {!readOnly && (
            <button onClick={() => openCreate()} className="gld-btn gld-mono" style={{ padding: '5px 14px', borderRadius: 20, fontSize: 11, marginLeft: 8 }}>+ Register</button>
          )}
        </div>
      </div>
      {unclaimed.length > 0 && (
        <div className="gld-panel" style={{ borderRadius: 18, padding: '14px 18px', border: '1px solid var(--warning)' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)' }}>New devices found ({unclaimed.length})</div>
            <div style={{ fontSize: 12, color: 'var(--t3)' }}>
              These devices are sending data but are not registered, so their readings are not stored yet.{!readOnly && ' Click Claim to add one to this site.'}
            </div>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>{['Node ID', 'Type', 'Last seen', 'Seen by', ''].map(h => <th key={h} className="gld-th" style={{ padding: '6px 12px', textAlign: 'left' }}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {unclaimed.map(u => (
                <tr key={u.nodeId} style={{ borderTop: '1px solid var(--divider)' }}>
                  <td className="gld-mono" style={{ padding: '8px 12px', fontSize: 13, fontWeight: 700, color: 'var(--t1)' }}>{u.nodeId}</td>
                  <td className="gld-mono" style={{ padding: '8px 12px', fontSize: 11, color: 'var(--t3)' }}>{u.deviceType}</td>
                  <td style={{ padding: '8px 12px', fontSize: 12, color: 'var(--t2)' }} title={new Date(u.lastSeen).toLocaleString('en-GB')}>{ago(u.lastSeen)}</td>
                  <td style={{ padding: '8px 12px', fontSize: 12, color: 'var(--t3)' }}>{u.source}</td>
                  <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                    {!readOnly && u.deviceType !== 'UNKNOWN' && (
                      <button onClick={() => openCreate(u)} className="gld-btn gld-mono" style={{ padding: '4px 14px', borderRadius: 6, fontSize: 11 }}>Claim</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="gld-panel" style={{ borderRadius: 18, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto', maxHeight: 520, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--sidebar-bg)', zIndex: 10 }}>
              <tr>
                {COLUMNS.map(col => (
                  <th key={col.k} className="gld-th" onClick={() => SORTABLE.includes(col.k) && onSort(col.k)} style={{ padding: '12px 16px', letterSpacing: 1, cursor: 'pointer' }}>
                    {col.l}
                  </th>
                ))}
                {!readOnly && <th className="gld-th" style={{ padding: '12px 16px' }} />}
              </tr>
            </thead>
            <tbody>
              {devices.map((d, i) => {
                const Icon = typeIcon(d.type);
                const isAlert = gasAlertConfidence(d) >= (settings?.warningThreshold ?? 0.70);
                const hCol = d.healthScore >= 80 ? 'var(--green)' : d.healthScore >= 50 ? 'var(--yellow)' : 'var(--red)';
                const hBg = d.healthScore >= 80 ? 'rgba(46,122,224,0.1)' : d.healthScore >= 50 ? 'rgba(245,158,11,0.1)' : 'rgba(227,36,43,0.1)';
                return (
                  <tr key={d.id} onClick={() => onSelect(d)} style={{ background: rowBg(d, i), cursor: 'pointer', borderBottom: '1px solid var(--divider)' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(46,122,224,0.03)')}
                    onMouseLeave={e => (e.currentTarget.style.background = rowBg(d, i))}>
                    <td style={cell}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 9, background: isAlert ? 'rgba(227,36,43,0.1)' : 'rgba(0,85,184,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Icon size={14} color={isAlert ? '#E3242B' : 'var(--green)'} />
                        </div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{d.name}</div>
                          <div className="gld-mono" style={{ fontSize: 10, color: 'var(--t4)' }}>{d.id.slice(-8).toUpperCase()}</div>
                        </div>
                      </div>
                    </td>
                    <td className="gld-mono" style={{ ...cell, fontSize: 11, color: 'var(--t3)', fontWeight: 600 }}>{d.type}</td>
                    <td className="gld-mono" style={{ ...cell, fontSize: 12, color: 'var(--green)', fontWeight: 700 }}>{d.ruId}</td>
                    <td style={{ ...cell, fontSize: 12, color: d.area ? 'var(--t2)' : 'var(--t4)' }}>{d.area || '—'}</td>
                    <td className="gld-mono" style={{ ...cell, fontSize: 11, fontWeight: 600, color: isAlert ? '#E3242B' : 'var(--t3)' }}>{d.type === 'SENSOR' && d.latestGasName ? d.latestGasName : '—'}</td>
                    <td style={cell}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 36, height: 3, background: 'var(--card-border)', borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{ width: `${d.battery.soc}%`, height: '100%', background: batteryColor(d.battery.soc), borderRadius: 2 }} />
                        </div>
                        <span className="gld-mono" style={{ fontSize: 12, fontWeight: 600, color: batteryColor(d.battery.soc) }}>{d.battery.soc}%</span>
                      </div>
                    </td>
                    <td className="gld-mono" style={{ ...cell, fontSize: 12, color: d.network.rssi > -60 ? 'var(--green)' : 'var(--yellow)' }}>{d.network.rssi} dBm</td>
                    <td style={cell}><span className="gld-mono" style={{ fontSize: 11, fontWeight: 700, color: hCol, background: hBg, padding: '2px 8px', borderRadius: 6 }}>{d.healthScore}%</span></td>
                    <td style={cell}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <PulseDot color={statusColor(d.status)} />
                        <span className="gld-mono" style={{ fontSize: 11, fontWeight: 600, color: statusColor(d.status) }}>{d.status}</span>
                      </div>
                    </td>
                    {!readOnly && (
                      <td style={cell}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={e => { e.stopPropagation(); openEdit(d); }} style={{ fontSize: 11, color: '#2E7AE0', background: 'rgba(46,122,224,0.12)', border: '1px solid rgba(46,122,224,0.3)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontWeight: 600 }}>Edit</button>
                          <button onClick={e => { e.stopPropagation(); remove(d); }} style={{ fontSize: 11, color: '#E3242B', background: 'rgba(227,36,43,0.12)', border: '1px solid rgba(227,36,43,0.3)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontWeight: 600 }}>Delete</button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {mode && form && (
        <Modal title={mode === 'create' ? (form.macAddress && unclaimed.some(u => u.nodeId === form.macAddress) ? `Claim ${form.macAddress}` : 'Register Device') : 'Edit Device'} maxWidth={460}>
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {mode === 'create' && (
              <div>
                <label className="gld-label">Node ID (as shown in Node-RED, e.g. 0x1001)</label>
                <input className="gld-input gld-mono" required placeholder="0x1001" pattern="0x[0-9A-Fa-f]{4}" title="0x followed by 4 hex digits, e.g. 0x1001"
                  value={form.macAddress} onChange={e => setForm(f => f && { ...f, macAddress: e.target.value.trim().replace(/^0X/, '0x').replace(/(?<=^0x)[0-9a-f]+$/, h => h.toUpperCase()) })} />
              </div>
            )}
            <div>
              <label className="gld-label">Device Name *</label>
              <input className="gld-input" autoFocus required placeholder="Sensor A1" value={form.name} onChange={set('name')} />
            </div>
            <div>
              <label className="gld-label">Area / Unit</label>
              <input className="gld-input" placeholder="e.g. SRU perimeter" value={form.area} onChange={set('area')} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="gld-label">Device Type</label>
                <select className="gld-input" value={form.deviceType} onChange={set('deviceType')}>
                  {[['SENSOR', 'Sensor (GLD)'], ['CLUSTER', 'Cluster head (CH)'], ['GATEWAY', 'Gateway (GW)']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="gld-label">RU Site</label>
                <select className="gld-input" value={form.ruId} onChange={set('ruId')}>
                  {sites.filter(s => s !== 'ALL').map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            {mode === 'edit' && (
              <div>
                <label className="gld-label">Status</label>
                <select className="gld-input" value={form.status} onChange={set('status')}>
                  {['ONLINE', 'OFFLINE', 'WARNING'].map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
            )}
            {mode === 'create' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="gld-label">Latitude</label>
                  <input className="gld-input" type="number" step="any" placeholder="-7.250" value={form.lat} onChange={set('lat')} />
                </div>
                <div>
                  <label className="gld-label">Longitude</label>
                  <input className="gld-input" type="number" step="any" placeholder="112.750" value={form.lng} onChange={set('lng')} />
                </div>
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button type="button" onClick={close} className="gld-btn-ghost" style={{ flex: 1, padding: 10, fontSize: 13 }}>Cancel</button>
              <button type="submit" disabled={saving} className="gld-btn" style={{ flex: 1, padding: 10, fontSize: 13 }}>
                {saving ? 'Saving…' : mode === 'create' ? 'Register Device' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
