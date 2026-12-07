This project is plain JavaScript; there is no type checker. Do not convert it to TypeScript unless the user asks.

- Give exported functions and components a JSDoc block with `@param` and `@returns` types, and keep it in step with the code.
- Treat untrusted values (request bodies, `JSON.parse`, `fetch` results, storage, environment variables) as unknown: check their shape before use.
- Keep one shape per value: do not reuse a variable for different types or return different shapes from one function.
