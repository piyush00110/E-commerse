'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Store, Package, ShoppingBag, Users,
  Globe, Tag, BarChart2, Settings, Palette, CreditCard,
  LogOut, Moon, Sun, Home, Layers, Shield, UserPlus
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { fetchMe, stopImpersonation, type MePayload } from '@/lib/platform/data';
import { tenantUrl } from '@/lib/platform/constants';

const STORE_ADMIN_NAV = [
  { href: '/dashboard', label: 'Overview', Icon: LayoutDashboard },
  { href: '/dashboard/plan', label: 'My Plan', Icon: CreditCard },
  { href: '/dashboard/builder', label: 'Customize Plan', Icon: Layers },
  { href: '/dashboard/websites', label: 'My Websites', Icon: Globe },
  { href: '/dashboard/store', label: 'Store & Branding', Icon: Store },
  { href: '/dashboard/theme', label: 'Theme & SEO', Icon: Palette },
  { href: '/dashboard/products', label: 'Products', Icon: Package },
  { href: '/dashboard/categories', label: 'Categories', Icon: Tag },
  { href: '/dashboard/orders', label: 'Orders', Icon: ShoppingBag },
  { href: '/dashboard/customers', label: 'Customers', Icon: Users },
  { href: '/dashboard/staff', label: 'Staff / Sub-users', Icon: UserPlus },
  { href: '/dashboard/domains', label: 'Domains', Icon: Globe },
  { href: '/dashboard/coupons', label: 'Coupons', Icon: Tag },
  { href: '/dashboard/analytics', label: 'Analytics', Icon: BarChart2 },
  { href: '/dashboard/billing', label: 'Billing', Icon: CreditCard },
  { href: '/dashboard/settings', label: 'Settings', Icon: Settings },
  { href: '/dashboard/profile', label: 'Profile', Icon: Shield },
];

function isActiveHref(href: string, pathname: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(href + '/');
}

export function StoreAdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [me, setMe] = useState<MePayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMe().then((payload) => { if (!cancelled) setMe(payload); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const signOut = async () => {
    stopImpersonation();
    await supabase.auth.signOut().catch(() => undefined);
    try { localStorage.removeItem('user'); } catch { /* ignore */ }
    showToast('Signed out', 'success');
    window.location.href = '/login';
  };

  const plan: any = me?.subscription?.plan;
  const primaryDomain = me?.domains?.find((d) => d.is_primary) || me?.domains?.[0];
  const slug = primaryDomain?.subdomain_slug || '';
  const storefrontHref = slug ? tenantUrl(slug) : '/';

  return (
    <div className="store-admin-shell">
      <aside className="store-admin-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="brand-icon"><Store size={20} /></span>
            <span className="brand-text">Store Admin</span>
          </div>
          <p className="sidebar-subtitle">
            {me?.user?.name || me?.user?.email || 'Manage your store'}
          </p>
        </div>

        <nav className="sidebar-nav" aria-label="Store Admin navigation">
          {STORE_ADMIN_NAV.map(({ href, label, Icon }) => (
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
          <Link href={storefrontHref} className="nav-item" target="_blank" rel="noopener noreferrer">
            <Home size={20} />
            <span>View My Store</span>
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

      <main className="store-admin-main">
        <header className="store-admin-header">
          <div className="header-left">
            <h1>Store Dashboard</h1>
            <p>Customize your website, add sub-users, manage products & orders</p>
          </div>
          <div className="header-right">
            <div className="plan-indicator">
              <Layers size={16} />
              <span>{plan?.name ? `${plan.name} plan` : 'No plan yet'}</span>
            </div>
          </div>
        </header>
        <div className="store-admin-content">
          {children}
        </div>
      </main>
    </div>
  );
}
