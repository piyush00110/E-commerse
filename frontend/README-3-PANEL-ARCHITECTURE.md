# 3-Panel Architecture: Multi-Tenant SaaS E-Commerce Platform

This document describes the complete implementation of a three-panel architecture for a multi-tenant SaaS e-commerce platform built with Next.js 14 App Router, TypeScript, and Tailwind CSS.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    PLATFORM DOMAIN (yourdomain.com)              │
├──────────────────────┬──────────────────────────┬────────────────┤
│   SUPER ADMIN PANEL  │    STORE ADMIN PANEL     │  STOREFRONT    │
│   /super-admin       │    /dashboard            │  /[subdomain]  │
├──────────────────────┼──────────────────────────┼────────────────┤
│ Platform analytics   │ Store owner management   │ Customer-facing│
│ User management      │ Products, categories     │ e-commerce     │
│ Store management     │ Orders, customers        │ Hero slider    │
│ Plan CRUD            │ Staff, domains           │ Product grid   │
│ Settings, CMS        │ Coupons, analytics       │ Cart, checkout │
│ Reserved slugs       │ Theme editor             │ Account, orders│
└──────────────────────┴──────────────────────────┴────────────────┘
```

## Panel Details

### 1. Super Admin Panel (`/super-admin`)

**Purpose**: Platform administration only - full control over the SaaS platform.

**Features**:
- **Analytics Dashboard**: MRR, ARR, users, stores, orders, revenue trends, churn rate
- **User Management**: Search, suspend, ban, delete, upgrade, impersonate users
- **Store Management**: Suspend, activate, impersonate stores, custom domains
- **Plan CRUD**: Create, read, update, delete, duplicate, archive plans with limits & features
- **Platform Settings**: CMS, banners, coupons, Razorpay/Stripe keys, maintenance mode, audit logs
- **Reserved Slugs**: Manage system-reserved subdomain slugs

**Routes**:
```
/super-admin                    - Overview dashboard
/super-admin/analytics          - Detailed analytics
/super-admin/users              - User management
/super-admin/stores             - Store management
/super-admin/plans              - Plans & add-ons
/super-admin/settings           - Platform settings
/super-admin/reserved-slugs     - Reserved slug management
/super-admin/audit-logs         - Audit log viewer
```

### 2. Store Admin Panel (`/dashboard`)

**Purpose**: Store owner management - each tenant manages their own store.

**Features**:
- **Plan Management**: Buy/select plan with Razorpay payment, custom plan builder
- **Domain Management**: Claim subdomain, custom domain setup with DNS verification & SSL
- **Theme Editor**: Full customization - colors, fonts, layout, logo, SEO
- **Product Management**: CRUD with variants, SKUs, inventory, images
- **Category Management**: Hierarchical categories
- **Order Management**: Status workflow (Pending → Packed → Shipped → Delivered → Cancelled)
- **Customer Management**: View customers, addresses, order history
- **Staff Management**: Invite team members with roles (admin/manager/staff)
- **Coupon Management**: Create and manage discount coupons
- **Analytics**: Store-level revenue, orders, traffic sources, top products

**Routes**:
```
/dashboard                      - Overview
/dashboard/products             - Product management
/dashboard/categories           - Category management
/dashboard/orders               - Order management
/dashboard/customers            - Customer management
/dashboard/staff                - Team management
/dashboard/domains              - Domain management
/dashboard/coupons              - Coupon management
/dashboard/analytics            - Store analytics
/dashboard/settings             - Store settings
/dashboard/theme                - Theme & SEO editor
```

### 3. Storefront/Shop Panel (`/[subdomain]`)

**Purpose**: Customer-facing e-commerce experience.

**Features**:
- **Hero Slider**: Auto-rotating banners with CTAs
- **Category Navigation**: Visual category grid
- **Product Grid**: Filterable, searchable product listings with pagination
- **Product Detail**: Image gallery, variants, add to cart, reviews
- **Mini Cart**: Slide-out cart with quantity updates
- **Checkout**: Multi-step (Address → Payment → Review) with Razorpay/UPI/COD
- **Order Confirmation & Tracking**: Order history with status timeline
- **Customer Account**: Orders, addresses, wishlist, profile
- **Responsive & PWA-ready**: Mobile-first, offline support
- **Dark/Light Mode**: System preference + manual toggle

**Routes**:
```
/
/products                       - Product listing with filters
/products/[id]                  - Product detail page
/cart                           - Shopping cart
/checkout                       - Multi-step checkout
/account                        - Customer account
/orders                         - Order history
/orders/[id]                    - Order detail with tracking
/wishlist                       - Saved items
```

## Technology Stack

### Core
- **Next.js 14** - App Router, Server Components, Server Actions
- **TypeScript** - Strict mode, full type safety
- **Tailwind CSS** - Utility-first styling with CSS variables for theming

### State Management
- **React Query (TanStack Query)** - Server state, caching, mutations
- **Zustand** - Client state (cart, UI, auth)
- **React Context** - Theme, Toast notifications

### UI & Animation
- **Framer Motion** - Page transitions, micro-interactions
- **Recharts** - Analytics visualizations
- **Lucide React** - Consistent icon system

### Backend & Auth
- **Supabase** - PostgreSQL, Auth, Realtime, Storage
- **Prisma** - Type-safe database ORM
- **Razorpay/Stripe** - Payment processing

### API & Data
- **Next.js API Routes** - RESTful endpoints with Zod validation
- **Supabase SSR** - Server-side authentication

## Project Structure

```
frontend/
├── src/
│   ├── app/
│   │   ├── (storefront)/           # Storefront routes (layout group)
│   │   │   ├── page.tsx            # Homepage
│   │   │   ├── layout.tsx          # Storefront layout with providers
│   │   │   ├── products/           # Product listing & detail
│   │   │   ├── cart/               # Shopping cart
│   │   │   ├── checkout/           # Multi-step checkout
│   │   │   ├── account/            # Customer account
│   │   │   ├── orders/             # Order history
│   │   │   └── wishlist/           # Wishlist
│   │   ├── dashboard/              # Store Admin Panel
│   │   │   ├── layout.tsx          # Dashboard layout with shell
│   │   │   ├── page.tsx            # Overview
│   │   │   ├── products/           # Product management
│   │   │   ├── categories/         # Category management
│   │   │   ├── orders/             # Order management
│   │   │   ├── customers/          # Customer management
│   │   │   ├── staff/              # Team management
│   │   │   ├── domains/            # Domain management
│   │   │   ├── coupons/            # Coupon management
│   │   │   ├── analytics/          # Store analytics
│   │   │   ├── settings/           # Store settings
│   │   │   └── theme/              # Theme editor
│   │   ├── super-admin/            # Super Admin Panel
│   │   │   ├── layout.tsx          # Super admin layout with shell
│   │   │   ├── page.tsx            # Overview dashboard
│   │   │   ├── analytics/          # Detailed analytics
│   │   │   ├── users/              # User management
│   │   │   ├── stores/             # Store management
│   │   │   ├── plans/              # Plan management
│   │   │   ├── settings/           # Platform settings
│   │   │   ├── reserved-slugs/     # Reserved slugs
│   │   │   └── audit-logs/         # Audit logs
│   │   ├── api/                    # API routes
│   │   │   ├── products/           # Product API
│   │   │   ├── orders/             # Order API
│   │   │   └── platform/           # Platform API
│   │   ├── globals.css             # Global styles
│   │   ├── platform.css            # SaaS platform styles
│   │   ├── storefront.css          # Storefront styles
│   │   └── super-admin.css         # Super admin styles
│   ├── components/
│   │   ├── storefront/             # Storefront components
│   │   ├── super-admin/            # Super admin components
│   │   ├── store-admin/            # Store admin components
│   │   ├── platform/               # Shared platform components
│   │   └── ui/                     # Base UI components
│   ├── context/                    # React Context providers
│   │   ├── ThemeContext.tsx
│   │   ├── ToastContext.tsx
│   │   └── QueryProvider.tsx
│   ├── hooks/
│   │   └── storefront/             # Storefront React Query hooks
│   ├── lib/
│   │   ├── platform/               # Platform utilities
│   │   ├── utils.ts                # Utility functions
│   │   └── supabase.ts             # Supabase client
│   ├── services/
│   │   └── api.ts                  # API service layer
│   └── types/
│       └── index.ts                # TypeScript types
├── prisma/
│   └── schema.prisma               # Database schema
├── middleware.ts                   # Subdomain routing & auth
└── package.json
```

## Subdomain Routing

The middleware (`middleware.ts`) handles:

1. **Subdomain Rewriting**: `store.yourdomain.com` → `/store/store`
2. **Custom Domains**: DNS-verified domains rewrite to tenant store
3. **Reserved Slugs**: System slugs (admin, api, www, etc.) never rewrite
3. **Route Protection**: `/admin`, `/dashboard` require authentication

```typescript
// Example rewrites
store.yourdomain.com     → /store/store
shop.example.com         → /store/shop (if verified)
api.yourdomain.com       → /api (reserved)
```

## Authentication Flow

1. **Supabase Auth** handles email/password, OAuth providers
2. **SSR Session** via `@supabase/ssr` for server components
3. **Client Session** via localStorage + Supabase client
4. **Role-based Access**:
   - `super_admin` → Super Admin Panel
   - `user` with store → Store Admin Panel
   - Public → Storefront

## Database Schema (Prisma)

Key models:
- `User` - Platform users with roles
- `Plan` - Subscription plans with limits/features
- `Subscription` - User subscriptions
- `Domain` - Subdomain & custom domains
- `Product` - Store products
- `Category` - Hierarchical categories
- `Order` - Customer orders with status workflow
- `Coupon` - Discount coupons
- `AuditLog` - Admin action logging

## Theme System

The theme editor (`/dashboard/theme`) provides live preview with:

- **Branding**: Store name, logo, hero, announcement bar
- **Typography**: Heading/body font selection (Google Fonts)
- **Colors**: Primary color with auto-generated palette
- **Layout**: Border radius, button styles, spacing
- **Advanced**: Custom CSS injection with CSS variables

CSS variables used:
```css
:root {
  --tenant-accent: #141414;
  --tenant-accent-ink: #ffffff;
  --font-heading: 'Inter', sans-serif;
  --font-body: 'Inter', sans-serif;
  --border-radius: 8px;
}
```

## Getting Started

### Prerequisites
- Node.js 18+
- Supabase project
- Razorpay/Stripe account (for payments)

### Environment Variables
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
DATABASE_URL=postgresql://...

# Platform
NEXT_PUBLIC_ROOT_DOMAIN=yourdomain.com
NEXT_PUBLIC_SITE_URL=https://yourdomain.com
SUPER_ADMIN_EMAILS=admin@yourdomain.com

# Payments
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...

# Optional
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
```

### Installation
```bash
cd frontend
npm install
npm run dev
```

### Database Setup
```bash
# Run Supabase migration
npx supabase db push

# Or run Prisma migration
npx prisma migrate dev
```

## Deployment

### Vercel (Recommended)
1. Connect repository to Vercel
2. Add environment variables
3. Deploy

### Docker
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
CMD ["npm", "start"]
```

## Key Features Implemented

### Performance
- ✅ Server Components for SEO-critical pages
- ✅ React Query caching with stale-while-revalidate
- ✅ Image optimization with `next/image`
- ✅ Code splitting via App Router
- ✅ Static generation where possible

### Accessibility
- ✅ Semantic HTML5
- ✅ ARIA labels & roles
- ✅ Keyboard navigation
- ✅ Focus management
- ✅ Color contrast compliance
- ✅ Screen reader support

### Developer Experience
- ✅ TypeScript strict mode
- ✅ Zod validation for all APIs
- ✅ ESLint + Prettier
- ✅ Path aliases (`@/*`)
- ✅ Hot reload with Turbopack

### Security
- ✅ CSRF protection via SameSite cookies
- ✅ XSS prevention via React
- ✅ SQL injection prevention via Prisma
- ✅ Role-based access control
- ✅ Rate limiting on APIs

## Extending the Platform

### Adding New Admin Pages
1. Create route in `app/super-admin/` or `app/dashboard/`
2. Add navigation item in shell component
3. Create API route in `app/api/platform/`

### Adding Storefront Features
1. Create component in `components/storefront/`
2. Add hook in `hooks/storefront/`
3. Create page in `app/(storefront)/`

### Adding Payment Providers
1. Add provider config in settings
2. Create checkout handler in `app/api/checkout/`
3. Add webhook handler

## License

MIT License - feel free to use for commercial projects.