# Tracker Finanzas Personales

Gastos e ingresos (caja), devengados (prorrateo), portfolio y ajustes. Datos desde Google Sheets.

## Desarrollo

```bash
npm install
npm run dev
```

## Publicar (una sola rama: `master`)

El sitio se publica con **GitHub Actions** al hacer push a `master`.

1. Repo → **Settings → Pages**
2. **Source**: **GitHub Actions** (no elijas ninguna rama)
3. Push a `master` (o Actions → *Deploy to GitHub Pages* → Run workflow)

URL: `https://martincarazogomez.github.io/2TrackerFinanzasPersonales/`

Columnas de Sheets: edita `src/config/sheetsMapping.ts`.
