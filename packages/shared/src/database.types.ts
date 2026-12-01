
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
            "consentimiento": {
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
                },"gimnasio": {
                  Row: {
                    "actualizado_en": string,"color_acento": string | null,"creado_en": string,"estado": Database["public"]['Enums']["estado_gimnasio"],"id": string,"limite_ia_diario": number | null,"logo_path": string | null,"modulo_qr_maquinas": boolean,"nombre": string,"nombre_app": string | null,"plan_id": string | null,"slug": string,"zona_horaria": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"color_acento"?: string | null,"creado_en"?: string,"estado"?: Database["public"]['Enums']["estado_gimnasio"],"id"?: string,"limite_ia_diario"?: number | null,"logo_path"?: string | null,"modulo_qr_maquinas"?: boolean,"nombre": string,"nombre_app"?: string | null,"plan_id"?: string | null,"slug": string,"zona_horaria"?: string
                  }
                  Update: {
                    "actualizado_en"?: string,"color_acento"?: string | null,"creado_en"?: string,"estado"?: Database["public"]['Enums']["estado_gimnasio"],"id"?: string,"limite_ia_diario"?: number | null,"logo_path"?: string | null,"modulo_qr_maquinas"?: boolean,"nombre"?: string,"nombre_app"?: string | null,"plan_id"?: string | null,"slug"?: string,"zona_horaria"?: string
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
                },"invitacion": {
                  Row: {
                    "actualizado_en": string,"codigo": string,"creada_por": string | null,"creado_en": string,"email": string | null,"gimnasio_id": string,"id": string,"revocada_en": string | null,"rol": Database["public"]['Enums']["rol_membresia"],"sede_id": string | null,"usos": number,"usos_max": number | null,"vence_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"codigo": string,"creada_por"?: string | null,"creado_en"?: string,"email"?: string | null,"gimnasio_id": string,"id"?: string,"revocada_en"?: string | null,"rol"?: Database["public"]['Enums']["rol_membresia"],"sede_id"?: string | null,"usos"?: number,"usos_max"?: number | null,"vence_en": string
                  }
                  Update: {
                    "actualizado_en"?: string,"codigo"?: string,"creada_por"?: string | null,"creado_en"?: string,"email"?: string | null,"gimnasio_id"?: string,"id"?: string,"revocada_en"?: string | null,"rol"?: Database["public"]['Enums']["rol_membresia"],"sede_id"?: string | null,"usos"?: number,"usos_max"?: number | null,"vence_en"?: string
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
      foreignKeyName: "invitacion_sede_id_gimnasio_id_fkey"
      columns: ["sede_id","gimnasio_id"]
isOneToOne: false
      referencedRelation: "sede"
      referencedColumns: ["id","gimnasio_id"]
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
                    "actualizado_en": string,"altura_cm": number | null,"apellido": string | null,"creado_en": string,"fecha_nacimiento": string | null,"gimnasio_id": string,"nombre": string | null,"sexo": Database["public"]['Enums']["sexo"] | null,"tamano_texto": number,"tema": Database["public"]['Enums']["tema"],"tutor_autorizado_en": string | null,"unidad_peso": Database["public"]['Enums']["unidad_peso"],"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"altura_cm"?: number | null,"apellido"?: string | null,"creado_en"?: string,"fecha_nacimiento"?: string | null,"gimnasio_id": string,"nombre"?: string | null,"sexo"?: Database["public"]['Enums']["sexo"] | null,"tamano_texto"?: number,"tema"?: Database["public"]['Enums']["tema"],"tutor_autorizado_en"?: string | null,"unidad_peso"?: Database["public"]['Enums']["unidad_peso"],"usuario_id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"altura_cm"?: number | null,"apellido"?: string | null,"creado_en"?: string,"fecha_nacimiento"?: string | null,"gimnasio_id"?: string,"nombre"?: string | null,"sexo"?: Database["public"]['Enums']["sexo"] | null,"tamano_texto"?: number,"tema"?: Database["public"]['Enums']["tema"],"tutor_autorizado_en"?: string | null,"unidad_peso"?: Database["public"]['Enums']["unidad_peso"],"usuario_id"?: string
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
"admin_plataforma_cambiar_estado_cadena":
{ Args: { "p_estado": Database["public"]['Enums']["estado_gimnasio"],"p_gimnasio": string }; Returns: undefined
                           },
"admin_plataforma_crear_cadena":
{ Args: { "p_nombre": string,"p_plan": string,"p_slug": string }; Returns: string
                           },
"agregar_sede_habitual":
{ Args: { "p_sede": string }; Returns: undefined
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
"baja_admin_sede":
{ Args: { "p_sede": string,"p_usuario": string }; Returns: undefined
                           },
"baja_jefe_admin":
{ Args: { "p_gimnasio": string,"p_usuario": string }; Returns: undefined
                           },
"canjear_invitacion":
{ Args: { "p_codigo": string,"p_slug": string }; Returns: {
              "gimnasio_id": string,"resultado": string,"rol": Database["public"]['Enums']["rol_membresia"]
            }[]
                           },
"canjear_invitaciones_por_email":
{ Args: { "p_slug": string }; Returns: number
                           },
"cerrar_codigo_mostrador":
{ Args: { "p_id": string }; Returns: undefined
                           },
"cerrar_sede":
{ Args: { "p_sede": string }; Returns: undefined
                           },
"crear_invitacion":
{ Args: { "p_email": string,"p_gimnasio": string,"p_rol": Database["public"]['Enums']["rol_membresia"],"p_sede": string,"p_usos_max": number,"p_vence_en": string }; Returns: {
              "codigo": string,"id": string
            }[]
                           },
"crear_sede":
{ Args: { "p_direccion": string,"p_gimnasio": string,"p_nombre": string,"p_zona_horaria": string }; Returns: string
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"estado_servicio":
{ Args: { "p_slug": string }; Returns: Database["public"]['Enums']["estado_gimnasio"]
                           },
"otorgar_consentimiento":
{ Args: { "p_gimnasio": string,"p_tipo": Database["public"]['Enums']["tipo_consentimiento"],"p_version": string }; Returns: undefined
                           },
"personas_de_mi_alcance":
{ Args: { "p_gimnasio": string }; Returns: {
              "apellido": string,"nombre": string,"roles": (Database["public"]['Enums']["rol_membresia"])[],"sedes": (string)[],"usuario_id": string
            }[]
                           },
"quitar_entrenador_de_sede":
{ Args: { "p_sede": string,"p_usuario": string }; Returns: undefined
                           },
"quitar_sede_habitual":
{ Args: { "p_sede": string }; Returns: undefined
                           },
"renovar_codigo_mostrador":
{ Args: { "p_id": string }; Returns: string
                           },
"retirar_consentimiento":
{ Args: { "p_gimnasio": string,"p_tipo": Database["public"]['Enums']["tipo_consentimiento"] }; Returns: undefined
                           },
"socios_visibles_entrenador":
{ Args: { "p_gimnasio": string }; Returns: {
              "apellido": string,"nombre": string,"sedes": (string)[],"usuario_id": string
            }[]
                           }
          }
          Enums: {
            "estado_gimnasio": "activo"|"suspendido"|"baja","estado_membresia": "activa"|"baja","estado_sede": "activa"|"cerrada","origen_sede": "asignada"|"elegida"|"entrenamiento"|"control_acceso"|"invitacion","rol_membresia": "socio"|"entrenador"|"admin_sede"|"jefe_admin"|"profesional","sexo": "femenino"|"masculino"|"otro","tema": "oscuro"|"claro","tipo_consentimiento": "terminos"|"privacidad"|"registro_nutricional"|"fotos_ia"|"compartir_entrenador"|"compartir_profesional"|"autorizacion_tutor","unidad_peso": "kg"|"lb"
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
            "estado_gimnasio": ["activo", "suspendido", "baja"],"estado_membresia": ["activa", "baja"],"estado_sede": ["activa", "cerrada"],"origen_sede": ["asignada", "elegida", "entrenamiento", "control_acceso", "invitacion"],"rol_membresia": ["socio", "entrenador", "admin_sede", "jefe_admin", "profesional"],"sexo": ["femenino", "masculino", "otro"],"tema": ["oscuro", "claro"],"tipo_consentimiento": ["terminos", "privacidad", "registro_nutricional", "fotos_ia", "compartir_entrenador", "compartir_profesional", "autorizacion_tutor"],"unidad_peso": ["kg", "lb"]
          }
        }
} as const
