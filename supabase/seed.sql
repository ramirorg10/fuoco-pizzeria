-- Datos de demostración. Ejecutar después de la migración (SQL Editor o `supabase db reset`).

insert into public.products (name, description, category, price_cents, stock, position) values
  ('Muzzarella',        'Salsa de tomate, muzzarella y aceitunas.',                     'pizza', 1200000, 30, 1),
  ('Napolitana',        'Muzzarella, rodajas de tomate, ajo y albahaca.',               'pizza', 1450000, 20, 2),
  ('Fugazzeta',         'Rellena de muzzarella con cebolla dorada y orégano.',          'pizza', 1550000, 15, 3),
  ('Calabresa',         'Muzzarella y longaniza calabresa con un toque de ají.',        'pizza', 1500000, 12, 4),
  ('Margherita',        'Tomate San Marzano, fior di latte y albahaca fresca.',         'pizza', 1400000, 18, 5),
  ('Cuatro quesos',     'Muzzarella, provolone, roquefort y parmesano.',                'pizza', 1650000, 10, 6),
  ('Jamón y morrones',  'Muzzarella, jamón cocido y morrones asados.',                  'pizza', 1550000, 14, 7),
  ('Rúcula y crudo',    'Muzzarella, rúcula, jamón crudo y lascas de parmesano.',       'pizza', 1800000, 0,  8),
  ('Agua sin gas',      'Botella de 500 ml.',                                           'bebida', 250000, null, 1),
  ('Agua con gas',      'Botella de 500 ml.',                                           'bebida', 250000, null, 2),
  ('Gaseosa cola',      'Lata de 354 ml.',                                              'bebida', 300000, null, 3),
  ('Limonada',          'Con menta y jengibre, jarra de 1 litro.',                      'bebida', 650000, null, 4),
  ('Cerveza artesanal', 'IPA de la casa, pinta.',                                       'bebida', 550000, null, 5),
  ('Copa de vino tinto','Malbec de Mendoza.',                                           'bebida', 600000, null, 6);

-- La única pizza apta celíacos (masa de premezcla sin gluten, preparada aparte). La migración
-- 20261127040000_pizza_sin_tacc ya la crea: este insert solo la agrega si falta, sin duplicarla.
insert into public.products (name, description, category, price_cents, stock, position, dietary, allergens)
select 'Muzzarella sin TACC',
       'Masa de premezcla sin gluten, salsa de tomate, muzzarella, tomate fresco y albahaca. Se prepara aparte.',
       'pizza', 1500000, 10, 9, array['sin_tacc', 'vegetariano'], array['lactosa']
where not exists (select 1 from public.products where name = 'Muzzarella sin TACC');

-- Etiquetas dietarias y alérgenos de la carta de demostración (las mismas que carga la migración menu_info).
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

-- La mesa 1 tiene un token fijo para poder enlazarla desde la portada (DEMO_TABLE_TOKEN).
insert into public.dining_tables (number, seats, token) values
  (1, 4, 'f0cc0de1a0e14b6f9a2c3d4e5f6a7b8c');
insert into public.dining_tables (number, seats)
select n, case when n % 3 = 0 then 6 else 4 end from generate_series(2, 10) as n;

-- Personal: crea primero los usuarios en Supabase › Authentication › Users y luego:
-- insert into public.staff (user_id, role, display_name)
-- select id, 'admin', 'Admin demo' from auth.users where email = 'admin@fuoco.demo';
-- insert into public.staff (user_id, role, display_name)
-- select id, 'mozo', 'Mozo demo' from auth.users where email = 'mozo@fuoco.demo';
