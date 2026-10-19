# Tracker Finanzas Personales

Tracker Finanzas Personales: ingresos/gastos, portfolio, estadísticas y ajustes.

Pensada primero para **GitHub Pages** y, más adelante, empaquetable como app nativa con **Capacitor** (Android e iOS).

## Stack

- Vite + React + TypeScript
- React Router (`HashRouter` para Pages sin servidor)
- Tema de acento configurable (localStorage)

## Pantallas

| Ruta | Contenido |
|------|-----------|
| `/` | Ingresos y gastos |
| `/portfolio` | Inversiones y cash |
| `/estadisticas` | Estadísticas |
| `/ajustes` | Color de la app |

## Desarrollo

```bash
npm install
npm run dev
```

## Build y GitHub Pages

```bash
npm run build
```

La carpeta `dist/` se puede publicar en GitHub Pages. Con `HashRouter` y `base: './'` no hace falta configuración especial de rutas en el servidor.

Opción rápida con la rama `gh-pages`:

```bash
npm run deploy
```

## Móvil (siguiente fase)

Cuando quieras pasar a Android/iOS:

1. `npm i @capacitor/core @capacitor/cli`
2. `npx cap init`
3. `npm i @capacitor/android @capacitor/ios`
4. `npx cap add android` / `npx cap add ios`
5. `npm run build` + `npx cap sync`
