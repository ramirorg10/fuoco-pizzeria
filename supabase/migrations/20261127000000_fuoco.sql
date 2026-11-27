-- =============================================================================
-- Fuoco · pedidos por QR para una pizzería
--
-- Modelo de seguridad:
--   * El cliente NO tiene cuenta. El QR de cada mesa lleva un token secreto
--     (32 hex, aleatorio). Conocer el token es lo que da acceso a esa mesa.
--   * El cliente no lee ninguna tabla: solo llama a funciones `security definer`
--     que reciben el token y devuelven lo justo (el stock nunca sale de la BD,
--     solo `available: true/false`).
--   * El personal (tabla `staff`) inicia sesión. `mozo` atiende mesas y pedidos;
--     `admin` además gestiona carta, stock y mesas.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.staff_role       as enum ('admin', 'mozo');
create type public.product_category as enum ('pizza', 'bebida');
create type public.session_status   as enum ('open', 'bill_requested', 'closed');
create type public.order_status     as enum ('received', 'preparing', 'delivered', 'cancelled');
create type public.call_kind        as enum ('waiter', 'bill');

-- -----------------------------------------------------------------------------
-- Tablas
-- -----------------------------------------------------------------------------
create table public.staff (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  role          public.staff_role not null default 'mozo',
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 60),
  created_at    timestamptz not null default now()
);

create table public.products (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  description  text not null default '' check (char_length(description) <= 240),
  category     public.product_category not null,
  price_cents  integer not null check (price_cents between 1 and 100000000),
  -- null = sin control de stock (ilimitado). Nunca se expone al cliente.
  stock        integer check (stock is null or stock between 0 and 100000),
  is_active    boolean not null default true,
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.dining_tables (
  id          uuid primary key default gen_random_uuid(),
  number      integer not null unique check (number between 1 and 999),
  seats       smallint not null default 4 check (seats between 1 and 30),
  token       text not null unique default replace(gen_random_uuid()::text, '-', '')
              check (token ~ '^[0-9a-f]{32}$'),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Una "sesión" es la ocupación de una mesa: desde el primer pedido hasta que se cobra.
create table public.table_sessions (
  id                 uuid primary key default gen_random_uuid(),
  table_id           uuid not null references public.dining_tables (id) on delete cascade,
  status             public.session_status not null default 'open',
  opened_at          timestamptz not null default now(),
  bill_requested_at  timestamptz,
  closed_at          timestamptz,
  closed_by          uuid references auth.users (id) on delete set null
);

create table public.orders (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.table_sessions (id) on delete cascade,
  table_id     uuid not null references public.dining_tables (id) on delete cascade,
  status       public.order_status not null default 'received',
  notes        text check (notes is null or char_length(notes) <= 280),
  total_cents  integer not null check (total_cents >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.order_items (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders (id) on delete cascade,
  product_id        uuid not null references public.products (id) on delete restrict,
  -- Copia del nombre y el precio: cambiar la carta no altera pedidos pasados.
  product_name      text not null,
  unit_price_cents  integer not null check (unit_price_cents > 0),
  quantity          smallint not null check (quantity between 1 and 20)
);

create table public.waiter_calls (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.table_sessions (id) on delete cascade,
  table_id     uuid not null references public.dining_tables (id) on delete cascade,
  kind         public.call_kind not null,
  created_at   timestamptz not null default now(),
  attended_at  timestamptz,
  attended_by  uuid references auth.users (id) on delete set null
);

-- Como mucho una sesión activa por mesa y una llamada pendiente de cada tipo por sesión.
create unique index table_sessions_one_active_idx
  on public.table_sessions (table_id) where status <> 'closed';
create unique index waiter_calls_one_pending_idx
  on public.waiter_calls (session_id, kind) where attended_at is null;

create index products_menu_idx       on public.products (category, position, name) where is_active;
create index orders_session_idx      on public.orders (session_id, created_at);
create index orders_status_idx       on public.orders (status, created_at) where status in ('received', 'preparing');
create index orders_table_idx        on public.orders (table_id);
create index order_items_order_idx   on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index waiter_calls_session_idx on public.waiter_calls (session_id);
create index waiter_calls_table_idx  on public.waiter_calls (table_id);
create index waiter_calls_pending_idx on public.waiter_calls (created_at) where attended_at is null;
create index table_sessions_closed_by_idx on public.table_sessions (closed_by);
create index waiter_calls_attended_by_idx on public.waiter_calls (attended_by);

-- -----------------------------------------------------------------------------
-- updated_at automático
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Roles del personal
-- -----------------------------------------------------------------------------
create or replace function public.staff_role()
returns public.staff_role
language sql
stable
security definer
set search_path = ''
as $$
  select s.role from public.staff s where s.user_id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff s where s.user_id = auth.uid());
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'admin');
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security: solo el personal lee; solo admin escribe carta y mesas.
-- Pedidos, llamadas y sesiones solo cambian a través de funciones.
-- -----------------------------------------------------------------------------
alter table public.staff          enable row level security;
alter table public.products       enable row level security;
alter table public.dining_tables  enable row level security;
alter table public.table_sessions enable row level security;
alter table public.orders         enable row level security;
alter table public.order_items    enable row level security;
alter table public.waiter_calls   enable row level security;

create policy staff_select on public.staff for select to authenticated
  using ((select public.is_staff()));

create policy products_select on public.products for select to authenticated
  using ((select public.is_staff()));
create policy products_insert on public.products for insert to authenticated
  with check ((select public.is_admin()));
create policy products_update on public.products for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy dining_tables_select on public.dining_tables for select to authenticated
  using ((select public.is_staff()));
create policy dining_tables_insert on public.dining_tables for insert to authenticated
  with check ((select public.is_admin()));
create policy dining_tables_update on public.dining_tables for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy table_sessions_select on public.table_sessions for select to authenticated
  using ((select public.is_staff()));
create policy orders_select on public.orders for select to authenticated
  using ((select public.is_staff()));
create policy order_items_select on public.order_items for select to authenticated
  using ((select public.is_staff()));
create policy waiter_calls_select on public.waiter_calls for select to authenticated
  using ((select public.is_staff()));

-- Privilegios mínimos, por columna donde hay escritura.
revoke all on public.staff, public.products, public.dining_tables, public.table_sessions,
  public.orders, public.order_items, public.waiter_calls from anon, authenticated;

grant select on public.staff, public.products, public.dining_tables, public.table_sessions,
  public.orders, public.order_items, public.waiter_calls to authenticated;

grant insert (name, description, category, price_cents, stock, is_active, position)
  on public.products to authenticated;
grant update (name, description, category, price_cents, stock, is_active, position)
  on public.products to authenticated;
grant insert (number, seats, is_active) on public.dining_tables to authenticated;
grant update (number, seats, is_active) on public.dining_tables to authenticated;

-- -----------------------------------------------------------------------------
-- Funciones auxiliares (privadas)
-- -----------------------------------------------------------------------------
create or replace function public.session_total_cents(p_session_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(o.total_cents), 0)::integer
  from public.orders o
  where o.session_id = p_session_id and o.status <> 'cancelled';
$$;

-- Mesa activa por token, bloqueada para serializar las operaciones de esa mesa.
create or replace function public.lock_table_by_token(p_token text)
returns public.dining_tables
language plpgsql
set search_path = ''
as $$
declare
  v_table public.dining_tables;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return null;
  end if;
  select * into v_table from public.dining_tables t
  where t.token = p_token and t.is_active
  for update;
  return v_table;
end;
$$;

create or replace function public.active_session(p_table_id uuid)
returns public.table_sessions
language sql
stable
set search_path = ''
as $$
  select * from public.table_sessions s
  where s.table_id = p_table_id and s.status <> 'closed'
  limit 1;
$$;

-- -----------------------------------------------------------------------------
-- API del cliente (anon): todas reciben el token de la mesa
-- -----------------------------------------------------------------------------

-- Carta + estado de la mesa. El stock se reduce a `available`.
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
           'available', p.stock is null or p.stock > 0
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

-- Crea un pedido de forma atómica: valida, comprueba stock, lo descuenta y abre la
-- sesión de la mesa si hace falta.
-- p_items: [{"productId": uuid, "quantity": 1..20}, ...]
-- Devuelve {"ok": true, "orderId", "totalCents"} o {"ok": false, "error", "productName"?}
--   error ∈ invalid_table | invalid_items | bill_requested | unavailable | out_of_stock
create or replace function public.place_order(p_token text, p_items jsonb, p_notes text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_table public.dining_tables;
  v_session public.table_sessions;
  v_order_id uuid;
  v_total bigint := 0;
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
  v_line record;
  v_lines jsonb;
begin
  v_table := public.lock_table_by_token(p_token);
  if v_table.id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_table');
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 30
     or (v_notes is not null and char_length(v_notes) > 280) then
    return jsonb_build_object('ok', false, 'error', 'invalid_items');
  end if;

  -- Cada línea: productId UUID y quantity entero 1..20.
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e -> 'productId') <> 'string'
       or (e ->> 'productId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or jsonb_typeof(e -> 'quantity') <> 'number'
       or (e ->> 'quantity') !~ '^\d{1,2}$'
       or (e ->> 'quantity')::int not between 1 and 20
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_items');
  end if;

  v_session := public.active_session(v_table.id);
  if v_session.status = 'bill_requested' then
    return jsonb_build_object('ok', false, 'error', 'bill_requested');
  end if;

  -- Agrupa líneas repetidas del mismo producto.
  select coalesce(jsonb_agg(jsonb_build_object('product_id', product_id, 'quantity', quantity)), '[]'::jsonb)
    into v_lines
  from (
    select (e ->> 'productId')::uuid as product_id, sum((e ->> 'quantity')::int)::int as quantity
    from jsonb_array_elements(p_items) e
    group by 1
  ) grouped;

  if exists (select 1 from jsonb_to_recordset(v_lines) as l(product_id uuid, quantity int) where l.quantity > 20) then
    return jsonb_build_object('ok', false, 'error', 'invalid_items');
  end if;

  -- Bloquea los productos en orden estable para evitar interbloqueos entre mesas.
  perform 1 from public.products p
  where p.id in (select l.product_id from jsonb_to_recordset(v_lines) as l(product_id uuid, quantity int))
  order by p.id
  for update;

  for v_line in
    select l.product_id, l.quantity, p.id as found_id, p.name, p.is_active, p.stock, p.price_cents
    from jsonb_to_recordset(v_lines) as l(product_id uuid, quantity int)
    left join public.products p on p.id = l.product_id
    order by p.name nulls first
  loop
    if v_line.found_id is null or not v_line.is_active then
      return jsonb_build_object('ok', false, 'error', 'unavailable', 'productName', v_line.name);
    end if;
    if v_line.stock is not null and v_line.stock < v_line.quantity then
      return jsonb_build_object('ok', false, 'error', 'out_of_stock', 'productName', v_line.name);
    end if;
    v_total := v_total + v_line.price_cents::bigint * v_line.quantity;
  end loop;

  if v_total > 2000000000 then
    return jsonb_build_object('ok', false, 'error', 'invalid_items');
  end if;

  if v_session.id is null then
    insert into public.table_sessions (table_id) values (v_table.id) returning * into v_session;
  end if;

  insert into public.orders (session_id, table_id, notes, total_cents)
  values (v_session.id, v_table.id, v_notes, v_total)
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, product_name, unit_price_cents, quantity)
  select v_order_id, p.id, p.name, p.price_cents, l.quantity
  from jsonb_to_recordset(v_lines) as l(product_id uuid, quantity int)
  join public.products p on p.id = l.product_id;

  update public.products p
     set stock = p.stock - l.quantity
    from jsonb_to_recordset(v_lines) as l(product_id uuid, quantity int)
   where p.id = l.product_id and p.stock is not null;

  return jsonb_build_object('ok', true, 'orderId', v_order_id, 'totalCents', v_total);
end;
$$;

-- Devuelve: ok | already_called | closed | invalid_table
create or replace function public.call_waiter(p_token text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_table public.dining_tables;
  v_session public.table_sessions;
begin
  v_table := public.lock_table_by_token(p_token);
  if v_table.id is null then
    return 'invalid_table';
  end if;

  v_session := public.active_session(v_table.id);
  if v_session.id is null then
    insert into public.table_sessions (table_id) values (v_table.id) returning * into v_session;
  end if;

  insert into public.waiter_calls (session_id, table_id, kind)
  values (v_session.id, v_table.id, 'waiter')
  on conflict (session_id, kind) where attended_at is null do nothing;

  if not found then
    return 'already_called';
  end if;
  return 'ok';
end;
$$;

-- Devuelve: ok | already_requested | nothing_to_pay | invalid_table
create or replace function public.request_bill(p_token text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_table public.dining_tables;
  v_session public.table_sessions;
begin
  v_table := public.lock_table_by_token(p_token);
  if v_table.id is null then
    return 'invalid_table';
  end if;

  v_session := public.active_session(v_table.id);
  if v_session.id is null or public.session_total_cents(v_session.id) = 0 then
    return 'nothing_to_pay';
  end if;
  if v_session.status = 'bill_requested' then
    return 'already_requested';
  end if;

  update public.table_sessions
     set status = 'bill_requested', bill_requested_at = now()
   where id = v_session.id;

  insert into public.waiter_calls (session_id, table_id, kind)
  values (v_session.id, v_table.id, 'bill')
  on conflict (session_id, kind) where attended_at is null do nothing;

  return 'ok';
end;
$$;

-- -----------------------------------------------------------------------------
-- API del personal
-- -----------------------------------------------------------------------------

-- Transiciones válidas: received → preparing → delivered; received|preparing → cancelled.
-- Cancelar devuelve el stock.
create or replace function public.set_order_status(p_order_id uuid, p_status public.order_status)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_session_status public.session_status;
begin
  if not public.is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Pedido no encontrado' using errcode = 'P0002';
  end if;

  select status into v_session_status from public.table_sessions where id = v_order.session_id;
  if v_session_status = 'closed' then
    raise exception 'La mesa ya está cerrada' using errcode = '22023';
  end if;

  if not (
    (v_order.status = 'received'  and p_status in ('preparing', 'cancelled')) or
    (v_order.status = 'preparing' and p_status in ('delivered', 'cancelled'))
  ) then
    raise exception 'Transición no permitida: % → %', v_order.status, p_status using errcode = '22023';
  end if;

  update public.orders set status = p_status where id = p_order_id;

  if p_status = 'cancelled' then
    update public.products p
       set stock = p.stock + i.quantity
      from (
        select product_id, sum(quantity)::int as quantity
        from public.order_items where order_id = p_order_id group by product_id
      ) i
     where p.id = i.product_id and p.stock is not null;
  end if;
end;
$$;

create or replace function public.attend_call(p_call_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  update public.waiter_calls
     set attended_at = now(), attended_by = auth.uid()
   where id = p_call_id and attended_at is null;
end;
$$;

-- Cobra y libera la mesa. Exige que no queden pedidos sin entregar.
create or replace function public.close_session(p_session_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session public.table_sessions;
begin
  if not public.is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select * into v_session from public.table_sessions where id = p_session_id for update;
  if not found or v_session.status = 'closed' then
    raise exception 'La mesa no tiene una cuenta abierta' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.orders
    where session_id = p_session_id and status in ('received', 'preparing')
  ) then
    raise exception 'Hay pedidos sin entregar' using errcode = '22023';
  end if;

  update public.waiter_calls
     set attended_at = now(), attended_by = auth.uid()
   where session_id = p_session_id and attended_at is null;

  update public.table_sessions
     set status = 'closed', closed_at = now(), closed_by = auth.uid()
   where id = p_session_id;
end;
$$;

-- Suma o resta stock de forma atómica (sin perder ventas concurrentes). Nunca baja de 0.
create or replace function public.adjust_stock(p_product_id uuid, p_delta integer)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_stock integer;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_delta is null or p_delta not between -1000 and 1000 or p_delta = 0 then
    raise exception 'Ajuste no válido' using errcode = '22023';
  end if;

  update public.products
     set stock = least(100000, greatest(0, coalesce(stock, 0) + p_delta))
   where id = p_product_id
  returning stock into v_stock;

  if not found then
    raise exception 'Producto no encontrado' using errcode = 'P0002';
  end if;
  return v_stock;
end;
$$;

-- Invalida el QR impreso de una mesa (por ejemplo, si alguien lo fotografió).
create or replace function public.rotate_table_token(p_table_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  update public.dining_tables
     set token = replace(gen_random_uuid()::text, '-', '')
   where id = p_table_id
  returning token into v_token;

  if not found then
    raise exception 'Mesa no encontrada' using errcode = 'P0002';
  end if;
  return v_token;
end;
$$;

-- -----------------------------------------------------------------------------
-- Permisos de ejecución: nada por defecto, solo lo previsto.
-- -----------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.get_table_state(text)              to anon, authenticated;
grant execute on function public.place_order(text, jsonb, text)     to anon, authenticated;
grant execute on function public.call_waiter(text)                  to anon, authenticated;
grant execute on function public.request_bill(text)                 to anon, authenticated;

grant execute on function public.staff_role()                       to authenticated;
grant execute on function public.is_staff()                         to authenticated;
grant execute on function public.is_admin()                         to authenticated;
grant execute on function public.set_order_status(uuid, public.order_status) to authenticated;
grant execute on function public.attend_call(uuid)                  to authenticated;
grant execute on function public.close_session(uuid)                to authenticated;
grant execute on function public.adjust_stock(uuid, integer)        to authenticated;
grant execute on function public.rotate_table_token(uuid)           to authenticated;

-- -----------------------------------------------------------------------------
-- Tiempo real (Supabase Realtime · Broadcast)
-- Los avisos NO llevan datos: solo dicen "algo cambió" y el cliente vuelve a
-- pedir el estado por las vías autorizadas. Canales:
--   table:<token>  → la pantalla de esa mesa
--   staff          → el panel del personal
--   menu           → todas las mesas (cambió la carta o el stock agotado)
-- -----------------------------------------------------------------------------
create or replace function public.broadcast(p_topic text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send('{}'::jsonb, 'changed', p_topic, false);
exception when others then
  -- El tiempo real nunca debe romper una escritura: los clientes tienen polling de respaldo.
  raise warning 'broadcast(%) falló: %', p_topic, sqlerrm;
end;
$$;

create or replace function public.notify_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_table_id uuid;
  v_token text;
begin
  perform public.broadcast('staff');

  if tg_table_name = 'products' then
    perform public.broadcast('menu');
    return null;
  end if;

  if tg_table_name = 'dining_tables' then
    return null;
  end if;

  v_table_id := case tg_op when 'DELETE' then (to_jsonb(old) ->> 'table_id')::uuid
                           else (to_jsonb(new) ->> 'table_id')::uuid end;
  select t.token into v_token from public.dining_tables t where t.id = v_table_id;
  if v_token is not null then
    perform public.broadcast('table:' || v_token);
  end if;
  return null;
end;
$$;

create trigger products_notify after insert or update or delete on public.products
  for each row execute function public.notify_change();
create trigger dining_tables_notify after insert or update or delete on public.dining_tables
  for each row execute function public.notify_change();
create trigger table_sessions_notify after insert or update or delete on public.table_sessions
  for each row execute function public.notify_change();
create trigger orders_notify after insert or update or delete on public.orders
  for each row execute function public.notify_change();
create trigger waiter_calls_notify after insert or update or delete on public.waiter_calls
  for each row execute function public.notify_change();
