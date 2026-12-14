'use client';

import { useState, type ReactNode } from 'react';
import { Flame } from 'lucide-react';

const field = { width: '100%', background: 'var(--input-bg)', border: '1px solid var(--card-border)', borderRadius: 10, padding: '10px 14px', color: 'var(--t1)', fontSize: 14, outline: 'none' } as const;
const label = { display: 'block', fontSize: 11, color: 'var(--t3)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 600 } as const;

export function LoginScreen({ onLogin, themeToggle, version }: { onLogin: (email: string, password: string) => Promise<string | null>; themeToggle: ReactNode; version?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    setError((await onLogin(email, password)) ?? '');
    setBusy(false);
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'DM Sans', sans-serif", position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'fixed', top: 18, right: 20, zIndex: 20 }}>{themeToggle}</div>
      <div style={{ position: 'fixed', top: -200, right: -200, width: 700, height: 700, borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,85,184,0.12) 0%, transparent 65%)', pointerEvents: 'none' }} />
      <div className="gld-panel" style={{ width: '100%', maxWidth: 380, padding: 36, backdropFilter: 'blur(24px)', zIndex: 10 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ background: '#FFFFFF', borderRadius: 10, padding: '8px 12px', display: 'inline-flex', marginBottom: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/pertamina-patra-niaga.png" alt="Pertamina Patra Niaga" style={{ height: 32, width: 'auto', display: 'block' }} />
          </div>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#00479A,#0055B8)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
            <Flame size={22} color="#FFFFFF" />
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--t1)', letterSpacing: -0.3 }}>GASGUARD</div>
          <div className="gld-mono" style={{ fontSize: 12, color: 'var(--t3)', marginTop: 4 }}>OPERATIONAL CONTROL PORTAL{version ? ` · v${version}` : ''}</div>
        </div>
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && (
            <div style={{ padding: '8px 12px', background: 'rgba(227,36,43,0.08)', border: '1px solid rgba(227,36,43,0.2)', borderRadius: 8, color: '#E3242B', fontSize: 12, textAlign: 'center' }}>{error}</div>
          )}
          <div>
            <label style={label}>Email Address</label>
            <input type="email" placeholder="admin@gld.com" value={email} required onChange={e => setEmail(e.target.value)} style={field} />
          </div>
          <div>
            <label style={label}>Password</label>
            <input type="password" placeholder="••••••••" value={password} required onChange={e => setPassword(e.target.value)} style={field} />
          </div>
          <button type="submit" disabled={busy} className="gld-btn" style={{ width: '100%', padding: 12, fontSize: 14, marginTop: 6 }}>
            {busy ? 'AUTHENTICATING…' : 'ACCESS CONTROL PANEL'}
          </button>
        </form>
        <div className="gld-mono" style={{ marginTop: 24, textAlign: 'center', fontSize: 11, color: 'var(--t4)' }}>RESTRICTED ACCESS — SYSTEM LOGS ACTIVE</div>
      </div>
    </div>
  );
}
