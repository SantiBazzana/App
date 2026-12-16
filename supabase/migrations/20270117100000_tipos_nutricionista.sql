-- C-55 (CRÍTICO, aprobado por el usuario el 2026-12-16): valores nuevos de enum.
-- Van solos porque no se pueden usar en la misma transacción que los crea.
alter type public.rol_membresia add value if not exists 'nutricionista';
alter type public.tipo_consentimiento add value if not exists 'compartir_nutricionista';
alter type public.tipo_notificacion add value if not exists 'dieta';
alter type public.tipo_notificacion add value if not exists 'meta_nutricionista';
