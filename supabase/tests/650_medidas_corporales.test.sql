-- C-34: specs medidas-corporales y consentimientos (medidas_corporales).
-- socio.centro es adulto de Cadena Norte; socio.menor es menor de Cadena Norte; las escrituras van por RPC.
begin;
\ir _helpers.psql

select no_plan();

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as snorte \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset

update public.perfil_cadena set fecha_nacimiento = '1990-05-05' where usuario_id in (:'centro', :'snorte') and gimnasio_id = :norte;

-- Atajos que corren como el usuario actual.
create function tests.medir(p_valores jsonb, p_fecha date default current_date, p_gimnasio uuid default 'b0000000-0000-4000-8000-000000000001')
returns uuid language sql as $$ select public.guardar_medida(p_gimnasio, p_fecha, p_valores) $$;
grant execute on function tests.medir(jsonb, date, uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Consentimiento (D1) y menores (D3)
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select tests.medir('{"peso_kg": 80}') $$, 'P0001', 'SIN_CONSENTIMIENTO', 'Sin consentimiento no se carga');
select lives_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'medidas_corporales', 'v1') $$,
  'Un adulto con fecha de nacimiento lo activa');

select tests.como('socio.menor@ejemplo.test');
select throws_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'medidas_corporales', 'v1') $$,
  'P0001', 'REQUIERE_AUTORIZACION_TUTOR', 'Un menor sin autorización del tutor no lo activa');
reset role;
update public.perfil_cadena set fecha_nacimiento = null where usuario_id = :'snorte' and gimnasio_id = :norte;
select tests.como('socio.norte@ejemplo.test');
select throws_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'medidas_corporales', 'v1') $$,
  'P0001', 'FALTA_FECHA_NACIMIENTO', 'Sin fecha de nacimiento tampoco');

-- Con la autorización del tutor, el menor lo activa; revocarla lo retira.
reset role;
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
insert into public.autorizacion_tutor (usuario_id, gimnasio_id, via, tutor_nombre, vinculo, revocacion_token_hash)
values (:'menor', :norte, 'recepcion', 'Marta Prueba', 'madre', repeat('a', 64));
select tests.como('socio.menor@ejemplo.test');
select lives_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'medidas_corporales', 'v1') $$,
  'Con la autorización del tutor, el menor lo activa');
select lives_ok($$ select tests.medir('{"peso_kg": 55}') $$, 'y carga medidas');
reset role;
select privado.revocar_tutor(:'menor', :norte);
select is((select count(*)::int from public.consentimiento where usuario_id = :'menor' and tipo = 'medidas_corporales' and retirado_en is null),
  0, 'Revocar la autorización del tutor retira medidas_corporales');
select tests.como('socio.menor@ejemplo.test');
select is_empty($$ select 1 from public.medida_corporal $$, 'y deja de ver sus medidas');

-- -----------------------------------------------------------------------------
-- Medición por fecha
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok($$ select tests.medir('{"peso_kg": 64.5, "cintura_cm": 72}') $$, 'Medición parcial');
select is((select peso_kg from public.medida_corporal where usuario_id = auth.uid() and fecha = current_date), 64.50::numeric, 'queda el peso');
select is((select cintura_cm from public.medida_corporal where usuario_id = auth.uid() and fecha = current_date), 72.0::numeric, 'y la cintura');
select is((select grasa_pct from public.medida_corporal where usuario_id = auth.uid() and fecha = current_date), null, 'y el resto vacío');
select throws_ok($$ select tests.medir('{}', current_date - 1) $$, 'P0001', 'MEDIDA_VACIA', 'Una medición vacía se rechaza');
select throws_ok($$ select tests.medir('{"peso_kg": null}', current_date - 1) $$, 'P0001', 'MEDIDA_VACIA', 'con solo nulos también');

-- Misma fecha: edita la existente.
select lives_ok($$ select tests.medir('{"peso_kg": 63.9}') $$, 'Cargar otra vez el mismo día');
select is((select count(*)::int from public.medida_corporal where usuario_id = auth.uid() and fecha = current_date), 1, 'no hay dos mediciones el mismo día');
select is((select peso_kg from public.medida_corporal where usuario_id = auth.uid() and fecha = current_date), 63.90::numeric, 'queda el último peso');
select is((select cintura_cm from public.medida_corporal where usuario_id = auth.uid() and fecha = current_date), null, 'y lo que no se mandó queda vacío');

-- -----------------------------------------------------------------------------
-- Rangos y fecha
-- -----------------------------------------------------------------------------
select throws_ok($$ select tests.medir('{"peso_kg": 19.9}', current_date - 2) $$, 'P0001', 'VALOR_FUERA_DE_RANGO', 'Peso menor a 20');
select throws_ok($$ select tests.medir('{"peso_kg": 400.1}', current_date - 2) $$, 'P0001', 'VALOR_FUERA_DE_RANGO', 'Peso mayor a 400');
select lives_ok($$ select tests.medir('{"peso_kg": 400}', current_date - 2) $$, '400 kg entra');
select throws_ok($$ select tests.medir('{"grasa_pct": 1.9}', current_date - 3) $$, 'P0001', 'VALOR_FUERA_DE_RANGO', 'Grasa menor a 2');
select throws_ok($$ select tests.medir('{"grasa_pct": 75.1}', current_date - 3) $$, 'P0001', 'VALOR_FUERA_DE_RANGO', 'Grasa mayor a 75');
select throws_ok($$ select tests.medir('{"cintura_cm": 9.9}', current_date - 3) $$, 'P0001', 'VALOR_FUERA_DE_RANGO', 'Perímetro menor a 10');
select throws_ok($$ select tests.medir('{"pierna_cm": 300.1}', current_date - 3) $$, 'P0001', 'VALOR_FUERA_DE_RANGO', 'Perímetro mayor a 300');
select throws_ok($$ select tests.medir('{"peso_kg": "mucho"}', current_date - 3) $$, 'P0001', 'VALOR_FUERA_DE_RANGO', 'Un valor que no es número');
select throws_ok($$ select tests.medir('{"altura_cm": 170}', current_date - 3) $$, 'P0001', 'MEDIDA_DESCONOCIDA', 'Una medida que no existe');
select throws_ok($$ select tests.medir('{"peso_kg": 80}', current_date + 1) $$, 'P0001', 'FECHA_INVALIDA', 'Fecha futura');
select throws_ok($$ select tests.medir('{"peso_kg": 80}', date '1999-12-31') $$, 'P0001', 'FECHA_INVALIDA', 'Anterior al 2000');
select throws_ok($$ select tests.medir('{"peso_kg": 80}', current_date, 'b0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'NO_ES_MIEMBRO', 'No carga en una cadena ajena');

-- -----------------------------------------------------------------------------
-- Zonas personalizadas
-- -----------------------------------------------------------------------------
select lives_ok($$ select public.crear_zona_medida('b0000000-0000-4000-8000-000000000001', 'Subescapular', 'pliegue') $$, 'Agrega un pliegue');
select lives_ok($$ select public.crear_zona_medida('b0000000-0000-4000-8000-000000000001', 'Abdomen', 'perimetro') $$, 'y un perímetro');
select throws_ok($$ select public.crear_zona_medida('b0000000-0000-4000-8000-000000000001', 'abdómen', 'perimetro') $$,
  'P0001', 'ZONA_DUPLICADA', 'Sin distinguir mayúsculas ni acentos');
select throws_ok($$ select public.crear_zona_medida('b0000000-0000-4000-8000-000000000001', 'Cintura', 'perimetro') $$,
  'P0001', 'ZONA_DUPLICADA', 'No puede llamarse como una medida fija');
select throws_ok($$ select public.crear_zona_medida('b0000000-0000-4000-8000-000000000001', '  ', 'perimetro') $$,
  'P0001', 'NOMBRE_INVALIDO', 'Nombre vacío');
select throws_ok(format($$ select public.crear_zona_medida('b0000000-0000-4000-8000-000000000001', %L, 'perimetro') $$, repeat('x', 41)),
  'P0001', 'NOMBRE_INVALIDO', 'Nombre de más de 40');
select is((select tipo::text from public.zona_medida where usuario_id = auth.uid() and nombre = 'Subescapular'), 'pliegue', 'La zona queda con su tipo');

select set_config('tests.zona_sub', (select id::text from public.zona_medida where usuario_id = auth.uid() and nombre = 'Subescapular'), true);
select set_config('tests.zona_abd', (select id::text from public.zona_medida where usuario_id = auth.uid() and nombre = 'Abdomen'), true);

select lives_ok(format($$ select tests.medir(jsonb_build_object('zonas', jsonb_build_object(%L, 14.5, %L, 88)), current_date - 5) $$,
  current_setting('tests.zona_sub'), current_setting('tests.zona_abd')), 'Carga el valor de las zonas');
select is((select v.valor from public.valor_zona_medida v join public.medida_corporal m on m.id = v.medida_id
            where m.fecha = current_date - 5 and v.zona_id = current_setting('tests.zona_sub')::uuid), 14.5::numeric, 'queda el pliegue');
select throws_ok(format($$ select tests.medir(jsonb_build_object('zonas', jsonb_build_object(%L, 150)), current_date - 6) $$,
  current_setting('tests.zona_sub')), 'P0001', 'VALOR_FUERA_DE_RANGO', 'Un pliegue de 150 mm es imposible');
select throws_ok(format($$ select tests.medir(jsonb_build_object('zonas', jsonb_build_object(%L, 8)), current_date - 6) $$,
  current_setting('tests.zona_abd')), 'P0001', 'VALOR_FUERA_DE_RANGO', 'Un perímetro de 8 cm también');
select throws_ok($$ select tests.medir('{"zonas": {"00000000-0000-4000-8000-000000000000": 10}}', current_date - 6) $$,
  'P0001', 'ZONA_INVALIDA', 'Una zona que no es suya');

select lives_ok(format($$ select public.renombrar_zona_medida(%L, 'Subescapular (mm)') $$, current_setting('tests.zona_sub')), 'Renombra');
select is((select count(*)::int from public.valor_zona_medida where zona_id = current_setting('tests.zona_sub')::uuid), 1, 'sin perder sus valores');
select throws_ok(format($$ select public.renombrar_zona_medida(%L, 'Abdomen') $$, current_setting('tests.zona_sub')),
  'P0001', 'ZONA_DUPLICADA', 'No se renombra con el nombre de otra');
select is(public.archivar_zona_medida(current_setting('tests.zona_sub')::uuid), 'archivada', 'Una zona con valores se archiva');
select isnt((select archivada_en from public.zona_medida where id = current_setting('tests.zona_sub')::uuid), null, 'queda archivada, no borrada');
select is((select count(*)::int from public.valor_zona_medida where zona_id = current_setting('tests.zona_sub')::uuid), 1, 'y su historial se conserva');
select lives_ok(format($$ select public.restaurar_zona_medida(%L) $$, current_setting('tests.zona_sub')), 'Se puede restaurar');
select is((select archivada_en from public.zona_medida where id = current_setting('tests.zona_sub')::uuid), null, 'y vuelve a estar activa');
select public.crear_zona_medida('b0000000-0000-4000-8000-000000000001', 'Muslo', 'pliegue') as zona_muslo \gset
select is(public.archivar_zona_medida(:'zona_muslo'), 'borrada', 'Una zona sin valores se borra');
select is_empty(format($$ select 1 from public.zona_medida where id = %L $$, :'zona_muslo'), 'y ya no existe');

-- Tope de 30 zonas activas (ya hay 2).
select public.crear_zona_medida('b0000000-0000-4000-8000-000000000001', 'Zona ' || n, 'perimetro') from generate_series(1, 28) n;
select throws_ok($$ select public.crear_zona_medida('b0000000-0000-4000-8000-000000000001', 'Una más', 'perimetro') $$,
  'P0001', 'DEMASIADAS_ZONAS', 'Hasta 30 zonas activas');

-- Borrar una medición se lleva sus valores.
select tests.medir('{"peso_kg": 70}', current_date - 9) as medida_9 \gset
select lives_ok(format($$ select public.borrar_medida(%L) $$, :'medida_9'), 'Borra una medición');
select is_empty(format($$ select 1 from public.medida_corporal where id = %L $$, :'medida_9'), 'y desaparece');

-- -----------------------------------------------------------------------------
-- Solo el titular (RLS) y escrituras solo por RPC
-- -----------------------------------------------------------------------------
select tests.como('socio.norte@ejemplo.test');
select is_empty($$ select 1 from public.medida_corporal where usuario_id <> auth.uid() $$, 'Otro socio no ve mediciones ajenas');
select is_empty($$ select 1 from public.zona_medida where usuario_id <> auth.uid() $$, 'ni zonas');
select is_empty($$ select 1 from public.valor_zona_medida $$, 'ni valores de zonas');
select throws_ok($$ insert into public.medida_corporal (usuario_id, gimnasio_id, fecha, peso_kg)
  values (auth.uid(), 'b0000000-0000-4000-8000-000000000001', current_date, 70) $$, '42501', null, 'No escribe directo en la tabla');

select tests.como('entrenador.centro@ejemplo.test');
select is_empty($$ select 1 from public.medida_corporal $$, 'El entrenador no ve medidas');
select is_empty($$ select 1 from public.zona_medida $$, 'ni zonas');
select tests.como('jefe.norte@ejemplo.test');
select is_empty($$ select 1 from public.medida_corporal $$, 'El jefe de administradores no ve medidas');
select tests.como('admin.norte@ejemplo.test');
select is_empty($$ select 1 from public.medida_corporal $$, 'El administrador no ve medidas');
select tests.como('superadmin@ejemplo.test');
select is_empty($$ select 1 from public.medida_corporal $$, 'El superadministrador no ve medidas');
select is_empty($$ select 1 from public.valor_zona_medida $$, 'ni valores');

-- Retirar el consentimiento corta el acceso sin borrar nada.
select tests.como('socio.centro@ejemplo.test');
select isnt_empty($$ select 1 from public.medida_corporal $$, 'Antes de retirar ve sus mediciones');
select lives_ok($$ select public.retirar_consentimiento('b0000000-0000-4000-8000-000000000001', 'medidas_corporales') $$, 'Retira el consentimiento');
select is_empty($$ select 1 from public.medida_corporal $$, 'y no las ve');
select throws_ok($$ select tests.medir('{"peso_kg": 80}', current_date - 1) $$, 'P0001', 'SIN_CONSENTIMIENTO', 'ni carga');
reset role;
select isnt((select count(*)::int from public.medida_corporal where usuario_id = :'centro'), 0, 'pero no se borró nada');
select tests.como('socio.centro@ejemplo.test');
select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'medidas_corporales', 'v1');
select isnt_empty($$ select 1 from public.medida_corporal $$, 'Al volver a activarlo las ve de nuevo');

-- Una cadena suspendida no deja escribir pero sí leer.
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select tests.medir('{"peso_kg": 80}', current_date - 1) $$, 'P0001', 'CADENA_SUSPENDIDA', 'Con la cadena suspendida no se carga');
select isnt_empty($$ select 1 from public.medida_corporal $$, 'pero se leen');
reset role;
update public.gimnasio set estado = 'activo' where id = :norte;

-- Otra cadena: sin membresía ni datos allí.
select tests.como('socio.dos.cadenas@ejemplo.test');
select is_empty($$ select 1 from public.medida_corporal $$, 'Quien es de dos cadenas no ve lo de otra persona');

select * from finish();
rollback;
