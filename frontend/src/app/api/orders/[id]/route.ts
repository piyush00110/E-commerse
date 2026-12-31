import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, adminClient, publicServerClient } from '@/lib/platform/supabase-server';
import { jsonError } from '../../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function mapOrder(order: any) {
  return {
    _id: order.id,
    user: order.users || order.user_id,
    items: (order.order_items || []).map((i: any) => ({
      _id: i.id,
      product: i.product_id,
      name: i.name,
      image: i.image,
      price: Number(i.price),
      quantity: i.quantity,
    })),
    shippingAddress: order.shipping_address,
    paymentMethod: order.payment_method,
    taxPrice: Number(order.tax_price),
    shippingPrice: Number(order.shipping_price),
    totalPrice: Number(order.total_price),
    isPaid: order.is_paid,
    paidAt: order.paid_at,
    isDelivered: order.is_delivered,
    deliveredAt: order.delivered_at,
    status: order.status,
    createdAt: order.created_at,
    updatedAt: order.updated_at || order.created_at,
  };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const caller = gate.caller!;

  const admin = adminClient() || publicServerClient();
  if (!admin) return jsonError('Database not configured', 503);

  const { id } = await params;
  const { data: order, error } = await admin
    .from('orders')
    .select('*, order_items(*), users:user_id(name, email)')
    .eq('id', id)
    .single();

  if (error || !order) return jsonError('Order not found', 404);

  // Check ownership
  if (order.user_id !== caller.userId) {
    return jsonError('Unauthorized', 403);
  }

  return NextResponse.json({ success: true, data: mapOrder(order) });
}