// Textos legales y de consentimientos (C-06, D4). La app y la web muestran exactamente esto.
//
// PROVISORIOS: escritos para el MVP, sin revisión legal. Antes del lanzamiento (C-49) los
// reemplaza un abogado; al cambiar un texto se cambia su `version` y la app vuelve a pedir
// la aceptación (términos y privacidad) o muestra el texto nuevo al activar un consentimiento.

import type { TipoConsentimiento } from "../dominio/enums";

export interface SeccionLegal {
  readonly titulo: string;
  readonly parrafos: readonly string[];
}

export interface DocumentoLegal {
  readonly tipo: "terminos" | "privacidad";
  readonly version: string;
  readonly provisorio: boolean;
  readonly titulo: string;
  readonly actualizado: string;
  readonly secciones: readonly SeccionLegal[];
}

export type TipoConsentimientoOpcional = Exclude<
  TipoConsentimiento,
  "terminos" | "privacidad" | "autorizacion_tutor" | "perfil_social"
>;

/**
 * El perfil social (C-46) no está entre los opcionales de Privacidad: se activa en Social, junto
 * con el alias, y se apaga con «Desactivar Social».
 */
export const TEXTO_PERFIL_SOCIAL = {
  tipo: "perfil_social",
  version: "2026-12-provisorio-1",
  resumen: "Acepto que otros socios de mi gimnasio vean mi alias y lo que yo comparta. Si desactivo Social, se borra todo.",
  detalle: [
    "Los demás socios de este gimnasio pueden encontrarte por tu alias y seguirte. Quienes te siguen ven los logros y entrenamientos que compartas.",
    "Nunca se comparte tu nombre real, tu edad, tus fotos, tu comida, tu peso ni tus medidas. El gimnasio y tu entrenador no ven nada de esto.",
    "El alias no puede ser ofensivo. Si desactivás Social se borran tus publicaciones, seguidores, seguidos, bloqueos y tu alias.",
  ],
} as const;

export interface TextoConsentimiento {
  readonly tipo: TipoConsentimientoOpcional;
  readonly version: string;
  readonly resumen: string;
  readonly detalle: readonly string[];
}

const terminos: DocumentoLegal = {
  tipo: "terminos",
  version: "2026-12-provisorio-2",
  provisorio: true,
  titulo: "Términos y condiciones",
  actualizado: "2026-12-02",
  secciones: [
    {
      titulo: "Qué es esta app",
      parrafos: [
        "Es la app de tu gimnasio para registrar entrenamientos, seguir tu progreso y, si lo activás, llevar un registro de lo que comés.",
        "La ofrece tu gimnasio. Tu cuenta y tus datos en esta app son de esta cadena: no se comparten con apps de otros gimnasios.",
      ],
    },
    {
      titulo: "Tu cuenta",
      parrafos: [
        "Sos responsable de mantener segura tu contraseña y de que los datos que cargás sean tuyos y correctos.",
        "Podés dejar de usar la app cuando quieras. Pedir la baja o el borrado de tu cuenta no afecta tu relación con el gimnasio.",
      ],
    },
    {
      titulo: "Salud",
      parrafos: [
        "La app no reemplaza la consulta con un médico, nutricionista u otro profesional de la salud. Las metas y cálculos son orientativos.",
        "Antes de empezar una rutina o un cambio de alimentación, consultá con un profesional.",
      ],
    },
    {
      titulo: "Rutinas que armás vos",
      parrafos: [
        "Las rutinas que creás, copiás o modificás en la app las decidís vos: el gimnasio no las revisa ni las verifica. Esto incluye las plantillas que copiás y después cambiás.",
        "Elegí ejercicios, pesos y cantidad de series acordes a tu experiencia y a tu estado físico. Si tenés dudas sobre cómo hacer un ejercicio, consultá con un entrenador del gimnasio.",
        "Si sentís dolor, mareo o malestar mientras entrenás, pará y consultá con un profesional.",
        "El gimnasio no se hace responsable por lesiones ni por otros inconvenientes causados por rutinas creadas, copiadas o modificadas por vos.",
        "Solo las rutinas que te asigna un entrenador del gimnasio están armadas por el gimnasio; en la app se ven con su nombre.",
      ],
    },
    {
      titulo: "Uso aceptable",
      parrafos: [
        "No uses la app para cargar datos de otras personas sin su permiso ni para intentar acceder a información que no es tuya.",
      ],
    },
    {
      titulo: "Cambios",
      parrafos: [
        "Si cambian estos términos te lo vamos a avisar en la app y te vamos a pedir que los aceptes de nuevo.",
      ],
    },
  ],
};

const privacidad: DocumentoLegal = {
  tipo: "privacidad",
  version: "2026-12-provisorio-10",
  provisorio: true,
  titulo: "Política de privacidad",
  actualizado: "2026-12-16",
  secciones: [
    {
      titulo: "Qué datos guardamos",
      parrafos: [
        "Tu nombre, email, fecha de nacimiento y sexo; tus sedes; tus entrenamientos; y, solo si lo activás, tu registro de comidas, las fotos que mandes para analizar y tus medidas corporales y fotos de progreso.",
        "De cada consentimiento guardamos la versión del texto, la fecha, la IP y el dispositivo.",
      ],
    },
    {
      titulo: "Quién los ve",
      parrafos: [
        "Vos. Tu entrenador ve tus entrenamientos solo si activás «Compartir con mi entrenador».",
        "La administración del gimnasio ve tu nombre, tu email, tus sedes, tus fechas de alta y baja y la fecha de tu último entrenamiento. La usa para acercarse si dejás de venir.",
        "El gimnasio no ve qué entrenás, qué comés, tus medidas ni tus fotos. Además recibe números de uso de toda la app, sin nombres.",
        "Un profesional invitado ve solo lo que le compartas y por el tiempo que elijas.",
      ],
    },
    {
      titulo: "Medidas corporales y fotos de progreso",
      parrafos: [
        "Si activás «Medidas corporales y fotos de progreso» podés guardar tu peso, tu porcentaje de grasa, tus perímetros, tus pliegues y las zonas que agregues, y fotos de tu cuerpo con su fecha y pose.",
        "Las ves solo vos. Tu entrenador y el gimnasio no las ven. Nunca entran en un enlace de solo lectura ni en un informe PDF.",
        "Las fotos de progreso son solo para mayores de 18 años. Si tenés menos de 18, las medidas necesitan la autorización de tu madre, padre o tutor.",
        "Podés exportar todo desde Perfil → Privacidad y se borra con tu cuenta. Si retirás el permiso, dejás de verlo y no se borra nada hasta que lo pidas.",
      ],
    },
    {
      titulo: "Enlaces de solo lectura",
      parrafos: [
        "Si activás «Compartir con profesionales» podés crear un enlace con las fechas y las secciones que elijas: comidas y fotos de platos, peso y entrenamientos. Nunca incluye tus notas, comentarios ni fotos de progreso.",
        "Cualquiera que tenga el enlace puede ver eso, sin cuenta, hasta que venza (7, 15 o 30 días) o lo revoques. Guardamos cuántas veces se abrió y cuándo fue la última, no quién lo abrió.",
      ],
    },
    {
      titulo: "Profesional invitado",
      parrafos: [
        "Podés invitar a un profesional de la salud por email. Entra con un código que le llega a ese email, sin contraseña, y ve tu diario al día mientras el acceso valga (30, 90 o 180 días).",
        "Vos elegís qué ve: comidas y agua, fotos de platos, peso, entrenamientos y, si las incluís, medidas corporales y fotos de progreso (estas últimas, solo si sos mayor de 18). Nunca ve tus notas ni tus comentarios.",
        "Puede editar tus metas nutricionales solo si vos lo permitís, y te avisamos cada vez que lo hace. Si sos menor de 18, un profesional con ese permiso puede habilitarte el objetivo de bajar grasa; tu tutor no puede.",
        "Podés cortar el acceso cuando quieras y se corta en el momento. También se corta si retirás el permiso de compartir con profesionales, si te das de baja o si tu tutor revoca su autorización. Guardamos cuántas veces abrió tu diario y cuándo fue la última.",
      ],
    },
    {
      titulo: "Nutricionista de tu gimnasio",
      parrafos: [
        "Si tu gimnasio tiene nutricionistas podés elegir a uno de los que atienden en tus sedes. Solo esa persona ve tu nombre, tu objetivo, tus metas y lo que registrás de comidas y agua de los últimos 90 días. No ve tus notas, fotos, peso, medidas ni entrenamientos.",
        "Puede armarte una dieta y cambiar tus metas, y te avisamos. La dieta la define tu nutricionista, no la app. Los administradores y entrenadores del gimnasio no ven tu dieta, lo que comés ni a quién elegiste.",
        "Podés dejar de compartir o cambiar de nutricionista cuando quieras y se corta en el momento. La última dieta te queda en la app, sin seguimiento, hasta que la quites. Guardamos cuántas veces abrió tu ficha y cuándo fue la última.",
      ],
    },
    {
      titulo: "Informe PDF",
      parrafos: [
        "Con «Compartir con profesionales» activo también podés generar un informe PDF de hasta 3 meses con las secciones que elijas, para mandarlo por donde quieras. Nunca incluye tus notas, comentarios, medidas ni fotos de progreso.",
        "Se arma en el momento y no guardamos una copia. Una vez que lo mandás, queda en manos de quien lo recibe y no se puede retirar.",
      ],
    },
    {
      titulo: "Funciones sociales",
      parrafos: [
        "Están apagadas hasta que las activás. Si las activás, los socios de tu gimnasio pueden encontrarte por el alias que elijas y seguirte, y quienes te siguen ven los logros y entrenamientos que compartas: fecha, duración, cantidad de ejercicios y series, kilos y récords.",
        "Nunca se comparte tu nombre real, tus fotos, tu comida, tu peso ni tus medidas. Ni el gimnasio ni tu entrenador ven quién sigue a quién ni lo que compartís.",
        "Si sos menor de 18 necesitás la autorización de tu madre, padre o tutor. Al desactivarlas, o si tu tutor revoca la autorización, se borra todo lo social.",
      ],
    },
    {
      titulo: "Si tu gimnasio deja de usar la app",
      parrafos: [
        "Te avisamos y tenés 30 días para entrar, sin poder cambiar nada, y exportar tus datos desde Perfil → Privacidad.",
        "Después borramos todo lo de ese gimnasio, incluidas tus fotos, y tu cuenta si no sos parte de otro. El gimnasio se lleva solo sus propios datos: sedes, equipo, socios (nombre, email, sedes y fecha de alta), ejercicios, rutinas, desafíos y números de uso. Nunca tus entrenamientos, comidas, medidas ni fotos.",
        "Las copias de seguridad de nuestro proveedor pueden conservar los datos un tiempo más, hasta que se reemplazan solas.",
      ],
    },
    {
      titulo: "Tus derechos",
      parrafos: [
        "Podés ver, corregir, exportar o pedir que borremos tus datos (Ley 25.326 de Protección de Datos Personales).",
        "Podés retirar cualquier consentimiento opcional en Perfil → Privacidad. El acceso se corta en el momento.",
      ],
    },
    {
      titulo: "Menores de edad",
      parrafos: [
        "Si tenés menos de 18 años, el registro de comidas necesita la autorización de tu madre, padre o tutor. La puede dar por email, sin ser socio del gimnasio, o firmando en la recepción.",
        "De quien autoriza guardamos su nombre, su vínculo con vos y, si fue por email, su dirección, además de la fecha y el dispositivo desde el que respondió. Sirve solo para probar la autorización y para que la pueda revocar.",
        "Si firma en el gimnasio, la persona de administración en la recepción ve tu nombre y tu fecha de nacimiento. El gimnasio guarda el papel firmado.",
      ],
    },
  ],
};

export const DOCUMENTOS_LEGALES = { terminos, privacidad } as const;

export const CONSENTIMIENTOS_OPCIONALES: readonly TextoConsentimiento[] = [
  {
    tipo: "registro_nutricional",
    version: "2026-12-provisorio-1",
    resumen: "Guardar lo que comés para calcular tus calorías y macros.",
    detalle: [
      "Activa la pestaña Nutrición. Tus comidas las ves vos; el gimnasio no las ve.",
      "Si tenés menos de 18 años necesitás la autorización de tu madre, padre o tutor.",
    ],
  },
  {
    tipo: "fotos_ia",
    version: "2026-12-provisorio-1",
    resumen: "Analizar con inteligencia artificial las fotos de tus platos.",
    detalle: [
      "La foto se envía a un servicio de análisis para estimar alimentos y porciones. Siempre podés corregir el resultado.",
    ],
  },
  {
    tipo: "medidas_corporales",
    version: "2026-12-provisorio-2",
    resumen: "Guardar tus medidas corporales y fotos de progreso.",
    detalle: [
      "Las ves solo vos: ni tu entrenador ni el gimnasio las ven. Solo las puede ver un profesional que vos invites y quieras que las vea.",
      "No entran en los enlaces de solo lectura ni en los informes PDF: ni las medidas ni las fotos.",
      "Las fotos de progreso son solo para mayores de 18. Si tenés menos de 18, las medidas necesitan la autorización de tu madre, padre o tutor.",
    ],
  },
  {
    tipo: "compartir_entrenador",
    version: "2026-12-provisorio-1",
    resumen: "Tu entrenador ve tus entrenamientos.",
    detalle: [
      "Solo los entrenadores de tus sedes, y solo tus entrenamientos.",
      "Tu entrenador no ve tus medidas corporales, tus fotos de progreso ni tus comidas.",
    ],
  },
  {
    tipo: "compartir_profesional",
    version: "2026-12-provisorio-2",
    resumen: "Poder compartir tu progreso con un profesional de la salud, con un enlace o invitándolo.",
    detalle: [
      "Vos elegís qué compartís (incluidas medidas y fotos de progreso) y por cuánto tiempo. Lo podés cortar cuando quieras.",
      "Podés invitar a un profesional por email: entra con un código a su casilla y, si vos querés, puede ajustar tus metas.",
    ],
  },
  {
    tipo: "compartir_nutricionista",
    version: "2026-12-provisorio-2",
    resumen: "Compartir mis comidas y metas con el nutricionista de mi gimnasio que yo elija.",
    detalle: [
      "Ve lo que comés y el agua de los últimos 90 días y en adelante, tu objetivo y tus metas. Puede armarte una dieta y cambiar tus metas.",
      "Si querés, además podés compartirle las fotos de tus platos, tu peso, tus medidas y tus fotos de progreso: cada cosa se activa aparte y empieza apagada. No ve tus entrenamientos ni tus notas.",
      "Si sos menor de 18, puede habilitarte el objetivo de bajar grasa. Ni el gimnasio ni tu entrenador ven nada de esto. Lo podés cortar cuando quieras.",
    ],
  },
];

export function textoDeConsentimiento(tipo: TipoConsentimientoOpcional): TextoConsentimiento {
  const texto = CONSENTIMIENTOS_OPCIONALES.find((c) => c.tipo === tipo);
  if (!texto) throw new Error(`Falta el texto del consentimiento ${tipo}`);
  return texto;
}

/** Lo que acepta el tutor, en la página pública (C-52). `nombre` es el del menor. */
export const TEXTO_AUTORIZACION_TUTOR = {
  version: "2026-12-provisorio-2",
  parrafos: (nombre: string): readonly string[] => [
    `Autorizás que ${nombre} registre sus comidas, calorías y peso, que guarde sus medidas corporales y que se analicen fotos de sus platos con inteligencia artificial.`,
    "No vas a ver sus datos, y el gimnasio tampoco ve lo que come. No habilita dietas para bajar grasa.",
  ],
} as const;

/** Versión vigente del texto que se registra al otorgar ese consentimiento. */
export function versionVigente(tipo: Exclude<TipoConsentimiento, "autorizacion_tutor">): string {
  if (tipo === "terminos" || tipo === "privacidad") return DOCUMENTOS_LEGALES[tipo].version;
  if (tipo === "perfil_social") return TEXTO_PERFIL_SOCIAL.version;
  return textoDeConsentimiento(tipo).version;
}
