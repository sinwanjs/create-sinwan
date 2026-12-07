- `index.html` — the page; it loads `src/main.{{JSX}}`.
- `src/main.{{JSX}}` — creates the root with `createRoot` from `sinwan/react` and keeps it across hot reloads (`import.meta.hot.data.root`).
- `src/App.{{JSX}}` — the routes (`Routes`, `Route`, `NavLink` from `sinwan-router`).
- `src/pages/` — one component per route. `src/components/` — shared components. `src/assets/` — images. `src/index.css` — Tailwind CSS v4 (`@import "tailwindcss"`) and global styles.
- `server/index.{{JS}}` — the development server (`bun --hot`): serves `index.html` for every path, with hot reload, plus the API routes.
- `server/prod.{{JS}}` — the production server: serves the built `dist/` and the API routes; unknown paths without an extension get `index.html`.
- `server/api.{{JS}}` — the `/api` routes shared by both servers.
- `build.{{JS}}` — the production build (`Bun.build` with `bun-plugin-sinwan` and `bun-plugin-tailwind`) into `dist/`.
- `bunfig.toml` and `sinwan-plugin.{{JS}}` — the plugins of the development server; the Sinwan plugin keeps an analysis cache in `.sinwan/cache.json`.
{{CONFIG}}
