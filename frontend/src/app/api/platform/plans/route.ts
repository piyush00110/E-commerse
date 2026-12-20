import { NextResponse, type NextRequest } from 'next/server';
import { adminClient, requireAuth } from '@/lib/platform/supabase-server';
import { planSchema } from '@/lib/platform/schemas';
import { DEMO_PLANS } from '@/lib/platform/constants';
import { jsonError, needAdmin, parseBody } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/platform/plans — public catalogue (active plans, ordered). Falls back to presets pre-migration. */
export async function GET(req: NextRequest) {
  const admin = adminClient();
  const includeInactive = req.nextUrl.searchParams.get('all') === '1';
  if (!admin) return NextResponse.json({ plans: DEMO_PLANS, demo: true });
  let q = admin.from('plans').select('*').order('sort_order').order('created_at');
  if (!includeInactive) q = q.eq('is_active', true);
  const { data, error } = await q;
  if (error) return NextResponse.json({ plans: DEMO_PLANS, demo: true });
  return NextResponse.json({ plans: data?.length ? data : DEMO_PLANS, demo: !data?.length });
}

/** POST — super-admin only. */
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true });
  if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(); if ('error' in a) return a.error;
  const body = await parseBody(req);
  const parsed = planSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const { data, error } = await a.admin.from('plans').insert(parsed.data).select('*').single();
  if (error) return jsonError(error.message.includes('duplicate') ? 'Slug already exists' : error.message, 409);
  const { audit } = await import('@/lib/platform/supabase-server');
  await audit(a.admin, gate.caller!.userId, 'plan.created', data.id, { slug: data.slug });
  return NextResponse.json({ plan: data }, { status: 201 });
}
