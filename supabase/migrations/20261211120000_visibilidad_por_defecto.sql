-- C-17: preferencia "Mis entrenamientos visibles para mi entrenador por defecto" (RN-EN-10, IN-02).
-- Va en perfil_cadena porque las preferencias son por cadena (DD-13). La app la usa como valor
-- inicial de entrenamiento.visible_entrenador solo si el consentimiento compartir_entrenador está
-- vigente; el RLS de entrenamientos (C-14) sigue exigiendo el consentimiento para que el
-- entrenador vea algo, así que esta columna no abre acceso por sí sola.
-- Las políticas de perfil_cadena ya limitan lectura y escritura al propio socio en su cadena:
-- solo hace falta sumar la columna al grant de update.

alter table public.perfil_cadena
  add column entrenos_visibles_entrenador boolean not null default false;

comment on column public.perfil_cadena.entrenos_visibles_entrenador is
  'Preferencia del socio: los entrenamientos nuevos empiezan visibles para el entrenador. Solo aplica con el consentimiento compartir_entrenador vigente.';

grant update (entrenos_visibles_entrenador) on public.perfil_cadena to authenticated;
