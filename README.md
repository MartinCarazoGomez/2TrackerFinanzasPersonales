# Tracker Finanzas Personales

Gastos e ingresos (caja), devengados (prorrateo), portfolio y ajustes. Datos desde Google Sheets.

## Desarrollo

```bash
npm install
npm run dev
```

## Publicar en GitHub Pages (una sola rama: `master`)

El sitio publicado vive en la carpeta **`docs/`** (HTML/JS generados). Actions la actualiza en cada push.

### Configuración (hazlo una vez)

1. Abre [Settings → Pages](https://github.com/MartinCarazoGomez/2TrackerFinanzasPersonales/settings/pages)
2. **Source**: Deploy from a branch
3. **Branch**: `master`
4. **Folder**: **`/docs`**  ← importante (no `/` root)
5. Save

URL: https://martincarazogomez.github.io/2TrackerFinanzasPersonales/

Si ves pantalla en blanco, casi seguro Pages está en `/` (root) y sirve el código fuente. Cámbialo a `/docs`.

Columnas de Sheets: `src/config/sheetsMapping.ts`.
