
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "acceso_profesional": {
                  Row: {
                    "accesos": number,"creado_en": string,"deficit_habilitado_en": string | null,"gimnasio_id": string,"historial_desde": string,"id": string,"invitacion_id": string | null,"profesional_id": string,"puede_editar_metas": boolean,"revocado_en": string | null,"secciones": (string)[],"socio_id": string,"ultimo_acceso_en": string | null,"vence_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accesos"?: number,"creado_en"?: string,"deficit_habilitado_en"?: string | null,"gimnasio_id": string,"historial_desde": string,"id"?: string,"invitacion_id"?: string | null,"profesional_id": string,"puede_editar_metas"?: boolean,"revocado_en"?: string | null,"secciones": (string)[],"socio_id": string,"ultimo_acceso_en"?: string | null,"vence_en": string
                  }
                  Update: {
                    "accesos"?: number,"creado_en"?: string,"deficit_habilitado_en"?: string | null,"gimnasio_id"?: string,"historial_desde"?: string,"id"?: string,"invitacion_id"?: string | null,"profesional_id"?: string,"puede_editar_metas"?: boolean,"revocado_en"?: string | null,"secciones"?: (string)[],"socio_id"?: string,"ultimo_acceso_en"?: string | null,"vence_en"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "acceso_profesional_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acceso_profesional_invitacion_id_fkey"
      columns: ["invitacion_id"]
isOneToOne: false
      referencedRelation: "invitacion_profesional"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acceso_profesional_profesional_id_fkey"
      columns: ["profesional_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acceso_profesional_socio_id_fkey"
      columns: ["socio_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"accion_plataforma": {
                  Row: {
                    "accion": string,"actor_id": string,"creado_en": string,"detalle": NonNullable<Json>,"gimnasio_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "accion": string,"actor_id": string,"creado_en"?: string,"detalle"?: NonNullable<Json>,"gimnasio_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "accion"?: string,"actor_id"?: string,"creado_en"?: string,"detalle"?: NonNullable<Json>,"gimnasio_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "accion_plataforma_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "accion_plataforma_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    }
                  ]
                },"alimento": {
                  Row: {
                    "actualizado_en": string,"ambito": Database["public"]['Enums']["ambito_alimento"],"azucares_100g": number | null,"borrado_en": string | null,"carbohidratos_100g": number,"categoria": Database["public"]['Enums']["categoria_alimento"] | null,"codigo_barras": string | null,"creado_en": string,"editado_en_plataforma": boolean,"fibra_100g": number | null,"fuente": Database["public"]['Enums']["fuente_alimento"],"fuente_ref": string | null,"gimnasio_id": string | null,"grasas_100g": number,"id": string,"kcal_100g": number,"marca": string | null,"nombre": string,"proteinas_100g": number,"sinonimos": (string)[],"sodio_mg_100g": number | null,"usuario_id": string | null,"verificado": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"ambito"?: Database["public"]['Enums']["ambito_alimento"],"azucares_100g"?: number | null,"borrado_en"?: string | null,"carbohidratos_100g": number,"categoria"?: Database["public"]['Enums']["categoria_alimento"] | null,"codigo_barras"?: string | null,"creado_en"?: string,"editado_en_plataforma"?: boolean,"fibra_100g"?: number | null,"fuente"?: Database["public"]['Enums']["fuente_alimento"],"fuente_ref"?: string | null,"gimnasio_id"?: string | null,"grasas_100g": number,"id"?: string,"kcal_100g": number,"marca"?: string | null,"nombre": string,"proteinas_100g": number,"sinonimos"?: (string)[],"sodio_mg_100g"?: number | null,"usuario_id"?: string | null,"verificado"?: boolean
                  }
                  Update: {
                    "actualizado_en"?: string,"ambito"?: Database["public"]['Enums']["ambito_alimento"],"azucares_100g"?: number | null,"borrado_en"?: string | null,"carbohidratos_100g"?: number,"categoria"?: Database["public"]['Enums']["categoria_alimento"] | null,"codigo_barras"?: string | null,"creado_en"?: string,"editado_en_plataforma"?: boolean,"fibra_100g"?: number | null,"fuente"?: Database["public"]['Enums']["fuente_alimento"],"fuente_ref"?: string | null,"gimnasio_id"?: string | null,"grasas_100g"?: number,"id"?: string,"kcal_100g"?: number,"marca"?: string | null,"nombre"?: string,"proteinas_100g"?: number,"sinonimos"?: (string)[],"sodio_mg_100g"?: number | null,"usuario_id"?: string | null,"verificado"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "alimento_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alimento_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"analisis_ia": {
                  Row: {
                    "actualizado_en": string,"costo_estimado_usd": number,"creado_en": string,"dia_cadena": string,"error_codigo": string | null,"estado": Database["public"]['Enums']["estado_analisis_ia"],"foto_id": string,"gimnasio_id": string,"id": string,"intentos": number,"modelo": string | null,"proximo_intento_en": string | null,"reclamado_en": string | null,"respuesta_json": Json | null,"tokens_entrada": number,"tokens_salida": number,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"costo_estimado_usd"?: number,"creado_en"?: string,"dia_cadena": string,"error_codigo"?: string | null,"estado"?: Database["public"]['Enums']["estado_analisis_ia"],"foto_id": string,"gimnasio_id": string,"id"?: string,"intentos"?: number,"modelo"?: string | null,"proximo_intento_en"?: string | null,"reclamado_en"?: string | null,"respuesta_json"?: Json | null,"tokens_entrada"?: number,"tokens_salida"?: number,"usuario_id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"costo_estimado_usd"?: number,"creado_en"?: string,"dia_cadena"?: string,"error_codigo"?: string | null,"estado"?: Database["public"]['Enums']["estado_analisis_ia"],"foto_id"?: string,"gimnasio_id"?: string,"id"?: string,"intentos"?: number,"modelo"?: string | null,"proximo_intento_en"?: string | null,"reclamado_en"?: string | null,"respuesta_json"?: Json | null,"tokens_entrada"?: number,"tokens_salida"?: number,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "analisis_ia_foto_id_fkey"
      columns: ["foto_id"]
isOneToOne: false
      referencedRelation: "foto_comida"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "analisis_ia_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "analisis_ia_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"asignacion_rutina": {
                  Row: {
                    "activa": boolean,"asignada_en": string,"desactivada_en": string | null,"entrenador_id": string,"gimnasio_id": string,"id": string,"rutina_id": string,"socio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"asignada_en"?: string,"desactivada_en"?: string | null,"entrenador_id": string,"gimnasio_id": string,"id"?: string,"rutina_id": string,"socio_id": string
                  }
                  Update: {
                    "activa"?: boolean,"asignada_en"?: string,"desactivada_en"?: string | null,"entrenador_id"?: string,"gimnasio_id"?: string,"id"?: string,"rutina_id"?: string,"socio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "asignacion_rutina_entrenador_id_fkey"
      columns: ["entrenador_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asignacion_rutina_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asignacion_rutina_rutina_id_fkey"
      columns: ["rutina_id"]
isOneToOne: false
      referencedRelation: "rutina"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asignacion_rutina_socio_id_fkey"
      columns: ["socio_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"autorizacion_tutor": {
                  Row: {
                    "gimnasio_id": string,"id": string,"otorgada_en": string,"revocacion_token_hash": string | null,"revocada_en": string | null,"sede_id": string | null,"tutor_nombre": string,"usuario_id": string,"validada_por": string | null,"via": Database["public"]['Enums']["via_autorizacion"],"vinculo": Database["public"]['Enums']["vinculo_tutor"]
                  }
                  ComputedFields: never
                  Insert: {
                    "gimnasio_id": string,"id"?: string,"otorgada_en"?: string,"revocacion_token_hash"?: string | null,"revocada_en"?: string | null,"sede_id"?: string | null,"tutor_nombre": string,"usuario_id": string,"validada_por"?: string | null,"via": Database["public"]['Enums']["via_autorizacion"],"vinculo": Database["public"]['Enums']["vinculo_tutor"]
                  }
                  Update: {
                    "gimnasio_id"?: string,"id"?: string,"otorgada_en"?: string,"revocacion_token_hash"?: string | null,"revocada_en"?: string | null,"sede_id"?: string | null,"tutor_nombre"?: string,"usuario_id"?: string,"validada_por"?: string | null,"via"?: Database["public"]['Enums']["via_autorizacion"],"vinculo"?: Database["public"]['Enums']["vinculo_tutor"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "autorizacion_tutor_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "autorizacion_tutor_sede_id_fkey"
      columns: ["sede_id"]
isOneToOne: false
      referencedRelation: "sede"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "autorizacion_tutor_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "autorizacion_tutor_validada_por_fkey"
      columns: ["validada_por"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"aviso": {
                  Row: {
                    "creado_en": string,"creado_por": string | null,"cuerpo": string,"destinatarios": number,"enviado_en": string | null,"gimnasio_id": string,"id": string,"sede_id": string | null,"solo_en_riesgo": boolean,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"creado_por"?: string | null,"cuerpo": string,"destinatarios"?: number,"enviado_en"?: string | null,"gimnasio_id": string,"id"?: string,"sede_id"?: string | null,"solo_en_riesgo"?: boolean,"titulo": string
                  }
                  Update: {
                    "creado_en"?: string,"creado_por"?: string | null,"cuerpo"?: string,"destinatarios"?: number,"enviado_en"?: string | null,"gimnasio_id"?: string,"id"?: string,"sede_id"?: string | null,"solo_en_riesgo"?: boolean,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "aviso_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "aviso_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "aviso_sede_id_fkey"
      columns: ["sede_id"]
isOneToOne: false
      referencedRelation: "sede"
      referencedColumns: ["id"]
    }
                  ]
                },"bloqueo_social": {
                  Row: {
                    "bloqueado_id": string,"bloqueador_id": string,"creado_en": string,"gimnasio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bloqueado_id": string,"bloqueador_id": string,"creado_en"?: string,"gimnasio_id": string
                  }
                  Update: {
                    "bloqueado_id"?: string,"bloqueador_id"?: string,"creado_en"?: string,"gimnasio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bloqueo_social_bloqueado_id_gimnasio_id_fkey"
      columns: ["bloqueado_id","gimnasio_id"]
isOneToOne: false
      referencedRelation: "perfil_social"
      referencedColumns: ["usuario_id","gimnasio_id"]
    },{
      foreignKeyName: "bloqueo_social_bloqueador_id_gimnasio_id_fkey"
      columns: ["bloqueador_id","gimnasio_id"]
isOneToOne: false
      referencedRelation: "perfil_social"
      referencedColumns: ["usuario_id","gimnasio_id"]
    }
                  ]
                },"borrado_cadena": {
                  Row: {
                    "archivos_borrados": number,"archivos_total": number,"cuentas": (string)[],"cuentas_borradas": number,"etapa": string,"gimnasio_id": string,"iniciado_en": string,"iniciado_por": string | null,"personas": (string)[],"personas_hechas": number,"terminado_en": string | null,"ultimo_error": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archivos_borrados"?: number,"archivos_total"?: number,"cuentas"?: (string)[],"cuentas_borradas"?: number,"etapa"?: string,"gimnasio_id": string,"iniciado_en"?: string,"iniciado_por"?: string | null,"personas"?: (string)[],"personas_hechas"?: number,"terminado_en"?: string | null,"ultimo_error"?: string | null
                  }
                  Update: {
                    "archivos_borrados"?: number,"archivos_total"?: number,"cuentas"?: (string)[],"cuentas_borradas"?: number,"etapa"?: string,"gimnasio_id"?: string,"iniciado_en"?: string,"iniciado_por"?: string | null,"personas"?: (string)[],"personas_hechas"?: number,"terminado_en"?: string | null,"ultimo_error"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "borrado_cadena_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: true
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "borrado_cadena_iniciado_por_fkey"
      columns: ["iniciado_por"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"carpeta_rutina": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"gimnasio_id": string,"id": string,"nombre": string,"orden": number,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"gimnasio_id": string,"id"?: string,"nombre": string,"orden"?: number,"usuario_id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"gimnasio_id"?: string,"id"?: string,"nombre"?: string,"orden"?: number,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "carpeta_rutina_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "carpeta_rutina_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"comentario": {
                  Row: {
                    "actualizado_en": string,"autor_id": string,"creado_en": string,"entrenamiento_id": string,"id": string,"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"autor_id"?: string,"creado_en"?: string,"entrenamiento_id": string,"id"?: string,"texto": string
                  }
                  Update: {
                    "actualizado_en"?: string,"autor_id"?: string,"creado_en"?: string,"entrenamiento_id"?: string,"id"?: string,"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comentario_autor_id_fkey"
      columns: ["autor_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comentario_entrenamiento_id_fkey"
      columns: ["entrenamiento_id"]
isOneToOne: false
      referencedRelation: "entrenamiento"
      referencedColumns: ["id"]
    }
                  ]
                },"comentario_lectura": {
                  Row: {
                    "comentario_id": string,"leido_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comentario_id": string,"leido_en"?: string
                  }
                  Update: {
                    "comentario_id"?: string,"leido_en"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comentario_lectura_comentario_id_fkey"
      columns: ["comentario_id"]
isOneToOne: true
      referencedRelation: "comentario"
      referencedColumns: ["id"]
    }
                  ]
                },"comida_guardada": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"gimnasio_id": string,"id": string,"items": NonNullable<Json>,"nombre": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"gimnasio_id": string,"id"?: string,"items": NonNullable<Json>,"nombre": string,"usuario_id"?: string
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"gimnasio_id"?: string,"id"?: string,"items"?: NonNullable<Json>,"nombre"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comida_guardada_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comida_guardada_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"consentimiento": {
                  Row: {
                    "gimnasio_id": string,"id": string,"ip": string | null,"otorgado_en": string,"retirado_en": string | null,"tipo": Database["public"]['Enums']["tipo_consentimiento"],"user_agent": string | null,"usuario_id": string,"version_texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "gimnasio_id": string,"id"?: string,"ip"?: string | null,"otorgado_en"?: string,"retirado_en"?: string | null,"tipo": Database["public"]['Enums']["tipo_consentimiento"],"user_agent"?: string | null,"usuario_id": string,"version_texto": string
                  }
                  Update: {
                    "gimnasio_id"?: string,"id"?: string,"ip"?: string | null,"otorgado_en"?: string,"retirado_en"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_consentimiento"],"user_agent"?: string | null,"usuario_id"?: string,"version_texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consentimiento_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consentimiento_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"consulta_codigo_barras": {
                  Row: {
                    "creado_en": string,"id": number,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"id"?: never,"usuario_id": string
                  }
                  Update: {
                    "creado_en"?: string,"id"?: never,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consulta_codigo_barras_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"desafio": {
                  Row: {
                    "actualizado_en": string,"borrado_en": string | null,"creado_en": string,"descripcion": string | null,"ejercicio_id": string | null,"fin": string,"gimnasio_id": string,"id": string,"inicio": string,"objetivo": number,"ranking_visible": boolean,"tipo": Database["public"]['Enums']["tipo_desafio"],"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"creado_en"?: string,"descripcion"?: string | null,"ejercicio_id"?: string | null,"fin": string,"gimnasio_id": string,"id"?: string,"inicio": string,"objetivo": number,"ranking_visible"?: boolean,"tipo": Database["public"]['Enums']["tipo_desafio"],"titulo": string
                  }
                  Update: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"creado_en"?: string,"descripcion"?: string | null,"ejercicio_id"?: string | null,"fin"?: string,"gimnasio_id"?: string,"id"?: string,"inicio"?: string,"objetivo"?: number,"ranking_visible"?: boolean,"tipo"?: Database["public"]['Enums']["tipo_desafio"],"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "desafio_ejercicio_id_fkey"
      columns: ["ejercicio_id"]
isOneToOne: false
      referencedRelation: "ejercicio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "desafio_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    }
                  ]
                },"dieta": {
                  Row: {
                    "actualizada_en": string,"autor_id": string | null,"creada_en": string,"estado": string,"gimnasio_id": string,"id": string,"indicaciones": string | null,"nombre": string,"publicada_en": string | null,"socio_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizada_en"?: string,"autor_id"?: string | null,"creada_en"?: string,"estado": string,"gimnasio_id": string,"id"?: string,"indicaciones"?: string | null,"nombre": string,"publicada_en"?: string | null,"socio_id": string,"version": number
                  }
                  Update: {
                    "actualizada_en"?: string,"autor_id"?: string | null,"creada_en"?: string,"estado"?: string,"gimnasio_id"?: string,"id"?: string,"indicaciones"?: string | null,"nombre"?: string,"publicada_en"?: string | null,"socio_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "dieta_autor_id_fkey"
      columns: ["autor_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dieta_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dieta_socio_id_fkey"
      columns: ["socio_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"dieta_item": {
                  Row: {
                    "alimento_id": string | null,"cantidad_porciones": number | null,"cantidad_texto": string | null,"carbohidratos_g": number | null,"dia": number,"dieta_id": string,"gramos": number | null,"grasas_g": number | null,"id": string,"kcal": number | null,"momento": Database["public"]['Enums']["momento_comida"],"nombre": string,"nota": string | null,"orden": number,"porcion_id": string | null,"porcion_nombre": string | null,"proteinas_g": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alimento_id"?: string | null,"cantidad_porciones"?: number | null,"cantidad_texto"?: string | null,"carbohidratos_g"?: number | null,"dia": number,"dieta_id": string,"gramos"?: number | null,"grasas_g"?: number | null,"id"?: string,"kcal"?: number | null,"momento": Database["public"]['Enums']["momento_comida"],"nombre": string,"nota"?: string | null,"orden": number,"porcion_id"?: string | null,"porcion_nombre"?: string | null,"proteinas_g"?: number | null
                  }
                  Update: {
                    "alimento_id"?: string | null,"cantidad_porciones"?: number | null,"cantidad_texto"?: string | null,"carbohidratos_g"?: number | null,"dia"?: number,"dieta_id"?: string,"gramos"?: number | null,"grasas_g"?: number | null,"id"?: string,"kcal"?: number | null,"momento"?: Database["public"]['Enums']["momento_comida"],"nombre"?: string,"nota"?: string | null,"orden"?: number,"porcion_id"?: string | null,"porcion_nombre"?: string | null,"proteinas_g"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "dieta_item_alimento_id_fkey"
      columns: ["alimento_id"]
isOneToOne: false
      referencedRelation: "alimento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dieta_item_dieta_id_fkey"
      columns: ["dieta_id"]
isOneToOne: false
      referencedRelation: "dieta"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dieta_item_porcion_id_fkey"
      columns: ["porcion_id"]
isOneToOne: false
      referencedRelation: "porcion_alimento"
      referencedColumns: ["id"]
    }
                  ]
                },"dispositivo_push": {
                  Row: {
                    "creado_en": string,"expo_token": string,"gimnasio_id": string,"id": string,"plataforma": string,"ultimo_uso": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"expo_token": string,"gimnasio_id": string,"id"?: string,"plataforma": string,"ultimo_uso"?: string,"usuario_id": string
                  }
                  Update: {
                    "creado_en"?: string,"expo_token"?: string,"gimnasio_id"?: string,"id"?: string,"plataforma"?: string,"ultimo_uso"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dispositivo_push_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dispositivo_push_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"ejercicio": {
                  Row: {
                    "actualizado_en": string,"ambito": Database["public"]['Enums']["ambito_ejercicio"],"borrado_en": string | null,"clave": string | null,"creado_en": string,"duplicado_de": string | null,"editado_en_plataforma": boolean,"equipamiento": Database["public"]['Enums']["equipamiento"],"errores_comunes": string | null,"gimnasio_id": string | null,"id": string,"instrucciones": string | null,"media_path": string | null,"musculo_primario": Database["public"]['Enums']["musculo"],"musculos_secundarios": (Database["public"]['Enums']["musculo"])[],"nombre": string,"tipo": Database["public"]['Enums']["tipo_ejercicio"],"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"ambito": Database["public"]['Enums']["ambito_ejercicio"],"borrado_en"?: string | null,"clave"?: string | null,"creado_en"?: string,"duplicado_de"?: string | null,"editado_en_plataforma"?: boolean,"equipamiento": Database["public"]['Enums']["equipamiento"],"errores_comunes"?: string | null,"gimnasio_id"?: string | null,"id"?: string,"instrucciones"?: string | null,"media_path"?: string | null,"musculo_primario": Database["public"]['Enums']["musculo"],"musculos_secundarios"?: (Database["public"]['Enums']["musculo"])[],"nombre": string,"tipo": Database["public"]['Enums']["tipo_ejercicio"],"usuario_id"?: string | null
                  }
                  Update: {
                    "actualizado_en"?: string,"ambito"?: Database["public"]['Enums']["ambito_ejercicio"],"borrado_en"?: string | null,"clave"?: string | null,"creado_en"?: string,"duplicado_de"?: string | null,"editado_en_plataforma"?: boolean,"equipamiento"?: Database["public"]['Enums']["equipamiento"],"errores_comunes"?: string | null,"gimnasio_id"?: string | null,"id"?: string,"instrucciones"?: string | null,"media_path"?: string | null,"musculo_primario"?: Database["public"]['Enums']["musculo"],"musculos_secundarios"?: (Database["public"]['Enums']["musculo"])[],"nombre"?: string,"tipo"?: Database["public"]['Enums']["tipo_ejercicio"],"usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ejercicio_duplicado_de_fkey"
      columns: ["duplicado_de"]
isOneToOne: false
      referencedRelation: "ejercicio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ejercicio_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ejercicio_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"ejercicio_de_entrenamiento": {
                  Row: {
                    "descanso_s": number | null,"ejercicio_id": string,"entrenamiento_id": string,"grupo_superserie": number | null,"id": string,"nota": string | null,"orden": number
                  }
                  ComputedFields: never
                  Insert: {
                    "descanso_s"?: number | null,"ejercicio_id": string,"entrenamiento_id": string,"grupo_superserie"?: number | null,"id"?: string,"nota"?: string | null,"orden": number
                  }
                  Update: {
                    "descanso_s"?: number | null,"ejercicio_id"?: string,"entrenamiento_id"?: string,"grupo_superserie"?: number | null,"id"?: string,"nota"?: string | null,"orden"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "ejercicio_de_entrenamiento_ejercicio_id_fkey"
      columns: ["ejercicio_id"]
isOneToOne: false
      referencedRelation: "ejercicio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ejercicio_de_entrenamiento_entrenamiento_id_fkey"
      columns: ["entrenamiento_id"]
isOneToOne: false
      referencedRelation: "entrenamiento"
      referencedColumns: ["id"]
    }
                  ]
                },"ejercicio_de_rutina": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"descanso_s": number | null,"distancia_objetivo_m": number | null,"duracion_objetivo_s": number | null,"ejercicio_id": string,"grupo_superserie": number | null,"id": string,"notas": string | null,"orden": number,"peso_objetivo_kg": number | null,"reps_max": number | null,"reps_min": number | null,"reps_objetivo": number | null,"rutina_id": string,"series_objetivo": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"descanso_s"?: number | null,"distancia_objetivo_m"?: number | null,"duracion_objetivo_s"?: number | null,"ejercicio_id": string,"grupo_superserie"?: number | null,"id"?: string,"notas"?: string | null,"orden"?: number,"peso_objetivo_kg"?: number | null,"reps_max"?: number | null,"reps_min"?: number | null,"reps_objetivo"?: number | null,"rutina_id": string,"series_objetivo"?: number | null
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"descanso_s"?: number | null,"distancia_objetivo_m"?: number | null,"duracion_objetivo_s"?: number | null,"ejercicio_id"?: string,"grupo_superserie"?: number | null,"id"?: string,"notas"?: string | null,"orden"?: number,"peso_objetivo_kg"?: number | null,"reps_max"?: number | null,"reps_min"?: number | null,"reps_objetivo"?: number | null,"rutina_id"?: string,"series_objetivo"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ejercicio_de_rutina_ejercicio_id_fkey"
      columns: ["ejercicio_id"]
isOneToOne: false
      referencedRelation: "ejercicio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ejercicio_de_rutina_rutina_id_fkey"
      columns: ["rutina_id"]
isOneToOne: false
      referencedRelation: "rutina"
      referencedColumns: ["id"]
    }
                  ]
                },"enlace_compartido": {
                  Row: {
                    "accesos": number,"creado_en": string,"desde": string,"gimnasio_id": string,"hasta": string,"id": string,"revocado_en": string | null,"secciones": (string)[],"token_hash": string,"ultimo_acceso_en": string | null,"usuario_id": string,"vence_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accesos"?: number,"creado_en"?: string,"desde": string,"gimnasio_id": string,"hasta": string,"id"?: string,"revocado_en"?: string | null,"secciones": (string)[],"token_hash": string,"ultimo_acceso_en"?: string | null,"usuario_id": string,"vence_en": string
                  }
                  Update: {
                    "accesos"?: number,"creado_en"?: string,"desde"?: string,"gimnasio_id"?: string,"hasta"?: string,"id"?: string,"revocado_en"?: string | null,"secciones"?: (string)[],"token_hash"?: string,"ultimo_acceso_en"?: string | null,"usuario_id"?: string,"vence_en"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enlace_compartido_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enlace_compartido_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"entrenamiento": {
                  Row: {
                    "actualizado_en": string,"borrado_en": string | null,"creado_en": string,"dispositivo_id": string,"duracion_s": number | null,"fin": string | null,"foto_path": string | null,"gimnasio_id": string,"id": string,"inicio": string,"notas": string | null,"peso_corporal_kg": number | null,"rutina_id": string | null,"sede_id": string | null,"series_total": number,"titulo": string,"usuario_id": string,"version": number,"visible_entrenador": boolean,"volumen_kg": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"creado_en"?: string,"dispositivo_id": string,"duracion_s"?: never,"fin"?: string | null,"foto_path"?: string | null,"gimnasio_id": string,"id": string,"inicio": string,"notas"?: string | null,"peso_corporal_kg"?: number | null,"rutina_id"?: string | null,"sede_id"?: string | null,"series_total"?: number,"titulo": string,"usuario_id": string,"version": number,"visible_entrenador"?: boolean,"volumen_kg"?: number
                  }
                  Update: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"creado_en"?: string,"dispositivo_id"?: string,"duracion_s"?: never,"fin"?: string | null,"foto_path"?: string | null,"gimnasio_id"?: string,"id"?: string,"inicio"?: string,"notas"?: string | null,"peso_corporal_kg"?: number | null,"rutina_id"?: string | null,"sede_id"?: string | null,"series_total"?: number,"titulo"?: string,"usuario_id"?: string,"version"?: number,"visible_entrenador"?: boolean,"volumen_kg"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "entrenamiento_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "entrenamiento_rutina_id_fkey"
      columns: ["rutina_id"]
isOneToOne: false
      referencedRelation: "rutina"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "entrenamiento_sede_id_fkey"
      columns: ["sede_id"]
isOneToOne: false
      referencedRelation: "sede"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "entrenamiento_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"favorito_nutricion": {
                  Row: {
                    "alimento_id": string | null,"creado_en": string,"gimnasio_id": string,"id": string,"receta_id": string | null,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alimento_id"?: string | null,"creado_en"?: string,"gimnasio_id": string,"id"?: string,"receta_id"?: string | null,"usuario_id"?: string
                  }
                  Update: {
                    "alimento_id"?: string | null,"creado_en"?: string,"gimnasio_id"?: string,"id"?: string,"receta_id"?: string | null,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorito_nutricion_alimento_id_fkey"
      columns: ["alimento_id"]
isOneToOne: false
      referencedRelation: "alimento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorito_nutricion_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorito_nutricion_receta_id_fkey"
      columns: ["receta_id"]
isOneToOne: false
      referencedRelation: "receta"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorito_nutricion_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"foto_comida": {
                  Row: {
                    "creado_en": string,"descartada_en": string | null,"fecha_local": string | null,"gimnasio_id": string,"id": string,"momento": Database["public"]['Enums']["momento_comida"] | null,"registro_id": string | null,"storage_path": string,"tomada_en": string | null,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"descartada_en"?: string | null,"fecha_local"?: string | null,"gimnasio_id": string,"id"?: string,"momento"?: Database["public"]['Enums']["momento_comida"] | null,"registro_id"?: string | null,"storage_path": string,"tomada_en"?: string | null,"usuario_id"?: string
                  }
                  Update: {
                    "creado_en"?: string,"descartada_en"?: string | null,"fecha_local"?: string | null,"gimnasio_id"?: string,"id"?: string,"momento"?: Database["public"]['Enums']["momento_comida"] | null,"registro_id"?: string | null,"storage_path"?: string,"tomada_en"?: string | null,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "foto_comida_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "foto_comida_registro_id_fkey"
      columns: ["registro_id"]
isOneToOne: false
      referencedRelation: "registro_comida"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "foto_comida_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"foto_progreso": {
                  Row: {
                    "confirmada_en": string | null,"creada_en": string,"fecha": string,"gimnasio_id": string,"id": string,"pose": Database["public"]['Enums']["pose_foto_progreso"] | null,"storage_path": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmada_en"?: string | null,"creada_en"?: string,"fecha": string,"gimnasio_id": string,"id"?: string,"pose"?: Database["public"]['Enums']["pose_foto_progreso"] | null,"storage_path": string,"usuario_id"?: string
                  }
                  Update: {
                    "confirmada_en"?: string | null,"creada_en"?: string,"fecha"?: string,"gimnasio_id"?: string,"id"?: string,"pose"?: Database["public"]['Enums']["pose_foto_progreso"] | null,"storage_path"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "foto_progreso_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "foto_progreso_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"gimnasio": {
                  Row: {
                    "actualizado_en": string,"baja_en": string | null,"borrada_en": string | null,"color_acento": string | null,"creado_en": string,"dias_riesgo": number,"estado": Database["public"]['Enums']["estado_gimnasio"],"ia_habilitada": boolean,"id": string,"logo_path": string | null,"modulo_qr_maquinas": boolean,"nombre": string,"nombre_app": string | null,"plan_id": string | null,"slug": string,"suspendida_en": string | null,"zona_horaria": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"baja_en"?: string | null,"borrada_en"?: string | null,"color_acento"?: string | null,"creado_en"?: string,"dias_riesgo"?: number,"estado"?: Database["public"]['Enums']["estado_gimnasio"],"ia_habilitada"?: boolean,"id"?: string,"logo_path"?: string | null,"modulo_qr_maquinas"?: boolean,"nombre": string,"nombre_app"?: string | null,"plan_id"?: string | null,"slug": string,"suspendida_en"?: string | null,"zona_horaria"?: string
                  }
                  Update: {
                    "actualizado_en"?: string,"baja_en"?: string | null,"borrada_en"?: string | null,"color_acento"?: string | null,"creado_en"?: string,"dias_riesgo"?: number,"estado"?: Database["public"]['Enums']["estado_gimnasio"],"ia_habilitada"?: boolean,"id"?: string,"logo_path"?: string | null,"modulo_qr_maquinas"?: boolean,"nombre"?: string,"nombre_app"?: string | null,"plan_id"?: string | null,"slug"?: string,"suspendida_en"?: string | null,"zona_horaria"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gimnasio_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plan"
      referencedColumns: ["id"]
    }
                  ]
                },"ingrediente_receta": {
                  Row: {
                    "actualizado_en": string,"alimento_id": string,"creado_en": string,"gramos": number,"id": string,"receta_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"alimento_id": string,"creado_en"?: string,"gramos": number,"id"?: string,"receta_id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"alimento_id"?: string,"creado_en"?: string,"gramos"?: number,"id"?: string,"receta_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ingrediente_receta_alimento_id_fkey"
      columns: ["alimento_id"]
isOneToOne: false
      referencedRelation: "alimento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ingrediente_receta_receta_id_fkey"
      columns: ["receta_id"]
isOneToOne: false
      referencedRelation: "receta"
      referencedColumns: ["id"]
    }
                  ]
                },"intento_canje": {
                  Row: {
                    "creado_en": string,"exitoso": boolean,"id": number,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"exitoso": boolean,"id"?: never,"usuario_id": string
                  }
                  Update: {
                    "creado_en"?: string,"exitoso"?: boolean,"id"?: never,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "intento_canje_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"intento_codigo_tutor": {
                  Row: {
                    "creado_en": string,"exitoso": boolean,"gimnasio_id": string,"id": number,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"exitoso": boolean,"gimnasio_id": string,"id"?: never,"staff_id": string
                  }
                  Update: {
                    "creado_en"?: string,"exitoso"?: boolean,"gimnasio_id"?: string,"id"?: never,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "intento_codigo_tutor_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "intento_codigo_tutor_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"invitacion": {
                  Row: {
                    "actualizado_en": string,"codigo": string,"creada_por": string | null,"creado_en": string,"email": string | null,"enviada_en": string | null,"envios": number,"error_envio": string | null,"gimnasio_id": string,"id": string,"lote_id": string | null,"nombre_invitado": string | null,"revocada_en": string | null,"rol": Database["public"]['Enums']["rol_membresia"],"sede_id": string | null,"usos": number,"usos_max": number | null,"vence_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"codigo": string,"creada_por"?: string | null,"creado_en"?: string,"email"?: string | null,"enviada_en"?: string | null,"envios"?: number,"error_envio"?: string | null,"gimnasio_id": string,"id"?: string,"lote_id"?: string | null,"nombre_invitado"?: string | null,"revocada_en"?: string | null,"rol"?: Database["public"]['Enums']["rol_membresia"],"sede_id"?: string | null,"usos"?: number,"usos_max"?: number | null,"vence_en": string
                  }
                  Update: {
                    "actualizado_en"?: string,"codigo"?: string,"creada_por"?: string | null,"creado_en"?: string,"email"?: string | null,"enviada_en"?: string | null,"envios"?: number,"error_envio"?: string | null,"gimnasio_id"?: string,"id"?: string,"lote_id"?: string | null,"nombre_invitado"?: string | null,"revocada_en"?: string | null,"rol"?: Database["public"]['Enums']["rol_membresia"],"sede_id"?: string | null,"usos"?: number,"usos_max"?: number | null,"vence_en"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitacion_creada_por_fkey"
      columns: ["creada_por"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitacion_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitacion_lote_id_fkey"
      columns: ["lote_id"]
isOneToOne: false
      referencedRelation: "lote_alta"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitacion_sede_id_gimnasio_id_fkey"
      columns: ["sede_id","gimnasio_id"]
isOneToOne: false
      referencedRelation: "sede"
      referencedColumns: ["id","gimnasio_id"]
    }
                  ]
                },"invitacion_profesional": {
                  Row: {
                    "aceptada_en": string | null,"creada_en": string,"dias": number,"email": string,"enviada_en": string | null,"gimnasio_id": string,"historial_desde": string,"id": string,"puede_editar_metas": boolean,"revocada_en": string | null,"secciones": (string)[],"socio_id": string,"token_hash": string,"vence_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aceptada_en"?: string | null,"creada_en"?: string,"dias": number,"email": string,"enviada_en"?: string | null,"gimnasio_id": string,"historial_desde": string,"id"?: string,"puede_editar_metas"?: boolean,"revocada_en"?: string | null,"secciones": (string)[],"socio_id": string,"token_hash": string,"vence_en": string
                  }
                  Update: {
                    "aceptada_en"?: string | null,"creada_en"?: string,"dias"?: number,"email"?: string,"enviada_en"?: string | null,"gimnasio_id"?: string,"historial_desde"?: string,"id"?: string,"puede_editar_metas"?: boolean,"revocada_en"?: string | null,"secciones"?: (string)[],"socio_id"?: string,"token_hash"?: string,"vence_en"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitacion_profesional_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitacion_profesional_socio_id_fkey"
      columns: ["socio_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"item_registro_comida": {
                  Row: {
                    "actualizado_en": string,"alimento_id": string | null,"cantidad_porciones": number | null,"carbohidratos_g": number,"carga_id": string | null,"confianza_ia": number | null,"creado_en": string,"dieta_dia": number | null,"gramos": number | null,"gramos_dieta": number | null,"grasas_g": number,"id": string,"kcal": number,"nombre": string,"origen": Database["public"]['Enums']["origen_item_comida"],"porcion_id": string | null,"proteinas_g": number,"receta_id": string | null,"registro_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"alimento_id"?: string | null,"cantidad_porciones"?: number | null,"carbohidratos_g"?: number,"carga_id"?: string | null,"confianza_ia"?: number | null,"creado_en"?: string,"dieta_dia"?: number | null,"gramos"?: number | null,"gramos_dieta"?: number | null,"grasas_g"?: number,"id"?: string,"kcal": number,"nombre": string,"origen"?: Database["public"]['Enums']["origen_item_comida"],"porcion_id"?: string | null,"proteinas_g"?: number,"receta_id"?: string | null,"registro_id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"alimento_id"?: string | null,"cantidad_porciones"?: number | null,"carbohidratos_g"?: number,"carga_id"?: string | null,"confianza_ia"?: number | null,"creado_en"?: string,"dieta_dia"?: number | null,"gramos"?: number | null,"gramos_dieta"?: number | null,"grasas_g"?: number,"id"?: string,"kcal"?: number,"nombre"?: string,"origen"?: Database["public"]['Enums']["origen_item_comida"],"porcion_id"?: string | null,"proteinas_g"?: number,"receta_id"?: string | null,"registro_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "item_registro_comida_alimento_id_fkey"
      columns: ["alimento_id"]
isOneToOne: false
      referencedRelation: "alimento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "item_registro_comida_porcion_id_fkey"
      columns: ["porcion_id"]
isOneToOne: false
      referencedRelation: "porcion_alimento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "item_registro_comida_receta_id_fkey"
      columns: ["receta_id"]
isOneToOne: false
      referencedRelation: "receta"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "item_registro_comida_registro_id_fkey"
      columns: ["registro_id"]
isOneToOne: false
      referencedRelation: "registro_comida"
      referencedColumns: ["id"]
    }
                  ]
                },"logro": {
                  Row: {
                    "clave": string,"metrica": Database["public"]['Enums']["metrica_logro"],"orden": number,"umbral": number
                  }
                  ComputedFields: never
                  Insert: {
                    "clave": string,"metrica": Database["public"]['Enums']["metrica_logro"],"orden": number,"umbral": number
                  }
                  Update: {
                    "clave"?: string,"metrica"?: Database["public"]['Enums']["metrica_logro"],"orden"?: number,"umbral"?: number
                  }
                  Relationships: [
                    
                  ]
                },"logro_usuario": {
                  Row: {
                    "entrenamiento_id": string | null,"gimnasio_id": string,"logro": string,"obtenido_en": string,"usuario_id": string,"visto_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "entrenamiento_id"?: string | null,"gimnasio_id": string,"logro": string,"obtenido_en"?: string,"usuario_id": string,"visto_en"?: string | null
                  }
                  Update: {
                    "entrenamiento_id"?: string | null,"gimnasio_id"?: string,"logro"?: string,"obtenido_en"?: string,"usuario_id"?: string,"visto_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "logro_usuario_entrenamiento_id_fkey"
      columns: ["entrenamiento_id"]
isOneToOne: false
      referencedRelation: "entrenamiento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "logro_usuario_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "logro_usuario_logro_fkey"
      columns: ["logro"]
isOneToOne: false
      referencedRelation: "logro"
      referencedColumns: ["clave"]
    },{
      foreignKeyName: "logro_usuario_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"lote_alta": {
                  Row: {
                    "creado_en": string,"creado_por": string | null,"filas_con_error": number,"gimnasio_id": string,"id": string,"invitadas": number,"nombre_archivo": string,"salteadas": number
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"creado_por"?: string | null,"filas_con_error"?: number,"gimnasio_id": string,"id"?: string,"invitadas"?: number,"nombre_archivo": string,"salteadas"?: number
                  }
                  Update: {
                    "creado_en"?: string,"creado_por"?: string | null,"filas_con_error"?: number,"gimnasio_id"?: string,"id"?: string,"invitadas"?: number,"nombre_archivo"?: string,"salteadas"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lote_alta_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lote_alta_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    }
                  ]
                },"maquina": {
                  Row: {
                    "actualizado_en": string,"borrado_en": string | null,"codigo_qr": string,"creado_en": string,"foto_path": string | null,"gimnasio_id": string,"id": string,"nombre": string,"sede_id": string,"ubicacion": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"codigo_qr"?: string,"creado_en"?: string,"foto_path"?: string | null,"gimnasio_id": string,"id"?: string,"nombre": string,"sede_id": string,"ubicacion"?: string | null
                  }
                  Update: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"codigo_qr"?: string,"creado_en"?: string,"foto_path"?: string | null,"gimnasio_id"?: string,"id"?: string,"nombre"?: string,"sede_id"?: string,"ubicacion"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "maquina_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maquina_sede_id_gimnasio_id_fkey"
      columns: ["sede_id","gimnasio_id"]
isOneToOne: false
      referencedRelation: "sede"
      referencedColumns: ["id","gimnasio_id"]
    }
                  ]
                },"maquina_ejercicio": {
                  Row: {
                    "creado_en": string,"ejercicio_id": string,"maquina_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"ejercicio_id": string,"maquina_id": string
                  }
                  Update: {
                    "creado_en"?: string,"ejercicio_id"?: string,"maquina_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "maquina_ejercicio_ejercicio_id_fkey"
      columns: ["ejercicio_id"]
isOneToOne: false
      referencedRelation: "ejercicio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maquina_ejercicio_maquina_id_fkey"
      columns: ["maquina_id"]
isOneToOne: false
      referencedRelation: "maquina"
      referencedColumns: ["id"]
    }
                  ]
                },"medida_corporal": {
                  Row: {
                    "actualizada_en": string,"brazo_cm": number | null,"cadera_cm": number | null,"cintura_cm": number | null,"creada_en": string,"fecha": string,"gimnasio_id": string,"grasa_pct": number | null,"id": string,"nota": string | null,"peso_kg": number | null,"pierna_cm": number | null,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizada_en"?: string,"brazo_cm"?: number | null,"cadera_cm"?: number | null,"cintura_cm"?: number | null,"creada_en"?: string,"fecha": string,"gimnasio_id": string,"grasa_pct"?: number | null,"id"?: string,"nota"?: string | null,"peso_kg"?: number | null,"pierna_cm"?: number | null,"usuario_id"?: string
                  }
                  Update: {
                    "actualizada_en"?: string,"brazo_cm"?: number | null,"cadera_cm"?: number | null,"cintura_cm"?: number | null,"creada_en"?: string,"fecha"?: string,"gimnasio_id"?: string,"grasa_pct"?: number | null,"id"?: string,"nota"?: string | null,"peso_kg"?: number | null,"pierna_cm"?: number | null,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "medida_corporal_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "medida_corporal_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"membresia": {
                  Row: {
                    "actualizado_en": string,"alta_en": string,"baja_en": string | null,"creada_por": string | null,"creado_en": string,"estado": Database["public"]['Enums']["estado_membresia"],"gimnasio_id": string,"id": string,"rol": Database["public"]['Enums']["rol_membresia"],"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"alta_en"?: string,"baja_en"?: string | null,"creada_por"?: string | null,"creado_en"?: string,"estado"?: Database["public"]['Enums']["estado_membresia"],"gimnasio_id": string,"id"?: string,"rol": Database["public"]['Enums']["rol_membresia"],"usuario_id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"alta_en"?: string,"baja_en"?: string | null,"creada_por"?: string | null,"creado_en"?: string,"estado"?: Database["public"]['Enums']["estado_membresia"],"gimnasio_id"?: string,"id"?: string,"rol"?: Database["public"]['Enums']["rol_membresia"],"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "membresia_creada_por_fkey"
      columns: ["creada_por"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "membresia_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "membresia_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"membresia_sede": {
                  Row: {
                    "alta_en": string,"baja_en": string | null,"membresia_id": string,"origen": Database["public"]['Enums']["origen_sede"],"sede_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alta_en"?: string,"baja_en"?: string | null,"membresia_id": string,"origen": Database["public"]['Enums']["origen_sede"],"sede_id": string
                  }
                  Update: {
                    "alta_en"?: string,"baja_en"?: string | null,"membresia_id"?: string,"origen"?: Database["public"]['Enums']["origen_sede"],"sede_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "membresia_sede_membresia_id_fkey"
      columns: ["membresia_id"]
isOneToOne: false
      referencedRelation: "membresia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "membresia_sede_sede_id_fkey"
      columns: ["sede_id"]
isOneToOne: false
      referencedRelation: "sede"
      referencedColumns: ["id"]
    }
                  ]
                },"meta_nutricional": {
                  Row: {
                    "actualizado_en": string,"agua_ml": number | null,"carbohidratos_g": number,"creado_en": string,"editada_por": string | null,"gimnasio_id": string,"grasas_g": number,"id": string,"kcal": number,"objetivo": Database["public"]['Enums']["objetivo_nutricional"],"origen": Database["public"]['Enums']["origen_meta"],"parametros": Json | null,"proteinas_g": number,"tipo_dia": Database["public"]['Enums']["tipo_dia"],"usuario_id": string,"vigente_desde": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"agua_ml"?: number | null,"carbohidratos_g": number,"creado_en"?: string,"editada_por"?: string | null,"gimnasio_id": string,"grasas_g": number,"id"?: string,"kcal": number,"objetivo": Database["public"]['Enums']["objetivo_nutricional"],"origen"?: Database["public"]['Enums']["origen_meta"],"parametros"?: Json | null,"proteinas_g": number,"tipo_dia"?: Database["public"]['Enums']["tipo_dia"],"usuario_id"?: string,"vigente_desde": string
                  }
                  Update: {
                    "actualizado_en"?: string,"agua_ml"?: number | null,"carbohidratos_g"?: number,"creado_en"?: string,"editada_por"?: string | null,"gimnasio_id"?: string,"grasas_g"?: number,"id"?: string,"kcal"?: number,"objetivo"?: Database["public"]['Enums']["objetivo_nutricional"],"origen"?: Database["public"]['Enums']["origen_meta"],"parametros"?: Json | null,"proteinas_g"?: number,"tipo_dia"?: Database["public"]['Enums']["tipo_dia"],"usuario_id"?: string,"vigente_desde"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meta_nutricional_editada_por_fkey"
      columns: ["editada_por"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meta_nutricional_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meta_nutricional_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"metrica_codigo_barras": {
                  Row: {
                    "cantidad": number,"fecha": string,"origen": string,"resultado": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cantidad"?: number,"fecha"?: string,"origen": string,"resultado": string
                  }
                  Update: {
                    "cantidad"?: number,"fecha"?: string,"origen"?: string,"resultado"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notificacion": {
                  Row: {
                    "acceso_profesional_id": string | null,"analisis_id": string | null,"aviso_id": string | null,"comentario_id": string | null,"creada_en": string,"gimnasio_id": string,"id": string,"leida_en": string | null,"motivo": string | null,"push_enviada_en": string | null,"push_estado": Database["public"]['Enums']["estado_push"],"push_intentos": number,"push_reclamada_en": string | null,"semana": string | null,"tipo": Database["public"]['Enums']["tipo_notificacion"],"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acceso_profesional_id"?: string | null,"analisis_id"?: string | null,"aviso_id"?: string | null,"comentario_id"?: string | null,"creada_en"?: string,"gimnasio_id": string,"id"?: string,"leida_en"?: string | null,"motivo"?: string | null,"push_enviada_en"?: string | null,"push_estado"?: Database["public"]['Enums']["estado_push"],"push_intentos"?: number,"push_reclamada_en"?: string | null,"semana"?: string | null,"tipo": Database["public"]['Enums']["tipo_notificacion"],"usuario_id": string
                  }
                  Update: {
                    "acceso_profesional_id"?: string | null,"analisis_id"?: string | null,"aviso_id"?: string | null,"comentario_id"?: string | null,"creada_en"?: string,"gimnasio_id"?: string,"id"?: string,"leida_en"?: string | null,"motivo"?: string | null,"push_enviada_en"?: string | null,"push_estado"?: Database["public"]['Enums']["estado_push"],"push_intentos"?: number,"push_reclamada_en"?: string | null,"semana"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_notificacion"],"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notificacion_acceso_profesional_id_fkey"
      columns: ["acceso_profesional_id"]
isOneToOne: false
      referencedRelation: "acceso_profesional"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificacion_analisis_id_fkey"
      columns: ["analisis_id"]
isOneToOne: false
      referencedRelation: "analisis_ia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificacion_aviso_id_fkey"
      columns: ["aviso_id"]
isOneToOne: false
      referencedRelation: "aviso"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificacion_comentario_id_fkey"
      columns: ["comentario_id"]
isOneToOne: false
      referencedRelation: "comentario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificacion_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificacion_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"participacion_desafio": {
                  Row: {
                    "alias_oculto": boolean,"alias_publico": string | null,"creado_en": string,"desafio_id": string,"gimnasio_id": string,"id": string,"progreso": number,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alias_oculto"?: boolean,"alias_publico"?: string | null,"creado_en"?: string,"desafio_id": string,"gimnasio_id": string,"id"?: string,"progreso"?: number,"usuario_id": string
                  }
                  Update: {
                    "alias_oculto"?: boolean,"alias_publico"?: string | null,"creado_en"?: string,"desafio_id"?: string,"gimnasio_id"?: string,"id"?: string,"progreso"?: number,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "participacion_desafio_desafio_id_fkey"
      columns: ["desafio_id"]
isOneToOne: false
      referencedRelation: "desafio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "participacion_desafio_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "participacion_desafio_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"pedido_autorizacion_tutor": {
                  Row: {
                    "anulado_en": string | null,"autorizado": boolean | null,"codigo_hash": string | null,"creado_en": string,"email": string | null,"envio_fallido": boolean,"gimnasio_id": string,"id": string,"token_hash": string | null,"usado_en": string | null,"usuario_id": string,"vence_en": string,"via": Database["public"]['Enums']["via_autorizacion"]
                  }
                  ComputedFields: never
                  Insert: {
                    "anulado_en"?: string | null,"autorizado"?: boolean | null,"codigo_hash"?: string | null,"creado_en"?: string,"email"?: string | null,"envio_fallido"?: boolean,"gimnasio_id": string,"id"?: string,"token_hash"?: string | null,"usado_en"?: string | null,"usuario_id": string,"vence_en": string,"via": Database["public"]['Enums']["via_autorizacion"]
                  }
                  Update: {
                    "anulado_en"?: string | null,"autorizado"?: boolean | null,"codigo_hash"?: string | null,"creado_en"?: string,"email"?: string | null,"envio_fallido"?: boolean,"gimnasio_id"?: string,"id"?: string,"token_hash"?: string | null,"usado_en"?: string | null,"usuario_id"?: string,"vence_en"?: string,"via"?: Database["public"]['Enums']["via_autorizacion"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "pedido_autorizacion_tutor_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedido_autorizacion_tutor_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"perfil": {
                  Row: {
                    "actualizado_en": string,"borrado_en": string | null,"creado_en": string,"es_superadmin": boolean,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"creado_en"?: string,"es_superadmin"?: boolean,"id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"creado_en"?: string,"es_superadmin"?: boolean,"id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"perfil_cadena": {
                  Row: {
                    "actualizado_en": string,"altura_cm": number | null,"apellido": string | null,"creado_en": string,"entrenos_visibles_entrenador": boolean,"fecha_nacimiento": string | null,"gimnasio_id": string,"nombre": string | null,"sexo": Database["public"]['Enums']["sexo"] | null,"tamano_texto": number,"tema": Database["public"]['Enums']["tema"],"tutor_autorizado_en": string | null,"unidad_peso": Database["public"]['Enums']["unidad_peso"],"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"altura_cm"?: number | null,"apellido"?: string | null,"creado_en"?: string,"entrenos_visibles_entrenador"?: boolean,"fecha_nacimiento"?: string | null,"gimnasio_id": string,"nombre"?: string | null,"sexo"?: Database["public"]['Enums']["sexo"] | null,"tamano_texto"?: number,"tema"?: Database["public"]['Enums']["tema"],"tutor_autorizado_en"?: string | null,"unidad_peso"?: Database["public"]['Enums']["unidad_peso"],"usuario_id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"altura_cm"?: number | null,"apellido"?: string | null,"creado_en"?: string,"entrenos_visibles_entrenador"?: boolean,"fecha_nacimiento"?: string | null,"gimnasio_id"?: string,"nombre"?: string | null,"sexo"?: Database["public"]['Enums']["sexo"] | null,"tamano_texto"?: number,"tema"?: Database["public"]['Enums']["tema"],"tutor_autorizado_en"?: string | null,"unidad_peso"?: Database["public"]['Enums']["unidad_peso"],"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "perfil_cadena_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "perfil_cadena_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"perfil_social": {
                  Row: {
                    "alias": string,"alias_normalizado": string | null,"creado_en": string,"gimnasio_id": string,"id": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alias": string,"alias_normalizado"?: never,"creado_en"?: string,"gimnasio_id": string,"id"?: string,"usuario_id": string
                  }
                  Update: {
                    "alias"?: string,"alias_normalizado"?: never,"creado_en"?: string,"gimnasio_id"?: string,"id"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "perfil_social_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "perfil_social_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"plan": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"analisis_ia_por_socio_dia": number,"creado_en": string,"id": string,"max_socios": number | null,"moneda": string,"nombre": string,"precio_mensual_centavos": number
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"analisis_ia_por_socio_dia"?: number,"creado_en"?: string,"id"?: string,"max_socios"?: number | null,"moneda"?: string,"nombre": string,"precio_mensual_centavos"?: number
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"analisis_ia_por_socio_dia"?: number,"creado_en"?: string,"id"?: string,"max_socios"?: number | null,"moneda"?: string,"nombre"?: string,"precio_mensual_centavos"?: number
                  }
                  Relationships: [
                    
                  ]
                },"porcion_alimento": {
                  Row: {
                    "actualizado_en": string,"alimento_id": string,"creado_en": string,"gramos": number,"id": string,"nombre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"alimento_id": string,"creado_en"?: string,"gramos": number,"id"?: string,"nombre": string
                  }
                  Update: {
                    "actualizado_en"?: string,"alimento_id"?: string,"creado_en"?: string,"gramos"?: number,"id"?: string,"nombre"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "porcion_alimento_alimento_id_fkey"
      columns: ["alimento_id"]
isOneToOne: false
      referencedRelation: "alimento"
      referencedColumns: ["id"]
    }
                  ]
                },"preferencia_notificacion": {
                  Row: {
                    "actualizado_en": string,"avisos": boolean,"comentarios": boolean,"gimnasio_id": string,"resumen": boolean,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"avisos"?: boolean,"comentarios"?: boolean,"gimnasio_id": string,"resumen"?: boolean,"usuario_id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"avisos"?: boolean,"comentarios"?: boolean,"gimnasio_id"?: string,"resumen"?: boolean,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "preferencia_notificacion_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "preferencia_notificacion_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"publicacion_social": {
                  Row: {
                    "creado_en": string,"datos": NonNullable<Json>,"entrenamiento_id": string | null,"gimnasio_id": string,"id": string,"logro": string | null,"tipo": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"datos": NonNullable<Json>,"entrenamiento_id"?: string | null,"gimnasio_id": string,"id"?: string,"logro"?: string | null,"tipo": string,"usuario_id": string
                  }
                  Update: {
                    "creado_en"?: string,"datos"?: NonNullable<Json>,"entrenamiento_id"?: string | null,"gimnasio_id"?: string,"id"?: string,"logro"?: string | null,"tipo"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "publicacion_social_entrenamiento_id_fkey"
      columns: ["entrenamiento_id"]
isOneToOne: false
      referencedRelation: "entrenamiento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "publicacion_social_logro_fkey"
      columns: ["logro"]
isOneToOne: false
      referencedRelation: "logro"
      referencedColumns: ["clave"]
    },{
      foreignKeyName: "publicacion_social_usuario_id_gimnasio_id_fkey"
      columns: ["usuario_id","gimnasio_id"]
isOneToOne: false
      referencedRelation: "perfil_social"
      referencedColumns: ["usuario_id","gimnasio_id"]
    }
                  ]
                },"receta": {
                  Row: {
                    "actualizado_en": string,"borrado_en": string | null,"carbohidratos_porcion_g": number,"creado_en": string,"gimnasio_id": string,"gramos_porcion": number,"grasas_porcion_g": number,"id": string,"kcal_porcion": number,"nombre": string,"porciones": number,"proteinas_porcion_g": number,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"carbohidratos_porcion_g"?: number,"creado_en"?: string,"gimnasio_id": string,"gramos_porcion"?: number,"grasas_porcion_g"?: number,"id"?: string,"kcal_porcion"?: number,"nombre": string,"porciones"?: number,"proteinas_porcion_g"?: number,"usuario_id"?: string
                  }
                  Update: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"carbohidratos_porcion_g"?: number,"creado_en"?: string,"gimnasio_id"?: string,"gramos_porcion"?: number,"grasas_porcion_g"?: number,"id"?: string,"kcal_porcion"?: number,"nombre"?: string,"porciones"?: number,"proteinas_porcion_g"?: number,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "receta_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receta_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"record_personal": {
                  Row: {
                    "ejercicio_id": string,"entrenamiento_id": string,"gimnasio_id": string,"id": string,"logrado_en": string,"serie_id": string,"tipo_record": Database["public"]['Enums']["tipo_record"],"usuario_id": string,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ejercicio_id": string,"entrenamiento_id": string,"gimnasio_id": string,"id"?: string,"logrado_en": string,"serie_id": string,"tipo_record": Database["public"]['Enums']["tipo_record"],"usuario_id": string,"valor": number
                  }
                  Update: {
                    "ejercicio_id"?: string,"entrenamiento_id"?: string,"gimnasio_id"?: string,"id"?: string,"logrado_en"?: string,"serie_id"?: string,"tipo_record"?: Database["public"]['Enums']["tipo_record"],"usuario_id"?: string,"valor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "record_personal_ejercicio_id_fkey"
      columns: ["ejercicio_id"]
isOneToOne: false
      referencedRelation: "ejercicio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "record_personal_entrenamiento_id_fkey"
      columns: ["entrenamiento_id"]
isOneToOne: false
      referencedRelation: "entrenamiento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "record_personal_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "record_personal_serie_id_fkey"
      columns: ["serie_id"]
isOneToOne: false
      referencedRelation: "serie_registrada"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "record_personal_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"registro_agua": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"fecha_local": string,"gimnasio_id": string,"id": string,"ml": number,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"fecha_local": string,"gimnasio_id": string,"id"?: string,"ml": number,"usuario_id"?: string
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"fecha_local"?: string,"gimnasio_id"?: string,"id"?: string,"ml"?: number,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "registro_agua_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "registro_agua_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"registro_comida": {
                  Row: {
                    "actualizado_en": string,"borrado_en": string | null,"creado_en": string,"fecha_local": string,"gimnasio_id": string,"hora_local": string | null,"id": string,"momento": Database["public"]['Enums']["momento_comida"],"momento_nombre": string | null,"nota": string | null,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"creado_en"?: string,"fecha_local": string,"gimnasio_id": string,"hora_local"?: string | null,"id"?: string,"momento": Database["public"]['Enums']["momento_comida"],"momento_nombre"?: string | null,"nota"?: string | null,"usuario_id"?: string
                  }
                  Update: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"creado_en"?: string,"fecha_local"?: string,"gimnasio_id"?: string,"hora_local"?: string | null,"id"?: string,"momento"?: Database["public"]['Enums']["momento_comida"],"momento_nombre"?: string | null,"nota"?: string | null,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "registro_comida_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "registro_comida_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"rutina": {
                  Row: {
                    "actualizado_en": string,"borrado_en": string | null,"carpeta_id": string | null,"clave": string | null,"creado_en": string,"es_plantilla": boolean,"gimnasio_id": string | null,"id": string,"nombre": string,"notas": string | null,"orden": number,"origen_rutina_id": string | null,"propietario": Database["public"]['Enums']["propietario_rutina"],"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"carpeta_id"?: string | null,"clave"?: string | null,"creado_en"?: string,"es_plantilla"?: boolean,"gimnasio_id"?: string | null,"id"?: string,"nombre": string,"notas"?: string | null,"orden"?: number,"origen_rutina_id"?: string | null,"propietario": Database["public"]['Enums']["propietario_rutina"],"usuario_id"?: string | null
                  }
                  Update: {
                    "actualizado_en"?: string,"borrado_en"?: string | null,"carpeta_id"?: string | null,"clave"?: string | null,"creado_en"?: string,"es_plantilla"?: boolean,"gimnasio_id"?: string | null,"id"?: string,"nombre"?: string,"notas"?: string | null,"orden"?: number,"origen_rutina_id"?: string | null,"propietario"?: Database["public"]['Enums']["propietario_rutina"],"usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "rutina_carpeta_id_gimnasio_id_usuario_id_fkey"
      columns: ["carpeta_id","gimnasio_id","usuario_id"]
isOneToOne: false
      referencedRelation: "carpeta_rutina"
      referencedColumns: ["id","gimnasio_id","usuario_id"]
    },{
      foreignKeyName: "rutina_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rutina_origen_rutina_id_fkey"
      columns: ["origen_rutina_id"]
isOneToOne: false
      referencedRelation: "rutina"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rutina_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"sede": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"direccion": string | null,"estado": Database["public"]['Enums']["estado_sede"],"gimnasio_id": string,"id": string,"nombre": string,"zona_horaria": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"direccion"?: string | null,"estado"?: Database["public"]['Enums']["estado_sede"],"gimnasio_id": string,"id"?: string,"nombre": string,"zona_horaria"?: string | null
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"direccion"?: string | null,"estado"?: Database["public"]['Enums']["estado_sede"],"gimnasio_id"?: string,"id"?: string,"nombre"?: string,"zona_horaria"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sede_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    }
                  ]
                },"seguimiento_social": {
                  Row: {
                    "creado_en": string,"gimnasio_id": string,"seguido_id": string,"seguidor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"gimnasio_id": string,"seguido_id": string,"seguidor_id": string
                  }
                  Update: {
                    "creado_en"?: string,"gimnasio_id"?: string,"seguido_id"?: string,"seguidor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "seguimiento_social_seguido_id_gimnasio_id_fkey"
      columns: ["seguido_id","gimnasio_id"]
isOneToOne: false
      referencedRelation: "perfil_social"
      referencedColumns: ["usuario_id","gimnasio_id"]
    },{
      foreignKeyName: "seguimiento_social_seguidor_id_gimnasio_id_fkey"
      columns: ["seguidor_id","gimnasio_id"]
isOneToOne: false
      referencedRelation: "perfil_social"
      referencedColumns: ["usuario_id","gimnasio_id"]
    }
                  ]
                },"serie_registrada": {
                  Row: {
                    "borrada_en": string | null,"completada": boolean,"completada_en": string | null,"distancia_m": number | null,"duracion_s": number | null,"ejercicio_entrenamiento_id": string,"id": string,"numero": number,"peso_kg": number | null,"reps": number | null,"rir": number | null,"rpe": number | null,"tipo_serie": Database["public"]['Enums']["tipo_serie"]
                  }
                  ComputedFields: never
                  Insert: {
                    "borrada_en"?: string | null,"completada"?: boolean,"completada_en"?: string | null,"distancia_m"?: number | null,"duracion_s"?: number | null,"ejercicio_entrenamiento_id": string,"id"?: string,"numero": number,"peso_kg"?: number | null,"reps"?: number | null,"rir"?: number | null,"rpe"?: number | null,"tipo_serie"?: Database["public"]['Enums']["tipo_serie"]
                  }
                  Update: {
                    "borrada_en"?: string | null,"completada"?: boolean,"completada_en"?: string | null,"distancia_m"?: number | null,"duracion_s"?: number | null,"ejercicio_entrenamiento_id"?: string,"id"?: string,"numero"?: number,"peso_kg"?: number | null,"reps"?: number | null,"rir"?: number | null,"rpe"?: number | null,"tipo_serie"?: Database["public"]['Enums']["tipo_serie"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "serie_registrada_ejercicio_entrenamiento_id_fkey"
      columns: ["ejercicio_entrenamiento_id"]
isOneToOne: false
      referencedRelation: "ejercicio_de_entrenamiento"
      referencedColumns: ["id"]
    }
                  ]
                },"valor_zona_medida": {
                  Row: {
                    "medida_id": string,"valor": number,"zona_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "medida_id": string,"valor": number,"zona_id": string
                  }
                  Update: {
                    "medida_id"?: string,"valor"?: number,"zona_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "valor_zona_medida_medida_id_fkey"
      columns: ["medida_id"]
isOneToOne: false
      referencedRelation: "medida_corporal"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "valor_zona_medida_zona_id_fkey"
      columns: ["zona_id"]
isOneToOne: false
      referencedRelation: "zona_medida"
      referencedColumns: ["id"]
    }
                  ]
                },"vinculo_nutricionista": {
                  Row: {
                    "aperturas": number,"creado_en": string,"deficit_habilitado_en": string | null,"deficit_habilitado_por": string | null,"gimnasio_id": string,"id": string,"motivo_fin": string | null,"nutricionista_id": string,"secciones": (string)[],"secciones_cambiadas_en": string | null,"socio_id": string,"terminado_en": string | null,"ultimo_acceso_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aperturas"?: number,"creado_en"?: string,"deficit_habilitado_en"?: string | null,"deficit_habilitado_por"?: string | null,"gimnasio_id": string,"id"?: string,"motivo_fin"?: string | null,"nutricionista_id": string,"secciones"?: (string)[],"secciones_cambiadas_en"?: string | null,"socio_id": string,"terminado_en"?: string | null,"ultimo_acceso_en"?: string | null
                  }
                  Update: {
                    "aperturas"?: number,"creado_en"?: string,"deficit_habilitado_en"?: string | null,"deficit_habilitado_por"?: string | null,"gimnasio_id"?: string,"id"?: string,"motivo_fin"?: string | null,"nutricionista_id"?: string,"secciones"?: (string)[],"secciones_cambiadas_en"?: string | null,"socio_id"?: string,"terminado_en"?: string | null,"ultimo_acceso_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vinculo_nutricionista_deficit_habilitado_por_fkey"
      columns: ["deficit_habilitado_por"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vinculo_nutricionista_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vinculo_nutricionista_nutricionista_id_fkey"
      columns: ["nutricionista_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vinculo_nutricionista_socio_id_fkey"
      columns: ["socio_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                },"zona_medida": {
                  Row: {
                    "archivada_en": string | null,"creada_en": string,"gimnasio_id": string,"id": string,"nombre": string,"nombre_norm": string,"orden": number,"tipo": Database["public"]['Enums']["tipo_zona_medida"],"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archivada_en"?: string | null,"creada_en"?: string,"gimnasio_id": string,"id"?: string,"nombre": string,"nombre_norm": string,"orden"?: number,"tipo": Database["public"]['Enums']["tipo_zona_medida"],"usuario_id"?: string
                  }
                  Update: {
                    "archivada_en"?: string | null,"creada_en"?: string,"gimnasio_id"?: string,"id"?: string,"nombre"?: string,"nombre_norm"?: string,"orden"?: number,"tipo"?: Database["public"]['Enums']["tipo_zona_medida"],"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "zona_medida_gimnasio_id_fkey"
      columns: ["gimnasio_id"]
isOneToOne: false
      referencedRelation: "gimnasio"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "zona_medida_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfil"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "abrir_codigo_mostrador":
{ Args: { "p_sede": string }; Returns: {
              "codigo": string,"id": string,"vence_en": string
            }[]
                           },
"aceptar_invitacion_profesional":
{ Args: { "p_token": string }; Returns: Json
                           },
"activar_perfil_social":
{ Args: { "p_alias": string,"p_gimnasio": string,"p_version": string }; Returns: string
                           },
"actualizar_acceso_profesional":
{ Args: { "p_id": string,"p_puede_editar_metas": boolean,"p_secciones": (string)[] }; Returns: undefined
                           },
"admin_plataforma_actualizar_marca":
{ Args: { "p_color_acento": string,"p_gimnasio": string,"p_logo_path": string,"p_nombre": string,"p_nombre_app": string }; Returns: undefined
                           },
"admin_plataforma_alta_masiva":
{ Args: { "p_filas": Json,"p_filas_con_error": number,"p_gimnasio": string,"p_nombre_archivo": string }; Returns: Json
                           },
"admin_plataforma_avance_borrado":
{ Args: { "p_gimnasio": string }; Returns: Json
                           },
"admin_plataforma_borrar_alimento":
{ Args: { "p_id": string }; Returns: undefined
                           },
"admin_plataforma_borrar_ejercicio":
{ Args: { "p_id": string }; Returns: undefined
                           },
"admin_plataforma_cadenas":
{ Args: Record<PropertyKey, never>; Returns: {
              "creado_en": string,"estado": Database["public"]['Enums']["estado_gimnasio"],"ia_habilitada": boolean,"id": string,"jefes": (string)[],"nombre": string,"sedes": number,"slug": string,"socios": number
            }[]
                           },
"admin_plataforma_cambiar_estado_cadena":
{ Args: { "p_estado": Database["public"]['Enums']["estado_gimnasio"],"p_gimnasio": string }; Returns: undefined
                           },
"admin_plataforma_cambiar_ia":
{ Args: { "p_activo": boolean,"p_gimnasio": string }; Returns: undefined
                           },
"admin_plataforma_codigos_pendientes":
{ Args: Record<PropertyKey, never>; Returns: {
              "carbohidratos": number,"codigo": string,"grasas": number,"kcal": number,"marca": string,"nombre": string,"proteinas": number,"socios": number
            }[]
                           },
"admin_plataforma_consentimientos_de":
{ Args: { "p_email": string }; Returns: {
              "cadena": string,"ip": string,"otorgado_en": string,"retirado_en": string,"tipo": Database["public"]['Enums']["tipo_consentimiento"],"user_agent": string,"version_texto": string
            }[]
                           },
"admin_plataforma_consentimientos_resumen":
{ Args: { "p_gimnasio"?: string }; Returns: {
              "cadena": string,"gimnasio_id": string,"retirados": number,"tipo": Database["public"]['Enums']["tipo_consentimiento"],"version_texto": string,"vigentes": number
            }[]
                           },
"admin_plataforma_crear_cadena":
{ Args: { "p_ia"?: boolean,"p_nombre": string,"p_slug": string }; Returns: string
                           },
"admin_plataforma_dar_de_baja_cadena":
{ Args: { "p_gimnasio": string,"p_slug": string }; Returns: undefined
                           },
"admin_plataforma_datos_cadena":
{ Args: { "p_gimnasio": string }; Returns: Json
                           },
"admin_plataforma_guardar_alimento":
{ Args: { "p_datos": Json,"p_id": string }; Returns: string
                           },
"admin_plataforma_guardar_ejercicio":
{ Args: { "p_datos": Json,"p_id": string }; Returns: string
                           },
"admin_plataforma_iniciar_borrado":
{ Args: { "p_gimnasio": string,"p_slug": string }; Returns: undefined
                           },
"admin_plataforma_invitaciones_lote":
{ Args: { "p_lote": string }; Returns: {
              "codigo": string,"email": string,"enviada_en": string,"envios": number,"error_envio": string,"estado": string,"id": string,"nombre": string,"sede": string,"sede_id": string,"vence_en": string
            }[]
                           },
"admin_plataforma_jefes":
{ Args: { "p_gimnasio": string }; Returns: {
              "apellido": string,"con_contrasena": boolean,"email": string,"nombre": string,"usuario_id": string
            }[]
                           },
"admin_plataforma_lotes":
{ Args: { "p_gimnasio": string }; Returns: {
              "creado_en": string,"creado_por": string,"filas_con_error": number,"id": string,"invitadas": number,"nombre_archivo": string,"salteadas": number,"sumadas": number
            }[]
                           },
"admin_plataforma_metricas_codigo_barras":
{ Args: Record<PropertyKey, never>; Returns: {
              "cantidad": number,"origen": string,"resultado": string
            }[]
                           },
"admin_plataforma_modulo_maquinas":
{ Args: { "p_activo": boolean,"p_gimnasio": string }; Returns: undefined
                           },
"admin_plataforma_preparar_reenvio":
{ Args: { "p_ids": (string)[] }; Returns: {
              "id": string
            }[]
                           },
"admin_plataforma_reabrir_sede":
{ Args: { "p_sede": string }; Returns: undefined
                           },
"admin_plataforma_reactivar_cadena":
{ Args: { "p_gimnasio": string }; Returns: undefined
                           },
"admin_plataforma_registrar_envios":
{ Args: { "p_error": string,"p_ids": (string)[] }; Returns: undefined
                           },
"admin_plataforma_registro":
{ Args: { "p_gimnasio"?: string }; Returns: {
              "accion": string,"actor": string,"creado_en": string,"detalle": Json,"gimnasio": string,"gimnasio_id": string,"id": number
            }[]
                           },
"admin_plataforma_resumen_borrado":
{ Args: { "p_gimnasio": string }; Returns: Json
                           },
"admin_plataforma_revisar_alta_masiva":
{ Args: { "p_emails": (string)[],"p_gimnasio": string }; Returns: {
              "email": string,"motivo": string
            }[]
                           },
"admin_plataforma_revocar_invitacion":
{ Args: { "p_invitacion": string }; Returns: undefined
                           },
"admin_plataforma_usuario_por_email":
{ Args: { "p_email": string }; Returns: string
                           },
"admin_plataforma_verificar_alimento":
{ Args: { "p_id": string,"p_verificado": boolean }; Returns: undefined
                           },
"agregar_a_comida":
{ Args: { "p_fecha": string,"p_gimnasio": string,"p_item": Json,"p_momento": Database["public"]['Enums']["momento_comida"] }; Returns: {
              "actualizado_en": string,
"alimento_id": string | null,
"cantidad_porciones": number | null,
"carbohidratos_g": number,
"carga_id": string | null,
"confianza_ia": number | null,
"creado_en": string,
"dieta_dia": number | null,
"gramos": number | null,
"gramos_dieta": number | null,
"grasas_g": number,
"id": string,
"kcal": number,
"nombre": string,
"origen": Database["public"]['Enums']["origen_item_comida"],
"porcion_id": string | null,
"proteinas_g": number,
"receta_id": string | null,
"registro_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "item_registro_comida"
        isOneToOne: true
        isSetofReturn: false
      } },
"agregar_sede_habitual":
{ Args: { "p_sede": string }; Returns: undefined
                           },
"alcance_de_aviso":
{ Args: { "p_gimnasio": string,"p_sede"?: string,"p_solo_en_riesgo"?: boolean }; Returns: number
                           },
"alimentos_recientes":
{ Args: { "p_gimnasio": string,"p_limite"?: number }; Returns: {
              "alimento_id": string,"cantidad_porciones": number,"carbohidratos_100g": number,"gramos": number,"grasas_100g": number,"kcal_100g": number,"nombre": string,"orden": number,"porcion_id": string,"porcion_nombre": string,"porciones": Json,"proteinas_100g": number
            }[]
                           },
"alta_admin_sede":
{ Args: { "p_sede": string,"p_usuario": string }; Returns: undefined
                           },
"alta_entrenador_en_sede":
{ Args: { "p_sede": string,"p_usuario": string }; Returns: undefined
                           },
"alta_jefe_admin":
{ Args: { "p_gimnasio": string,"p_usuario": string }; Returns: undefined
                           },
"alta_masiva":
{ Args: { "p_filas": Json,"p_filas_con_error": number,"p_gimnasio": string,"p_nombre_archivo": string }; Returns: Json
                           },
"alta_nutricionista_en_sede":
{ Args: { "p_sede": string,"p_usuario": string }; Returns: undefined
                           },
"anotar_gasto_ia":
{ Args: { "p_costo_usd": number,"p_dia": string,"p_gimnasio": string,"p_modelo": string,"p_tokens_entrada": number,"p_tokens_salida": number }; Returns: undefined
                           },
"anular_pedido_tutor":
{ Args: { "p_token_hash": string }; Returns: undefined
                           },
"archivar_zona_medida":
{ Args: { "p_zona": string }; Returns: string
                           },
"asignaciones_de_mi_alcance":
{ Args: { "p_entrenador"?: string,"p_gimnasio": string,"p_sede"?: string }; Returns: {
              "asignacion_id": string,"asignada_en": string,"entrenador_id": string,"entrenador_nombre": string,"rutina_id": string,"rutina_nombre": string,"sedes": Json,"socio_id": string,"socio_nombre": string
            }[]
                           },
"asignar_rutina":
{ Args: { "p_gimnasio": string,"p_rutina": string,"p_socios": (string)[] }; Returns: {
              "asignacion_id": string,"rutina_id": string,"socio_id": string
            }[]
                           },
"autorizacion_tutor_de_socio":
{ Args: { "p_gimnasio": string,"p_socio": string }; Returns: {
              "otorgada_en": string,"sede": string,"tutor_nombre": string,"via": Database["public"]['Enums']["via_autorizacion"],"vigente": boolean,"vinculo": Database["public"]['Enums']["vinculo_tutor"]
            }[]
                           },
"avisos_del_panel":
{ Args: { "p_desde"?: number,"p_gimnasio": string,"p_limite"?: number }; Returns: {
              "autor_apellido": string,"autor_nombre": string,"creado_en": string,"cuerpo": string,"destinatarios": number,"id": string,"sede_id": string,"sede_nombre": string,"solo_en_riesgo": boolean,"titulo": string
            }[]
                           },
"avisos_restantes_hoy":
{ Args: { "p_gimnasio": string }; Returns: number
                           },
"baja_admin_sede":
{ Args: { "p_sede": string,"p_usuario": string }; Returns: undefined
                           },
"baja_jefe_admin":
{ Args: { "p_gimnasio": string,"p_usuario": string }; Returns: undefined
                           },
"bloquear_social":
{ Args: { "p_gimnasio": string,"p_perfil": string }; Returns: undefined
                           },
"borrado_anotar_error":
{ Args: { "p_error": string,"p_gimnasio": string }; Returns: undefined
                           },
"borrado_archivos":
{ Args: { "p_gimnasio": string,"p_limite"?: number }; Returns: {
              "bucket": string,"ruta": string
            }[]
                           },
"borrado_avanzar":
{ Args: { "p_gimnasio": string,"p_limite"?: number }; Returns: Json
                           },
"borrado_cuentas":
{ Args: { "p_gimnasio": string,"p_limite"?: number }; Returns: string[]
                           },
"borrar_datos_titular":
{ Args: { "p_gimnasio": string,"p_usuario": string }; Returns: undefined
                           },
"borrar_desafio":
{ Args: { "p_desafio": string }; Returns: undefined
                           },
"borrar_foto_progreso":
{ Args: { "p_id": string }; Returns: undefined
                           },
"borrar_medida":
{ Args: { "p_id": string }; Returns: undefined
                           },
"borrar_publicacion_social":
{ Args: { "p_id": string }; Returns: undefined
                           },
"borrar_rutina_panel":
{ Args: { "p_rutina": string }; Returns: undefined
                           },
"buscar_alimentos":
{ Args: { "p_gimnasio": string,"p_limite"?: number,"p_texto": string }; Returns: {
              "ambito": Database["public"]['Enums']["ambito_alimento"],"carbohidratos_100g": number,"categoria": Database["public"]['Enums']["categoria_alimento"],"fuente": Database["public"]['Enums']["fuente_alimento"],"grasas_100g": number,"id": string,"kcal_100g": number,"marca": string,"nombre": string,"porciones": Json,"proteinas_100g": number
            }[]
                           },
"buscar_ejercicios":
{ Args: { "p_desde"?: number,"p_equipamientos"?: (Database["public"]['Enums']["equipamiento"])[],"p_gimnasio": string,"p_limite"?: number,"p_musculos"?: (Database["public"]['Enums']["musculo"])[],"p_texto"?: string }; Returns: {
              "actualizado_en": string,
"ambito": Database["public"]['Enums']["ambito_ejercicio"],
"borrado_en": string | null,
"clave": string | null,
"creado_en": string,
"duplicado_de": string | null,
"editado_en_plataforma": boolean,
"equipamiento": Database["public"]['Enums']["equipamiento"],
"errores_comunes": string | null,
"gimnasio_id": string | null,
"id": string,
"instrucciones": string | null,
"media_path": string | null,
"musculo_primario": Database["public"]['Enums']["musculo"],
"musculos_secundarios": (Database["public"]['Enums']["musculo"])[],
"nombre": string,
"tipo": Database["public"]['Enums']["tipo_ejercicio"],
"usuario_id": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "ejercicio"
        isOneToOne: false
        isSetofReturn: true
      } },
"buscar_perfiles_sociales":
{ Args: { "p_gimnasio": string,"p_texto": string }; Returns: {
              "alias": string,"id": string,"lo_sigo": boolean
            }[]
                           },
"buscar_por_codigo_barras":
{ Args: { "p_codigo": string,"p_gimnasio": string }; Returns: {
              "ambito": Database["public"]['Enums']["ambito_alimento"],"carbohidratos_100g": number,"categoria": Database["public"]['Enums']["categoria_alimento"],"fuente": Database["public"]['Enums']["fuente_alimento"],"grasas_100g": number,"id": string,"kcal_100g": number,"marca": string,"nombre": string,"origen": string,"porciones": Json,"proteinas_100g": number,"verificado": boolean
            }[]
                           },
"buscar_recetas":
{ Args: { "p_gimnasio": string,"p_limite"?: number,"p_texto": string }; Returns: {
              "carbohidratos_porcion_g": number,"gramos_porcion": number,"grasas_porcion_g": number,"id": string,"ingredientes": number,"kcal_porcion": number,"nombre": string,"porciones": number,"proteinas_porcion_g": number
            }[]
                           },
"cambiar_alias_social":
{ Args: { "p_alias": string,"p_gimnasio": string }; Returns: undefined
                           },
"cambiar_foto_progreso":
{ Args: { "p_fecha": string,"p_id": string,"p_pose"?: Database["public"]['Enums']["pose_foto_progreso"] }; Returns: undefined
                           },
"cancelar_invitacion_profesional":
{ Args: { "p_id": string }; Returns: undefined
                           },
"canjear_invitacion":
{ Args: { "p_codigo": string,"p_slug": string }; Returns: {
              "gimnasio_id": string,"resultado": string,"rol": Database["public"]['Enums']["rol_membresia"]
            }[]
                           },
"canjear_invitaciones_por_email":
{ Args: { "p_slug": string }; Returns: number
                           },
"cargar_comida_de_dieta":
{ Args: { "p_dia": number,"p_gimnasio": string,"p_momento": Database["public"]['Enums']["momento_comida"],"p_repetir"?: boolean }; Returns: Json
                           },
"cargar_comida_guardada":
{ Args: { "p_comida": string,"p_fecha": string,"p_gimnasio": string,"p_momento": Database["public"]['Enums']["momento_comida"] }; Returns: Json
                           },
"cerrar_codigo_mostrador":
{ Args: { "p_id": string }; Returns: undefined
                           },
"cerrar_sede":
{ Args: { "p_sede": string }; Returns: undefined
                           },
"clave_limpieza_valida":
{ Args: { "p_clave": string }; Returns: boolean
                           },
"comentarios_de_entrenamiento":
{ Args: { "p_entrenamiento": string }; Returns: {
              "autor_apellido": string,"autor_id": string,"autor_nombre": string,"creado_en": string,"editado": boolean,"es_propio": boolean,"id": string,"texto": string
            }[]
                           },
"comentarios_no_leidos":
{ Args: { "p_gimnasio": string }; Returns: {
              "cantidad": number,"ultimo_autor_apellido": string,"ultimo_autor_nombre": string,"ultimo_texto": string
            }[]
                           },
"comidas_guardadas":
{ Args: { "p_gimnasio": string }; Returns: {
              "id": string,"items": number,"kcal": number,"nombre": string,"nombres": (string)[]
            }[]
                           },
"compartir_con_nutricionista":
{ Args: { "p_gimnasio": string,"p_secciones": (string)[] }; Returns: undefined
                           },
"confirmar_codigo_tutor":
{ Args: { "p_codigo": string,"p_declara": boolean,"p_gimnasio": string,"p_nombre": string,"p_version": string,"p_vinculo": string }; Returns: Json
                           },
"confirmar_comida_ia":
{ Args: { "p_fecha": string,"p_foto": string,"p_items": Json,"p_momento": Database["public"]['Enums']["momento_comida"] }; Returns: Json
                           },
"confirmar_foto_progreso":
{ Args: { "p_id": string }; Returns: undefined
                           },
"copiar_comida":
{ Args: { "p_desde_fecha": string,"p_desde_momento": Database["public"]['Enums']["momento_comida"],"p_gimnasio": string,"p_hasta_fecha": string,"p_hasta_momento": Database["public"]['Enums']["momento_comida"] }; Returns: Json
                           },
"copiar_dia":
{ Args: { "p_desde": string,"p_gimnasio": string,"p_hasta": string }; Returns: Json
                           },
"copiar_rutina":
{ Args: { "p_gimnasio": string,"p_rutina": string }; Returns: string
                           },
"crear_aviso":
{ Args: { "p_cuerpo"?: string,"p_gimnasio": string,"p_sede"?: string,"p_solo_en_riesgo"?: boolean,"p_titulo"?: string }; Returns: Json
                           },
"crear_enlace_compartido":
{ Args: { "p_desde": string,"p_dias": number,"p_gimnasio": string,"p_hasta": string,"p_secciones": (string)[] }; Returns: Json
                           },
"crear_invitacion":
{ Args: { "p_email": string,"p_gimnasio": string,"p_nombre"?: string,"p_rol": Database["public"]['Enums']["rol_membresia"],"p_sede": string,"p_usos_max": number,"p_vence_en": string }; Returns: {
              "codigo": string,"id": string
            }[]
                           },
"crear_sede":
{ Args: { "p_direccion": string,"p_gimnasio": string,"p_nombre": string,"p_zona_horaria": string }; Returns: string
                           },
"crear_zona_medida":
{ Args: { "p_gimnasio": string,"p_nombre": string,"p_tipo": Database["public"]['Enums']["tipo_zona_medida"] }; Returns: string
                           },
"cruzar_alimentos_ia":
{ Args: { "p_gimnasio": string,"p_nombres": (string)[],"p_usuario": string }; Returns: {
              "alimento_id": string,"carbohidratos_100g": number,"grasas_100g": number,"kcal_100g": number,"nombre": string,"orden": number,"proteinas_100g": number
            }[]
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"dar_de_baja_socio":
{ Args: { "p_membresia": string }; Returns: undefined
                           },
"datos_informe":
{ Args: { "p_desde": string,"p_gimnasio": string,"p_hasta": string,"p_secciones": (string)[],"p_usuario": string }; Returns: Json
                           },
"deficit_menor_habilitado":
{ Args: { "p_gimnasio": string }; Returns: boolean
                           },
"dejar_de_seguir_social":
{ Args: { "p_gimnasio": string,"p_perfil": string }; Returns: undefined
                           },
"dejar_desafio":
{ Args: { "p_desafio": string }; Returns: undefined
                           },
"desafios_de_la_app":
{ Args: { "p_gimnasio": string }; Returns: Json
                           },
"desafios_del_panel":
{ Args: { "p_gimnasio": string }; Returns: Json
                           },
"desbloquear_social":
{ Args: { "p_gimnasio": string,"p_perfil": string }; Returns: undefined
                           },
"descartar_foto_comida":
{ Args: { "p_foto": string }; Returns: string
                           },
"deshacer_carga_de_dieta":
{ Args: { "p_carga": string }; Returns: undefined
                           },
"dias_nutricion":
{ Args: { "p_desde": string,"p_gimnasio": string,"p_hasta": string }; Returns: {
              "carbohidratos_g": number,"fecha_local": string,"grasas_g": number,"kcal": number,"proteinas_g": number
            }[]
                           },
"dieta_para_editar":
{ Args: { "p_gimnasio": string,"p_socio": string }; Returns: Json
                           },
"duplicar_ejercicio":
{ Args: { "p_ejercicio": string,"p_gimnasio": string }; Returns: string
                           },
"ejercicios_recientes":
{ Args: { "p_gimnasio": string,"p_limite"?: number }; Returns: {
              "ejercicio_id": string,"ultimo_uso": string
            }[]
                           },
"ejercicios_visibles_de_socio":
{ Args: { "p_gimnasio": string,"p_socio": string }; Returns: {
              "ejercicio_id": string,"nombre": string,"sesiones": number,"tipo": Database["public"]['Enums']["tipo_ejercicio"],"ultima": string
            }[]
                           },
"elegir_nutricionista":
{ Args: { "p_gimnasio": string,"p_nutricionista": string }; Returns: undefined
                           },
"entrenamientos_para_progreso":
{ Args: { "p_gimnasio": string }; Returns: {
              "duracion_s": number,"ejercicios": Json,"fin": string,"id": string,"inicio": string,"reps": number,"series": number,"titulo": string,"volumen_kg": number
            }[]
                           },
"entrenamientos_visibles_de_socio":
{ Args: { "p_antes_id"?: string,"p_antes_inicio"?: string,"p_gimnasio": string,"p_limite"?: number,"p_socio": string }; Returns: {
              "comentarios": number,"duracion_s": number,"fin": string,"id": string,"inicio": string,"series_total": number,"titulo": string,"volumen_kg": number
            }[]
                           },
"equipo_de_mi_alcance":
{ Args: { "p_gimnasio": string }; Returns: {
              "apellido": string,"con_contrasena": boolean,"email": string,"membresia_id": string,"nombre": string,"rol": Database["public"]['Enums']["rol_membresia"],"sedes": Json,"usuario_id": string
            }[]
                           },
"escanear_maquina":
{ Args: { "p_codigo": string }; Returns: Json
                           },
"estado_servicio":
{ Args: { "p_slug": string }; Returns: Database["public"]['Enums']["estado_gimnasio"]
                           },
"exportaciones_vencidas":
{ Args: { "p_limite"?: number }; Returns: string[]
                           },
"exportar_datos_titular":
{ Args: { "p_gimnasio": string,"p_usuario": string }; Returns: Json
                           },
"favoritos_nutricion":
{ Args: { "p_gimnasio": string }; Returns: {
              "carbohidratos_100g": number,"carbohidratos_porcion_g": number,"gramos_porcion": number,"grasas_100g": number,"grasas_porcion_g": number,"id": string,"kcal_100g": number,"kcal_porcion": number,"nombre": string,"porciones": Json,"proteinas_100g": number,"proteinas_porcion_g": number,"tipo": string
            }[]
                           },
"feed_social":
{ Args: { "p_antes"?: string,"p_antes_id"?: string,"p_gimnasio": string }; Returns: {
              "alias": string,"creado_en": string,"datos": Json,"id": string,"mia": boolean,"perfil_id": string,"tipo": string
            }[]
                           },
"ficha_socio_nutricion":
{ Args: { "p_dias": number,"p_gimnasio": string,"p_socio": string }; Returns: Json
                           },
"fin_de_servicio":
{ Args: { "p_slug": string }; Returns: string
                           },
"fotos_comida_huerfanas":
{ Args: { "p_gracia"?: string,"p_limite"?: number }; Returns: {
              "id": string,"storage_path": string
            }[]
                           },
"fotos_por_revisar":
{ Args: { "p_gimnasio": string }; Returns: {
              "creado_en": string,"estado": string,"fecha_local": string,"foto_id": string,"momento": Database["public"]['Enums']["momento_comida"],"storage_path": string
            }[]
                           },
"fotos_progreso_huerfanas":
{ Args: { "p_gracia"?: string,"p_limite"?: number }; Returns: {
              "id": string,"storage_path": string
            }[]
                           },
"guardar_alimento_open_food_facts":
{ Args: { "p_producto": Json }; Returns: string
                           },
"guardar_alimento_personal":
{ Args: { "p_alimento": Json,"p_gimnasio": string }; Returns: string
                           },
"guardar_comida":
{ Args: { "p_fecha": string,"p_gimnasio": string,"p_momento": Database["public"]['Enums']["momento_comida"],"p_nombre": string }; Returns: {
              "actualizado_en": string,
"creado_en": string,
"gimnasio_id": string,
"id": string,
"items": NonNullable<Json>,
"nombre": string,
"usuario_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "comida_guardada"
        isOneToOne: true
        isSetofReturn: false
      } },
"guardar_desafio":
{ Args: { "p_desafio": Json,"p_gimnasio": string }; Returns: string
                           },
"guardar_dieta":
{ Args: { "p_dieta": Json,"p_gimnasio": string,"p_socio": string,"p_version": number }; Returns: number
                           },
"guardar_medida":
{ Args: { "p_fecha": string,"p_gimnasio": string,"p_nota"?: string,"p_valores": Json }; Returns: string
                           },
"guardar_meta_nutricionista":
{ Args: { "p_config": Json,"p_gimnasio": string,"p_socio": string }; Returns: undefined
                           },
"guardar_meta_profesional":
{ Args: { "p_acceso": string,"p_config": Json }; Returns: undefined
                           },
"guardar_metas_nutricionales":
{ Args: { "p_config": Json,"p_fecha_local": string,"p_gimnasio": string,"p_perfil"?: Json }; Returns: undefined
                           },
"guardar_preferencias_notificacion":
{ Args: { "p_avisos": boolean,"p_comentarios": boolean,"p_gimnasio": string,"p_resumen": boolean }; Returns: undefined
                           },
"guardar_receta":
{ Args: { "p_gimnasio": string,"p_receta": Json }; Returns: {
              "actualizado_en": string,
"borrado_en": string | null,
"carbohidratos_porcion_g": number,
"creado_en": string,
"gimnasio_id": string,
"gramos_porcion": number,
"grasas_porcion_g": number,
"id": string,
"kcal_porcion": number,
"nombre": string,
"porciones": number,
"proteinas_porcion_g": number,
"usuario_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "receta"
        isOneToOne: true
        isSetofReturn: false
      } },
"guardar_rutina":
{ Args: { "p_ejercicios": Json,"p_gimnasio": string,"p_nombre": string,"p_notas": string,"p_rutina": string }; Returns: string
                           },
"guardar_rutina_panel":
{ Args: { "p_ejercicios": Json,"p_gimnasio": string,"p_nombre": string,"p_notas": string,"p_rutina": string,"p_tipo": string }; Returns: string
                           },
"habilitar_deficit_menor":
{ Args: { "p_acceso": string,"p_habilitado": boolean }; Returns: undefined
                           },
"habilitar_deficit_menor_nutricionista":
{ Args: { "p_gimnasio": string,"p_habilitado": boolean,"p_socio": string }; Returns: undefined
                           },
"importar_alimentos":
{ Args: { "p_alimentos": Json }; Returns: Json
                           },
"importar_ejercicios":
{ Args: { "p_ejercicios": Json }; Returns: Json
                           },
"importar_plantillas":
{ Args: { "p_plantillas": Json }; Returns: Json
                           },
"invitaciones_del_lote":
{ Args: { "p_lote": string }; Returns: {
              "codigo": string,"email": string,"enviada_en": string,"envios": number,"error_envio": string,"estado": string,"id": string,"nombre": string,"sede": string,"sede_id": string,"vence_en": string
            }[]
                           },
"invitar_profesional":
{ Args: { "p_dias": number,"p_email": string,"p_gimnasio": string,"p_historial_desde": string,"p_puede_editar_metas": boolean,"p_secciones": (string)[] }; Returns: Json
                           },
"leer_diario_profesional":
{ Args: { "p_acceso": string,"p_desde": string,"p_hasta": string }; Returns: Json
                           },
"leer_enlace_compartido":
{ Args: { "p_origen_hash": string,"p_token_hash": string }; Returns: Json
                           },
"listar_bloqueados_social":
{ Args: { "p_gimnasio": string }; Returns: {
              "alias": string,"id": string
            }[]
                           },
"listar_seguimiento_social":
{ Args: { "p_gimnasio": string,"p_lado": string }; Returns: {
              "alias": string,"id": string
            }[]
                           },
"lotes_de_alta":
{ Args: { "p_gimnasio": string }; Returns: {
              "creado_en": string,"creado_por": string,"filas_con_error": number,"id": string,"invitadas": number,"nombre_archivo": string,"salteadas": number,"sumadas": number
            }[]
                           },
"marcar_comentarios_leidos":
{ Args: { "p_ids": (string)[] }; Returns: number
                           },
"marcar_invitacion_enviada":
{ Args: { "p_id": string }; Returns: undefined
                           },
"marcar_logros_vistos":
{ Args: { "p_claves": (string)[],"p_gimnasio": string }; Returns: undefined
                           },
"marcar_notificacion_leida":
{ Args: { "p_id": string }; Returns: undefined
                           },
"media_ejercicio_huerfana":
{ Args: { "p_gracia"?: string,"p_limite"?: number }; Returns: string[]
                           },
"metricas_del_gimnasio":
{ Args: { "p_gimnasio": string,"p_sede"?: string }; Returns: Json
                           },
"mi_autorizacion_tutor":
{ Args: { "p_gimnasio": string }; Returns: {
              "email_enmascarado": string,"envios_restantes": number,"estado": string,"vence_en": string
            }[]
                           },
"mi_cuota_ia":
{ Args: { "p_gimnasio": string }; Returns: {
              "habilitada": boolean,"restantes": number,"tope": number,"usados": number
            }[]
                           },
"mi_dieta":
{ Args: { "p_gimnasio": string }; Returns: Json
                           },
"mi_nutricionista":
{ Args: { "p_gimnasio": string }; Returns: Json
                           },
"mi_perfil_social":
{ Args: { "p_gimnasio": string }; Returns: Json
                           },
"mi_resumen_semanal":
{ Args: { "p_gimnasio": string,"p_semana"?: string }; Returns: Json
                           },
"mis_asignaciones":
{ Args: { "p_gimnasio": string }; Returns: {
              "activa": boolean,"asignacion_id": string,"asignada_en": string,"desactivada_en": string,"rutina_id": string,"rutina_nombre": string,"socio_id": string,"socio_nombre": string
            }[]
                           },
"mis_comentarios":
{ Args: { "p_antes_creado"?: string,"p_antes_id"?: string,"p_gimnasio": string,"p_limite"?: number }; Returns: {
              "autor_apellido": string,"autor_nombre": string,"creado_en": string,"editado": boolean,"entrenamiento_id": string,"entrenamiento_inicio": string,"entrenamiento_titulo": string,"id": string,"leido": boolean,"texto": string
            }[]
                           },
"mis_logros":
{ Args: { "p_gimnasio": string }; Returns: {
              "avance": number,"clave": string,"metrica": Database["public"]['Enums']["metrica_logro"],"obtenido_en": string,"orden": number,"umbral": number,"visto_en": string
            }[]
                           },
"mis_notificaciones":
{ Args: { "p_antes_creado"?: string,"p_antes_id"?: string,"p_gimnasio": string,"p_limite"?: number }; Returns: {
              "analisis_id": string,"analisis_ok": boolean,"autor_apellido": string,"autor_nombre": string,"creada_en": string,"cuerpo": string,"entrenamiento_id": string,"id": string,"leida_en": string,"semana": string,"texto": string,"tipo": string,"titulo": string
            }[]
                           },
"mis_profesionales":
{ Args: { "p_gimnasio": string }; Returns: Json
                           },
"mis_socios_nutricion":
{ Args: { "p_gimnasio": string }; Returns: {
              "apellido": string,"desde": string,"nombre": string,"publicada_en": string,"socio_id": string,"tiene_borrador": boolean,"ultimo_registro": string
            }[]
                           },
"mis_socios_profesional":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"notificaciones_sin_leer":
{ Args: { "p_gimnasio": string }; Returns: number
                           },
"nutricionistas_disponibles":
{ Args: { "p_gimnasio": string }; Returns: {
              "apellido": string,"nombre": string,"sedes": (string)[],"usuario_id": string
            }[]
                           },
"ocultar_alias":
{ Args: { "p_participacion": string }; Returns: undefined
                           },
"otorgar_consentimiento":
{ Args: { "p_gimnasio": string,"p_tipo": Database["public"]['Enums']["tipo_consentimiento"],"p_version": string }; Returns: undefined
                           },
"panel_actualizar_marca":
{ Args: { "p_color_acento": string,"p_gimnasio": string,"p_logo_path": string }; Returns: undefined
                           },
"panel_guardar_umbral_riesgo":
{ Args: { "p_dias": number,"p_gimnasio": string }; Returns: undefined
                           },
"participar_en_desafio":
{ Args: { "p_alias"?: string,"p_desafio": string }; Returns: undefined
                           },
"pedir_autorizacion_tutor_email":
{ Args: { "p_email": string,"p_gimnasio": string,"p_token_hash": string,"p_usuario": string }; Returns: Json
                           },
"pedir_codigo_tutor":
{ Args: { "p_gimnasio": string }; Returns: {
              "codigo": string,"vence_en": string
            }[]
                           },
"personas_de_mi_alcance":
{ Args: { "p_gimnasio": string }; Returns: {
              "apellido": string,"nombre": string,"roles": (Database["public"]['Enums']["rol_membresia"])[],"sedes": (string)[],"usuario_id": string
            }[]
                           },
"preparar_reenvio":
{ Args: { "p_ids": (string)[] }; Returns: {
              "id": string
            }[]
                           },
"publicar_dieta":
{ Args: { "p_gimnasio": string,"p_socio": string,"p_version": number }; Returns: undefined
                           },
"publicar_social":
{ Args: { "p_gimnasio": string,"p_referencia": string,"p_tipo": string }; Returns: string
                           },
"push_pendientes":
{ Args: { "p_limite"?: number }; Returns: {
              "analisis_ok": boolean,"autor_nombre": string,"aviso_cuerpo": string,"aviso_titulo": string,"expo_token": string,"notificacion_id": string,"referencia_id": string,"tipo": string
            }[]
                           },
"push_registrar_resultado":
{ Args: { "p_resultados": Json }; Returns: undefined
                           },
"quitar_dieta":
{ Args: { "p_gimnasio": string,"p_socio": string }; Returns: undefined
                           },
"quitar_dispositivo":
{ Args: { "p_token": string }; Returns: undefined
                           },
"quitar_entrenador_de_sede":
{ Args: { "p_sede": string,"p_usuario": string }; Returns: undefined
                           },
"quitar_mi_dieta":
{ Args: { "p_gimnasio": string }; Returns: undefined
                           },
"quitar_nutricionista_de_sede":
{ Args: { "p_sede": string,"p_usuario": string }; Returns: undefined
                           },
"quitar_sede_habitual":
{ Args: { "p_sede": string }; Returns: undefined
                           },
"quitar_seguidor_social":
{ Args: { "p_gimnasio": string,"p_perfil": string }; Returns: undefined
                           },
"ranking_desafio":
{ Args: { "p_desafio": string }; Returns: {
              "alias": string,"es_propia": boolean,"posicion": number,"progreso": number
            }[]
                           },
"ranking_desafio_panel":
{ Args: { "p_desafio": string,"p_desde"?: number,"p_limite"?: number }; Returns: {
              "alias": string,"participacion": string,"posicion": number,"progreso": number,"total": number
            }[]
                           },
"reclamar_analisis_ia":
{ Args: { "p_analisis": string }; Returns: boolean
                           },
"reclamar_analisis_ia_pendientes":
{ Args: { "p_limite"?: number }; Returns: {
              "actualizado_en": string,
"costo_estimado_usd": number,
"creado_en": string,
"dia_cadena": string,
"error_codigo": string | null,
"estado": Database["public"]['Enums']["estado_analisis_ia"],
"foto_id": string,
"gimnasio_id": string,
"id": string,
"intentos": number,
"modelo": string | null,
"proximo_intento_en": string | null,
"reclamado_en": string | null,
"respuesta_json": Json | null,
"tokens_entrada": number,
"tokens_salida": number,
"usuario_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "analisis_ia"
        isOneToOne: false
        isSetofReturn: true
      } },
"reenviar_invitacion_profesional":
{ Args: { "p_id": string }; Returns: Json
                           },
"registrar_consulta_codigo_barras":
{ Args: { "p_gimnasio": string,"p_usuario": string }; Returns: undefined
                           },
"registrar_dispositivo":
{ Args: { "p_gimnasio": string,"p_plataforma": string,"p_token": string }; Returns: undefined
                           },
"registrar_envios":
{ Args: { "p_error": string,"p_ids": (string)[] }; Returns: undefined
                           },
"registrar_foto_progreso":
{ Args: { "p_fecha": string,"p_gimnasio": string,"p_id"?: string,"p_pose"?: Database["public"]['Enums']["pose_foto_progreso"] }; Returns: {
              "confirmada_en": string | null,
"creada_en": string,
"fecha": string,
"gimnasio_id": string,
"id": string,
"pose": Database["public"]['Enums']["pose_foto_progreso"] | null,
"storage_path": string,
"usuario_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "foto_progreso"
        isOneToOne: true
        isSetofReturn: false
      } },
"registrar_metrica_codigo_barras":
{ Args: { "p_origen": string,"p_resultado": string }; Returns: undefined
                           },
"registrar_resultado_analisis_ia":
{ Args: { "p_analisis": string,"p_costo_usd": number,"p_error": string,"p_estado": Database["public"]['Enums']["estado_analisis_ia"],"p_modelo": string,"p_proximo_intento_en": string,"p_respuesta": Json,"p_tokens_entrada": number,"p_tokens_salida": number }; Returns: {
              "actualizado_en": string,
"costo_estimado_usd": number,
"creado_en": string,
"dia_cadena": string,
"error_codigo": string | null,
"estado": Database["public"]['Enums']["estado_analisis_ia"],
"foto_id": string,
"gimnasio_id": string,
"id": string,
"intentos": number,
"modelo": string | null,
"proximo_intento_en": string | null,
"reclamado_en": string | null,
"respuesta_json": Json | null,
"tokens_entrada": number,
"tokens_salida": number,
"usuario_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "analisis_ia"
        isOneToOne: true
        isSetofReturn: false
      } },
"renombrar_zona_medida":
{ Args: { "p_nombre": string,"p_zona": string }; Returns: undefined
                           },
"renovar_acceso_profesional":
{ Args: { "p_dias": number,"p_id": string }; Returns: undefined
                           },
"renovar_codigo_mostrador":
{ Args: { "p_id": string }; Returns: string
                           },
"reservar_analisis_ia":
{ Args: { "p_foto": string,"p_usuario": string }; Returns: {
              "actualizado_en": string,
"costo_estimado_usd": number,
"creado_en": string,
"dia_cadena": string,
"error_codigo": string | null,
"estado": Database["public"]['Enums']["estado_analisis_ia"],
"foto_id": string,
"gimnasio_id": string,
"id": string,
"intentos": number,
"modelo": string | null,
"proximo_intento_en": string | null,
"reclamado_en": string | null,
"respuesta_json": Json | null,
"tokens_entrada": number,
"tokens_salida": number,
"usuario_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "analisis_ia"
        isOneToOne: true
        isSetofReturn: false
      } },
"responder_pedido_tutor":
{ Args: { "p_autoriza": boolean,"p_declara": boolean,"p_ip": string,"p_nombre": string,"p_revocacion_hash": string,"p_token_hash": string,"p_user_agent": string,"p_version": string,"p_vinculo": string }; Returns: Json
                           },
"restaurar_zona_medida":
{ Args: { "p_zona": string }; Returns: undefined
                           },
"resumen_borrado_titular":
{ Args: { "p_gimnasio": string,"p_usuario": string }; Returns: Json
                           },
"resumen_socio_entrenador":
{ Args: { "p_desde": string,"p_gimnasio": string,"p_socio": string }; Returns: {
              "recientes": Json,"total_visibles": number,"ultimo": string
            }[]
                           },
"retirar_consentimiento":
{ Args: { "p_gimnasio": string,"p_tipo": Database["public"]['Enums']["tipo_consentimiento"] }; Returns: undefined
                           },
"revisar_alta_masiva":
{ Args: { "p_emails": (string)[],"p_gimnasio": string }; Returns: {
              "email": string,"motivo": string
            }[]
                           },
"revocar_acceso_profesional":
{ Args: { "p_id": string }; Returns: undefined
                           },
"revocar_autorizacion_tutor":
{ Args: { "p_gimnasio": string,"p_socio": string }; Returns: undefined
                           },
"revocar_enlace_compartido":
{ Args: { "p_id": string }; Returns: undefined
                           },
"revocar_invitacion":
{ Args: { "p_invitacion": string }; Returns: undefined
                           },
"revocar_por_tutor":
{ Args: { "p_revocacion_hash": string }; Returns: boolean
                           },
"rutinas_de_la_app":
{ Args: { "p_gimnasio": string }; Returns: {
              "actualizado_en": string,"asignada": boolean,"asignada_en": string,"autor_id": string,"autor_nombre": string,"cantidad_ejercicios": number,"carpeta_id": string,"es_plantilla": boolean,"gimnasio_id": string,"id": string,"nombre": string,"notas": string,"orden": number,"origen_rutina_id": string,"propietario": Database["public"]['Enums']["propietario_rutina"],"resumen": (string)[]
            }[]
                           },
"rutinas_del_panel":
{ Args: { "p_gimnasio": string }; Returns: {
              "actualizado_en": string,"asignadas": number,"autor": string,"cantidad": number,"es_plantilla": boolean,"id": string,"nombre": string,"notas": string,"origen_nombre": string,"primeros": (string)[],"propietario": Database["public"]['Enums']["propietario_rutina"],"usuario_id": string
            }[]
                           },
"sedes_de_mi_alcance":
{ Args: { "p_gimnasio": string }; Returns: {
              "direccion": string,"editable": boolean,"equipo": number,"estado": Database["public"]['Enums']["estado_sede"],"id": string,"nombre": string,"socios_activos": number,"zona_horaria": string
            }[]
                           },
"seguir_social":
{ Args: { "p_gimnasio": string,"p_perfil": string }; Returns: undefined
                           },
"series_de_ejercicio":
{ Args: { "p_ejercicio": string,"p_gimnasio": string }; Returns: {
              "entrenamiento_id": string,"inicio": string,"peso_corporal_kg": number,"series": Json,"tipo_ejercicio": Database["public"]['Enums']["tipo_ejercicio"]
            }[]
                           },
"series_para_exportar":
{ Args: { "p_gimnasio": string }; Returns: {
              "distancia_m": number,"duracion_s": number,"ejercicio_nombre": string,"ejercicio_orden": number,"entrenamiento_id": string,"inicio": string,"numero": number,"peso_kg": number,"reps": number,"rir": number,"rpe": number,"tipo_ejercicio": Database["public"]['Enums']["tipo_ejercicio"],"tipo_serie": Database["public"]['Enums']["tipo_serie"],"titulo": string
            }[]
                           },
"series_visibles_de_ejercicio":
{ Args: { "p_ejercicio": string,"p_gimnasio": string,"p_socio": string }; Returns: {
              "entrenamiento_id": string,"inicio": string,"peso_corporal_kg": number,"series": Json,"tipo_ejercicio": Database["public"]['Enums']["tipo_ejercicio"]
            }[]
                           },
"socios_autorizados_por_tutor":
{ Args: { "p_gimnasio": string }; Returns: string[]
                           },
"socios_de_mi_alcance":
{ Args: { "p_busqueda"?: string,"p_desde"?: number,"p_estado"?: string,"p_gimnasio": string,"p_limite"?: number,"p_sede"?: string }; Returns: {
              "alta_en": string,"apellido": string,"baja_en": string,"email": string,"estado": Database["public"]['Enums']["estado_membresia"],"membresia_id": string,"nombre": string,"sedes": Json,"total": number,"usuario_id": string
            }[]
                           },
"socios_en_riesgo_panel":
{ Args: { "p_desde"?: number,"p_gimnasio": string,"p_limite"?: number,"p_sede"?: string,"p_tramo"?: string }; Returns: {
              "alta": string,"apellido": string,"dias_sin_entrenar": number,"email": string,"membresia_id": string,"nombre": string,"sedes": Json,"total": number,"ultimo_entrenamiento": string
            }[]
                           },
"socios_visibles_entrenador":
{ Args: { "p_gimnasio": string }; Returns: {
              "apellido": string,"entrenamientos_4_semanas": number,"nombre": string,"sedes": (string)[],"ultimo_entrenamiento": string,"usuario_id": string
            }[]
                           },
"sumar_al_equipo":
{ Args: { "p_email": string,"p_gimnasio": string,"p_rol": Database["public"]['Enums']["rol_membresia"],"p_sede": string }; Returns: string
                           },
"sync_entrenamiento":
{ Args: { "p_entrenamiento": Json }; Returns: Json
                           },
"ultimas_series_por_ejercicio":
{ Args: { "p_gimnasio": string }; Returns: {
              "ejercicio_id": string,"entrenamiento_id": string,"inicio": string,"series": Json
            }[]
                           },
"ver_autorizacion_tutor":
{ Args: { "p_revocacion_hash": string }; Returns: {
              "gimnasio_id": string,"nombre": string
            }[]
                           },
"ver_codigo_tutor":
{ Args: { "p_codigo": string,"p_gimnasio": string }; Returns: Json
                           },
"ver_invitacion_profesional":
{ Args: { "p_token": string }; Returns: Json
                           },
"ver_pedido_tutor":
{ Args: { "p_token_hash": string }; Returns: {
              "gimnasio_id": string,"inicial_apellido": string,"nombre": string
            }[]
                           },
"ver_perfil_social":
{ Args: { "p_gimnasio": string,"p_perfil": string }; Returns: Json
                           },
"vista_previa_publicacion":
{ Args: { "p_gimnasio": string,"p_referencia": string,"p_tipo": string }; Returns: Json
                           }
          }
          Enums: {
            "ambito_alimento": "global"|"personal","ambito_ejercicio": "global"|"gimnasio"|"personal","categoria_alimento": "lacteos"|"carnes"|"pescados_y_mariscos"|"huevos"|"cereales_y_derivados"|"legumbres"|"verduras"|"frutas"|"frutos_secos_y_semillas"|"grasas_y_aceites"|"azucares_y_dulces"|"bebidas"|"comidas_preparadas"|"snacks"|"suplementos"|"otros","equipamiento": "ninguno"|"banda_resistencia"|"banda_suspension"|"barra"|"disco"|"mancuerna"|"maquina"|"maquina_smith"|"polea"|"pesa_rusa"|"cardio"|"otro","estado_analisis_ia": "pendiente"|"reintentando"|"ok"|"error","estado_gimnasio": "activo"|"suspendido"|"baja"|"borrada","estado_membresia": "activa"|"baja","estado_push": "pendiente"|"enviada"|"omitida"|"fallida","estado_sede": "activa"|"cerrada","fuente_alimento": "argenfoods"|"usda"|"open_food_facts"|"usuario"|"plataforma","metrica_logro": "entrenamientos"|"records"|"racha"|"desafios","momento_comida": "desayuno"|"almuerzo"|"merienda"|"cena"|"colacion","musculo": "abdominales"|"abductores"|"aductores"|"antebrazos"|"biceps"|"cardio"|"cuadriceps"|"cuello"|"dorsales"|"espalda_superior"|"espalda_baja"|"gemelos"|"gluteos"|"hombros"|"isquiotibiales"|"pecho"|"trapecios"|"triceps"|"cuerpo_completo","objetivo_nutricional": "bajar_grasa"|"mantener"|"ganar_musculo","origen_item_comida": "manual"|"ia"|"rapida"|"copia"|"dieta","origen_meta": "calculada"|"manual"|"profesional","origen_sede": "asignada"|"elegida"|"entrenamiento"|"control_acceso"|"invitacion"|"maquina","pose_foto_progreso": "frente"|"perfil"|"espalda","propietario_rutina": "socio"|"entrenador"|"gimnasio"|"plataforma","rol_membresia": "socio"|"entrenador"|"admin_sede"|"jefe_admin"|"profesional"|"nutricionista","sexo": "femenino"|"masculino"|"otro","tema": "oscuro"|"claro","tipo_consentimiento": "terminos"|"privacidad"|"registro_nutricional"|"fotos_ia"|"compartir_entrenador"|"compartir_profesional"|"autorizacion_tutor"|"medidas_corporales"|"perfil_social"|"compartir_nutricionista","tipo_desafio": "cantidad_entrenamientos"|"volumen_ejercicio"|"racha","tipo_dia": "entreno"|"descanso"|"todos","tipo_ejercicio": "peso_reps"|"reps_peso_corporal"|"peso_corporal_lastre"|"peso_corporal_asistido"|"duracion"|"duracion_peso"|"distancia_duracion"|"peso_distancia","tipo_notificacion": "aviso"|"comentario"|"resumen"|"analisis_ia"|"meta_profesional"|"fin_de_servicio"|"dieta"|"meta_nutricionista"|"deficit_nutricionista","tipo_record": "mayor_peso"|"mejor_1rm"|"mayor_volumen_serie"|"mas_reps"|"mayor_distancia"|"menor_tiempo"|"mayor_duracion","tipo_serie": "calentamiento"|"normal"|"fallo"|"drop","tipo_zona_medida": "perimetro"|"pliegue","unidad_peso": "kg"|"lb","via_autorizacion": "email"|"recepcion","vinculo_tutor": "madre"|"padre"|"tutor"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "ambito_alimento": ["global", "personal"],"ambito_ejercicio": ["global", "gimnasio", "personal"],"categoria_alimento": ["lacteos", "carnes", "pescados_y_mariscos", "huevos", "cereales_y_derivados", "legumbres", "verduras", "frutas", "frutos_secos_y_semillas", "grasas_y_aceites", "azucares_y_dulces", "bebidas", "comidas_preparadas", "snacks", "suplementos", "otros"],"equipamiento": ["ninguno", "banda_resistencia", "banda_suspension", "barra", "disco", "mancuerna", "maquina", "maquina_smith", "polea", "pesa_rusa", "cardio", "otro"],"estado_analisis_ia": ["pendiente", "reintentando", "ok", "error"],"estado_gimnasio": ["activo", "suspendido", "baja", "borrada"],"estado_membresia": ["activa", "baja"],"estado_push": ["pendiente", "enviada", "omitida", "fallida"],"estado_sede": ["activa", "cerrada"],"fuente_alimento": ["argenfoods", "usda", "open_food_facts", "usuario", "plataforma"],"metrica_logro": ["entrenamientos", "records", "racha", "desafios"],"momento_comida": ["desayuno", "almuerzo", "merienda", "cena", "colacion"],"musculo": ["abdominales", "abductores", "aductores", "antebrazos", "biceps", "cardio", "cuadriceps", "cuello", "dorsales", "espalda_superior", "espalda_baja", "gemelos", "gluteos", "hombros", "isquiotibiales", "pecho", "trapecios", "triceps", "cuerpo_completo"],"objetivo_nutricional": ["bajar_grasa", "mantener", "ganar_musculo"],"origen_item_comida": ["manual", "ia", "rapida", "copia", "dieta"],"origen_meta": ["calculada", "manual", "profesional"],"origen_sede": ["asignada", "elegida", "entrenamiento", "control_acceso", "invitacion", "maquina"],"pose_foto_progreso": ["frente", "perfil", "espalda"],"propietario_rutina": ["socio", "entrenador", "gimnasio", "plataforma"],"rol_membresia": ["socio", "entrenador", "admin_sede", "jefe_admin", "profesional", "nutricionista"],"sexo": ["femenino", "masculino", "otro"],"tema": ["oscuro", "claro"],"tipo_consentimiento": ["terminos", "privacidad", "registro_nutricional", "fotos_ia", "compartir_entrenador", "compartir_profesional", "autorizacion_tutor", "medidas_corporales", "perfil_social", "compartir_nutricionista"],"tipo_desafio": ["cantidad_entrenamientos", "volumen_ejercicio", "racha"],"tipo_dia": ["entreno", "descanso", "todos"],"tipo_ejercicio": ["peso_reps", "reps_peso_corporal", "peso_corporal_lastre", "peso_corporal_asistido", "duracion", "duracion_peso", "distancia_duracion", "peso_distancia"],"tipo_notificacion": ["aviso", "comentario", "resumen", "analisis_ia", "meta_profesional", "fin_de_servicio", "dieta", "meta_nutricionista", "deficit_nutricionista"],"tipo_record": ["mayor_peso", "mejor_1rm", "mayor_volumen_serie", "mas_reps", "mayor_distancia", "menor_tiempo", "mayor_duracion"],"tipo_serie": ["calentamiento", "normal", "fallo", "drop"],"tipo_zona_medida": ["perimetro", "pliegue"],"unidad_peso": ["kg", "lb"],"via_autorizacion": ["email", "recepcion"],"vinculo_tutor": ["madre", "padre", "tutor"]
          }
        }
} as const
