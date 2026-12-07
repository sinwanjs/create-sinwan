These are the rules agents most often get wrong. They summarise `node_modules/sinwan-engine/agents/llms.txt` ("Rules"), which is authoritative for the installed version.

- **One app**: `await Sinwan.create(options)`, register middleware, modules and routes, then `await app.listen(port)` once.
- **No `next()`**: a handler either responds (`ctx.json`, `ctx.text`, `ctx.notFound(...)`, …) or returns and the engine runs the next one. Every chain must end in a response (otherwise `500 "No response was produced."`), and a handler responds once.
- **Order matters**: middleware is copied when it is registered, so `app.use(...)` (and `cors()`) goes before the routes it should wrap.
- **Errors**: `throw` in handlers and map your error classes to status codes in `error.formatResponse` (`Sinwan.create({ error: { … } })`). In production, messages are masked to `"Internal Server Error"` unless the error carries a 4xx `statusCode`.
- **Contexts are pooled**: never keep `ctx` after the handler's promise settles. Per-request data goes in `ctx.set` / `ctx.get`.
- **Validate input at the boundary**: treat `params`, query, headers and bodies as `unknown` and check them before use. Return consistent JSON shapes, and error bodies such as `{ "error": "…" }`.
- **Modules**: one `createHttpModule` per resource in `src/routes/`, thin handlers, logic in plain functions you can call without HTTP.
- **Test without a server**: `app.request(path, init)` returns the response.
- Shut down cleanly: handle `SIGTERM` with `app.stop()`.
