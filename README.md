# Konstruction Platform

**K**onstruction **P**latform — a business management and analytics platform for construction material sellers. Manage products, inventory, sales, purchases, suppliers, and customers, and see profitability and trends on a dedicated analytics dashboard.

## Features

- Email/password auth: sign up, log in, log out, forgot/reset password, protected routes
- Business profile onboarding and editable Settings page
- Responsive sidebar navigation with mobile drawer
- **Products**: full CRUD, search, category/status filters, sortable columns, inline custom category creation
- **Inventory**: live stock status (healthy / low stock / out of stock), inventory value, manual stock adjustments, full append-only transaction history
- **Sales**: multi-item sale creation with live subtotal/discount/tax/profit preview, stock-availability checks, sale detail view, and safe cancellation (restores inventory + records a reversal instead of deleting history)
- **Purchases**: multi-item restock flow that updates inventory atomically
- **Suppliers & Customers**: CRUD with purchase/sales history summaries (orders, total spent, last purchase date)
- **Analytics**: date/category/product/customer filters, 8 KPIs, 9 Recharts visualizations (revenue/profit/volume trends, revenue vs cost vs profit, sales by category, top/most-profitable products, inventory by category, margin by product), a profitability quadrant matrix, and deterministic business insights
- Row Level Security on every table — a user can only ever see their own data, enforced at the database, not just the frontend
- Atomic SQL functions (`record_sale`, `cancel_sale`, `record_purchase`, `adjust_stock`) so a sale/purchase/adjustment, its line items, the inventory ledger, and stock levels can never drift out of sync
- 28 unit tests covering every financial calculation (profit, margin, sale/purchase totals, inventory ledger math, profitability classification)

## Technology Stack

- **Frontend:** Next.js 16 (App Router), React, TypeScript, Tailwind CSS v4, lucide-react
- **Backend/DB:** Supabase (Postgres, Auth, Row Level Security)
- **Charts:** Recharts
- **Testing:** Vitest

## Local Development

1. **Create a Supabase project** at [supabase.com](https://supabase.com) (free tier is fine).
2. **Run the migrations** — in the Supabase SQL editor, run these files in order:
   - `supabase/migrations/0001_init.sql` (tables, indexes, RLS policies)
   - `supabase/migrations/0002_functions.sql` (record_sale / cancel_sale / record_purchase / inventory_status view)
   - `supabase/migrations/0003_adjust_stock.sql` (manual stock adjustments)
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
| `inventory_status` (view) | Computed stock status (healthy/low_stock/out_of_stock) + inventory value |

Every table with a `user_id` column has an RLS policy restricting `select/insert/update/delete` to `auth.uid() = user_id`. Child tables (`sale_items`, `purchase_items`) inherit ownership through their parent record.

## Architecture

```
User → Next.js (App Router) → Supabase
                                 ├── Auth (email/password, session cookies via middleware)
                                 ├── Postgres (RLS on every table)
                                 └── Database functions (record_sale, record_purchase, cancel_sale, adjust_stock)
```

Server Components fetch data directly from Supabase using the server client (`src/lib/supabase/server.ts`) and pass it to Client Components for interactivity. Financial writes go through Postgres functions rather than multi-step client code, so a sale/purchase and its inventory/ledger effects commit together or not at all.

## Future Improvements

- Server Actions instead of client-side Supabase calls for form submissions
- Supplier filter wired into Analytics (purchase-side breakdowns)
- CSV export for sales/inventory reports
- Multi-currency display formatting based on the business profile's currency
- Role-based access if multi-user businesses are needed later

