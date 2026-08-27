-- ============================================================================
-- Konstruction Platform — Development seed data
-- ============================================================================
-- Run this AFTER creating an account (so a real auth.users row + profile
-- exists) and AFTER running the migrations. Replace the placeholder below
-- with your own user_id (find it in Supabase: Authentication > Users, or
-- run: select id from auth.users limit 1;).
--
-- This is for local/demo use only — do not run against a production
-- database with real customer data.
-- ============================================================================

do $$
declare
  v_user_id uuid := 'REPLACE-WITH-YOUR-USER-ID';
  v_cat_cement uuid;
  v_cat_lumber uuid;
  v_cat_steel uuid;
  v_cat_roofing uuid;
  v_cat_plumbing uuid;
  v_cat_aggregate uuid;
  v_supplier_a uuid;
  v_supplier_b uuid;
  v_customer_a uuid;
  v_customer_b uuid;
  v_customer_c uuid;
  v_prod_cement uuid;
  v_prod_blocks uuid;
  v_prod_2x4 uuid;
  v_prod_2x6 uuid;
  v_prod_plywood uuid;
  v_prod_rebar uuid;
  v_prod_gravel uuid;
  v_prod_sand uuid;
  v_prod_shingles uuid;
  v_prod_pvc uuid;
  v_day date;
  i int;
begin
  -- Impersonate the target user for this session so auth.uid() resolves
  -- correctly inside record_sale/record_purchase (which are RLS-aware).
  perform set_config('request.jwt.claim.sub', v_user_id::text, true);

  -- Categories
  insert into public.categories (user_id, name) values
    (v_user_id, 'Cement') returning id into v_cat_cement;
  insert into public.categories (user_id, name) values
    (v_user_id, 'Lumber') returning id into v_cat_lumber;
  insert into public.categories (user_id, name) values
    (v_user_id, 'Steel') returning id into v_cat_steel;
  insert into public.categories (user_id, name) values
    (v_user_id, 'Roofing') returning id into v_cat_roofing;
  insert into public.categories (user_id, name) values
    (v_user_id, 'Plumbing') returning id into v_cat_plumbing;
  insert into public.categories (user_id, name) values
    (v_user_id, 'Sand') returning id into v_cat_aggregate;

  -- Suppliers
  insert into public.suppliers (user_id, name, company_name, email, phone) values
    (v_user_id, 'Marcus Reed', 'Reed Building Supply Co.', 'sales@reedsupply.example.com', '555-0101')
    returning id into v_supplier_a;
  insert into public.suppliers (user_id, name, company_name, email, phone) values
    (v_user_id, 'Diane Cho', 'Northgate Materials', 'orders@northgate.example.com', '555-0102')
    returning id into v_supplier_b;

  -- Customers
  insert into public.customers (user_id, name, company_name, email, phone) values
    (v_user_id, 'James Patterson', 'ABC Construction', 'james@abcconstruction.example.com', '555-0201')
    returning id into v_customer_a;
  insert into public.customers (user_id, name, company_name, email, phone) values
    (v_user_id, 'Sofia Ramirez', 'Ramirez & Sons Builders', 'sofia@ramirezbuilders.example.com', '555-0202')
    returning id into v_customer_b;
  insert into public.customers (user_id, name, company_name, email, phone) values
    (v_user_id, 'Tom Alvarez', null, 'tom.alvarez@example.com', '555-0203')
    returning id into v_customer_c;

  -- Products
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_cement, v_supplier_a, 'Portland Cement (94lb bag)', 'CEM-001', 'bag', 6.50, 12.00, 50, 320)
    returning id into v_prod_cement;
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_cement, v_supplier_a, 'Concrete Blocks 8x8x16', 'BLK-001', 'unit', 1.10, 2.00, 200, 850)
    returning id into v_prod_blocks;
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_lumber, v_supplier_b, '2x4 Lumber (8ft)', 'LUM-2X4', 'piece', 3.20, 5.75, 100, 60)
    returning id into v_prod_2x4;
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_lumber, v_supplier_b, '2x6 Lumber (8ft)', 'LUM-2X6', 'piece', 4.80, 8.25, 80, 45)
    returning id into v_prod_2x6;
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_lumber, v_supplier_b, 'Plywood Sheet 4x8 3/4"', 'LUM-PLY', 'sheet', 28.00, 44.00, 30, 18)
    returning id into v_prod_plywood;
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_steel, v_supplier_a, '#4 Rebar (20ft)', 'STL-R4', 'piece', 9.00, 15.50, 60, 200)
    returning id into v_prod_rebar;
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_aggregate, v_supplier_b, 'Gravel (cubic yard)', 'AGG-GRV', 'cu yd', 18.00, 32.00, 20, 75)
    returning id into v_prod_gravel;
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_aggregate, v_supplier_b, 'Sand (cubic yard)', 'AGG-SND', 'cu yd', 14.00, 26.00, 20, 12)
    returning id into v_prod_sand;
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_roofing, v_supplier_a, 'Roofing Shingles (bundle)', 'ROOF-SHG', 'bundle', 26.00, 42.00, 40, 8)
    returning id into v_prod_shingles;
  insert into public.products (user_id, category_id, supplier_id, name, sku, unit, cost_price, selling_price, minimum_stock, current_stock)
    values (v_user_id, v_cat_plumbing, v_supplier_b, 'PVC Pipe 4" (10ft)', 'PLB-PVC4', 'piece', 7.50, 13.00, 50, 90)
    returning id into v_prod_pvc;

  -- Initial stock transactions
  insert into public.inventory_transactions (user_id, product_id, transaction_type, quantity, notes)
  select v_user_id, id, 'INITIAL', current_stock, 'Seed data initial stock'
  from public.products where user_id = v_user_id;

  -- Sales across the last 90 days, deterministic pattern for demo-worthy trends
  for i in 0..89 loop
    v_day := current_date - i;
    if i % 3 = 0 then
      perform public.record_sale(
        (array[v_customer_a, v_customer_b, v_customer_c])[1 + (i % 3)],
        v_day,
        (i % 10)::numeric,
        ((i % 7) * 2)::numeric,
        jsonb_build_array(
          jsonb_build_object('product_id', v_prod_cement, 'quantity', 10 + (i % 15), 'unit_price', 12.00),
          jsonb_build_object('product_id', v_prod_blocks, 'quantity', 20 + (i % 30), 'unit_price', 2.00)
        )
      );
    end if;
    if i % 4 = 1 then
      perform public.record_sale(
        (array[v_customer_a, v_customer_b, v_customer_c])[1 + (i % 3)],
        v_day,
        0,
        (i % 5)::numeric,
        jsonb_build_array(
          jsonb_build_object('product_id', v_prod_2x4, 'quantity', 5 + (i % 10), 'unit_price', 5.75),
          jsonb_build_object('product_id', v_prod_plywood, 'quantity', 1 + (i % 3), 'unit_price', 44.00)
        )
      );
    end if;
    if i % 6 = 2 then
      perform public.record_sale(
        v_customer_a,
        v_day,
        5,
        3,
        jsonb_build_array(
          jsonb_build_object('product_id', v_prod_rebar, 'quantity', 10 + (i % 20), 'unit_price', 15.50)
        )
      );
    end if;
  end loop;

  -- A handful of restock purchases
  perform public.record_purchase(v_supplier_b, current_date - 60, jsonb_build_array(
    jsonb_build_object('product_id', v_prod_sand, 'quantity', 40, 'unit_cost', 14.00),
    jsonb_build_object('product_id', v_prod_shingles, 'quantity', 30, 'unit_cost', 26.00)
  ));
  perform public.record_purchase(v_supplier_a, current_date - 30, jsonb_build_array(
    jsonb_build_object('product_id', v_prod_cement, 'quantity', 100, 'unit_cost', 6.50),
    jsonb_build_object('product_id', v_prod_rebar, 'quantity', 80, 'unit_cost', 9.00)
  ));
  perform public.record_purchase(v_supplier_b, current_date - 10, jsonb_build_array(
    jsonb_build_object('product_id', v_prod_2x4, 'quantity', 60, 'unit_cost', 3.20)
  ));

end $$;
