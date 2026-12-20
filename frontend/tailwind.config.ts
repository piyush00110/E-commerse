import type { Config } from 'tailwindcss';

/** Tailwind v3 — scoped to the new SaaS platform UI (dashboard/admin/pricing/store).
 *  Preflight is disabled so the existing storefront CSS (src/styles/*) is untouched. */
const config: Config = {
  content: ['./src/app/dashboard/**/*.{ts,tsx}', './src/app/admin/**/*.{ts,tsx}', './src/app/(saas)/**/*.{ts,tsx}', './src/app/store/**/*.{ts,tsx}', './src/components/platform/**/*.{ts,tsx}', './src/components/ui/shadcn-*.tsx'],
  corePlugins: { preflight: false },
  theme: { extend: { colors: { ink: '#0f1115' } } },
  plugins: [],
};
export default config;
