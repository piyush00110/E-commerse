import '../platform.css';
import { redirect } from 'next/navigation';
import { ssrServerClient, requestDataClient, isSuperAdminEmail } from '@/lib/platform/supabase-server';
import { SessionBridge } from '@/components/platform/SessionBridge';
import { PlatformShell } from '@/components/platform/ui';

export const dynamic = 'force-dynamic';

/** Server-side super-admin gate. When an SSR session exists, role is checked
 *  against public.users (+ SUPER_ADMIN_EMAILS allowlist) and non-admins are
 *  redirected. Without a cookie, SessionBridge first upgrades/redirects. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  let user: { id: string; email?: string } | null = null;
  try {
    const sb = ssrServerClient();
    const { data } = await sb.auth.getUser();
    user = data?.user || null;
  } catch { /* not configured yet */ }
  if (user) {
    const admin = requestDataClient();
    let ok = isSuperAdminEmail(user.email);
    if (admin && !ok) {
      const { data: profile } = await admin.from('users').select('role').eq('id', user.id).maybeSingle();
      ok = profile?.role === 'super_admin' || profile?.role === 'admin';
    }
    if (!ok && admin) redirect('/dashboard?error=admin-only');
    // If the DB is not configured yet, fall through: APIs will 503 and UI shows setup guidance.
  }
  return (
    <>
      <SessionBridge />
      <PlatformShell admin title="Super Admin" subtitle="Boss control panel — revenue, users, plans, domains">{children}</PlatformShell>
    </>
  );
}
