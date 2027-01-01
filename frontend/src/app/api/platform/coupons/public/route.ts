import { NextResponse } from 'next/server';
import { publicServerClient } from '@/lib/platform/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/platform/coupons/public — active, public-safe promo codes (no internal fields). */
export async function GET() {
  const sb = publicServerClient();
  if (!sb) return NextResponse.json({ coupons: [] });
  const { data, error } = await sb.rpc('list_public_coupons');
  if (error) return NextResponse.json({ coupons: [] });
  return NextResponse.json(
    { coupons: data || [] },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
  );
}
