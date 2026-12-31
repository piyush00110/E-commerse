import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, adminClient } from '@/lib/platform/supabase-server';
import { jsonError } from '../../_lib';
import crypto from 'crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const caller = gate.caller!;

  const admin = adminClient();
  if (!admin) return jsonError('Database not configured', 503);

  try {
    const body = await req.json();
    const { orderId, paymentId, signature } = body;

    if (!orderId || !paymentId || !signature) {
      return jsonError('Missing payment verification data', 400);
    }

    // Verify Razorpay signature
    const secret = process.env.RAZORPAY_KEY_SECRET || '';
    const generatedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (generatedSignature !== signature) {
      return jsonError('Invalid payment signature', 400);
    }

    // Update order as paid
    const { data: order, error } = await admin
      .from('orders')
      .update({
        is_paid: true,
        paid_at: new Date().toISOString(),
        payment_result: { razorpay_payment_id: paymentId, razorpay_signature: signature },
        status: 'processing',
      })
      .eq('id', orderId)
      .eq('user_id', caller.userId)
      .select('*, order_items(*), users:user_id(name, email)')
      .single();

    if (error || !order) {
      return jsonError('Order not found or unauthorized', 404);
    }

    return NextResponse.json({ success: true, message: 'Payment verified' });
  } catch (e: any) {
    return jsonError(e.message, 500);
  }
}