import { redirect } from 'next/navigation';
import { ssrServerClient, requestDataClient, isSuperAdminEmail } from '@/lib/platform/supabase-server';
import { SessionBridge } from '@/components/platform/SessionBridge';
import { SuperAdminShell } from '@/components/super-admin/SuperAdminShell';
import '../super-admin.css';

export const dynamic = 'force-dynamic';

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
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
  }
  
  return (
    <>
      <SessionBridge />
      <SuperAdminShell>{children}</SuperAdminShell>
    </>
  );
}