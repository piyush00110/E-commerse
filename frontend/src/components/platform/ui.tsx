'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, User, CreditCard, Layers, Globe, Store, Hammer, Shield, LogOut, Moon, Sun, Home } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { stopImpersonation } from '@/lib/platform/data';

export function ConfirmModal({ open, title, body, confirmLabel = 'Confirm', danger, onCancel, onConfirm }: {
  open: boolean; title: string; body: React.ReactNode; confirmLabel?: string; danger?: boolean;
  onCancel: () => void; onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div className="pf-modal-bg" role="dialog" aria-modal="true">
      <div className="pf-modal">
        <h3 style={{ marginTop: 0 }}>{title}</h3><div style={{ color: 'var(--text-secondary)' }}>{body}</div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 22 }}>
          <button className="pf-btn" onClick={onCancel}>Cancel</button>
          <button className={`pf-btn ${danger ? 'pf-btn-danger' : 'pf-btn-primary'}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function Skeletons({ rows = 3 }: { rows?: number }) {
  return <div className="pf-grid" aria-busy="true">{Array.from({ length: rows }).map((_, i) => <div key={i} className="pf-skel" style={{ height: i === 0 ? 120 : 64 }} />)}</div>;
}

export function Meter({ label, used, limit, suffix = '' }: { label: string; used: number; limit: number; suffix?: string }) {
  const unlimited = limit < 0;
  const pct = unlimited ? 0 : limit === 0 ? (used > 0 ? 100 : 0) : Math.min(100, Math.round((used / limit) * 100));
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        <span style={{ color: 'var(--text-secondary)' }}>{unlimited ? `${used.toLocaleString()}${suffix} · Unlimited` : `${used.toLocaleString()} / ${limit.toLocaleString()}${suffix}`}</span>
      </div>
      <div className="pf-meter"><div style={{ width: `${unlimited ? 100 : pct}%`, background: pct > 85 ? 'var(--error,#dc2626)' : undefined }} /></div>
    </div>
  );
}

const USER_NAV = [
  { href: '/dashboard', label: 'Overview', Icon: LayoutDashboard },
  { href: '/dashboard/websites', label: 'My 2 Websites', Icon: Globe },
  { href: '/dashboard/profile', label: 'Profile & Billing', Icon: User },
  { href: '/dashboard/plan', label: 'My Plan', Icon: Layers },
  { href: '/dashboard/builder', label: 'Custom Plan Builder', Icon: Hammer },
  { href: '/dashboard/billing', label: 'Payments & Invoices', Icon: CreditCard },
  { href: '/dashboard/domains', label: 'Subdomain & Domain', Icon: Globe },
  { href: '/dashboard/store', label: 'Store Theme & SEO', Icon: Store },
];
const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', Icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', Icon: User },
  { href: '/admin/plans', label: 'Plans, Add-ons & Coupons', Icon: Layers },
  { href: '/admin/domains', label: 'Domains', Icon: Globe },
  { href: '/admin/orders', label: 'Orders & Audit Logs', Icon: CreditCard },
  { href: '/admin/settings', label: 'Site CMS & Settings', Icon: Shield },
];

export function PlatformShell({ admin, title, subtitle, children }: { admin?: boolean; title: string; subtitle?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const nav = admin ? ADMIN_NAV : USER_NAV;
  const signOut = async () => {
    stopImpersonation();
    await supabase.auth.signOut().catch(() => undefined);
    try { localStorage.removeItem('user'); } catch { /* ignore */ }
    showToast('Signed out', 'success');
    window.location.href = '/login';
  };
  return (
    <div className="pf-shell">
      <aside className="pf-side">
        <div style={{ padding: '4px 10px 14px' }}>
          <strong style={{ fontSize: 17 }}>{admin ? '🛡 Super Admin' : '🏪 Your Store'}</strong>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{admin ? 'Boss control panel' : 'Seller workspace'}</div>
        </div>
        {nav.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={pathname === href ? 'pf-active' : undefined}><Icon size={17} />{label}</Link>
        ))}
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Link href="/"><Home size={17} /> Storefront</Link>
          {!admin && <Link href="/pricing"><Layers size={17} /> View plans</Link>}
          {admin && <Link href="/dashboard"><LayoutDashboard size={17} /> My dashboard</Link>}
          <button className="pf-btn" onClick={toggleTheme} style={{ justifyContent: 'flex-start' }}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
          <button className="pf-btn" onClick={signOut} style={{ justifyContent: 'flex-start' }}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>
      <main className="pf-main">
        <h1 style={{ margin: '0 0 4px', fontSize: 26 }}>{title}</h1>
        {subtitle && <p style={{ color: 'var(--text-secondary)', marginTop: 0 }}>{subtitle}</p>}
        {children}
      </main>
    </div>
  );
}

export function StatusBadge({ status }: { status?: string | null }) {
  const s = String(status || 'unknown').toLowerCase();
  const cls = ['active', 'verified', 'paid'].includes(s) ? 'pf-badge-ok' : ['pending', 'trialing', 'past_due'].includes(s) ? 'pf-badge-warn' : ['failed', 'cancelled', 'expired', 'banned', 'refunded'].includes(s) ? 'pf-badge-bad' : '';
  return <span className={`pf-badge ${cls}`}>{s}</span>;
}
