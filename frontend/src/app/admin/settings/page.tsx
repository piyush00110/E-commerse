'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons } from '@/components/platform/ui';

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState<any>(null);
  useEffect(() => { platformJson<any>('/api/platform/admin?q=settings').then((r) => setForm(r.settings)).catch((e) => showToast(e.message, 'error')); }, []); // eslint-disable-line
  if (!form) return <Skeletons rows={2} />;
  const set = (k: string, v: unknown) => setForm((f: any) => ({ ...f, [k]: v }));
  const save = async () => { try { await platformJson('/api/platform/admin?q=settings', { method: 'PATCH', body: JSON.stringify({ settings: form }) }); showToast('Settings saved', 'success'); } catch (e) { showToast(e instanceof Error ? e.message : 'Save failed', 'error'); } };
  const field = (label: string, key: string, area?: boolean) => (
    <div key={key}><label className="pf-label">{label}</label>{area ? <textarea className="pf-textarea" rows={3} value={form[key] || ''} onChange={(e) => set(key, e.target.value)} /> : <input className="pf-input" value={form[key] || ''} onChange={(e) => set(key, e.target.value)} />}</div>
  );
  return (
    <div className="pf-grid pf-grid-2">
      <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
        <h3 style={{ margin: 0 }}>Landing page CMS</h3>
        {field('Hero title', 'hero_title')}{field('Hero subtitle', 'hero_subtitle', true)}{field('Announcement banner', 'announcement_banner')}{field('Footer text', 'footer_text')}
        {field('SEO title', 'seo_title')}{field('SEO description', 'seo_description', true)}
        <button className="pf-btn pf-btn-primary" onClick={save}>Save CMS settings</button>
      </div>
      <div style={{ display: 'grid', gap: 16, height: 'fit-content' }}>
        <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0 }}>Platform</h3>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><button type="button" className="pf-toggle" data-on={!!form.maintenance_mode} onClick={() => set('maintenance_mode', !form.maintenance_mode)} aria-label="Maintenance mode" /> Maintenance mode <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>(flag stored; gate storefront in middleware when enabled)</span></label>
          {field('Support email', 'support_email')}
          <button className="pf-btn pf-btn-primary" onClick={save}>Save platform settings</button>
        </div>
        <div className="pf-card"><h3 style={{ marginTop: 0 }}>Payment &amp; email keys 🔐</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Gateway keys are <strong>server environment variables only</strong> — never stored in the DB or returned to the browser:</p>
          <ul style={{ fontSize: 14 }}><li><code>RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET</code></li><li><code>STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET / NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code></li><li><code>SUPABASE_SERVICE_ROLE_KEY</code> (server only)</li><li>SMTP: <code>SMTP_HOST/PORT/USER/PASS</code> (see .env.example)</li></ul>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>The settings API strips any <code>*key*/*secret*/*token*</code> fields defensively.</p>
        </div>
      </div>
    </div>
  );
}
