-- =============================================================================
-- Endurecimiento tras la primera revisión de Testing (ver docs/registro-agentes.md)
-- =============================================================================

-- [D-06] broadcast() y notify_change() se crearon después del revoke global y
-- quedaban ejecutables por PUBLIC. Solo deben correr desde los triggers.
revoke execute on function public.broadcast(text) from public, anon, authenticated;
revoke execute on function public.notify_change() from public, anon, authenticated;

-- Y para que no vuelva a pasar: ninguna función nueva es ejecutable por defecto.
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

-- Un producto "sin control" de stock no se ajusta con +1/−1: antes pasaba de
-- ilimitado a 0 y aparecía "Sin stock" para todos los clientes.
create or replace function public.adjust_stock(p_product_id uuid, p_delta integer)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_stock integer;
  v_exists boolean;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_delta is null or p_delta not between -1000 and 1000 or p_delta = 0 then
    raise exception 'Ajuste no válido' using errcode = '22023';
  end if;

  update public.products
     set stock = least(100000, greatest(0, stock + p_delta))
   where id = p_product_id and stock is not null
  returning stock into v_stock;

  if not found then
    select true into v_exists from public.products where id = p_product_id;
    if v_exists then
      raise exception 'Producto sin control de stock' using errcode = '22023';
    end if;
    raise exception 'Producto no encontrado' using errcode = 'P0002';
  end if;
  return v_stock;
end;
$$;

revoke execute on function public.adjust_stock(uuid, integer) from public, anon;
grant execute on function public.adjust_stock(uuid, integer) to authenticated;

-- No se puede deshabilitar una mesa con la cuenta abierta (desaparecería del salón
-- y no se podría cobrar).
create or replace function public.guard_table_disable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.is_active and not new.is_active and exists (
    select 1 from public.table_sessions s where s.table_id = new.id and s.status <> 'closed'
  ) then
    raise exception 'La mesa tiene la cuenta abierta' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_table_disable() from public, anon, authenticated;

create trigger dining_tables_guard_disable
  before update of is_active on public.dining_tables
  for each row execute function public.guard_table_disable();

-- El token del QR es sensible: el mozo no lo necesita. Solo admin lo obtiene,
-- a través de una función.
revoke select on public.dining_tables from authenticated;
grant select (id, number, seats, is_active, created_at) on public.dining_tables to authenticated;

create or replace function public.table_tokens()
returns table (id uuid, token text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query select t.id, t.token from public.dining_tables t;
end;
$$;

revoke execute on function public.table_tokens() from public, anon;
grant execute on function public.table_tokens() to authenticated;
