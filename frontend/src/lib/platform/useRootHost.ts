'use client';
import { useEffect, useState } from 'react';
import { rootHost } from './constants';

/**
 * Returns the tenant root host on the client (e.g. `localhost:3000` in dev or
 * `mybrand.com` in production). Starts with the server-safe value to avoid
 * hydration mismatches, then upgrades after mount.
 */
export function useRootHost(): string {
  const [host, setHost] = useState<string>(() => {
    const configured = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    return configured || 'yourdomain.com';
  });
  useEffect(() => { setHost(rootHost()); }, []);
  return host;
}
