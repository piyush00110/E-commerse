import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const url = () => (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const anon = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
const service = () => process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export function hasSupabase() { return Boolean(url() && anon()); }
export function hasServiceRole() { return Boolean(url() && service()); }

/** Service-role client (server only). Returns null when not configured. Never expose to browser. */
export function adminClient(): SupabaseClient | null {
  if (!hasServiceRole()) return null;
  return createClient(url(), service(), { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Anon server client for public reads (tenant storefront) when service role is absent. */
export function publicServerClient(): SupabaseClient | null {
  if (!hasSupabase()) return null;
  return createClient(url(), anon(), { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Anon-key client that carries a user's access token (RLS applies as that user). */
export function tokenClient(token: string): SupabaseClient | null {
  if (!hasSupabase()) return null;
  return createClient(url(), anon(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

/** Data client for an authenticated request: service role when configured,
 *  otherwise the caller's own token/SSR session so RLS enforces access. */
export function requestDataClient(caller?: { token?: string } | null): SupabaseClient | null {
  const admin = adminClient();
  if (admin) return admin;
  if (!hasSupabase()) return null;
  if (caller?.token) {
    const c = tokenClient(caller.token);
    if (c) return c;
  }
  try { return ssrServerClient(); } catch { return publicServerClient(); }
}

/** SSR client bound to request cookies (platform login sets these). */
export function ssrServerClient() {
  const store = cookies();
  return createServerClient(url() || 'https://placeholder.supabase.co', anon() || 'placeholder-anon-key', {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => { try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* RSC read-only */ } },
    },
  });
}

/**
 * Resolve the caller for an API route.
 * 1) Authorization: Bearer <supabase access token> (existing storefront login / platform client)
 * 2) SSR cookie session (platform login via @supabase/ssr)
 * Returns { userId, email } or null.
 */
export async function getCaller(req?: NextRequest): Promise<{ userId: string; email: string; token?: string } | null> {
  const h = req?.headers ?? headers();
  const auth = h.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (token && token !== anon()) {
    const verifier = publicServerClient();
    if (verifier) {
      const { data } = await verifier.auth.getUser(token);
      if (data?.user) return { userId: data.user.id, email: data.user.email || '', token };
    }
  }
  try {
    const sb = ssrServerClient();
    const { data } = await sb.auth.getUser();
    if (data?.user) return { userId: data.user.id, email: data.user.email || '' };
  } catch { /* no session */ }
  return null;
}

export type Caller = NonNullable<Awaited<ReturnType<typeof getCaller>>>;

export async function callerProfile(caller: Caller): Promise<{ role: string; email: string; name?: string; status?: string } | null> {
  try {
    const db = requestDataClient(caller);
    if (!db) return null;
    const { data, error } = await db.from('users').select('role,email,name,status').eq('id', caller.userId).maybeSingle();
    if (error) return null;
    return data || null;
  } catch { return null; }
}

export function isSuperAdminEmail(email?: string | null): boolean {
  const list = (process.env.SUPER_ADMIN_EMAILS || process.env.NEXT_PUBLIC_ADMIN_EMAILS || '')
    .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return !!email && list.includes(email.toLowerCase());
}

/** Gate for API routes. Returns { caller, profile } or a ready NextResponse error. */
export async function requireAuth(req: NextRequest, opts?: { admin?: boolean }) {
  const caller = await getCaller(req);
  if (!caller) return { error: NextResponse.json({ error: 'Unauthorized — sign in to continue' }, { status: 401 }) };
  const profile = await callerProfile(caller);
  const role = profile?.role || (isSuperAdminEmail(caller.email) ? 'super_admin' : 'user');
  if (opts?.admin && !(role === 'super_admin' || role === 'admin' || isSuperAdminEmail(caller.email))) {
    return { error: NextResponse.json({ error: 'Forbidden — super admin only' }, { status: 403 }) };
  }
  return { caller, profile: profile || { role, email: caller.email }, role };
}

export async function audit(admin: SupabaseClient | null, actorId: string | null, action: string, target?: string | null, meta?: Record<string, unknown>) {
  if (!admin) return;
  try { await admin.from('audit_logs').insert({ actor_id: actorId, action, target, metadata: meta || {} }); } catch { /* best-effort */ }
}

/** Middleware helper: create SSR client bound to a NextRequest/Response pair. */
export function ssrMiddlewareClient(req: NextRequest, res: NextResponse) {
  return createServerClient(url() || 'https://placeholder.supabase.co', anon() || 'placeholder-anon-key', {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) => {
        req.cookies.set(name, value);
        res.cookies.set(name, value, options);
      }),
    },
  });
}
