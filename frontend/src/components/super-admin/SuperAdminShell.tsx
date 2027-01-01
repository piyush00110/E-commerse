'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, Users, Store, CreditCard, Settings, 
  Shield, LogOut, Moon, Sun, Home, BarChart2, FileText, 
  Key, GitBranch, Zap, Database
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { stopImpersonation } from '@/lib/platform/data';

const SUPER_ADMIN_NAV = [
  { href: '/super-admin', label: 'Overview', Icon: LayoutDashboard },
  { href: '/super-admin/plans', label: 'Plans & Add-ons', Icon: CreditCard },
  { href: '/super-admin/users', label: 'Users', Icon: Users },
  { href: '/super-admin/stores', label: 'Stores', Icon: Store },
  { href: '/super-admin/settings', label: 'Platform Settings', Icon: Settings },
  { href: '/super-admin/reserved-slugs', label: 'Reserved Slugs', Icon: Key },
  { href: '/super-admin/audit-logs', label: 'Audit Logs', Icon: FileText },
];

function isActiveHref(href: string, pathname: string): boolean {
  if (href === '/super-admin') return pathname === '/super-admin';
  return pathname === href || pathname.startsWith(href + '/');
}

export function SuperAdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const signOut = async () => {
    stopImpersonation();
    await supabase.auth.signOut().catch(() => undefined);
    try { localStorage.removeItem('user'); } catch { /* ignore */ }
    showToast('Signed out', 'success');
    window.location.href = '/login';
  };

  return (
    <div className="super-admin-shell">
      <aside className="super-admin-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="brand-icon"><Shield size={20} /></span>
            <span className="brand-text">Super Admin</span>
          </div>
          <p className="sidebar-subtitle">Platform Control Panel</p>
        </div>
        
        <nav className="sidebar-nav" aria-label="Super Admin navigation">
          {SUPER_ADMIN_NAV.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className={`nav-item ${isActiveHref(href, pathname) ? 'active' : ''}`}
              aria-current={isActiveHref(href, pathname) ? 'page' : undefined}
            >
              <Icon size={20} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link href="/" className="nav-item">
            <Home size={20} />
            <span>View Storefront</span>
          </Link>
          <Link href="/dashboard" className="nav-item">
            <LayoutDashboard size={20} />
            <span>My Dashboard</span>
          </Link>
          <div className="divider" />
          <button className="nav-item theme-toggle" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
          <button className="nav-item danger" onClick={signOut}>
            <LogOut size={20} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="super-admin-main">
        <header className="super-admin-header">
          <div className="header-left">
            <h1>Super Admin Panel</h1>
            <p>Platform administration & management</p>
          </div>
          <div className="header-right">
            <div className="system-status">
              <span className="status-indicator online" />
              <span>System Operational</span>
            </div>
          </div>
        </header>
        <div className="super-admin-content">
          {children}
        </div>
      </main>
    </div>
  );
}
