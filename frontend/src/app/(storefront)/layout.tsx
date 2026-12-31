'use client';
import React from 'react';
import { StorefrontNavbar } from '@/components/storefront/StorefrontNavbar';
import { StorefrontFooter } from '@/components/storefront/StorefrontFooter';
import { MiniCart } from '@/components/storefront/MiniCart';
import './storefront.css';

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StorefrontNavbar />
      <main className="storefront-main">{children}</main>
      <StorefrontFooter />
      <MiniCart />
    </>
  );
}