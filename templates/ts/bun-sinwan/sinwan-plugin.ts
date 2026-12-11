// Pre-configured Sinwan plugin for Bun's dev server.
//
// bunfig.toml's [serve.static] plugins array only accepts module paths that
// export a ready-made plugin object — it cannot call a factory function with
// options. This file instantiates sinwan() for the dev server, with the
// cross-module reactive prop analysis cache stored on disk. build.ts calls
// sinwan({ dev: false }) for the production runtime; the cache is on there too.
import { sinwan } from "bun-plugin-sinwan";

export default sinwan({
  // Enable template hoisting (default: true)
  hoist: true,
  // Emit explicit binding descriptors (default: false)
  explicitBindings: false,
  // Incremental cross-file analysis for dev/HMR
  cache: {
    root: process.cwd(),
    tsConfigPath: "./tsconfig.json",
    cachePath: "./.sinwan/cache.json",
    bunfigPath: "./bunfig.toml",
  },
});
