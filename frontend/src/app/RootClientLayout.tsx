'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { ToastProvider } from '../context/ToastContext';
import { ThemeProvider } from '../context/ThemeContext';
import { QueryProvider } from '../context/QueryProvider';
import ErrorBoundary from '../components/ErrorBoundary';

function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Keyed by route: the new page mounts instantly with a short enter animation.
  // (Previously an artificial 150ms exit delay held the old page on screen,
  // which made every navigation feel laggy.)
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;
    // Avoid stale cached bundles while developing locally.
    if (process.env.NODE_ENV !== 'production') return;
    const register = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* PWA is progressive enhancement; ignore registration failures. */
      });
    };
    window.addEventListener('load', register);
    return () => window.removeEventListener('load', register);
  }, []);
  return null;
}

export default function RootClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <ServiceWorkerRegistrar />
        <ToastProvider>
          <ErrorBoundary>
            <PageTransition>{children}</PageTransition>
          </ErrorBoundary>
        </ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
