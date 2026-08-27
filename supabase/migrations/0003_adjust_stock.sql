-- ============================================================================
-- Konstruction Platform — Manual inventory adjustments
-- ============================================================================

create or replace function public.adjust_stock(
  p_product_id uuid,
  p_quantity numeric, -- positive to add stock, negative to remove
  p_notes text
) returns void
language plpgsql
security invoker
as $$
declare
  v_current numeric;
begin
  select current_stock into v_current from public.products
    where id = p_product_id and user_id = auth.uid()
    for update;

  if not found then
    raise exception 'Product not found or not owned by user';
  end if;

  if v_current + p_quantity < 0 then
    raise exception 'Adjustment would drive stock negative (have %, adjusting by %)', v_current, p_quantity;
  end if;

  update public.products set current_stock = current_stock + p_quantity where id = p_product_id;

  insert into public.inventory_transactions (user_id, product_id, transaction_type, quantity, notes)
  values (auth.uid(), p_product_id, 'ADJUSTMENT', p_quantity, p_notes);
end;
$$;
