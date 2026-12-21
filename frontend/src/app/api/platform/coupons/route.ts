import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { couponSchema } from '@/lib/platform/schemas';
import { jsonError, needAdmin, parseBody } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const { data } = await a.admin.from('coupons').select('*').order('created_at', { ascending: false });
  return NextResponse.json({ coupons: data || [] });
}
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const parsed = couponSchema.safeParse(await parseBody(req));
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const { data, error } = await a.admin.from('coupons').insert(parsed.data).select('*').single();
  if (error) return jsonError(error.message.includes('duplicate') ? 'Coupon code already exists' : error.message, 409);
  await audit(a.admin, gate.caller!.userId, 'coupon.created', data.id, { code: data.code });
  return NextResponse.json({ coupon: data }, { status: 201 });
}
export async function PATCH(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const body = await parseBody(req) as { id?: string; is_active?: boolean };
  if (!body.id) return jsonError('id required');
  const { data, error } = await a.admin.from('coupons').update({ is_active: !!body.is_active }).eq('id', body.id).select('*').single();
  if (error) return jsonError(error.message);
  return NextResponse.json({ coupon: data });
}
