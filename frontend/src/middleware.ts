import { NextResponse, type NextRequest } from 'next/server';

/**
 * Multi-tenant host routing + route protection.
 *
 * Architecture (3 panels):
 *   - Main domain (apex)      -> plans/pricing only + platform panels (/super-admin, /dashboard, /login)
 *   - <slug>.<ROOT_DOMAIN>    -> Panel 3: tenant shop storefront ("/" -> /store/<slug>)
 *                                Panel 2: store admin dashboard (/dashboard, /dashboard/*)
 *                                Login / API / shop sub-pages pass through on the same subdomain.
 *   - verified custom domain  -> same as a tenant subdomain (looked up in `domains` via PostgREST)
 *   - www.<ROOT_DOMAIN>       -> redirect to apex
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
  const configured = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || '')
    .toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0].trim();
  return configured && configured !== 'yourdomain.com' ? configured : 'piyush2007.com';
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

function isProtectedPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
    || pathname === '/dashboard' || pathname.startsWith('/dashboard/')
    || pathname === '/super-admin' || pathname.startsWith('/super-admin/');
}

/**
 * Serve a tenant host (subdomain or verified custom domain):
 * - "/"                 -> rewrite to the tenant shop storefront (/store/<slug>)
 * - everything else     -> pass through on the same host so /dashboard (panel 2),
 *                          /super-admin, /login, /api and shop sub-pages all work
 *                          on the tenant's subdomain without changing the URL.
 */
function tenantResponse(req: NextRequest, slug: string, extraHeaders?: Record<string, string>) {
  const { pathname } = req.nextUrl;
  if (pathname === '/' || pathname === '') {
    const url = req.nextUrl.clone();
    url.pathname = `/store/${slug}`;
    const res = NextResponse.rewrite(url);
    res.headers.set('x-tenant-slug', slug);
    if (extraHeaders) for (const [k, v] of Object.entries(extraHeaders)) res.headers.set(k, v);
    return res;
  }

  const res = NextResponse.next();
  res.headers.set('x-tenant-slug', slug);
  if (extraHeaders) for (const [k, v] of Object.entries(extraHeaders)) res.headers.set(k, v);
  if (isProtectedPath(pathname) && !hasSessionCookie(req)) {
    res.headers.set('x-pf-auth', 'bridge-required');
  }
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const host = (req.headers.get('host') || '').toLowerCase();
  const hostname = host.split(':')[0];
  const root = rootDomain();

  // www -> apex
  if (hostname === `www.${root}`) {
    const url = req.nextUrl.clone();
    url.hostname = root;
    return NextResponse.redirect(url, 308);
  }

  // Legacy /admin panel -> unified Super Admin console (single owner panel).
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const url = req.nextUrl.clone();
    url.pathname = `/super-admin${pathname.slice('/admin'.length)}`;
    return NextResponse.redirect(url, 308);
  }

  // Tenant subdomain: <slug>.<root> or <slug>.localhost
  let slug: string | null = null;
  if (hostname !== root && hostname.endsWith(`.${root}`)) slug = hostname.slice(0, -(root.length + 1));
  else if (hostname.endsWith('.localhost') && hostname !== 'localhost') slug = hostname.slice(0, -'.localhost'.length);

  if (slug && slug.includes('.')) slug = slug.split('.')[0];
  if (slug && !RESERVED.has(slug) && /^[a-z0-9-]+$/.test(slug)) {
    return tenantResponse(req, slug);
  }

  // Custom domain (apex is root; anything else that is not a known platform host)
  const isPlatformHost = hostname === root || hostname === 'localhost' || hostname.endsWith('.localhost')
    || hostname.endsWith('.vercel.app') || hostname.endsWith(`.${root}`);
  if (!isPlatformHost && hostname.includes('.') && !pathname.startsWith('/api') && !pathname.startsWith('/_next')) {
    const tenant = await resolveCustomDomain(hostname);
    if (tenant && !RESERVED.has(tenant)) {
      return tenantResponse(req, tenant, { 'x-custom-domain': hostname });
    }
  }

  // Protected platform panels on the main host: SessionBridge upgrades the
  // localStorage session into SSR cookies (or redirects to /login).
  if (isProtectedPath(pathname) && !hasSessionCookie(req)) {
    const res = NextResponse.next();
    res.headers.set('x-pf-auth', 'bridge-required');
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?)$).*)'],
};
