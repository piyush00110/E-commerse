import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { planSchema } from '@/lib/platform/schemas';
import { jsonError, needAdmin, parseBody } from '../../_lib';
import { cacheDel } from '@/lib/cache';
const bustPlansCache = () => cacheDel('plans:active:v1').catch(() => undefined);

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const { id } = await params; const body = await parseBody(req);
  const parsed = planSchema.partial().safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const { data, error } = await a.admin.from('plans').update(parsed.data).eq('id', id).select('*').single();
  if (error) return jsonError(error.message, 409);
  await bustPlansCache();
  await audit(a.admin, gate.caller!.userId, 'plan.updated', id, parsed.data as Record<string, unknown>);
  return NextResponse.json({ plan: data });
}

/** archive (soft) via ?archive=1, hard delete otherwise. POST {action:'duplicate'} clones. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const { id } = await params; const body = await parseBody(req);
  if (body.action === 'duplicate') {
    const { data: src } = await a.admin.from('plans').select('*').eq('id', id).single();
    if (!src) return jsonError('Plan not found', 404);
    const { id: _drop, created_at: _c, updated_at: _u, ...rest } = src;
    const clone = { ...rest, name: `${src.name} (copy)`, slug: `${src.slug}-copy-${Date.now().toString(36)}`, is_active: false };
    const { data, error } = await a.admin.from('plans').insert(clone).select('*').single();
    if (error) return jsonError(error.message, 409);
    await bustPlansCache();
    await audit(a.admin, gate.caller!.userId, 'plan.duplicated', data.id, { from: id });
    return NextResponse.json({ plan: data }, { status: 201 });
  }
  if (body.action === 'archive') {
    const { data, error } = await a.admin.from('plans').update({ is_active: false }).eq('id', id).select('*').single();
    if (error) return jsonError(error.message);
    await bustPlansCache();
    await audit(a.admin, gate.caller!.userId, 'plan.archived', id);
    return NextResponse.json({ plan: data });
  }
  if (body.action === 'reorder' && Array.isArray(body.order)) {
    for (let i = 0; i < body.order.length; i++) await a.admin.from('plans').update({ sort_order: i + 1 }).eq('id', body.order[i]);
    return NextResponse.json({ ok: true });
  }
  return jsonError('Unknown action');
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const { id } = await params;
  // Soft-archive by default: subscriptions may reference this plan.
  if (req.nextUrl.searchParams.get('hard') === '1') {
    const { error } = await a.admin.from('plans').delete().eq('id', id);
    if (error) return jsonError(error.message, 409);
  } else {
    const { error } = await a.admin.from('plans').update({ is_active: false }).eq('id', id);
    if (error) return jsonError(error.message);
  }
  await bustPlansCache();
  await audit(a.admin, gate.caller!.userId, 'plan.deleted', id);
  return NextResponse.json({ ok: true });
}
