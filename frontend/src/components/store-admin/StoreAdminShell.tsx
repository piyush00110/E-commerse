'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, Store, Package, ShoppingBag, Users, 
  Globe, Tag, BarChart2, Settings, Palette, CreditCard, 
  LogOut, Moon, Sun, Home, Plus, Layers, Shield
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { stopImpersonation } from '@/lib/platform/data';

const STORE_ADMIN_NAV = [
  { href: '/dashboard', label: 'Overview', Icon: LayoutDashboard },
  { href: '/dashboard/products', label: 'Products', Icon: Package },
  { href: '/dashboard/categories', label: 'Categories', Icon: Tag },
  { href: '/dashboard/orders', label: 'Orders', Icon: ShoppingBag },
  { href: '/dashboard/customers', label: 'Customers', Icon: Users },
  { href: '/dashboard/staff', label: 'Staff', Icon: Shield },
  { href: '/dashboard/domains', label: 'Domains', Icon: Globe },
  { href: '/dashboard/coupons', label: 'Coupons', Icon: Tag },
  { href: '/dashboard/analytics', label: 'Analytics', Icon: BarChart2 },
  { href: '/dashboard/settings', label: 'Settings', Icon: Settings },
  { href: '/dashboard/theme', label: 'Theme & SEO', Icon: Palette },
];

export function StoreAdminShell({ children }: { children: React.ReactNode }) {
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
    <div className="store-admin-shell">
      <aside className="store-admin-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="brand-icon">🏪</span>
            <span className="brand-text">Store Admin</span>
          </div>
          <p className="sidebar-subtitle">Manage your store</p>
        </div>
        
        <nav className="sidebar-nav" aria-label="Store Admin navigation">
          {STORE_ADMIN_NAV.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className={`nav-item ${pathname === href || pathname.startsWith(href + '/') ? 'active' : ''}`}
              aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}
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
          <Link href="/super-admin" className="nav-item">
            <LayoutDashboard size={20} />
            <span>Super Admin</span>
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
            <p>Manage your e-commerce store</p>
          </div>
          <div className="header-right">
            <div className="plan-indicator">
              <Layers size={16} />
              <span>Professional Plan</span>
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