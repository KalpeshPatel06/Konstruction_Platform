-- ============================================================================
-- Konstruction Platform — Initial Schema
-- Construction Material Seller Management & Analytics
-- ============================================================================
-- This migration creates all core tables, constraints, indexes, and Row Level
-- Security (RLS) policies so that every authenticated user can only ever see
-- and modify their own business data. Security is enforced at the database
-- layer, not just in the frontend.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- profiles: one business profile per authenticated user
-- ----------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null unique references auth.users(id) on delete cascade,
  business_name text not null,
  owner_name    text not null,
  email         text,
  phone         text,
  address       text,
  city          text,
  state         text,
  zip_code      text,
  country       text default 'United States',
  currency      text not null default 'USD',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- categories
-- ----------------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  description text,
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

-- ----------------------------------------------------------------------------
-- suppliers
-- ----------------------------------------------------------------------------
create table public.suppliers (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  company_name text,
  email        text,
  phone        text,
  address      text,
  notes        text,
  created_at   timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- customers
-- ----------------------------------------------------------------------------
create table public.customers (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  company_name text,
  email        text,
  phone        text,
  address      text,
  notes        text,
  created_at   timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- products
-- ----------------------------------------------------------------------------
create table public.products (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  category_id     uuid references public.categories(id) on delete set null,
  supplier_id     uuid references public.suppliers(id) on delete set null,
  name            text not null,
  sku             text not null,
  description     text,
  unit            text not null default 'unit',
  cost_price      numeric(12,2) not null default 0 check (cost_price >= 0),
  selling_price   numeric(12,2) not null default 0 check (selling_price >= 0),
  minimum_stock   numeric(12,2) not null default 0 check (minimum_stock >= 0),
  current_stock   numeric(12,2) not null default 0 check (current_stock >= 0),
  status          text not null default 'active' check (status in ('active','archived')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, sku)
);

create index products_user_id_idx on public.products(user_id);
create index products_category_id_idx on public.products(category_id);
create index products_status_idx on public.products(user_id, status);

-- ----------------------------------------------------------------------------
-- sales
-- ----------------------------------------------------------------------------
create table public.sales (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  customer_id  uuid references public.customers(id) on delete set null,
  sale_date    date not null default current_date,
  subtotal     numeric(12,2) not null default 0,
  discount     numeric(12,2) not null default 0 check (discount >= 0),
  tax          numeric(12,2) not null default 0 check (tax >= 0),
  total_amount numeric(12,2) not null default 0,
  total_cost   numeric(12,2) not null default 0,
  total_profit numeric(12,2) not null default 0,
  status       text not null default 'completed' check (status in ('completed','cancelled')),
  created_at   timestamptz not null default now()
);

create index sales_user_id_date_idx on public.sales(user_id, sale_date desc);
create index sales_customer_id_idx on public.sales(customer_id);

-- ----------------------------------------------------------------------------
-- sale_items
-- ----------------------------------------------------------------------------
create table public.sale_items (
  id            uuid primary key default gen_random_uuid(),
  sale_id       uuid not null references public.sales(id) on delete cascade,
  product_id    uuid not null references public.products(id) on delete restrict,
  quantity      numeric(12,2) not null check (quantity > 0),
  unit_price    numeric(12,2) not null check (unit_price >= 0),
  unit_cost     numeric(12,2) not null check (unit_cost >= 0),
  total_revenue numeric(12,2) not null,
  total_cost    numeric(12,2) not null,
  total_profit  numeric(12,2) not null
);

create index sale_items_sale_id_idx on public.sale_items(sale_id);
create index sale_items_product_id_idx on public.sale_items(product_id);

-- ----------------------------------------------------------------------------
-- purchases
-- ----------------------------------------------------------------------------
create table public.purchases (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  supplier_id    uuid references public.suppliers(id) on delete set null,
  purchase_date  date not null default current_date,
  total_cost     numeric(12,2) not null default 0,
  status         text not null default 'completed' check (status in ('completed','cancelled')),
  created_at     timestamptz not null default now()
);

create index purchases_user_id_date_idx on public.purchases(user_id, purchase_date desc);

-- ----------------------------------------------------------------------------
-- purchase_items
-- ----------------------------------------------------------------------------
create table public.purchase_items (
  id          uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete restrict,
  quantity    numeric(12,2) not null check (quantity > 0),
  unit_cost   numeric(12,2) not null check (unit_cost >= 0),
  total_cost  numeric(12,2) not null
);

create index purchase_items_purchase_id_idx on public.purchase_items(purchase_id);
create index purchase_items_product_id_idx on public.purchase_items(product_id);

-- ----------------------------------------------------------------------------
-- inventory_transactions: append-only ledger, never overwrite stock directly
-- ----------------------------------------------------------------------------
create table public.inventory_transactions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  product_id       uuid not null references public.products(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('PURCHASE','SALE','RETURN','ADJUSTMENT','INITIAL')),
  quantity         numeric(12,2) not null, -- positive = stock in, negative = stock out
  reference_id     uuid, -- sale_id or purchase_id this transaction originated from
  notes            text,
  transaction_date timestamptz not null default now(),
  created_at       timestamptz not null default now()
);

create index inventory_tx_user_product_idx on public.inventory_transactions(user_id, product_id);
create index inventory_tx_reference_idx on public.inventory_transactions(reference_id);
create index inventory_tx_date_idx on public.inventory_transactions(user_id, transaction_date desc);

-- ============================================================================
-- Row Level Security
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.suppliers enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.inventory_transactions enable row level security;

-- profiles: direct user_id ownership
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = user_id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = user_id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = user_id);
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = user_id);

-- direct user_id ownership tables: categories, suppliers, customers, products, sales, purchases, inventory_transactions
create policy "categories_all_own" on public.categories for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "suppliers_all_own" on public.suppliers for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "customers_all_own" on public.customers for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "products_all_own" on public.products for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "sales_all_own" on public.sales for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "purchases_all_own" on public.purchases for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "inventory_transactions_all_own" on public.inventory_transactions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- sale_items: ownership via parent sale
create policy "sale_items_select_own" on public.sale_items for select
  using (exists (select 1 from public.sales s where s.id = sale_items.sale_id and s.user_id = auth.uid()));
create policy "sale_items_insert_own" on public.sale_items for insert
  with check (exists (select 1 from public.sales s where s.id = sale_items.sale_id and s.user_id = auth.uid()));
create policy "sale_items_update_own" on public.sale_items for update
  using (exists (select 1 from public.sales s where s.id = sale_items.sale_id and s.user_id = auth.uid()));
create policy "sale_items_delete_own" on public.sale_items for delete
  using (exists (select 1 from public.sales s where s.id = sale_items.sale_id and s.user_id = auth.uid()));

-- purchase_items: ownership via parent purchase
create policy "purchase_items_select_own" on public.purchase_items for select
  using (exists (select 1 from public.purchases p where p.id = purchase_items.purchase_id and p.user_id = auth.uid()));
create policy "purchase_items_insert_own" on public.purchase_items for insert
  with check (exists (select 1 from public.purchases p where p.id = purchase_items.purchase_id and p.user_id = auth.uid()));
create policy "purchase_items_update_own" on public.purchase_items for update
  using (exists (select 1 from public.purchases p where p.id = purchase_items.purchase_id and p.user_id = auth.uid()));
create policy "purchase_items_delete_own" on public.purchase_items for delete
  using (exists (select 1 from public.purchases p where p.id = purchase_items.purchase_id and p.user_id = auth.uid()));

-- ============================================================================
-- updated_at triggers
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger set_updated_at_profiles before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger set_updated_at_products before update on public.products
  for each row execute function public.set_updated_at();
