'use client';
import React, { useEffect, useState } from 'react';
import { HeroSlider } from '@/components/storefront/HeroSlider';
import { CategoryNavigation } from '@/components/storefront/CategoryNavigation';
import { ProductGrid } from '@/components/storefront/ProductGrid';
import { FeaturedBanner } from '@/components/storefront/FeaturedBanner';
import { useAuth } from '@/hooks/storefront/useAuth';
import { useCart } from '@/hooks/storefront/useCart';

export default function StorefrontHomePage() {
  const { user, loading: authLoading, initialize } = useAuth();
  const { refreshCart } = useCart();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (user) {
      refreshCart();
    }
  }, [user, refreshCart]);

  if (!mounted || authLoading) {
    return (
      <div className="storefront-loading">
        <div className="loading-spinner" />
      </div>
    );
  }

  return (
    <div className="storefront-home">
      <HeroSlider />
      <CategoryNavigation />
      <FeaturedBanner />
      <ProductGrid title="Featured Products" limit={8} />
      <ProductGrid title="New Arrivals" limit={8} />
    </div>
  );
}