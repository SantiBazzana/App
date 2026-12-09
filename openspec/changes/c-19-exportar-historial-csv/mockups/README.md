# Mockups · C-19 Exportar mi historial en CSV

- Design system: rev. 1 (`design-system/tokens.css`, `design-system/brand.js`)
- Approval: approved (2026-12-08, by user)
- Preview: rendered (2026-12-08) · `previews/desktop-1440.png`, `previews/mobile-390.png`

## Pantallas (`index.html`)

1. **Perfil**: fila nueva "Exportar mi historial" ("CSV para Excel o Google Sheets"), antes de Privacidad.
2. **Listo para exportar**: resumen (entrenamientos y series), unidad del peso y columnas del archivo.
3. **Con un entrenamiento sin sincronizar**: aviso ámbar; se exporta igual. Socio que usa libras.
4. **Preparando**: botón bloqueado con spinner.
5. **Compartir**: hoja nativa del sistema con `historial-AAAA-MM-DD.csv` (ilustrativa: no la dibujamos nosotros).
6. **Sin conexión**: aviso, botón desactivado y Reintentar.
7. **Sin entrenamientos**: vacío y botón desactivado.
8. **Error**: "No pudimos armar el archivo" con Reintentar.
9. **El archivo abierto en Excel**: una fila por serie, celdas vacías cuando la serie no usa el campo.
10. **El texto del archivo**: BOM, `;`, coma decimal, comillas dobladas, "Peso (lb)".

Datos ficticios. Los textos son los propuestos para i18n (voseo).

## Cómo verlo

Desde la raíz del repo:

```powershell
npx http-server -p 8765 -c-1 .
```

Abrí `http://localhost:8765/openspec/changes/c-19-exportar-historial-csv/mockups/index.html`. Los selectores de arriba cambian el tema, la cadena y el tamaño de texto (o usá `?theme=light&gym=sur&scale=1.3`).
