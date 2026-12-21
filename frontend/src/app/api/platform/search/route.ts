import { NextResponse, type NextRequest } from 'next/server';
import { publicServerClient } from '@/lib/platform/supabase-server';
import { searchProductsIndex, isMeiliConfigured } from '@/lib/search';
import { jsonError } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/platform/search?q=...&limit=20
 * Target architecture: Meilisearch (`products` index) when MEILI_HOST is set.
 * Fallback: Postgres ILIKE on public.products — identical response shape.
 * Response: { source: 'meilisearch' | 'postgres', results: [...] }
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 20)));
  if (!q) return NextResponse.json({ source: isMeiliConfigured() ? 'meilisearch' : 'postgres', results: [] });

  const hits = await searchProductsIndex(q, limit);
  if (hits) return NextResponse.json({ source: 'meilisearch', results: hits });

  const admin = publicServerClient();
  if (!admin) return jsonError('Search unavailable: configure MEILI_HOST or Supabase env.', 503);
  const { data, error } = await admin.from('products')
    .select('id,name,description,price,images')
    .ilike('name', `%${q}%`)
    .limit(limit);
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ source: 'postgres', results: data || [] });
}
