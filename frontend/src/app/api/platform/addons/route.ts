import { NextResponse, type NextRequest } from 'next/server';
import { publicServerClient, requireAuth, audit } from '@/lib/platform/supabase-server';
import { addonSchema } from '@/lib/platform/schemas';
import { DEMO_ADDONS } from '@/lib/platform/constants';
import { jsonError, needAdmin, parseBody } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = publicServerClient();
  if (!admin) return NextResponse.json({ addons: DEMO_ADDONS, demo: true });
  const { data, error } = await admin.from('addon_modules').select('*').order('sort_order');
  if (error) return NextResponse.json({ addons: DEMO_ADDONS, demo: true });
  return NextResponse.json({ addons: data?.length ? data : DEMO_ADDONS, demo: !data?.length });
}
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const parsed = addonSchema.safeParse(await parseBody(req));
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const { data, error } = await a.admin.from('addon_modules').insert(parsed.data).select('*').single();
  if (error) return jsonError(error.message, 409);
  await audit(a.admin, gate.caller!.userId, 'addon.created', data.id, { key: data.key });
  return NextResponse.json({ addon: data }, { status: 201 });
}
