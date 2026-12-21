import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Public payment configuration (never exposes secrets). Tells the checkout UI
 *  which gateways are live and whether the server allows test-mode activation. */
export async function GET() {
  const razorpay = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  const stripe = Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
  const test_mode = !razorpay && !stripe && process.env.ALLOW_TEST_CHECKOUT === 'true';
  return NextResponse.json({ razorpay, stripe, test_mode });
}
