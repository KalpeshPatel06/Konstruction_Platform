# Konstruction Platform

**K**onstruction **P**latform — a business management and analytics platform for construction material sellers. Manage products, inventory, sales, purchases, suppliers, and customers, and see profitability and trends on a dedicated analytics dashboard. Installable on Android as a PWA, with full light/dark mode support.

## Features

- **Auth**: email/password sign up, log in, log out, forgot/reset password, protected routes, business profile onboarding
- **Products**: full CRUD, search, category/status filters, sortable columns, inline custom category creation
- **Inventory**: live stock status (healthy / low stock / out of stock), inventory value, manual stock adjustments, full append-only transaction history
- **Sales**: multi-item sale creation with live subtotal/discount/tax/profit preview, stock-availability checks, sale detail view, and safe cancellation (restores inventory + records a reversal instead of deleting history)
- **Purchases**: multi-item restock flow that updates inventory atomically
- **Suppliers & Customers**: CRUD with purchase/sales history summaries (orders, total spent, last purchase date)
- **Analytics**: date/category/product/customer filters, 8 KPIs, 9 Recharts visualizations (revenue/profit/volume trends, revenue vs cost vs profit, sales by category, top/most-profitable products, inventory by category, margin by product), a profitability quadrant matrix, and deterministic business insights
- **Settings**: editable business profile
- **Dark mode**: manual light/dark toggle (sidebar and mobile top bar), persisted across sessions, defaults to system preference
- **Installable on Android**: full PWA support — installable from Chrome with a branded icon, standalone display, and a service worker
- Row Level Security on every table and view — a user can only ever see their own data, enforced at the database, not just the frontend
- Atomic SQL functions (`record_sale`, `cancel_sale`, `record_purchase`, `adjust_stock`) so a sale/purchase/adjustment, its line items, the inventory ledger, and stock levels can never drift out of sync
- 28 unit tests covering every financial calculation (profit, margin, sale/purchase totals, inventory ledger math, profitability classification)

## Technology Stack

- **Frontend:** Next.js 16 (App Router), React, TypeScript, Tailwind CSS v4, lucide-react
- **Backend/DB:** Supabase (Postgres, Auth, Row Level Security)
- **Charts:** Recharts
- **Theming:** next-themes (class-based dark mode)
- **Testing:** Vitest

## Local Development

1. **Create a Supabase project** at [supabase.com](https://supabase.com) (free tier is fine).
2. **Run the migrations** — in the Supabase SQL editor, run these files **in order**:
   - `supabase/migrations/0001_init.sql` — tables, indexes, RLS policies
   - `supabase/migrations/0002_functions.sql` — `record_sale` / `cancel_sale` / `record_purchase` / `inventory_status` view
   - `supabase/migrations/0003_adjust_stock.sql` — manual stock adjustments
   - `supabase/migrations/0004_fix_inventory_view_security.sql` — **required security fix**, see note below
3. **Set your environment variables:**
   ```bash
   cp .env.local.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from Project Settings → API in your Supabase dashboard.
4. **Install and run:**
   ```bash
   npm install
   npm run dev
   ```
5. Visit `http://localhost:3000` → you'll be redirected to `/login`. Sign up, then you'll be taken through onboarding to create your business profile.
6. **(Optional) Load demo data:** sign up first, find your user id (Supabase → Authentication → Users), paste it into the `v_user_id` placeholder at the top of `supabase/seed.sql`, and run that file in the SQL editor. It creates realistic categories, suppliers, customers, 10 construction products, and ~90 days of sales/purchase history so Analytics has real trends to show.

> ⚠️ **If you set up this project before the `0004` migration existed:** run it against your existing database now. Views in Postgres execute with the view creator's privileges by default, not the querying user's — without `security_invoker = true`, the `inventory_status` view silently bypassed Row Level Security and could expose every user's inventory data to every other user. This is already fixed in `0002_functions.sql` for fresh installs; `0004` patches existing databases.

## Running Tests

```bash
npm test          # run once
npm run test:watch
```

## Deploying to Vercel

1. Push this project to a new GitHub repository.
2. In [Vercel](https://vercel.com), click **New Project** and import that repository (framework preset auto-detects as Next.js — no config changes needed).
3. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (same values as your `.env.local` — get them from Supabase → Project Settings → API)
4. Click **Deploy**. Vercel runs `npm run build` automatically.
5. Once deployed, go back to your Supabase project → **Authentication → URL Configuration** and add your Vercel URL (e.g. `https://your-app.vercel.app`) to both the Site URL and Redirect URLs — otherwise email confirmation and password-reset links will redirect to `localhost`.
6. Never commit `.env.local` or a Supabase **service-role** key — only the public anon key is used here, and RLS is what keeps data isolated per user.

## Installing on Android

Once deployed (PWAs require HTTPS, which Vercel provides by default):

1. Open your live URL in **Chrome** on an Android phone.
2. Look for the "Add to Home screen" / "Install app" prompt, or trigger it manually via Chrome's ⋮ menu → **Install app**.
3. The app installs with its branded amber hard-hat icon and opens full-screen (no browser bar).

The manifest, icons, and service worker live in `public/manifest.json`, `public/icons/`, and `public/sw.js`. The service worker only caches static assets (icons, manifest) — all Supabase/API calls always go live, since this app needs current data.

For a real Google Play Store listing (optional, beyond just "Add to Home screen"), wrap the deployed PWA URL using Google's [Bubblewrap CLI](https://github.com/GoogleChromeLabs/bubblewrap) to produce a signed `.aab`, then submit it through Google Play Console.

## Regenerating Database Types

`src/types/database.ts` is currently hand-written to match the SQL migrations. Once your Supabase project is live, you can regenerate it from the source of truth (optional — the hand-written version is fully functional):

```bash
npx supabase gen types typescript --project-id <your-project-ref> > src/types/database.ts
```

## Database Schema

| Table | Purpose |
|---|---|
| `profiles` | One business profile per user |
| `categories` | Product categories (system + custom) |
| `suppliers` / `customers` | Contact + relationship data |
| `products` | Materials catalog, cost/selling price, stock levels |
| `sales` / `sale_items` | Sale headers and line items |
| `purchases` / `purchase_items` | Purchase (restock) headers and line items |
| `inventory_transactions` | Append-only ledger of every stock movement (PURCHASE, SALE, RETURN, ADJUSTMENT, INITIAL) |
| `inventory_status` (view) | Computed stock status (healthy/low_stock/out_of_stock) + inventory value — created `with (security_invoker = true)` so RLS is enforced |

Every table with a `user_id` column has an RLS policy restricting `select/insert/update/delete` to `auth.uid() = user_id`. Child tables (`sale_items`, `purchase_items`) inherit ownership through their parent record. **Any view built on top of user-owned tables must also be created with `security_invoker = true`** — otherwise it silently bypasses RLS (see the `0004` migration for the incident this caused).

## Architecture

```
User → Next.js (App Router) → Supabase
                                 ├── Auth (email/password, session cookies via middleware)
                                 ├── Postgres (RLS on every table + security-invoker views)
                                 └── Database functions (record_sale, record_purchase, cancel_sale, adjust_stock)
```

Server Components fetch data directly from Supabase using the server client (`src/lib/supabase/server.ts`) and pass it to Client Components for interactivity. Financial writes go through Postgres functions rather than multi-step client code, so a sale/purchase and its inventory/ledger effects commit together or not at all.

## Project Structure

```
src/
├── app/
│   ├── login/, signup/, forgot-password/, reset-password/, onboarding/   # auth flow
│   └── (dashboard)/
│       ├── dashboard/         # KPI overview
│       ├── products/          # product catalog CRUD
│       ├── inventory/         # stock status + transaction history
│       ├── sales/             # sale creation, list, detail, cancellation
│       ├── purchases/         # restock flow
│       ├── customers/         # customer CRUD
│       ├── suppliers/         # supplier CRUD
│       ├── analytics/         # filters, KPIs, charts, insights
│       └── settings/          # business profile
├── components/
│   ├── brand/                 # Logo (K/P initials highlighted)
│   ├── layout/                # Sidebar + nav config
│   ├── ui/                    # Modal, Badge, ConfirmDialog
│   ├── dashboard/             # KpiCard
│   ├── theme-provider.tsx, theme-toggle.tsx
│   └── service-worker-register.tsx
├── lib/
│   ├── calculations.ts        # pure, tested financial/inventory math
│   ├── calculations.test.ts
│   ├── format.ts               # currency/date/number formatting
│   └── supabase/               # browser, server, and (via middleware) session clients
└── types/database.ts           # hand-written Supabase schema types

supabase/
├── migrations/                 # run in order: 0001 → 0004
└── seed.sql                    # optional demo data generator
```

## Future Improvements

- Server Actions instead of client-side Supabase calls for form submissions
- Supplier filter wired into Analytics (purchase-side breakdowns)
- CSV export for sales/inventory reports
- Multi-currency display formatting based on the business profile's currency
- Role-based access if multi-user businesses are needed later
- Offline write queueing in the service worker (currently read-only asset caching)
