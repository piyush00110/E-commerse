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
  const body = await parseBody(req) as Record<string, unknown>;
  const normalized = {
    ...body,
    code: String(body.code || '').trim().toUpperCase(),
    expires_at: body.expires_at ? body.expires_at : null,
    plan_ids: body.plan_ids || [],
    max_redemptions: body.max_redemptions === '' || body.max_redemptions == null ? null : body.max_redemptions,
  };
  const parsed = couponSchema.safeParse(normalized);
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const { data, error } = await a.admin.from('coupons').insert(parsed.data).select('*').single();
  if (error) return jsonError(error.message.includes('duplicate') ? 'Coupon code already exists' : error.message, 409);
  await audit(a.admin, gate.caller!.userId, 'coupon.created', data.id, { code: data.code });
  return NextResponse.json({ coupon: data }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const body = await parseBody(req) as Record<string, unknown>;
  const id = req.nextUrl.searchParams.get('id') || String(body.id || '');
  if (!id) return jsonError('id required');
  const { data: existing } = await a.admin.from('coupons').select('*').eq('id', id).maybeSingle();
  if (!existing) return jsonError('Coupon not found', 404);
  const patchBody: Record<string, unknown> = { ...body };
  delete patchBody.id;
  if (typeof patchBody.code === 'string') patchBody.code = patchBody.code.trim().toUpperCase();
  if (patchBody.expires_at === '') patchBody.expires_at = null;
  if (patchBody.plan_ids == null) patchBody.plan_ids = [];
  if (patchBody.max_redemptions === '') patchBody.max_redemptions = null;
  const merged = {
    code: existing.code, description: existing.description,
    discount_type: existing.discount_type, discount_value: existing.discount_value,
    currency: existing.currency, max_redemptions: existing.max_redemptions,
    expires_at: existing.expires_at, is_active: existing.is_active,
    plan_ids: existing.plan_ids || [],
    ...patchBody,
  };
  const parsed = couponSchema.safeParse(merged);
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const patch = { ...parsed.data, updated_at: new Date().toISOString() } as Record<string, unknown>;
  delete patch.created_at;
  const { data, error } = await a.admin.from('coupons').update(patch).eq('id', id).select('*').single();
  if (error) return jsonError(error.message.includes('duplicate') ? 'Coupon code already exists' : error.message, 409);
  await audit(a.admin, gate.caller!.userId, 'coupon.updated', id, { code: data.code });
  return NextResponse.json({ coupon: data });
}

export async function DELETE(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return jsonError('id required');
  const { error } = await a.admin.from('coupons').delete().eq('id', id);
  if (error) return jsonError(error.message, 409);
  await audit(a.admin, gate.caller!.userId, 'coupon.deleted', id);
  return NextResponse.json({ ok: true });
}
