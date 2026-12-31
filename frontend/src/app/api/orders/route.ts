import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, adminClient, publicServerClient } from '@/lib/platform/supabase-server';
import { jsonError } from '../_lib';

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

export async function POST(req: NextRequest) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const caller = gate.caller!;

  const admin = adminClient() || publicServerClient();
  if (!admin) return jsonError('Database not configured', 503);

  try {
    const body = await req.json();
    const { shippingAddress, paymentMethod } = body;

    // Get user's cart
    const { data: cart } = await admin
      .from('carts')
      .select('*, cart_items(*)')
      .eq('user_id', caller.userId)
      .single();

    if (!cart || !cart.cart_items?.length) {
      return jsonError('Cart is empty', 400);
    }

    const items = cart.cart_items as any[];
    
    // Verify stock
    for (const item of items) {
      const { data: prod } = await admin
        .from('products')
        .select('count_in_stock')
        .eq('id', item.product_id)
        .single();
      if (!prod || prod.count_in_stock < item.quantity) {
        return jsonError(`Insufficient stock for ${item.name}`, 400);
      }
    }

    const subtotal = items.reduce((s: number, i: any) => s + Number(i.price) * i.quantity, 0);
    
    // Handle gift wrap, coupon, wallet from shippingAddress
    const addressExtras = shippingAddress || {};
    const giftWrapPrice = addressExtras.giftWrap ? 4.99 : 0;
    const shippingPrice = subtotal >= 50 ? 0 : 9.99;
    const taxPrice = subtotal * 0.08;
    const beforeWallet = Math.max(0, subtotal + shippingPrice + taxPrice + giftWrapPrice);
    const walletApplied = Math.max(0, Math.min(Number(addressExtras.walletApplied) || 0, beforeWallet));
    const totalPrice = Math.max(0, beforeWallet - walletApplied);

    // Create order
    const { data: order, error: orderError } = await admin
      .from('orders')
      .insert({
        user_id: caller.userId,
        shipping_address: shippingAddress,
        payment_method: paymentMethod,
        tax_price: Math.round(taxPrice * 100) / 100,
        shipping_price: Math.round(shippingPrice * 100) / 100,
        total_price: Math.round(totalPrice * 100) / 100,
        status: 'pending',
      })
      .select('*, order_items(*), users:user_id(name, email)')
      .single();

    if (orderError) return jsonError(orderError.message, 500);

    // Create order items
    const orderItems = items.map((i: any) => ({
      order_id: order.id,
      product_id: i.product_id,
      name: i.name,
      image: i.image,
      price: Number(i.price),
      quantity: i.quantity,
    }));
    const { error: itemsError } = await admin.from('order_items').insert(orderItems);
    if (itemsError) return jsonError(itemsError.message, 500);

    // Decrement stock
    for (const item of items) {
      try {
        await admin.rpc('decrement_stock', { pid: item.product_id, qty: item.quantity });
      } catch { /* optional */ }
    }

    // Clear cart
    await admin.from('cart_items').delete().eq('cart_id', cart.id);

    // Fetch full order
    const { data: fullOrder } = await admin
      .from('orders')
      .select('*, order_items(*), users:user_id(name, email)')
      .eq('id', order.id)
      .single();

    return NextResponse.json({ success: true, data: mapOrder(fullOrder || order) });
  } catch (e: any) {
    return jsonError(e.message, 500);
  }
}

export async function GET(req: NextRequest) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const caller = gate.caller!;

  const admin = adminClient() || publicServerClient();
  if (!admin) return jsonError('Database not configured', 503);

  const { data: orders, error } = await admin
    .from('orders')
    .select('*, order_items(*), users:user_id(name, email)')
    .eq('user_id', caller.userId)
    .order('created_at', { ascending: false });

  if (error) return jsonError(error.message, 500);

  return NextResponse.json({
    success: true,
    data: (orders || []).map(mapOrder),
  });
}