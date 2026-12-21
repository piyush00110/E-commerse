import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Business Plans — Launch your own online store',
  description: 'Pick a plan, claim your free subdomain, customise your storefront and start selling with Razorpay or Stripe. Custom plans available.',
  openGraph: {
    title: 'Business Plans — Launch your own online store',
    description: 'Pick a plan, claim your free subdomain, customise your storefront and start selling.',
    type: 'website',
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
