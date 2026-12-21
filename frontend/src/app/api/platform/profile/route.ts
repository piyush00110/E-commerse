import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { jsonError, needAdmin, parseBody } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';
const schema = z.object({
  name: z.string().min(1).max(120).optional(),
  billing_email: z.string().email().optional(),
  avatar: z.string().url().or(z.literal('')).optional(),
});

/** PATCH profile/billing info. Password changes go through Supabase Auth directly (client updateUser). */
export async function PATCH(req: NextRequest) {
  const gate = await requireAuth(req); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const parsed = schema.safeParse(await parseBody(req));
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const { data, error } = await a.admin.from('users').update(parsed.data).eq('id', gate.caller!.userId)
    .select('id,name,email,role,status,avatar,billing_email').single();
  if (error) return jsonError(error.message);
  await audit(a.admin, gate.caller!.userId, 'profile.updated', gate.caller!.userId);
  return NextResponse.json({ user: data });
}
