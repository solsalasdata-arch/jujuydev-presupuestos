# JujuyDev · Presupuestos transparentes

Gestión y rendición de cuentas de los presupuestos de eventos tech de la comunidad **JujuyDev**
(ej. *Hackathon D3 Pack con Solana*): cotizaciones, gastos reales con foto de boleta y una vista
pública de solo lectura para la comunidad y los sponsors. Las boletas originales son privadas.

**Stack:** Vite · React 19 · TypeScript · Tailwind CSS v4 · Lucide · Recharts · Supabase (Postgres + Auth + Storage) · jsPDF.

## Funcionalidades

| Módulo | Ruta | Qué hace |
| --- | --- | --- |
| Inicio | `/` | Buscador de rendiciones por nombre del evento, lugar o sponsor. |
| Modo Transparencia | `/evento/:id` | Público, sin login para eventos publicados. Presupuesto del sponsor, total gastado, saldo, gráficos por categoría, tabla de gastos filtrable, cotizaciones consultadas y exportación a **CSV** / **PDF** sin datos de uso interno. |
| Modo Organizador | `/organizador` | Login con Supabase Auth. Crear / editar / eliminar eventos y monto del sponsor. |
| · Resumen | `/organizador/evento/:id` | Dashboard + “cotizado (elegidas)” vs. gastado real. |
| · Cotizaciones | `?tab=cotizaciones` | Precios consultados a proveedores, “más barata”, marcar la elegida (una por categoría) y registrar el gasto desde la cotización. |
| · Gastos | `?tab=gastos` | Fecha, proveedor, categoría, monto, cotización asociada y foto de la boleta (se comprime en el navegador y se sube al bucket privado `boletas`). |
| · Evento | `?tab=evento` | Datos del evento, sponsor, moneda (ARS/USD/USDC/SOL) y visibilidad pública. |

Categorías: Coffee Break, Almuerzo, Logística, Premios, Otros.

## Puesta en marcha

```bash
nvm install
nvm use
npm ci
cp .env.example .env   # completar con los datos de Supabase
npm run dev
```

En desarrollo, sin variables de Supabase, la app arranca en **modo demo** (datos de ejemplo en
`localStorage`, clave de organizador `jujuydev`, configurable con `VITE_DEMO_ORGANIZER_KEY`). Para
publicar un demo, configurá explícitamente `VITE_KOUNT_MODE=demo`. Un build de producción sin configuración
válida de Supabase muestra un aviso y no permite cargar ni guardar datos de ejemplo.

### Configurar Supabase

1. Crear un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor** → ejecutar [`schema.sql`](./schema.sql) y, a continuación, las migraciones
   indicadas abajo, en orden. Opcional: ejecutar [`seed.sql`](./seed.sql) para cargar el hackathon de ejemplo.
3. **Authentication → Users → Add user**: crear el usuario organizador (email + contraseña).
   Recomendado: desactivar *Allow new users to sign up* en Authentication → Sign In / Providers.
4. Habilitarlo como organizador:
   ```sql
   insert into public.organizers (user_id)
   select id from auth.users where email = 'tu-mail@ejemplo.com';
   ```
5. En **Project Settings → API** copiar `Project URL` y la clave pública `anon` o `publishable` a `.env`.
   Nunca uses una clave `service_role` ni `sb_secret_…` en variables del frontend.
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
3. [`003_receipt_cleanup.sql`](./migrations/003_receipt_cleanup.sql): registra las subidas y la limpieza
   pendiente de las boletas. Aplicala en la misma ventana que el frontend nuevo: la versión anterior no
   reserva archivos y, una vez aplicada, no podrá subir nuevas boletas. Los archivos adjuntos existentes se conservan.
4. [`004_expense_quote_integrity.sql`](./migrations/004_expense_quote_integrity.sql): exige que los gastos
   y sus cotizaciones pertenezcan al mismo evento y categoría.
   La migración 004 se detiene sin modificar datos si encuentra vínculos históricos inconsistentes.
5. [`005_function_privileges.sql`](./migrations/005_function_privileges.sql): fija el `search_path` de
   las funciones de roles y selección, y quita el acceso anónimo a la selección de cotizaciones. Si ya
   aplicaste 001–004, ejecutá solo 005. Puede repetirse, no reescribe tablas ni requiere un despliegue
   simultáneo. La función de roles sigue disponible para las vistas públicas.

Ante una regresión tras 005, revertí únicamente el parámetro de la función afectada con
`ALTER FUNCTION public.is_organizer() SET search_path = public;` o
`ALTER FUNCTION public.toggle_quote_selection(uuid) SET search_path = public;`. No restaures el acceso
de `PUBLIC` a las RPC: los clientes no lo necesitan.

Si todavía no aplicaste 001, coordiná el cambio con el despliegue: el frontend anterior a esa migración
consulta las tablas directamente y usa URLs públicas. Después verificá que las rutas anteriores sean rechazadas
por Storage, y en el panel que las boletas existentes se sigan abriendo. Los archivos que alguien ya
descargó o que quedaron en cachés públicas anteriores no se pueden recuperar con este cambio: revisá
los enlaces históricos si hubo documentos sensibles y, si se necesita invalidar contenido en CDN,
coordiná su purga con el proveedor.

Para revisar vínculos antes de 004, listá los gastos afectados y corregí o desvinculá los registros tras
revisarlos (no se cambian automáticamente):

```sql
select x.id as expense_id, q.id as quote_id
from public.expenses x join public.quotes q on q.id = x.quote_id
where (x.event_id, x.category) is distinct from (q.event_id, q.category);
```

### Limpieza de comprobantes

Quitar, reemplazar o borrar una boleta registra su ruta para limpieza en la misma transacción que el
gasto. Una subida interrumpida queda reservada durante 15 minutos y luego pasa a limpieza si no se adjuntó.
El panel autenticado procesa la cola al entrar y cada minuto; si Storage falla, la tarea permanece
pendiente y se reintenta tras cinco minutos mientras haya un organizador conectado o al volver al panel.
Esto no borra archivos históricos sin referencia: para revisarlos primero, sin borrar nada:

```sql
select o.name from storage.objects o
where o.bucket_id = 'boletas'
  and not exists (select 1 from public.expenses x where x.receipt_path = o.name)
  and not exists (select 1 from public.receipt_cleanup r where r.path = o.name);
```

Verificá respaldo y retención antes de eliminar esos archivos desde Storage; no borres directamente en
`storage.objects`. No se configuró un borrado programado fuera del panel.

## Deploy

Es una SPA estática (`npm run build` → `dist/`). Incluye `vercel.json` y `public/_redirects` (Netlify)
para que `/evento/:id` funcione al recargar. Cargar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`
como variables de entorno del hosting.
Usá Node 24 (la versión de desarrollo y CI está fijada en `.nvmrc`). Después del despliegue, comprobá
que la portada lista eventos reales y que el panel puede subir, abrir y quitar una boleta de prueba.

Las rendiciones publicadas actualizan el título y la descripción en el navegador. Las vistas privadas
y no disponibles solicitan no ser indexadas y no usan el nombre del evento en los metadatos.
El HTML inicial es común a todas las rutas: las vistas previas de redes que no ejecutan JavaScript
no pueden mostrar metadatos específicos por evento.
En Vercel las rutas del panel también devuelven `X-Robots-Tag: noindex`; no las bloquees en
`robots.txt`, porque los rastreadores necesitan poder leer la directiva.

El build aplica una CSP que permite scripts del mismo origen y las conexiones al origen de Supabase
configurado en tiempo de compilación. Los encabezados de Vercel bloquean la incrustación en iframes;
si desplegás en otro proveedor, configurá allí las protecciones equivalentes de `vercel.json`.
La lista MIME y el límite de 10 MB del formulario coinciden con los de Storage. El servidor es quien
aplica el límite y los permisos de subida; la comprobación en el navegador es solo feedback temprano.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Type-check + build de producción |
| `npm run lint` | oxlint |
| `npm test` | Pruebas de montos, configuración, paginación, lectura demo, exportación CSV, selección de adaptador y búsqueda/metadatos |
| `npm test -- --coverage` | Cobertura de Vitest |
| `npm run test:e2e` | Playwright sobre un build explícito en modo demo; antes, instalá Chromium con `npx playwright install chromium` |
| `npm run preview` | Sirve el build |

GitHub Actions verifica instalación reproducible, lint, pruebas, build, Playwright con axe y migraciones con PostgreSQL de prueba.
