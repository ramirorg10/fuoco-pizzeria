-- =============================================================================
-- Pizza sin TACC en la carta, para que el cliente (y el asistente) tengan una
-- opción apta celíacos. Idempotente: si ya hay un producto con ese nombre, no hace nada.
-- =============================================================================
insert into public.products (name, description, category, price_cents, stock, position, dietary, allergens)
select
  'Muzzarella sin TACC',
  'Masa de premezcla sin gluten, salsa de tomate, muzzarella, tomate fresco y albahaca. Se prepara aparte.',
  'pizza',
  1500000,
  10,
  9,
  array['sin_tacc', 'vegetariano'],
  array['lactosa']
where not exists (select 1 from public.products where name = 'Muzzarella sin TACC');
