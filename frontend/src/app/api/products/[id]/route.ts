import { NextResponse, type NextRequest } from 'next/server';
import { adminClient, publicServerClient } from '@/lib/platform/supabase-server';
import { jsonError } from '../../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = adminClient() || publicServerClient();
  if (!admin) return jsonError('Database not configured', 503);

  const { id } = await params;
  const { data: product, error } = await admin
    .from('products')
    .select('*, categories(name, slug)')
    .eq('id', id)
    .single();

  if (error || !product) return jsonError('Product not found', 404);

  // Fetch reviews
  const { data: reviews } = await admin
    .from('reviews')
    .select('*')
    .eq('product_id', id)
    .order('created_at', { ascending: false })
    .limit(10);

  const mappedProduct = {
    ...product,
    _id: product.id,
    comparePrice: product.compare_price,
    countInStock: product.count_in_stock,
    isFeatured: product.is_featured,
    numReviews: product.num_reviews,
    createdAt: product.created_at,
    updatedAt: product.updated_at,
    reviews: (reviews || []).map((r: any) => ({
      _id: r.id,
      user: r.user_id,
      product: r.product_id,
      name: r.name,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      createdAt: r.created_at,
    })),
  };

  return NextResponse.json({ success: true, data: mappedProduct });
}