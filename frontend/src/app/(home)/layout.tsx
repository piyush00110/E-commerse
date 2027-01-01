import type { Metadata } from 'next';
import '../platform.css';
import { SessionBridge } from '@/components/platform/SessionBridge';

export const metadata: Metadata = {
  title: 'Plans & Pricing — Launch your own online store',
  description: 'Pick a plan, claim your free subdomain, customise your storefront and start selling. Main site shows plans only.',
};

export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SessionBridge optional />
      {children}
    </>
  );
}
