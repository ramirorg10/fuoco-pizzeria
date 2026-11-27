-- =============================================================================
-- Información de la carta para el asistente y para el cliente:
--   · etiquetas dietarias y alérgenos por producto (solo admin las escribe),
--   · get_table_state las expone (sin exponer nunca el stock),
--   · call_waiter acepta una consulta opcional que le llega al mozo.
-- Se aplica una sola vez, encima de las migraciones anteriores.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Etiquetas y alérgenos (listas cerradas, validadas en la BD).
--    Los ingredientes siguen en `description`.
-- -----------------------------------------------------------------------------
alter table public.products
  add column dietary text[] not null default '{}'
    constraint products_dietary_valid check (
      dietary <@ array['sin_tacc', 'vegetariano', 'vegano', 'picante', 'sin_lactosa']::text[]
      and cardinality(dietary) <= 5
    ),
  add column allergens text[] not null default '{}'
    constraint products_allergens_valid check (
      allergens <@ array['gluten', 'lactosa', 'huevo', 'frutos_secos', 'mani', 'soja', 'pescado', 'sulfitos']::text[]
      and cardinality(allergens) <= 8
    );

-- Mismo patrón que el resto de la carta: grants por columna; la RLS (products_insert /
-- products_update) ya limita la escritura a admin.
grant insert (dietary, allergens) on public.products to authenticated;
grant update (dietary, allergens) on public.products to authenticated;

-- Valores honestos para la carta del seed. Las pizzas llevan masa de trigo y queso:
-- ninguna es sin TACC ni sin lactosa. UPDATE por nombre: si un producto no existe, no pasa nada.
update public.products set dietary = array['vegetariano'],            allergens = array['gluten', 'lactosa']
  where name in ('Muzzarella', 'Napolitana', 'Fugazzeta', 'Margherita', 'Cuatro quesos');
update public.products set dietary = array['picante'],                allergens = array['gluten', 'lactosa']
  where name = 'Calabresa';
update public.products set dietary = array[]::text[],                 allergens = array['gluten', 'lactosa']
  where name in ('Jamón y morrones', 'Rúcula y crudo');
update public.products set dietary = array['sin_tacc', 'vegano', 'sin_lactosa'], allergens = array[]::text[]
  where name in ('Agua sin gas', 'Agua con gas', 'Gaseosa cola', 'Limonada');
-- La cerveza artesanal es de cebada (gluten). Ni la cerveza ni el vino se marcan veganos:
-- pueden clarificarse con productos animales. El vino además lleva sulfitos.
update public.products set dietary = array['sin_lactosa'],             allergens = array['gluten']
  where name = 'Cerveza artesanal';
update public.products set dietary = array['sin_tacc', 'sin_lactosa'], allergens = array['sulfitos']
  where name = 'Copa de vino tinto';

-- -----------------------------------------------------------------------------
-- 2. El cliente ve las etiquetas (y sigue sin ver el stock).
-- -----------------------------------------------------------------------------
create or replace function public.get_table_state(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_table public.dining_tables;
  v_session public.table_sessions;
  v_products jsonb;
  v_session_json jsonb := null;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return null;
  end if;

  select * into v_table from public.dining_tables t where t.token = p_token and t.is_active;
  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id,
           'name', p.name,
           'description', p.description,
           'category', p.category,
           'priceCents', p.price_cents,
           'available', p.stock is null or p.stock > 0,
           'dietary', to_jsonb(p.dietary),
           'allergens', to_jsonb(p.allergens)
         ) order by p.category, p.position, p.name), '[]'::jsonb)
    into v_products
  from public.products p
  where p.is_active;

  v_session := public.active_session(v_table.id);

  if v_session.id is not null then
    v_session_json := jsonb_build_object(
      'status', v_session.status,
      'totalCents', public.session_total_cents(v_session.id),
      'waiterCalled', exists (
        select 1 from public.waiter_calls c
        where c.session_id = v_session.id and c.kind = 'waiter' and c.attended_at is null
      ),
      'orders', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', o.id,
                 'status', o.status,
                 'createdAt', o.created_at,
                 'totalCents', o.total_cents,
                 'notes', o.notes,
                 'items', (
                   select coalesce(jsonb_agg(jsonb_build_object(
                            'name', i.product_name,
                            'quantity', i.quantity,
                            'unitPriceCents', i.unit_price_cents
                          ) order by i.product_name), '[]'::jsonb)
                   from public.order_items i where i.order_id = o.id
                 )
               ) order by o.created_at)
        from public.orders o where o.session_id = v_session.id
      ), '[]'::jsonb)
    );
  end if;

  return jsonb_build_object(
    'table', jsonb_build_object('number', v_table.number),
    'products', v_products,
    'session', v_session_json
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Consulta para el mozo: nota opcional en el aviso.
-- -----------------------------------------------------------------------------
alter table public.waiter_calls
  add column note text
    constraint waiter_calls_note_valid check (note is null or char_length(btrim(note)) between 1 and 300);

-- Nueva firma con nota opcional. Se borra la anterior para que no haya dos versiones
-- (y anon siga pudiendo ejecutar exactamente las mismas 4 funciones).
drop function public.call_waiter(text);

-- Devuelve: ok | already_called | invalid_table. Si ya había un aviso pendiente y llega
-- una consulta nueva, se actualiza la nota para que el mozo vea la última.
create or replace function public.call_waiter(p_token text, p_note text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_table public.dining_tables;
  v_session public.table_sessions;
  v_note text := nullif(btrim(p_note), '');
  v_pending uuid;
begin
  if v_note is not null and char_length(v_note) > 300 then
    raise exception 'Consulta demasiado larga' using errcode = '22023';
  end if;

  v_table := public.lock_table_by_token(p_token);
  if v_table.id is null then
    return 'invalid_table';
  end if;

  v_session := public.active_session(v_table.id);
  if v_session.id is null then
    insert into public.table_sessions (table_id) values (v_table.id) returning * into v_session;
  end if;

  select c.id into v_pending from public.waiter_calls c
  where c.session_id = v_session.id and c.kind = 'waiter' and c.attended_at is null;

  if v_pending is not null then
    if v_note is not null then
      update public.waiter_calls set note = v_note where id = v_pending;
    end if;
    return 'already_called';
  end if;

  insert into public.waiter_calls (session_id, table_id, kind, note)
  values (v_session.id, v_table.id, 'waiter', v_note);
  return 'ok';
end;
$$;

revoke execute on function public.call_waiter(text, text) from public;
grant execute on function public.call_waiter(text, text) to anon, authenticated;
