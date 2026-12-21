import { NextResponse, type NextRequest } from 'next/server';
import { getCaller, requestDataClient, requireAuth } from '@/lib/platform/supabase-server';
import { planSchema } from '@/lib/platform/schemas';
import { DEMO_PLANS } from '@/lib/platform/constants';
import { jsonError, needAdmin, parseBody } from '../_lib';
import { cacheWrap, cacheDel, cacheBackend } from '@/lib/cache';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/platform/plans — public catalogue (active plans, ordered), Redis/memory-cached 60s.
 *  Falls back to presets pre-migration. Cache is busted on every plan mutation below. */
export async function GET(req: NextRequest) {
  const includeInactive = req.nextUrl.searchParams.get('all') === '1';
  const load = async () => {
    const admin = requestDataClient(await getCaller(req));
    if (!admin) return { plans: DEMO_PLANS, demo: true };
    let q = admin.from('plans').select('*').order('sort_order').order('created_at');
    if (!includeInactive) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (error) return { plans: DEMO_PLANS, demo: true };
    return { plans: data?.length ? data : DEMO_PLANS, demo: !data?.length };
  };
  if (includeInactive) return NextResponse.json(await load());
  const { value, cached } = await cacheWrap('plans:active:v1', 60, load);
  return NextResponse.json({ ...value, cache: cached ? 'hit' : 'miss', backend: cacheBackend() });
}

/** POST — super-admin only. */
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true });
  if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const body = await parseBody(req);
  const parsed = planSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const { data, error } = await a.admin.from('plans').insert(parsed.data).select('*').single();
  if (error) return jsonError(error.message.includes('duplicate') ? 'Slug already exists' : error.message, 409);
  const { audit } = await import('@/lib/platform/supabase-server');
  await cacheDel('plans:active:v1');
  await audit(a.admin, gate.caller!.userId, 'plan.created', data.id, { slug: data.slug });
  return NextResponse.json({ plan: data }, { status: 201 });
}
