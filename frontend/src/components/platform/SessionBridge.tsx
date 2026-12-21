'use client';
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';

/** Syncs the storefront (localStorage) Supabase session into SSR cookies once,
 *  then leaves enforcement to middleware + server layouts/APIs. */
export function SessionBridge({ optional = false }: { optional?: boolean }) {
  const router = useRouter(); const pathname = usePathname();
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session) {
        if (!cancelled && !optional) router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
        return;
      }
      const hasCookie = document.cookie.includes('sb-') && /sb-[^=]+-auth-token=/.test(document.cookie);
      let attempted = false;
      try { attempted = !!sessionStorage.getItem('pf_bridge_attempted'); } catch { /* ignore */ }
      if (!hasCookie && !attempted) {
        try { sessionStorage.setItem('pf_bridge_attempted', '1'); } catch { /* ignore */ }
        const res = await fetch('/api/platform/session', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ access_token: session.access_token, refresh_token: session.refresh_token }),
        }).catch(() => null);
        if (res?.ok && !cancelled) window.location.reload();
      }
    })();
    return () => { cancelled = true; };
  }, [pathname, router, optional]);
  return null;
}
