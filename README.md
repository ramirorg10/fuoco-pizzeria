# 🔥 Fuoco · pedidos por QR para una pizzería

Cada mesa tiene un QR. Al escanearlo, el cliente ve la carta de pizzas y bebidas, pide desde el
celular, sigue el total que lleva la mesa, llama al mozo y pide la cuenta, todo **sin crear una
cuenta**. El personal ve el salón en tiempo real y los administradores manejan el stock, que el
cliente nunca ve salvo cuando un producto se agota.

| | |
| --- | --- |
| **App en producción** | https://fuoco-pizzeria-ivory.vercel.app |
| **Probar como cliente** | Botón «Probar como cliente · Mesa 1» en la portada |
| **Panel (administrador)** | `admin@fuoco.demo` · contraseña en la entrega |
| **Panel (mozo)** | `mozo@fuoco.demo` · contraseña en la entrega |

> Prueba rápida: abrí la Mesa 1 en el celular y el panel en la computadora. Pedí una pizza, llamá
> al mozo o pedí la cuenta, y mirá cómo aparece al instante en el panel.

---

## Qué hace

**Cliente (desde el QR, sin login)**
- Carta por categorías con precios en pesos. Los productos agotados aparecen como **«Sin stock»**.
- Carrito con cantidades y aclaraciones para la cocina. El pedido se envía en un toque.
- **Mi mesa**: total acumulado y cada pedido con su estado (recibido, en preparación, entregado),
  actualizado en vivo.
- **Llamar al mozo**: si ya lo llamaste, no se duplica.
- **Pedir la cuenta**: pide confirmación con el total. Después la carta queda solo para mirar.
- Si un producto se agota mientras armás el pedido, la app te avisa y lo saca del carrito.
- Cada producto muestra sus **etiquetas** (Sin TACC, Vegetariano, Vegano, Picante, Sin lactosa) y
  qué **alérgenos** contiene.
- **Pregúntele a Fuoco**: un chat (Google Gemini) que responde sobre la carta —celíacos, ingredientes,
  vegetariano, qué pica— usando solo los datos cargados y tratando al cliente de usted. Si no lo sabe,
  lo dice y ofrece **«Llamar al mozo»**, que le manda la pregunta al panel del personal.
- **Pedir desde el chat**: «quiero 2 muzzarellas y una cerveza» arma una propuesta con cantidades,
  precios y total. **Nunca se pide nada sin tocar «Confirmar pedido»**, que usa la misma acción y
  validaciones que el carrito (stock, mesa, cuenta pedida). «Agregar al carrito» la pasa al carrito
  para editarla antes de enviar.

**Mozo** (`/panel`)
- Salón en vivo: mesas libres, ocupadas, llamando o pidiendo la cuenta, con su consumo.
- Pedidos en curso: pasar a cocina, marcar entregado o cancelar. Cancelar devuelve el stock.
- Avisos: atender llamadas (si vienen del chat, con la consulta: «Mesa 3 pregunta: …») y **cobrar y liberar la mesa**. Para cobrar, todos los pedidos tienen
  que estar entregados o cancelados.

**Administrador** (además de lo anterior)
- **Carta y stock** (`/panel/carta`): ajustes rápidos −1/+1/+10 (atómicos), alertas de stock bajo,
  alta y edición de productos (con etiquetas y alérgenos) y ocultar productos. Un stock vacío significa «sin control», por ejemplo para bebidas.
- **Mesas y QR** (`/panel/mesas`): crear mesas, editar sus lugares (stepper −/+ en cada tarjeta),
  QR listos para imprimir con el logo, **regenerar QR** (invalida el anterior al instante), deshabilitar
  mesas y **eliminarlas** (con confirmación; se borra su QR y su historial, y no se puede con la cuenta abierta).

## Stack

- **Next.js 16** (App Router, Server Components, Server Actions, `proxy.ts`), **React 19** y **TypeScript** estricto.
- **Supabase**: Postgres, Auth y Realtime en el plan gratuito.
- **Tailwind CSS 4**, con **modo oscuro por defecto** y botón para pasar a claro (se recuerda en `localStorage`; los QR siempre se imprimen en claro). Tokens de diseño en `src/app/globals.css`
  (`@theme` + `@utility`); logo propio en SVG (`src/components/brand/logo.tsx`) e íconos de la app
  generados con las convenciones de Next (`icon.svg`, `apple-icon.tsx`, `opengraph-image.tsx`, `manifest.ts`).
- **Zod** para validar cualquier entrada externa.
- **Vitest + Testing Library**, y **PGlite** para probar la base de datos real en memoria.
- **GitHub Actions** (CI) y **Vercel** (hosting gratuito).

## Arquitectura

```
 Cliente (QR)                       Personal (login)
 /mesa/<token>                      /panel, /panel/carta, /panel/mesas
     │  Server Actions                  │  Server Actions + Server Components
     ▼                                  ▼
 Next.js (Vercel) ── supabase-js ──▶ Supabase Postgres
     ▲                                  │  RLS + funciones SQL (security definer)
     │  Realtime Broadcast              │  triggers ──▶ realtime.send()
     └──────────── «algo cambió» ◀──────┘
```

- **Todo pasa por el servidor.** El navegador solo usa Supabase para escuchar avisos en tiempo
  real. Los datos se leen y escriben desde Server Components y Server Actions.
- **Las reglas de negocio viven en Postgres.** Pedir, cancelar, cobrar y ajustar stock son
  funciones SQL transaccionales. Por ejemplo, `place_order` bloquea los productos con
  `FOR UPDATE` en orden estable, valida todo, descuenta el stock y crea el pedido en una única
  transacción: dos mesas no pueden llevarse la última Fugazzeta.
- **El tiempo real no lleva datos.** Los triggers emiten un aviso «changed» por Broadcast a
  `table:<token>`, `staff` o `menu`, y cada pantalla vuelve a pedir su estado por la vía
  autorizada. Si Realtime falla, la escritura no falla igual y hay polling de respaldo cada 15–20 s.

## Seguridad

| Riesgo | Cómo se resuelve |
| --- | --- |
| Llamar a funciones internas desde la API | `execute` revocado por defecto, también para funciones futuras. Un test verifica que `anon` solo puede ejecutar exactamente 4 funciones. |
| Ver el stock desde el cliente | El cliente **no puede leer ninguna tabla**. `get_table_state` solo devuelve `available: true/false`. Hay un test que lo comprueba. |
| Pedir desde fuera del local | El QR lleva un token aleatorio de 128 bits, no el número de mesa. Se puede **regenerar** o deshabilitar la mesa. |
| Que un cliente toque datos | Sin grants para `anon`: solo puede ejecutar 4 funciones y todas reciben el token. |
| Que un mozo vea los tokens de los QR | Sin `select` sobre la columna `token`. Solo admin la obtiene con `table_tokens()`. |
| Borrar mesas | Sin `delete` directo sobre ninguna tabla. Solo `delete_table()`, que exige `is_admin()` y rechaza mesas con la cuenta abierta. Un test fija la lista exacta de funciones que puede ejecutar un usuario autenticado. |
| Que un mozo cambie precios o stock | RLS y funciones con `is_admin()`. Grants **por columna**: nadie escribe `token`, totales ni estados de pedidos directamente; solo a través de funciones. |
| Usuarios registrados que no son personal | No hay registro público. Un usuario sin alta en `staff` no ve nada (RLS) y el panel lo manda a `/sin-acceso`. |
| Funciones `security definer` | Todas con `set search_path = ''` y `execute` revocado por defecto: solo se conceden las necesarias. |
| Open redirect tras el login | `safeNextPath` solo acepta rutas internas. |
| Fugas de errores | El usuario ve mensajes en español. El código técnico queda en el log del servidor. |
| El chat de la mesa | `POST /api/mesa/[token]/chat` valida token y mensaje con Zod (máx. 500 caracteres, historial de 10), arma el contexto **sin stock**, limita a 10 preguntas por minuto y mesa, corta a los 25 s (la función tiene `maxDuration = 30`) y ante cualquier error responde un mensaje amable con el botón del mozo. Las instrucciones le prohíben inventar, dar consejos médicos o asegurar «apto celíaco» sin etiqueta. |
| Clave de Gemini | `GEMINI_API_KEY` y `GEMINI_MODEL` son **solo de servidor** (sin `NEXT_PUBLIC_`), viajan en la cabecera `x-goog-api-key` y nunca aparecen en respuestas ni logs. |
| Consulta al mozo | `call_waiter(token, nota)` sigue siendo una de las 4 funciones de `anon`; la nota se recorta y se rechaza por encima de 300 caracteres (también con un `check` en la tabla). |
| Etiquetas de la carta | `dietary` y `allergens` con `check` de valores permitidos y grants por columna: solo admin las edita (RLS). |
| Claves | Solo la *publishable key*, que es pública por diseño. No se usa la *secret key*. `.env*` está en `.gitignore`. |

## El equipo de agentes

El proyecto se trabajó con Claude Code y tres agentes:

| Agente | Fichero | Rol |
| --- | --- | --- |
| **Orquestador** | [`CLAUDE.md`](CLAUDE.md) | Planifica, reparte tareas con criterios de aceptación, reenvía los fallos y decide cuándo algo está terminado. |
| **Develop** | [`.claude/agents/develop.md`](.claude/agents/develop.md) | Programa siguiendo sus normas: arquitectura, BD, validación, accesibilidad y tests. |
| **Testing** | [`.claude/agents/testing.md`](.claude/agents/testing.md) | Tiene las **20 DIRECTRICES** (D-01…D-20) que Develop debe cumplir. Revisa, ejecuta `lint`, `typecheck`, `test` y `build`, y devuelve `PASA` o `FALLA` con cada fallo localizado. |

El ciclo es Develop → Testing → (FALLA → Develop)… → PASA. Cada vuelta queda registrada en
[`docs/registro-agentes.md`](docs/registro-agentes.md).

## Tests

```bash
npm test          # unitarios + componentes + base de datos
npm run check     # lint + typecheck + test + build (lo mismo que la CI)
```

- **Base de datos** (`tests/db`): aplica la migración real sobre **PGlite** (Postgres en
  WebAssembly) con `auth.uid()`, roles y `realtime.send()` simulados. Prueba RLS, permisos, stock
  atómico (todo o nada), transiciones de pedidos, cobro, regeneración de QR, borrado de mesas, etiquetas de la carta,
  consultas al mozo y que Realtime caído
  no rompa nada.
- **Lógica** (`src/lib/__tests__`): carrito, precios, mensajes, vista del salón, validaciones y redirecciones seguras.
- **Componentes** (`src/components/__tests__`): flujo completo del cliente, chat «Pregúntele a Fuoco» (con pedidos),
  botones de acción y login, usando Testing Library como lo haría un usuario.
- **API** (`tests/api`): la ruta del chat con `fetch` simulado (respuesta correcta, error, timeout,
  sin clave, límite de frecuencia y token inválido). Los tests nunca llaman a Gemini de verdad.

## Puesta en marcha

### 1. Supabase (gratis)
1. Creá un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor**, ejecutá en orden los ficheros de `supabase/migrations/` y después `supabase/seed.sql`.
3. En **Authentication › Users › Add user**, creá `admin@fuoco.demo` y `mozo@fuoco.demo` con
   *Auto Confirm User*, y dales rol:
   ```sql
   insert into public.staff (user_id, role, display_name)
   select id, 'admin', 'Admin demo' from auth.users where email = 'admin@fuoco.demo';
   insert into public.staff (user_id, role, display_name)
   select id, 'mozo', 'Mozo demo' from auth.users where email = 'mozo@fuoco.demo';
   ```
4. En **Authentication › Sign In / Providers**, desactivá *Allow new users to sign up*. No hay
   registro público y, aunque la RLS deja sin acceso a cualquier cuenta que no sea del personal,
   conviene cerrarlo.
5. En **Realtime › Settings**, dejá activado *Allow public access*. Los canales solo transportan
   avisos sin datos.

### 2. Local
```bash
cp .env.example .env.local   # completá URL y publishable key
npm install
npm run dev                  # http://localhost:3000
```

### 3. Vercel (gratis)
1. Importá el repositorio en Vercel. Detecta Next.js solo.
2. Variables de entorno: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   Opcionales: `DEMO_TABLE_TOKEN` (botón de la portada) y `NEXT_PUBLIC_SITE_URL` (dominio de
   producción para los QR impresos y las URLs absolutas de la imagen Open Graph). Si no la definís,
   la metadata usa `VERCEL_PROJECT_PRODUCTION_URL`, que Vercel define solo en cada build.
   Para el chat: `GEMINI_API_KEY` (clave de [Google AI Studio](https://aistudio.google.com/apikey),
   **sin** `NEXT_PUBLIC_`) y, opcional, `GEMINI_MODEL` (por defecto `gemini-3.5-flash-lite`). Sin clave,
   el chat avisa que el asistente no está disponible y ofrece llamar al mozo.
3. **Settings › Deployment Protection › Vercel Authentication: desactivado**, para que la URL de
   producción sea pública.

## Decisiones y suposiciones

- **Sin registro público.** Es una herramienta interna: las cuentas del personal las da de alta un
  administrador. Los clientes no necesitan cuenta.
- **Una «sesión» por mesa** va desde el primer pedido o la primera llamada hasta que se cobra. El
  total es la suma de los pedidos no cancelados.
- **Después de pedir la cuenta no se aceptan más pedidos.** Si el cliente quiere algo más, llama al mozo.
- **El stock se descuenta al pedir**, no al entregar, para no vender lo que no hay. Si se cancela
  el pedido, el stock vuelve.
- **El cobro se registra, pero no se procesa ningún pago.** Integrar un medio de pago queda fuera del alcance.
- Precios en **centavos** (enteros) para evitar errores de redondeo, mostrados en pesos argentinos.
- La **Mesa 1 de demo** usa un token fijo, conocido y público, para que la portada pueda enlazarla.
  En un local real se regenera su QR desde «Mesas y QR» después de cargar los datos.
- **Fotos de las pizzas: Unsplash** (licencia Unsplash, uso libre), servidas desde su CDN
  (`images.unsplash.com`) con `next/image`; no se guardan en el repo. Los productos sin foto
  (bebidas o pizzas nuevas) muestran una ilustración por categoría.
- **El modelo solo propone pedidos**: devuelve ids y cantidades. El servidor los valida contra la carta
  real (descarta ids inventados o agotados, suma repetidos, tope de 10 por línea y 10 líneas) y pone
  nombre y precio desde la base. Con un pedido válido, el texto del modelo no se muestra: va un
  mensaje fijo con el resumen armado desde la base, para que nunca suene a pedido ya hecho.
  Con la cuenta pedida no ofrece pedidos. El envío es siempre la
  Server Action `placeOrder`, tras el toque del cliente: el chat no tiene otro camino de escritura.
- **Trato de usted solo en el chat** (prompt y textos fijos del asistente); el resto de la app mantiene el voseo.
- **Asistente con Gemini por REST** (`fetch`, sin SDK ni dependencias nuevas) y salida JSON
  estructurada `{ answer, needsWaiter }`. Si la respuesta no se puede interpretar, se trata como «no sé»
  y se ofrece el mozo. El historial vive solo en el navegador de la mesa: no se guarda en la base.
- **Límite de frecuencia en memoria**, por instancia del servidor: en Vercel cada instancia lleva su
  propia cuenta, así que el tope real puede ser algo mayor. Alcanza para frenar abusos de una mesa; un
  límite global necesitaría un almacén compartido (por ejemplo, Redis).
- **Etiquetas de la demo**: cargadas con criterio conservador. Las pizzas comunes no llevan «Sin TACC»
  porque la masa es de harina de trigo; la única pizza apta celíacos es la **Muzzarella sin TACC**
  (masa de premezcla sin gluten, preparada aparte), que agrega la migración `20261127040000_pizza_sin_tacc.sql`.
  Ante la duda, el asistente deriva al mozo.
- El cliente ve «Sin stock» pero **nunca cuántas unidades quedan**. Si pide más de lo que hay,
  el mensaje nombra el producto sin dar la cifra.
