import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { jsonError, needAdmin, parseBody } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ROLES = ['admin', 'manager', 'staff'] as const;
const ALLOWED_PERMS = ['products', 'orders', 'customers', 'analytics', 'coupons', 'settings', 'theme'];

function cleanMember(body: Record<string, unknown>) {
  const name = String(body.name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
  const role = ROLES.includes(body.role as (typeof ROLES)[number]) ? (body.role as string) : 'staff';
  const perms = Array.isArray(body.permissions)
    ? body.permissions.map(String).filter((p) => ALLOWED_PERMS.includes(p))
    : [];
  return { name, email, role, permissions: perms };
}

export async function GET(req: NextRequest) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller);
  if ('error' in a) return a.error;
  const { data, error } = await a.admin
    .from('store_staff')
    .select('*')
    .eq('owner_id', gate.caller!.userId)
    .order('invited_at', { ascending: false });
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ staff: data || [] });
}

export async function POST(req: NextRequest) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller);
  if ('error' in a) return a.error;
  const body = await parseBody(req) as Record<string, unknown>;
  const m = cleanMember(body);
  if (m.name.length < 2) return jsonError('Name must be at least 2 characters');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m.email)) return jsonError('Enter a valid email address');
  const { data, error } = await a.admin
    .from('store_staff')
    .insert({ ...m, owner_id: gate.caller!.userId, status: 'invited' })
    .select('*')
    .single();
  if (error) return jsonError(error.message.includes('duplicate') ? 'A team member with this email already exists' : error.message, 409);
  await audit(a.admin, gate.caller!.userId, 'staff.invited', data.id, { email: m.email, role: m.role });
  return NextResponse.json({ member: data }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller);
  if ('error' in a) return a.error;
  const body = await parseBody(req) as Record<string, unknown>;
  const id = String(body.id || '');
  if (!id) return jsonError('id required');
  const { data: existing, error: readError } = await a.admin
    .from('store_staff')
    .select('*')
    .eq('id', id)
    .eq('owner_id', gate.caller!.userId)
    .maybeSingle();
  if (readError) return jsonError(readError.message, 500);
  if (!existing) return jsonError('Team member not found', 404);

  if (body.action === 'resend') {
    const { data, error } = await a.admin
      .from('store_staff')
      .update({ invited_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();
    if (error) return jsonError(error.message, 500);
    await audit(a.admin, gate.caller!.userId, 'staff.invite_resent', id, { email: existing.email });
    return NextResponse.json({ member: data });
  }

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.name !== undefined) {
    const name = String(body.name).trim().slice(0, 120);
    if (name.length < 2) return jsonError('Name must be at least 2 characters');
    patch.name = name;
  }
  if (body.email !== undefined) {
    const email = String(body.email).trim().toLowerCase().slice(0, 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return jsonError('Enter a valid email address');
    patch.email = email;
  }
  if (body.role !== undefined) {
    if (!ROLES.includes(body.role as (typeof ROLES)[number])) return jsonError('Invalid role');
    patch.role = body.role;
  }
  if (body.status !== undefined) {
    if (!['invited', 'active', 'inactive'].includes(String(body.status))) return jsonError('Invalid status');
    patch.status = body.status;
  }
  if (body.permissions !== undefined) {
    patch.permissions = Array.isArray(body.permissions)
      ? body.permissions.map(String).filter((p) => ALLOWED_PERMS.includes(p))
      : [];
  }
  const { data, error } = await a.admin.from('store_staff').update(patch).eq('id', id).select('*').single();
  if (error) return jsonError(error.message.includes('duplicate') ? 'A team member with this email already exists' : error.message, 409);
  await audit(a.admin, gate.caller!.userId, 'staff.updated', id, { role: data.role });
  return NextResponse.json({ member: data });
}

export async function DELETE(req: NextRequest) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller);
  if ('error' in a) return a.error;
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return jsonError('id required');
  const { error } = await a.admin.from('store_staff').delete().eq('id', id).eq('owner_id', gate.caller!.userId);
  if (error) return jsonError(error.message, 500);
  await audit(a.admin, gate.caller!.userId, 'staff.removed', id);
  return NextResponse.json({ ok: true });
}
