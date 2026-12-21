import { NextResponse, type NextRequest } from 'next/server';
import { publicServerClient, ssrServerClient } from '@/lib/platform/supabase-server';
import { jsonError, parseBody } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/**
 * POST { access_token, refresh_token }
 * Bridges the existing storefront login (supabase-js, localStorage session)
 * into an SSR cookie session so middleware/server layouts can protect
 * /dashboard and /admin. The access token is verified server-side first.
 */
export async function POST(req: NextRequest) {
  const body = await parseBody(req) as { access_token?: string; refresh_token?: string };
  if (!body.access_token) return jsonError('access_token required');
  const verifier = publicServerClient();
  if (!verifier) return jsonError('Server auth not configured', 503);
  const { data, error } = await verifier.auth.getUser(body.access_token);
  if (error || !data?.user) return jsonError('Invalid token', 401);
  const sb = ssrServerClient();
  const { error: setErr } = await sb.auth.setSession({
    access_token: body.access_token, refresh_token: body.refresh_token || '',
  });
  if (setErr) return jsonError(setErr.message, 401);
  return NextResponse.json({ ok: true, user_id: data.user.id });
}
