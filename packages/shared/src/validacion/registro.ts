import { z } from "zod";
import { sexoSchema } from "../dominio/enums";
import type { FechaISO } from "../nutricion/edad";

/** Política de contraseñas (C-05, D2). Supabase Auth aplica la misma del lado del servidor. */
export const LARGO_MINIMO_CONTRASENA = 8;
export const FECHA_NACIMIENTO_MINIMA = "1900-01-01";

export const contrasenaSchema = z
  .string()
  .min(LARGO_MINIMO_CONTRASENA, { message: "La contraseña necesita al menos 8 caracteres." })
  .regex(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/, { message: "La contraseña necesita al menos una letra." })
  .regex(/[0-9]/, { message: "La contraseña necesita al menos un número." });

/** Email normalizado (sin espacios, en minúsculas): ingreso, registro y recuperación. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

const textoCorto = z.string().trim().min(1).max(80);

/**
 * Registro (spec acceso-a-la-cuenta). Recibe la fecha de hoy para validar que la fecha de
 * nacimiento no sea futura sin leer el reloj (determinista y testeable).
 */
export function crearRegistroSchema(hoy: FechaISO) {
  return z.object({
    nombre: textoCorto,
    apellido: textoCorto,
    fechaNacimiento: z.iso
      .date()
      .refine((fecha) => fecha <= hoy, { message: "La fecha de nacimiento no puede ser futura." })
      .refine((fecha) => fecha >= FECHA_NACIMIENTO_MINIMA, { message: "Revisá la fecha de nacimiento." }),
    sexo: sexoSchema,
    email: emailSchema,
    contrasena: contrasenaSchema,
  });
}

export type DatosRegistro = z.infer<ReturnType<typeof crearRegistroSchema>>;
