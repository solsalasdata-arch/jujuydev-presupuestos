-- Datos de ejemplo opcionales (correr DESPUÉS de schema.sql).
with ev as (
  insert into public.events (name, description, location, start_date, end_date, sponsor_name, sponsor_budget, currency, is_public)
  values ('Hackathon D3 Pack con Solana',
          'Hackathon de 2 días de la comunidad JujuyDev con el D3 Pack de Solana.',
          'San Salvador de Jujuy', '2026-12-12', '2026-12-13', 'Solana Foundation', 1500000, 'ARS', true)
  returning id
), q as (
  insert into public.quotes (event_id, category, supplier, item, amount, quoted_at, is_selected)
  select ev.id, v.category, v.supplier, v.item, v.amount, v.quoted_at::date, v.is_selected
  from ev, (values
    ('coffee_break', 'Panadería El Molino',  'Coffee break 60 personas x 2 días', 180000, '2026-11-20', true),
    ('coffee_break', 'Café de la Plaza',     'Coffee break 60 personas x 2 días', 225000, '2026-11-21', false),
    ('almuerzo',     'Rotisería Doña Rosa',  'Almuerzo 60 viandas x 2 días',      420000, '2026-11-20', true),
    ('almuerzo',     'Catering Andino',      'Almuerzo 60 viandas x 2 días',      510000, '2026-11-22', false),
    ('logistica',    'Imprenta Norte',       'Banners + credenciales',            95000,  '2026-11-19', true),
    ('premios',      'TecnoJujuy',           '3 kits de hardware para ganadores', 450000, '2026-11-23', true)
  ) as v(category, supplier, item, amount, quoted_at, is_selected)
  returning id
)
insert into public.expenses (event_id, expense_date, supplier, category, description, amount)
select ev.id, v.expense_date::date, v.supplier, v.category, v.description, v.amount
from ev, (values
  ('2026-12-12', 'Panadería El Molino', 'coffee_break', 'Coffee break día 1', 92000),
  ('2026-12-12', 'Rotisería Doña Rosa', 'almuerzo',     'Viandas día 1',      210000),
  ('2026-12-10', 'Imprenta Norte',      'logistica',    'Banners y credenciales', 98500)
) as v(expense_date, supplier, category, description, amount);
