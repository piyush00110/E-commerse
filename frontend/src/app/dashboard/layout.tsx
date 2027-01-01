import '../platform.css';
import '../super-admin.css';
import { redirect } from 'next/navigation';
import { ssrServerClient, requestDataClient, isSuperAdminEmail } from '@/lib/platform/supabase-server';
import { SessionBridge } from '@/components/platform/SessionBridge';
import { StoreAdminShell } from '@/components/store-admin/StoreAdminShell';

export const dynamic = 'force-dynamic';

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
      <StoreAdminShell>{children}</StoreAdminShell>
    </>
  );
}