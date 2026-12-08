# Kount · Presupuestos transparentes

**Kount** es una app abierta de gestión y rendición de cuentas de presupuestos para eventos de comunidades. Nació en la comunidad **JujuyDev**
(ej. *Hackathon D3 Pack con Solana*): cotizaciones, gastos reales con foto de boleta y una vista
pública de solo lectura para la comunidad y los sponsors.

**Stack:** Vite · React 19 · TypeScript · Tailwind CSS v4 · Lucide · Recharts · Supabase (Postgres + Auth + Storage) · jsPDF.

## Funcionalidades

| Módulo | Ruta | Qué hace |
| --- | --- | --- |
| Inicio | `/` | Lista de eventos publicados. |
| Modo Transparencia | `/evento/:id` | Público, sin login. Presupuesto del sponsor, total gastado, saldo, gráficos por categoría, tabla de gastos filtrable, modal con la foto de cada boleta, cotizaciones consultadas y exportación a **CSV** / **PDF**. |
| Modo Organizador | `/organizador` | Login con Supabase Auth. Crear / editar / eliminar eventos y monto del sponsor. |
| · Resumen | `/organizador/evento/:id` | Dashboard + “cotizado (elegidas)” vs. gastado real. |
| · Cotizaciones | `?tab=cotizaciones` | Precios consultados a proveedores, “más barata”, marcar la elegida (una por categoría) y registrar el gasto desde la cotización. |
| · Gastos | `?tab=gastos` | Fecha, proveedor, categoría, monto, cotización asociada y foto de la boleta (se comprime en el navegador y se sube al bucket `boletas`). |
| · Evento | `?tab=evento` | Datos del evento, sponsor, moneda (ARS/USD/USDC/SOL) y visibilidad pública. |

Categorías: Coffee Break, Almuerzo, Logística, Premios, Merch y diseño, Otros.

**Presupuestos pendientes:** una cotización sin precio queda como *pedida* (pendiente de respuesta), con el
contacto del proveedor (si es un teléfono, se muestra como link de WhatsApp). Sirve para llevar el seguimiento
de a quién se le pidió presupuesto. No se puede elegir ni registrar como gasto hasta cargarle el precio.
Si tu base se creó con una versión anterior, volvé a correr `schema.sql` (es idempotente e incluye la migración).
Opcional: [`seed-grokbot.sql`](./seed-grokbot.sql) carga el meetup Grok Bot x UCASAL con los pedidos de presupuesto.

## Puesta en marcha

```bash
npm install
cp .env.example .env   # completar con los datos de Supabase
npm run dev
```

Sin variables de Supabase la app arranca en **modo demo** (datos de ejemplo en `localStorage`, clave
de organizador `kount`, configurable con `VITE_DEMO_ORGANIZER_KEY`). Sirve para probar la UI sin backend.

### Configurar Supabase

1. Crear un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor** → pegar y ejecutar [`schema.sql`](./schema.sql) (crea tablas, RLS, función
   `toggle_quote_selection`, vista `event_summary` y el bucket público `boletas` con sus políticas).
   Opcional: ejecutar [`seed.sql`](./seed.sql) para cargar el hackathon de ejemplo.
3. **Authentication → Users → Add user**: crear el usuario organizador (email + contraseña).
   Recomendado: desactivar *Allow new users to sign up* en Authentication → Sign In / Providers.
4. Habilitarlo como organizador:
   ```sql
   insert into public.organizers (user_id)
   select id from auth.users where email = 'tu-mail@ejemplo.com';
   ```
5. En **Project Settings → API** copiar `Project URL` y `anon public key` a `.env`:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

### Seguridad (RLS)

- `anon` solo puede **leer** eventos con `is_public = true`, sus gastos, cotizaciones y fotos.
- Solo los usuarios listados en `public.organizers` pueden crear, editar o borrar (tablas y Storage).
- Un evento con `is_public = false` es invisible para el público (el link `/evento/:id` muestra “no encontrado”).

## Deploy

Es una SPA estática (`npm run build` → `dist/`). Incluye `vercel.json` y `public/_redirects` (Netlify)
para que `/evento/:id` funcione al recargar. Cargar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`
como variables de entorno del hosting.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Type-check + build de producción |
| `npm run lint` | oxlint |
| `npm run preview` | Sirve el build |
