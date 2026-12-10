-- C-38 (design D6, RN-TE-08): la sede se suma a las habituales del socio al escanear una máquina.
-- Va en su propio archivo: un valor nuevo de enum no se puede usar en la misma transacción.
alter type public.origen_sede add value if not exists 'maquina';
