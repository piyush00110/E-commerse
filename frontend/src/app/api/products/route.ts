import { NextResponse, type NextRequest } from 'next/server';
import { adminClient, publicServerClient } from '@/lib/platform/supabase-server';
import { jsonError } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = adminClient() || publicServerClient();
  if (!admin) return jsonError('Database not configured', 503);

  const searchParams = req.nextUrl.searchParams;
  const page = Number(searchParams.get('page') || '1');
  const limit = Math.min(Number(searchParams.get('limit') || '20'), 100);
  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || '-created_at';
  const minPrice = searchParams.get('minPrice');
  const maxPrice = searchParams.get('maxPrice');
  const minStock = searchParams.get('minStock');
  const maxStock = searchParams.get('maxStock');

  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let query = admin.from('products').select('*, categories(name, slug)', { count: 'exact' });

  if (search) {
    const s = search.replace(/[%(),"]/g, ' ').trim().slice(0, 100);
    if (s) query = query.or(`name.ilike.%${s}%,description.ilike.%${s}%,brand.ilike.%${s}%`);
  }

  if (category) {
    const cat = category;
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (UUID_RE.test(cat)) {
      query = query.eq('category_id', cat);
    } else {
      const { data: catRow } = await admin.from('categories').select('id').eq('slug', cat).single();
      if (catRow) query = query.eq('category_id', (catRow as { id: string }).id);
    }
  }

  if (minPrice) query = query.gte('price', Number(minPrice));
  if (maxPrice) query = query.lte('price', Number(maxPrice));
  if (minStock) query = query.gte('count_in_stock', Number(minStock));
  if (maxStock) query = query.lte('count_in_stock', Number(maxStock));

  const sortDir = sort.startsWith('-') ? 'desc' as const : 'asc' as const;
  const rawField = sort.replace(/^-/, '') || 'created_at';
  const sortFieldMap: Record<string, string> = {
    created_at: 'created_at',
    price: 'price',
    rating: 'rating',
    num_reviews: 'num_reviews',
    name: 'name',
    count_in_stock: 'count_in_stock',
  };
  const sortField = sortFieldMap[rawField] || 'created_at';
  query = query.order(sortField, { ascending: sortDir === 'asc' });

  const { data: products, error, count } = await query.range(from, to);
  if (error) return jsonError(error.message, 500);

  return NextResponse.json({
    success: true,
    data: products || [],
    pagination: {
      page,
      limit,
      total: count || 0,
      pages: Math.ceil((count || 0) / Math.max(limit, 1)),
    },
  });
}