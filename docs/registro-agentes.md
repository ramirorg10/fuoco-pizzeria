# Registro del equipo de agentes

Cada vuelta del ciclo **Develop → Testing → (FALLA → Develop) → PASA**, como indica `CLAUDE.md`.
Los IDs `D-XX` son las DIRECTRICES de `.claude/agents/testing.md`.

## Tarea 1 · Primera versión completa de la app

**Criterios:** pedidos por QR sin cuenta, stock oculto al cliente y venta atómica, panel del
personal con roles mozo y admin, carta, stock y mesas para admin, RLS y funciones SQL, tiempo real
con polling de respaldo, sin claves en el repo y CI.

### Vuelta 1 · Develop
Entrega: esquema y migración (`20261127000000_fuoco.sql`), pantalla de la mesa, panel del salón,
carta y stock, mesas con QR, login, CI, 137 tests.

### Vuelta 1 · Testing → **FALLA**
Comprobaciones: lint ✅ · typecheck ✅ · test ✅ (137) · build ✅

| ID | Fallo |
| --- | --- |
| D-06 | `broadcast()` y `notify_change()` se crearon después del `revoke` global y quedaban ejecutables por `anon`. Cualquiera podía forzar avisos de tiempo real vía `/rest/v1/rpc/broadcast`. |
| D-04 | `/panel` dependía del layout para comprobar la sesión. Next 16 no garantiza que el layout se vuelva a renderizar al navegar. |
| D-03 | `DEMO_TABLE_TOKEN` y `NEXT_PUBLIC_SITE_URL` se leían directamente de `process.env`, sin validar. `NEXT_PUBLIC_SUPABASE_ANON_KEY` no estaba documentada. |
| D-07 | `loginSchema` no limitaba la longitud del email ni de la contraseña. |
| D-15 | `centsToInput` no tenía tests. |
| D-16 | `ProductForm` y `TableForm` no tenían tests de interacción. |

Sugerencias aceptadas:
- Los botones −1/+1 convertían un producto «sin control» en «Sin stock».
- Se podía deshabilitar una mesa con la cuenta abierta.
- El mozo podía leer los tokens de los QR.
- Claves de lista por nombre.
- Tono mixto entre tuteo y voseo.
- Foco en las confirmaciones.
- Patrón ARIA de pestañas incompleto.
- `$ 12.500,5` en lugar de `$ 12.500,50`.
- Número de mesa duplicado mostrado como error general.
- Validación booleana en las acciones.

### Vuelta 2 · Develop
- Migración nueva `20261127010000_hardening.sql` (D-14: no se edita la ya aplicada):
  - `revoke` de `broadcast` y `notify_change`, y `alter default privileges` para que ninguna función futura sea ejecutable por defecto.
  - `adjust_stock` rechaza productos sin control.
  - Trigger que impide deshabilitar una mesa con la cuenta abierta.
  - El token del QR solo es visible para admin, a través de `table_tokens()`.
  - Tests nuevos, entre ellos uno que comprueba que `anon` solo puede ejecutar las 4 funciones previstas.
- `requireStaff`/`requireAdmin` en la página y en la capa de datos (`src/lib/staff/queries.ts`).
- Variables opcionales validadas con Zod en `src/lib/env.ts`.
- Límites en el login.
- `centsToInput` movida a `money.ts`, con tests de ida y vuelta.
- Tests de `ProductForm` y `TableForm`.
- Todas las sugerencias anteriores aplicadas.

### Vuelta 2 · Testing → **PASA**
Comprobaciones: lint ✅ · typecheck ✅ · test ✅ (157) · build ✅ · D-01…D-20 ✅

Testing revisó de nuevo todo el código, no solo los fallos anteriores. Comprobó con PGlite que
quitar el `select` sobre `token` no rompe al admin, y que `authenticated` solo puede ejecutar las 13
funciones previstas.

Sugerencias aplicadas por el Orquestador antes del commit:
- el foco vuelve al botón cuando termina la acción;
- `NEXT_PUBLIC_SITE_URL` y desactivar el registro de usuarios, documentados en el README;
- la regla `no-unused-vars` pasa a `error`.

**Tarea 1 terminada.**

---

## Tarea 2 · Rediseño, logo, lugares editables y fotos de las pizzas

Pedido de la persona tras ver la app en producción: diseño más moderno y logo propio, poder editar
los comensales de cada mesa desde «Mesas y QR», y una foto de cada pizza que corresponda a su nombre.
El Orquestador eligió y verificó en el navegador una foto de Unsplash por pizza (el contenedor no
tiene red hacia Unsplash) y se las pasó a Develop.

### Vuelta 1 · Testing → **FALLA**
Comprobaciones: lint ✅ · typecheck ✅ · test ✅ (191) · build ⚠️ · D-01 ❌, resto ✅ o N/A

- [D-01] `src/app/layout.tsx`: el build avisa que falta `metadataBase` (lo exige la nueva imagen OG)
  y las URLs sociales resolvían a `localhost`.

Sugerencias que el Orquestador reenvió también: `remotePatterns` limitado a `/photo-**`, `alt=""`
en la miniatura de la carta y región `role="status"` fija en la mesa.

### Vuelta 2 · Testing → **PASA**
Comprobaciones (build limpio): lint ✅ · typecheck ✅ · test ✅ (196) · build ✅ sin avisos · D-01…D-20 ✅ o N/A

- `metadataBase` resuelto con `NEXT_PUBLIC_SITE_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → localhost,
  validado en `env.ts` y documentado.
- Sugerencias de la vuelta 1 aplicadas.

**Tarea 2 terminada.**

---

## Tarea 3 · Logo al imprimir, eliminar mesa y modo oscuro por defecto

Pedido de la persona tras imprimir los QR: la primera tarjeta de cada hoja salía sin isotipo; poder
eliminar una mesa (no solo deshabilitarla); y que la app arranque en modo oscuro.

### Vuelta 1 · Testing → **PASA**
Comprobaciones (build limpio): lint ✅ · typecheck ✅ · test ✅ (218) · build ✅ sin avisos · D-01…D-20 ✅ o N/A

- Isotipo con relleno sólido en impresión (Chrome pierde los degradés SVG al paginar).
- `delete_table(uuid)` solo para admin, rechaza cuentas abiertas; sin `DELETE` directo.
- Tema oscuro por defecto con botón para pasar a claro; la impresión sale siempre en claro.

La migración `20261127020000_delete_table.sql` la aplicó el Orquestador en Supabase antes del deploy.

**Tarea 3 terminada.**

---

## Tarea 4 · Llamar al mozo y pedir la cuenta desde la carta

Pedido de la persona: poder llamar al mozo y pedir la cuenta desde Pizzas y Bebidas sin ir a «Mi
mesa», que queda igual que antes.

### Vuelta 1 · Testing → **PASA**
Comprobaciones: lint ✅ · typecheck ✅ · test ✅ (223) · build ✅ sin avisos

Sugerencia que el Orquestador convirtió en ajuste antes del commit: la confirmación de la cuenta
sobrevivía a un cobro hecho por el mozo y podía reaparecer en la cuenta siguiente.

### Vuelta 2 · Testing → **PASA**
Comprobaciones (build limpio): lint ✅ · typecheck ✅ · test ✅ (230) · build ✅ sin avisos

**Tarea 4 terminada.**

---

## Tarea 5 · Asistente de la carta con Gemini

Pedido de la persona: un chat que responda dudas de la carta (apto celíaco, vegetariano, etc.). Si
no sabe, lo dice y ofrece «Llamar al mozo», y el mozo recibe la consulta en su panel.

### Vuelta 1 · Testing → **FALLA**
Comprobaciones: lint ✅ · typecheck ✅ · test ✅ (294) · build ✅ sin avisos

- [D-07] El tope del cuerpo del chat dependía solo de `Content-Length`; un envío chunked sin esa
  cabecera se leía entero.
- [D-11] El código que maneja `GEMINI_API_KEY` no importaba `server-only`.

Sugerencias que el Orquestador pasó a Develop: el aviso de «mozo en camino» quedaba tapado por el
chat, y «Cerveza artesanal» no debe figurar como vegana (igual criterio que el vino).

### Vuelta 2 · Testing → **PASA**
Comprobaciones (build limpio): lint ✅ · typecheck ✅ · test ✅ (297) · build ✅ sin avisos · D-01…D-20 ✅ o N/A

- Lectura del cuerpo por stream con corte a 32 KB (413) antes de parsear.
- `getGeminiEnv` en `src/lib/chat/env.ts` con `import "server-only"`; también en `gemini.ts`.
- Sin claves en el repo ni en el historial.

La migración `20261127030000_menu_info.sql` la aplica el Orquestador en Supabase antes del deploy.
La clave `GEMINI_API_KEY` la carga la persona en Vercel; sin ella el chat responde «no disponible»
y ofrece llamar al mozo.

**Tarea 5 terminada.**

---

## Tarea 6 · Modelo de Gemini vigente

En producción, con la clave cargada, Gemini respondía 404: `gemini-2.5-flash` ya no se ofrece a
claves nuevas. Se cambia el modelo por defecto a `gemini-3.5-flash`, la petición usa
`thinkingLevel: "minimal"` y `maxOutputTokens: 1024`, y los fallos dejan un motivo corto en el log
(sin texto del usuario, del modelo ni la clave; D-09).

### Vuelta 1 · Testing → **PASA**
Comprobaciones (build limpio): lint ✅ · typecheck ✅ · test ✅ (307) · build ✅ sin avisos

**Tarea 6 terminada** (pendiente confirmar la primera respuesta real en producción).

---

## Tarea 7 · Pizza sin TACC, espera de Gemini y modelo Flash-Lite

Pedidos de la persona: una pizza sin TACC en la carta para que el chat la recomiende, y usar
`gemini-3.5-flash-lite` (más cupo con su clave). En producción, Gemini tardaba más de 12 s y todo
terminaba en `gemini timeout`: la espera sube a 25 s con `maxDuration = 30`.

### Vuelta 1 · Testing → **PASA**
Comprobaciones (build limpio): lint ✅ · typecheck ✅ · test ✅ (311) · build ✅ sin avisos

La migración `20261127040000_pizza_sin_tacc.sql` (idempotente) la aplicó el Orquestador en Supabase.

**Tarea 7 terminada.**

---

## Tarea 8 · Pedir desde el chat, con confirmación y trato de usted

Pedidos de la persona: poder pedir desde el chat, siempre confirmando antes de enviar; que el chat
trate de usted; y que el bot no diga que ya avisó al mozo (solo pasa si el cliente toca el botón).

### Vuelta 1 · Testing → **PASA**
Comprobaciones (build limpio): lint ✅ · typecheck ✅ · test ✅ (371) · build ✅ sin avisos

- El modelo propone; el servidor valida contra la carta real; solo «Confirmar pedido» escribe, y
  usa la misma Server Action `placeOrder` que el carrito.
- Sugerencias anotadas para más adelante: mensajes de Zod del chat aún en voseo (no visibles) y
  «Agregar al carrito» en dos tarjetas seguidas sin re-render.

**Tarea 8 terminada.**

---

## Tarea 9 · La propuesta de pedido no debe sonar a pedido hecho

En producción el bot dijo «Registré 2 pizzas…» junto a la tarjeta «Confirmar pedido». Se suman las
dos sugerencias de Testing de la Tarea 8.

### Vuelta 1 · Testing → **FALLA**
- [D-15] El filtro por palabras (`SOUNDS_DONE`) dejaba pasar «Le pedí…», «ya está en la cocina»,
  «Confirmé…», etc., y además reemplazaba frases correctas con «enviarlo».

### Vuelta 2 · Testing → **PASA**
Comprobaciones (build limpio): lint ✅ · typecheck ✅ · test ✅ (391) · build ✅ sin avisos

- Con un pedido válido el texto del modelo nunca llega al cliente: texto fijo de usted + resumen
  armado con nombres y cantidades de la BD.
- Mensajes de Zod del chat en usted; el carrito suma con `add` + cantidad (dos tarjetas no se pisan).

**Tarea 9 terminada.**
