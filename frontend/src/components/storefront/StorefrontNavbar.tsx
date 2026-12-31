'use client';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Menu, X, Search, ShoppingBag, User, Sun, Moon, Heart, Truck, RotateCcw, Shield, CreditCard } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { useCart } from '@/hooks/storefront/useCart';
import { useAuth } from '@/hooks/storefront/useAuth';

const CATEGORIES = [
  { name: 'Electronics', slug: 'electronics', icon: '📱' },
  { name: 'Fashion', slug: 'fashion', icon: '👗' },
  { name: 'Home & Kitchen', slug: 'home-kitchen', icon: '🏠' },
  { name: 'Books', slug: 'books', icon: '📚' },
  { name: 'Beauty', slug: 'beauty', icon: '💄' },
  { name: 'Sports & Outdoors', slug: 'sports-outdoors', icon: '⚽' },
  { name: 'Toys & Games', slug: 'toys-games', icon: '🧸' },
  { name: 'Grocery', slug: 'grocery', icon: '🛒' },
];

export function StorefrontNavbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const { cart, cartCount, refreshCart } = useCart();
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setShowAccountMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery('');
    }
  };

  const handleLogout = async () => {
    const { supabase } = await import('@/lib/supabase');
    await supabase.auth.signOut();
    localStorage.removeItem('user');
    router.push('/');
    showToast('Signed out successfully', 'success');
  };

  return (
    <>
      <header className={`storefront-navbar ${isScrolled ? 'scrolled' : ''}`}>
        {/* Top Bar */}
        <div className="nav-top-bar">
          <div className="nav-left">
            <div className="nav-delivery">
              <Truck className="nav-icon" size={16} />
              <span>Free delivery on orders above ₹499</span>
            </div>
          </div>
          <div className="nav-center">
            <Link href="/" className="nav-logo" aria-label="Go to homepage">
              <span className="logo-icon">S</span>
              <span className="logo-text">Shop<span className="logo-accent">Smart</span></span>
            </Link>
          </div>
          <div className="nav-right">
            <div className="nav-actions">
              <Link href="/wishlist" className="nav-action-btn" aria-label="Wishlist">
                <Heart size={20} />
                <span className="nav-badge">0</span>
              </Link>
              <Link href="/cart" className="nav-action-btn" aria-label="Cart">
                <ShoppingBag size={20} />
                {cartCount > 0 && <span className="nav-badge">{cartCount}</span>}
              </Link>
              {!authLoading && user ? (
                <div ref={accountRef} className="nav-user-menu">
                  <button
                    className="nav-user-btn"
                    onClick={() => setShowAccountMenu(!showAccountMenu)}
                    aria-expanded={showAccountMenu}
                    aria-haspopup="true"
                  >
                    <User size={20} />
                    <span className="user-name">{user.name?.split(' ')[0] || 'Account'}</span>
                  </button>
                  {showAccountMenu && (
                    <div className="user-dropdown" role="menu">
                      <Link href="/account" className="dropdown-item" role="menuitem">
                        <User size={16} /> My Account
                      </Link>
                      <Link href="/orders" className="dropdown-item" role="menuitem">
                        <RotateCcw size={16} /> My Orders
                      </Link>
                      <Link href="/wishlist" className="dropdown-item" role="menuitem">
                        <Heart size={16} /> Wishlist
                      </Link>
                      <hr className="dropdown-divider" />
                      <button onClick={handleLogout} className="dropdown-item logout" role="menuitem">
                        <RotateCcw size={16} /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link href="/login" className="nav-action-btn" aria-label="Sign in">
                  <User size={20} />
                </Link>
              )}
              <button
                onClick={toggleTheme}
                className="nav-action-btn theme-toggle"
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
              </button>
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="mobile-menu-btn"
                aria-label="Open menu"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className={`nav-search ${searchOpen ? 'open' : ''}`}>
          <div className="search-wrapper">
            <Search className="search-icon" size={20} />
            <input
              type="search"
              placeholder="Search products, brands, categories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchOpen(true)}
              className="search-input"
              autoComplete="off"
            />
            <button type="submit" className="search-submit" aria-label="Search">
              <Search size={20} />
            </button>
          </div>
        </form>

        {/* Category Bar */}
        <nav className="nav-categories" aria-label="Categories">
          <div className="categories-scroll">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat.slug}
                href={`/products?category=${cat.slug}`}
                className={`category-chip ${pathname === '/products' && searchParams.get('category') === cat.slug ? 'active' : ''}`}
              >
                <span className="category-icon">{cat.icon}</span>
                <span>{cat.name}</span>
              </Link>
            ))}
            <Link href="/help" className="category-chip">
              <Shield size={16} />
              <span>Help</span>
            </Link>
          </div>
        </nav>
      </header>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="mobile-menu-overlay" onClick={() => setMobileMenuOpen(false)} />
      )}
      <aside className={`mobile-menu ${mobileMenuOpen ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="Navigation menu">
        <div className="mobile-menu-header">
          <h2>Shop by Category</h2>
          <button onClick={() => setMobileMenuOpen(false)} className="mobile-close-btn" aria-label="Close menu">
            <X size={24} />
          </button>
        </div>
        <nav className="mobile-menu-content">
          {CATEGORIES.map((cat) => (
            <Link key={cat.slug} href={`/products?category=${cat.slug}`} className="mobile-menu-link" onClick={() => setMobileMenuOpen(false)}>
              <span className="category-icon">{cat.icon}</span>
              <span>{cat.name}</span>
            </Link>
          ))}
          <hr className="mobile-divider" />
          <Link href="/help" className="mobile-menu-link" onClick={() => setMobileMenuOpen(false)}>
            <Shield size={20} /> Help Center
          </Link>
          <Link href="/account" className="mobile-menu-link" onClick={() => setMobileMenuOpen(false)}>
            <User size={20} /> My Account
          </Link>
          <Link href="/orders" className="mobile-menu-link" onClick={() => setMobileMenuOpen(false)}>
            <RotateCcw size={20} /> My Orders
          </Link>
          <Link href="/wishlist" className="mobile-menu-link" onClick={() => setMobileMenuOpen(false)}>
            <Heart size={20} /> Wishlist
          </Link>
        </nav>
      </aside>

      {/* Bottom Nav for Mobile */}
      <nav className="bottom-nav" role="navigation" aria-label="Bottom navigation">
        <Link href="/" className={`bottom-nav-item ${pathname === '/' ? 'active' : ''}`}>
          <span className="bottom-nav-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg></span>
          <span>Home</span>
        </Link>
        <Link href="/products" className={`bottom-nav-item ${pathname === '/products' ? 'active' : ''}`}>
          <span className="bottom-nav-icon"><Search size={24} /></span>
          <span>Explore</span>
        </Link>
        <Link href="/cart" className={`bottom-nav-item ${pathname === '/cart' ? 'active' : ''}`}>
          <span className="bottom-nav-icon">
            <ShoppingBag size={24} />
            {cartCount > 0 && <span className="bottom-nav-badge">{cartCount}</span>}
          </span>
          <span>Cart</span>
        </Link>
        <Link href={user ? '/account' : '/login'} className={`bottom-nav-item ${pathname === '/account' ? 'active' : ''}`}>
          <span className="bottom-nav-icon"><User size={24} /></span>
          <span>Profile</span>
        </Link>
      </nav>
    </>
  );
}