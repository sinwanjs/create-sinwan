- `src/index.{{JS}}` — creates the app (`await Sinwan.create()`), registers middleware, modules and routes, then `await app.listen(PORT)`. `PORT` (or `HTTP_PORT`) comes from the environment, default 3030.
- `src/routes/<name>.route.{{JS}}` — one HTTP module per resource, made with `createHttpModule({ prefix, routes(router) { … } })` and registered in `src/index.{{JS}}` with `app.register(...)`. Add a module per resource rather than growing `src/index.{{JS}}`.
- `build.{{JS}}` — the production build (`Bun.build`, `target: "bun"`) into `dist/index.js`.
- `.env.example` — the environment variables; copy it to `.env` (Bun loads it). Never commit `.env`.
{{CONFIG}}
