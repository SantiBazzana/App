-- C-55b (CRÍTICO, aprobado por el usuario el 2026-12-16): valores nuevos de enum.
-- Van solos porque no se pueden usar en la misma transacción que los crea.
alter type public.origen_item_comida add value if not exists 'dieta';
alter type public.tipo_notificacion add value if not exists 'deficit_nutricionista';
