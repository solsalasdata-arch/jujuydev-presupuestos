-- Meetup Grok Bot x UCASAL (17/12/2026): presupuestos pedidos, todavía sin precio.
-- Correr DESPUÉS de schema.sql. Cargar los precios desde la app a medida que respondan.
with ev as (
  insert into public.events (name, description, location, start_date, end_date, sponsor_name, sponsor_budget, currency, is_public)
  values ('Grok Bot Jujuy x UCASAL Meetup',
          'Charla + workshop de Grok Bot y networking. ~120 asistentes estimados (167 inscriptos en Luma). Café cubierto por la organización.',
          'UCASAL, Gral. Belgrano 431, San Salvador de Jujuy', '2026-12-17', '2026-12-17', null, 0, 'ARS', false)
  returning id
)
insert into public.quotes (event_id, category, supplier, item, amount, contact, quoted_at, notes)
select ev.id, v.category, v.supplier, v.item, null, v.contact, '2026-12-08'::date, v.notes
from ev, (values
  ('merch',        'Bella Vainilla',         '120 galletas decoradas Grok Bot',       'facebook.com/BellaVainillaJujuy', 'Embolsadas individualmente, entrega en UCASAL el 17'),
  ('merch',        'Manjares Pastelería',    '120 galletas decoradas Grok Bot',       'facebook.com/manjaresjujuypasteleria', null),
  ('merch',        'Paca''s Pastelería',     '120 galletas decoradas Grok Bot',       'facebook.com/PasteleriaPacas', null),
  ('merch',        'Imaginarte 3D',          'Impresión 3D: 120 llaveros o 10-15 figuras + pieza central', 'facebook.com/impresionesjujuy3d', 'Entrega 16/12'),
  ('merch',        '3D Tecno Jujuy',         'Impresión 3D: 120 llaveros o 10-15 figuras + pieza central', 'facebook.com/3dtecno.oficial', 'Entrega 16/12'),
  ('merch',        'NOA 3D Jujuy',           'Impresión 3D: 120 llaveros o 10-15 figuras + pieza central', 'instagram.com/noa3d_jujuy', 'Entrega 16/12'),
  ('coffee_break', 'Gran Monarca',           '30 docenas de sándwiches de miga + 3-4 kg bizcochos + 22 gaseosas 2,25 L', '388 471 3640', 'Lavalle esq. Alvear. Entrega en UCASAL 17/12 17 h'),
  ('coffee_break', 'Sabores (miga)',         '30 docenas de sándwiches de miga',      'facebook.com/Sabores.miga', 'Verificar que sea de Jujuy')
) as v(category, supplier, item, contact, notes);
