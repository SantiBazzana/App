## Why

Quien es sumado al equipo (o es el Jefe inicial) recibe una cuenta sin contraseña, pero la pantalla y el mail
del código le hablan de «recuperar» o «cambiar» una que nunca tuvo.

## What Changes

- El link del mail de alta lleva `alta=1` y `/recuperar-clave` muestra «Creá tu contraseña».
- El mail del código queda neutro («crear o cambiar»).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `acceso-a-la-cuenta`: creación de la primera contraseña desde el mail de alta.

## Impact

`apps/web` (pantalla, textos, URL del mail de alta) y `supabase/` (plantilla y asunto). Sin cambios de auth ni de base.
