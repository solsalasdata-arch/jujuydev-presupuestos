# JujuyDev · Presupuestos transparentes

Gestión y rendición de cuentas de los presupuestos de eventos tech de la comunidad **JujuyDev**
(ej. *Hackathon D3 Pack con Solana*): cotizaciones, gastos reales con foto de boleta y una vista
pública de solo lectura para la comunidad y los sponsors. Las boletas originales son privadas.

**Stack:** Vite · React 19 · TypeScript · Tailwind CSS v4 · Lucide · Recharts · Supabase (Postgres + Auth + Storage) · jsPDF.

## Funcionalidades

| Módulo | Ruta | Qué hace |
| --- | --- | --- |
| Inicio | `/` | Lista de eventos publicados. |
| Modo Transparencia | `/evento/:id` | Público, sin login para eventos publicados. Presupuesto del sponsor, total gastado, saldo, gráficos por categoría, tabla de gastos filtrable, cotizaciones consultadas y exportación a **CSV** / **PDF** sin datos de uso interno. |
| Modo Organizador | `/organizador` | Login con Supabase Auth. Crear / editar / eliminar eventos y monto del sponsor. |
| · Resumen | `/organizador/evento/:id` | Dashboard + “cotizado (elegidas)” vs. gastado real. |
| · Cotizaciones | `?tab=cotizaciones` | Precios consultados a proveedores, “más barata”, marcar la elegida (una por categoría) y registrar el gasto desde la cotización. |
| · Gastos | `?tab=gastos` | Fecha, proveedor, categoría, monto, cotización asociada y foto de la boleta (se comprime en el navegador y se sube al bucket privado `boletas`). |
| · Evento | `?tab=evento` | Datos del evento, sponsor, moneda (ARS/USD/USDC/SOL) y visibilidad pública. |

Categorías: Coffee Break, Almuerzo, Logística, Premios, Otros.

## Puesta en marcha

```bash
npm install
cp .env.example .env   # completar con los datos de Supabase
npm run dev
```

Sin variables de Supabase la app arranca en **modo demo** (datos de ejemplo en `localStorage`, clave
de organizador `jujuydev`, configurable con `VITE_DEMO_ORGANIZER_KEY`). Sirve para probar la UI sin backend.

### Configurar Supabase

1. Crear un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor** → ejecutar [`schema.sql`](./schema.sql) y, a continuación, las dos migraciones
   indicadas abajo, en orden. Opcional: ejecutar [`seed.sql`](./seed.sql) para cargar el hackathon de ejemplo.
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

- Sin el rol organizador, solo se pueden leer eventos publicados y sus cotizaciones y gastos a través de
  `published_events`, `published_quotes` y `published_expenses`. Esas vistas exponen una lista explícita
  de campos y no incluyen notas internas ni referencias a comprobantes. CSV y PDF usan el mismo contrato.
- Los eventos nuevos nacen privados. Los organizadores pueden previsualizarlos; para el público,
  `/evento/:id` muestra “no encontrado” hasta su publicación. Publicar un evento no publica sus boletas.
- Solo los usuarios listados en `public.organizers` pueden acceder a boletas originales mediante una
  descarga autenticada en el panel. El navegador crea la vista previa localmente; no se generan enlaces públicos.
- Los montos admiten hasta dos decimales y formatos como `1.500.000,50`, `1500000.5` o `1,500,000.50`.
  La moneda del evento se bloquea cuando tiene cotizaciones o gastos; no se convierten importes existentes.

### Actualizar una instancia existente

Aplicá estas migraciones en **Supabase → SQL Editor** con un rol administrador de base, antes de desplegar
el frontend nuevo. No vuelvas a correr `schema.sql` para una instancia existente.

1. [`001_public_contract.sql`](./migrations/001_public_contract.sql): reduce la lectura pública a las tres
   vistas y cambia el bucket existente `boletas` a privado, sin mover archivos ni modificar el estado de
   eventos existentes.
2. [`002_lock_event_currency.sql`](./migrations/002_lock_event_currency.sql): protege cambios de moneda
   con movimientos dentro de la base.

Coordiná el cambio con el despliegue: el frontend anterior todavía consulta las tablas directamente y
usa URLs públicas. Después verificá en sesión anónima que las rutas anteriores de boletas sean rechazadas
por Storage, y en el panel que las boletas existentes se sigan abriendo. Los archivos que alguien ya
descargó o que quedaron en cachés públicas anteriores no se pueden recuperar con este cambio: revisá
los enlaces históricos si hubo documentos sensibles y, si se necesita invalidar contenido en CDN,
coordiná su purga con el proveedor.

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
| `npm test` | Pruebas de montos, lectura demo y exportación CSV |
| `npm run preview` | Sirve el build |
