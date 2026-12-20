'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { fetchMe, platformJson, type MePayload } from '@/lib/platform/data';
import { Skeletons } from '@/components/platform/ui';
import { supabase } from '@/lib/supabase';

export default function ProfilePage() {
  const { showToast } = useToast();
  const [me, setMe] = useState<MePayload | null>(null);
  const [form, setForm] = useState({ name: '', billing_email: '', avatar: '' });
  const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { fetchMe().then((m) => { setMe(m); setForm({ name: m.user.name || '', billing_email: m.user.email || '', avatar: '' }); }).catch((e) => showToast(e.message, 'error')); }, []); // eslint-disable-line
  if (!me) return <Skeletons rows={1} />;

  const save = async () => {
    setBusy(true);
    try {
      await platformJson('/api/platform/profile', { method: 'PATCH', body: JSON.stringify(form) });
      showToast('Profile updated', 'success');
    } catch (e) { showToast(e instanceof Error ? e.message : 'Update failed', 'error'); } finally { setBusy(false); }
  };
  const changePassword = async () => {
    if (pw.length < 6) return showToast('Password must be at least 6 characters', 'error');
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) showToast(error.message, 'error'); else { showToast('Password updated', 'success'); setPw(''); }
  };
  return (
    <div className="pf-grid pf-grid-2">
      <div className="pf-card" style={{ display: 'grid', gap: 12, height: 'fit-content' }}>
        <h3 style={{ margin: 0 }}>Profile &amp; billing info</h3>
        <div><label className="pf-label">Display name</label><input className="pf-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className="pf-label">Email (account)</label><input className="pf-input" value={me.user.email} disabled /></div>
        <div><label className="pf-label">Billing email</label><input className="pf-input" value={form.billing_email} onChange={(e) => setForm({ ...form, billing_email: e.target.value })} /></div>
        <div><label className="pf-label">Avatar URL</label><input className="pf-input" value={form.avatar} onChange={(e) => setForm({ ...form, avatar: e.target.value })} placeholder="https://…" /></div>
        <button className="pf-btn pf-btn-primary" disabled={busy} onClick={save}>Save changes</button>
      </div>
      <div className="pf-card" style={{ display: 'grid', gap: 12, height: 'fit-content' }}>
        <h3 style={{ margin: 0 }}>Change password</h3>
        <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: 14 }}>Uses Supabase Auth directly — your current session stays signed in.</p>
        <input type="password" className="pf-input" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button className="pf-btn" onClick={changePassword}>Update password</button>
        <div className="pf-badge">Role: {me.user.role}</div>
      </div>
    </div>
  );
}
