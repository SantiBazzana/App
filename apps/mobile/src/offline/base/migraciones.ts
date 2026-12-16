import { numero, type BaseLocal } from "./base-local";

/**
 * Esquema local (C-15, design D3). Cada paso es una versión de `PRAGMA user_version`: corre una sola
 * vez, dentro de una transacción. No hay "down": un cambio nuevo siempre se agrega al final.
 *
 * Unidades canónicas (regla dura 7): kg, segundos y metros. Booleanos como 0/1, fechas como texto ISO
 * en UTC. Todo lleva `usuario_id` y `gimnasio_id`: varios socios pueden usar el mismo teléfono (D8).
 */
export const MIGRACIONES: readonly string[] = [
  `
  create table entrenamiento_local (
    id                   text primary key,
    usuario_id           text not null,
    gimnasio_id          text not null,
    dispositivo_id       text not null,
    rutina_id            text,
    sede_id              text,
    titulo               text not null,
    notas                text,
    inicio               text not null,
    fin                  text,
    peso_corporal_kg     real,
    visible_entrenador   integer not null default 0,
    foto_local           text,
    foto_path            text,
    version              integer not null default 1 check (version >= 1),
    version_enviada      integer not null default 0,
    version_sincronizada integer not null default 0,
    borrado              integer not null default 0,
    estado               text not null check (estado in ('en_curso', 'pendiente', 'sincronizado', 'rechazado')),
    error_codigo         text,
    records_nuevos       text,
    actualizado_en       text not null
  );
  create unique index entrenamiento_local_en_curso_uk
    on entrenamiento_local (usuario_id, gimnasio_id) where estado = 'en_curso';
  create index entrenamiento_local_dueno_idx on entrenamiento_local (usuario_id, gimnasio_id, estado);

  create table ejercicio_local (
    id               text primary key,
    entrenamiento_id text not null references entrenamiento_local (id) on delete cascade,
    ejercicio_id     text not null,
    tipo_ejercicio   text not null,
    orden            integer not null,
    grupo_superserie integer,
    nota             text,
    descanso_s       integer
  );
  create index ejercicio_local_entrenamiento_idx on ejercicio_local (entrenamiento_id, orden);

  create table serie_local (
    id                 text primary key,
    ejercicio_local_id text not null references ejercicio_local (id) on delete cascade,
    numero             integer not null,
    tipo_serie         text not null,
    peso_kg            real,
    reps               integer,
    duracion_s         integer,
    distancia_m        real,
    rpe                real,
    rir                integer,
    completada         integer not null default 0,
    completada_en      text,
    borrada            integer not null default 0
  );
  create index serie_local_ejercicio_idx on serie_local (ejercicio_local_id, numero);

  create table outbox (
    entrenamiento_id text primary key references entrenamiento_local (id) on delete cascade,
    version          integer not null,
    intentos         integer not null default 0,
    proximo_intento  text not null,
    ultimo_error     text,
    creado_en        text not null
  );

  create table foto_pendiente (
    entrenamiento_id text primary key references entrenamiento_local (id) on delete cascade,
    archivo_local    text not null,
    intentos         integer not null default 0,
    proximo_intento  text not null
  );

  create table anterior_por_ejercicio (
    usuario_id       text not null,
    gimnasio_id      text not null,
    ejercicio_id     text not null,
    entrenamiento_id text not null,
    inicio           text not null,
    series           text not null,
    primary key (usuario_id, gimnasio_id, ejercicio_id)
  );

  create table cache_catalogo (
    usuario_id     text not null,
    gimnasio_id    text not null,
    tipo           text not null check (tipo in ('rutina', 'ejercicio')),
    id             text not null,
    datos          text not null,
    actualizado_en text not null,
    primary key (usuario_id, gimnasio_id, tipo, id)
  );
  `,
  // C-41: logros nuevos que informa el servidor al sincronizar.
  `
  alter table entrenamiento_local add column logros_nuevos text;
  `,
  // C-55: la última dieta publicada, para verla sin conexión.
  `
  create table dieta_local (
    usuario_id     text not null,
    gimnasio_id    text not null,
    datos          text not null,
    actualizado_en text not null,
    primary key (usuario_id, gimnasio_id)
  );
  `,
];

/** Lleva la base a la última versión. Devuelve cuántos pasos corrió. */
export async function migrar(base: BaseLocal): Promise<number> {
  const fila = await base.primero("PRAGMA user_version");
  const actual = fila ? numero(fila, "user_version") : 0;
  let corridos = 0;
  for (let version = actual + 1; version <= MIGRACIONES.length; version++) {
    const sql = MIGRACIONES[version - 1]!;
    await base.transaccion(async (tx) => {
      await tx.script(sql);
      await tx.script(`PRAGMA user_version = ${version}`);
    });
    corridos++;
  }
  return corridos;
}
