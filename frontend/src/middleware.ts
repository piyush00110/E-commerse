import { NextResponse, type NextRequest } from 'next/server';

/**
 * Multi-tenant host routing + route protection.
 *
 * - <slug>.<ROOT_DOMAIN>            -> rewrite to /store/<slug><path>
 * - <slug>.localhost:<port>         -> rewrite to /store/<slug><path>  (local dev)
 * - verified custom domain          -> rewrite to /store/<slug><path>  (looked up in
 *                                      `domains` via PostgREST when env is configured;
 *                                      falls through to apex handling otherwise)
 * - www.<ROOT_DOMAIN>               -> redirect to apex
 * - /admin, /dashboard              -> require a Supabase SSR auth cookie, else
 *                                      redirect to /login?redirect=<path>.
 *                                      Role checks (super_admin vs user) are
 *                                      enforced again server-side in layouts/APIs —
 *                                      middleware only proves a session exists.
 *
 * Reserved subdomains (admin, api, www, app, mail, ...) never rewrite to a tenant.
 */
const RESERVED = new Set([
  'admin', 'api', 'www', 'app', 'mail', 'login', 'register', 'signup', 'dashboard',
  'support', 'help', 'billing', 'checkout', 'cart', 'orders', 'products', 'seller',
  'manage', 'shipping', 'delivery', 'static', 'assets', 'public', 'cdn', 'auth',
  'oauth', 'webhook', 'webhooks', 'superadmin', 'super-admin', 'root', 'system',
  'platform', 'shop', 'store', 'test', 'demo', 'settings', 'account', 'pricing',
]);

function rootDomain(): string {
  return (process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'yourdomain.com').toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
}

async function resolveCustomDomain(host: string): Promise<string | null> {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
  if (!base || !key) return null;
  try {
    const res = await fetch(
      `${base}/rest/v1/domains?custom_domain=eq.${encodeURIComponent(host)}&verification_status=eq.verified&select=subdomain_slug&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: 'no-store' },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { subdomain_slug?: string }[];
    return rows[0]?.subdomain_slug || null;
  } catch { return null; }
}

function hasSessionCookie(req: NextRequest): boolean {
  return req.cookies.getAll().some((c) => /^sb-.*-auth-token$/.test(c.name) && c.value.length > 10);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const host = (req.headers.get('host') || '').toLowerCase();
  const hostname = host.split(':')[0];
  const root = rootDomain();

  ///www -> apex
  if (hostname === `www.${root}`) {
    const url = req.nextUrl.clone();
    url.hostname = root;
    return NextResponse.redirect(url, 308);
  }

  // Tenant subdomain: <slug>.<root> or <slug>.localhost
  let slug: string | null = null;
  if (hostname !== root && hostname.endsWith(`.${root}`)) slug = hostname.slice(0, -(root.length + 1));
  else if (hostname.endsWith('.localhost') && hostname !== 'localhost') slug = hostname.slice(0, -'.localhost'.length);

  if (slug && slug.includes('.')) slug = slug.split('.')[0]; // www.shop.root -> shop unreachable intentionally; take first label
  if (slug && !RESERVED.has(slug) && /^[a-z0-9-]+$/.test(slug)) {
    const url = req.nextUrl.clone();
    url.pathname = `/store/${slug}${pathname === '/' ? '' : pathname}`;
    const res = NextResponse.rewrite(url);
    res.headers.set('x-tenant-slug', slug);
    return res;
  }

  // Custom domain (apex is root; anything else that is not a known platform host)
  const isPlatformHost = hostname === root || hostname === 'localhost' || hostname.endsWith('.localhost')
    || hostname.endsWith('.vercel.app') || hostname.endsWith(`.${root}`);
  if (!isPlatformHost && hostname.includes('.') && !pathname.startsWith('/api') && !pathname.startsWith('/_next')) {
    const tenant = await resolveCustomDomain(hostname);
    if (tenant && !RESERVED.has(tenant)) {
      const url = req.nextUrl.clone();
      url.pathname = `/store/${tenant}${pathname === '/' ? '' : pathname}`;
      const res = NextResponse.rewrite(url);
      res.headers.set('x-tenant-slug', tenant);
      res.headers.set('x-custom-domain', hostname);
      return res;
    }
  }

  // Protected areas: when an SSR session cookie exists we let the request
  // through to the server layout (which enforces role). When it does not,
  // the layout's SessionBridge either (a) upgrades the existing storefront
  // localStorage session into SSR cookies via POST /api/platform/session
  // (token verified server-side) or (b) redirects to /login. Every platform
  // API route re-verifies the session + role server-side regardless.
  const isProtected = pathname === '/admin' || pathname.startsWith('/admin/')
    || pathname === '/dashboard' || pathname.startsWith('/dashboard/');
  if (isProtected && !hasSessionCookie(req)) {
    const res = NextResponse.next();
    res.headers.set('x-pf-auth', 'bridge-required');
    return res;
  }

  const res = NextResponse.next();
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?)$).*)'],
};
