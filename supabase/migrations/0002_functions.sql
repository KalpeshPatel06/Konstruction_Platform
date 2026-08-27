-- ============================================================================
-- Konstruction Platform — Business logic functions
-- These run as SECURITY DEFINER-free plpgsql inside a single transaction so a
-- sale/purchase, its line items, the inventory ledger, and the stock level on
-- `products` can never drift out of sync with each other.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- record_sale
-- items: jsonb array of { product_id, quantity, unit_price, discount, tax }
-- Rejects the whole sale if any line item would drive stock negative.
-- ----------------------------------------------------------------------------
create or replace function public.record_sale(
  p_customer_id uuid,
  p_sale_date date,
  p_discount numeric,
  p_tax numeric,
  p_items jsonb
) returns uuid
language plpgsql
security invoker
as $$
declare
  v_sale_id uuid;
  v_item jsonb;
  v_product record;
  v_subtotal numeric(12,2) := 0;
  v_total_cost numeric(12,2) := 0;
  v_qty numeric(12,2);
  v_price numeric(12,2);
  v_line_revenue numeric(12,2);
  v_line_cost numeric(12,2);
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'A sale must contain at least one item';
  end if;

  -- Pre-flight: validate stock availability for every line before mutating anything
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    select id, current_stock, cost_price into v_product
      from public.products
      where id = (v_item->>'product_id')::uuid and user_id = auth.uid()
      for update;

    if not found then
      raise exception 'Product % not found or not owned by user', v_item->>'product_id';
    end if;

    v_qty := (v_item->>'quantity')::numeric;
    if v_qty <= 0 then
      raise exception 'Quantity must be positive';
    end if;
    if v_product.current_stock < v_qty then
      raise exception 'Insufficient inventory for product %: have %, need %',
        v_product.id, v_product.current_stock, v_qty;
    end if;
  end loop;

  -- Create the sale header (totals filled in after items are processed)
  insert into public.sales (user_id, customer_id, sale_date, subtotal, discount, tax, total_amount, total_cost, total_profit, status)
  values (auth.uid(), p_customer_id, coalesce(p_sale_date, current_date), 0, coalesce(p_discount,0), coalesce(p_tax,0), 0, 0, 0, 'completed')
  returning id into v_sale_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    select id, current_stock, cost_price into v_product
      from public.products where id = (v_item->>'product_id')::uuid and user_id = auth.uid()
      for update;

    v_qty := (v_item->>'quantity')::numeric;
    v_price := (v_item->>'unit_price')::numeric;
    v_line_revenue := v_qty * v_price;
    v_line_cost := v_qty * v_product.cost_price;

    insert into public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_revenue, total_cost, total_profit)
    values (v_sale_id, v_product.id, v_qty, v_price, v_product.cost_price, v_line_revenue, v_line_cost, v_line_revenue - v_line_cost);

    update public.products set current_stock = current_stock - v_qty where id = v_product.id;

    insert into public.inventory_transactions (user_id, product_id, transaction_type, quantity, reference_id, notes)
    values (auth.uid(), v_product.id, 'SALE', -v_qty, v_sale_id, 'Sale line item');

    v_subtotal := v_subtotal + v_line_revenue;
    v_total_cost := v_total_cost + v_line_cost;
  end loop;

  update public.sales
    set subtotal = v_subtotal,
        total_amount = v_subtotal - coalesce(p_discount,0) + coalesce(p_tax,0),
        total_cost = v_total_cost,
        total_profit = (v_subtotal - coalesce(p_discount,0) + coalesce(p_tax,0)) - v_total_cost
    where id = v_sale_id;

  return v_sale_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- cancel_sale: reverse a completed sale. Restores inventory and writes a
-- reversal transaction rather than deleting history.
-- ----------------------------------------------------------------------------
create or replace function public.cancel_sale(p_sale_id uuid)
returns void
language plpgsql
security invoker
as $$
declare
  v_item record;
  v_sale record;
begin
  select * into v_sale from public.sales where id = p_sale_id and user_id = auth.uid();
  if not found then
    raise exception 'Sale not found';
  end if;
  if v_sale.status = 'cancelled' then
    raise exception 'Sale is already cancelled';
  end if;

  for v_item in select * from public.sale_items where sale_id = p_sale_id
  loop
    update public.products set current_stock = current_stock + v_item.quantity where id = v_item.product_id;

    insert into public.inventory_transactions (user_id, product_id, transaction_type, quantity, reference_id, notes)
    values (auth.uid(), v_item.product_id, 'RETURN', v_item.quantity, p_sale_id, 'Sale cancellation reversal');
  end loop;

  update public.sales set status = 'cancelled' where id = p_sale_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- record_purchase
-- items: jsonb array of { product_id, quantity, unit_cost }
-- ----------------------------------------------------------------------------
create or replace function public.record_purchase(
  p_supplier_id uuid,
  p_purchase_date date,
  p_items jsonb
) returns uuid
language plpgsql
security invoker
as $$
declare
  v_purchase_id uuid;
  v_item jsonb;
  v_qty numeric(12,2);
  v_unit_cost numeric(12,2);
  v_line_cost numeric(12,2);
  v_total numeric(12,2) := 0;
  v_product_id uuid;
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'A purchase must contain at least one item';
  end if;

  insert into public.purchases (user_id, supplier_id, purchase_date, total_cost, status)
  values (auth.uid(), p_supplier_id, coalesce(p_purchase_date, current_date), 0, 'completed')
  returning id into v_purchase_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item->>'product_id')::uuid;
    v_qty := (v_item->>'quantity')::numeric;
    v_unit_cost := (v_item->>'unit_cost')::numeric;

    if v_qty <= 0 then
      raise exception 'Quantity must be positive';
    end if;

    perform 1 from public.products where id = v_product_id and user_id = auth.uid() for update;
    if not found then
      raise exception 'Product % not found or not owned by user', v_product_id;
    end if;

    v_line_cost := v_qty * v_unit_cost;

    insert into public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost)
    values (v_purchase_id, v_product_id, v_qty, v_unit_cost, v_line_cost);

    update public.products set current_stock = current_stock + v_qty where id = v_product_id;

    insert into public.inventory_transactions (user_id, product_id, transaction_type, quantity, reference_id, notes)
    values (auth.uid(), v_product_id, 'PURCHASE', v_qty, v_purchase_id, 'Purchase line item');

    v_total := v_total + v_line_cost;
  end loop;

  update public.purchases set total_cost = v_total where id = v_purchase_id;

  return v_purchase_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- inventory_status: convenience view combining stock level + computed status
-- ----------------------------------------------------------------------------
create or replace view public.inventory_status as
select
  p.id as product_id,
  p.user_id,
  p.name,
  p.sku,
  p.category_id,
  p.unit,
  p.cost_price,
  p.current_stock,
  p.minimum_stock,
  (p.current_stock * p.cost_price) as inventory_value,
  case
    when p.current_stock = 0 then 'out_of_stock'
    when p.current_stock <= p.minimum_stock then 'low_stock'
    else 'healthy'
  end as status
from public.products p;
