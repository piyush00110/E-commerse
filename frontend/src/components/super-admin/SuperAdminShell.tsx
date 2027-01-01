'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Users, Store, CreditCard, Settings, Shield,
  LogOut, Home, FileText, Key, Globe, Tag, ReceiptText, Crown,
  Lock, RefreshCw, type LucideIcon,
} from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { stopImpersonation } from '@/lib/platform/data';

type NavItem = { href: string; label: string; Icon: LucideIcon };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Command',
    items: [
      { href: '/super-admin', label: 'Overview', Icon: LayoutDashboard },
      { href: '/super-admin/stores', label: 'Stores', Icon: Store },
      { href: '/super-admin/domains', label: 'Domains', Icon: Globe },
      { href: '/super-admin/users', label: 'Users', Icon: Users },
    ],
  },
  {
    label: 'Commerce',
    items: [
      { href: '/super-admin/plans', label: 'Plans & Add-ons', Icon: CreditCard },
      { href: '/super-admin/coupons', label: 'Coupons', Icon: Tag },
      { href: '/super-admin/orders', label: 'Orders', Icon: ReceiptText },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '/super-admin/settings', label: 'Platform Settings', Icon: Settings },
      { href: '/super-admin/reserved-slugs', label: 'Reserved Slugs', Icon: Key },
      { href: '/super-admin/audit-logs', label: 'Audit Logs', Icon: FileText },
    ],
  },
];

function isActiveHref(href: string, pathname: string): boolean {
  if (href === '/super-admin') return pathname === '/super-admin';
  return pathname === href || pathname.startsWith(href + '/');
}

export function SuperAdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { showToast } = useToast();
  const [owner, setOwner] = useState<{ name?: string; email?: string } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const parsed = JSON.parse(raw);
        setOwner({ name: parsed.name, email: parsed.email });
      }
    } catch { /* ignore */ }
  }, []);

  const signOut = async () => {
    stopImpersonation();
    await supabase.auth.signOut().catch(() => undefined);
    try { localStorage.removeItem('user'); } catch { /* ignore */ }
    showToast('Signed out', 'success');
    window.location.href = '/login';
  };

  const activeLabel = NAV_GROUPS.flatMap((g) => g.items)
    .find((i) => isActiveHref(i.href, pathname))?.label || 'Overview';

  return (
    <div className="super-admin-shell sa-console">
      <aside className="super-admin-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="brand-icon sa-brand-icon"><Crown size={20} /></span>
            <span className="brand-text">Owner Console</span>
          </div>
          <p className="sidebar-subtitle">Super Admin · Full Project Control</p>
          <span className="sa-owner-badge"><Lock size={11} /> OWNER ACCESS ONLY</span>
        </div>

        <nav className="sidebar-nav" aria-label="Super Admin navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="sa-nav-group">
              <div className="sa-nav-group-label">{group.label}</div>
              {group.items.map(({ href, label, Icon }) => {
                const active = isActiveHref(href, pathname);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`nav-item ${active ? 'active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link href="/" className="nav-item">
            <Home size={18} />
            <span>View Main Site</span>
          </Link>
          <Link href="/dashboard" className="nav-item">
            <Store size={18} />
            <span>My Store Dashboard</span>
          </Link>
          <div className="divider" />
          <button className="nav-item danger" onClick={signOut}>
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="super-admin-main">
        <header className="super-admin-header sa-topbar">
          <div className="header-left">
            <div className="sa-crumb">
              <Crown size={14} /> Owner Console <span>/</span> <strong>{activeLabel}</strong>
            </div>
            <h1>Super Admin Command Center</h1>
            <p>One panel to control every plan, service, store, user and project setting.</p>
          </div>
          <div className="header-right">
            <div className="sa-owner-chip">
              <Shield size={15} />
              <div>
                <strong>{owner?.name || 'Platform Owner'}</strong>
                <span>{owner?.email || 'Super Admin'}</span>
              </div>
            </div>
            <div className="system-status">
              <span className="status-indicator online" />
              <span>All Systems Operational</span>
            </div>
            <button
              className="sa-refresh-btn"
              onClick={() => window.location.reload()}
              title="Reload panel"
              aria-label="Reload panel"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </header>
        <div className="super-admin-content">
          {children}
        </div>
      </main>
    </div>
  );
}
