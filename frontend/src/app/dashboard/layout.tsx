import '../platform.css';
import { redirect } from 'next/navigation';
import { ssrServerClient, requestDataClient, isSuperAdminEmail } from '@/lib/platform/supabase-server';
import { SessionBridge } from '@/components/platform/SessionBridge';
import { PlatformShell } from '@/components/platform/ui';

export const dynamic = 'force-dynamic';

/** Server-side gate: SSR session (if present) must belong to a real user.
 *  No SSR cookie yet -> SessionBridge upgrades the storefront session or
 *  sends the visitor to /login (client-side only as a last resort). */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  let user: { id: string; email?: string } | null = null;
  try {
    const sb = ssrServerClient();
    const { data } = await sb.auth.getUser();
    user = data?.user || null;
  } catch { /* not configured yet */ }
  if (user) {
    const admin = requestDataClient();
    if (admin) {
      const { data: profile } = await admin.from('users').select('status').eq('id', user.id).maybeSingle();
      if (profile?.status === 'banned' || profile?.status === 'suspended') redirect('/login?error=account-suspended');
    }
  }
  return (
    <>
      <SessionBridge />
      <PlatformShell title="Dashboard" subtitle="Manage your plan, store and domains">{children}</PlatformShell>
    </>
  );
}
export { isSuperAdminEmail };
