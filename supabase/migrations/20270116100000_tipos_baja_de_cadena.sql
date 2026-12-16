-- C-54: valores nuevos de enum. Van solos porque no se pueden usar en la misma transacción que los crea.
alter type public.estado_gimnasio add value if not exists 'borrada';
alter type public.tipo_notificacion add value if not exists 'fin_de_servicio';
