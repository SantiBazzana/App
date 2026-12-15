-- C-34 medidas-corporales-fotos-progreso: el valor nuevo del enum va en su propio archivo (su propia
-- transacción) porque un valor recién agregado no se puede usar hasta que se confirma.
alter type public.tipo_consentimiento add value if not exists 'medidas_corporales';
