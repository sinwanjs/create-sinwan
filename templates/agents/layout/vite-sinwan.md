- `index.html` — the page; it loads `src/main.{{JSX}}`.
- `vite.config.{{JS}}` — Vite with `@tailwindcss/vite` and `vite-plugin-sinwan` (analysis cache in `.sinwan/cache.json`, Fast Refresh in development).
- `src/main.{{JSX}}` — creates the root with `createRoot` from `sinwan/react` and keeps it across hot updates, so state survives an edit.
- `src/App.{{JSX}}` — the routes (`Routes`, `Route`, `NavLink` from `sinwan-router`).
- `src/pages/` — one component per route. `src/assets/` — imported images. `public/` — files served as they are.
- `src/index.css` — Tailwind CSS v4 (`@import "tailwindcss"`) and global styles; `src/App.css` — the app's own styles.
{{CONFIG}}
