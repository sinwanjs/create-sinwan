### Components with sinwan-ui

This app uses sinwan-ui (`sinwan-ui.json`): styled, accessible components copied into `src/components/ui/`, like shadcn/ui, with their behaviour in `sinwan-ui-core`. The rules summarise the registry's docs; the doc next to each component is authoritative.

- **Use the registry first.** Before writing a component, look for it: `bunx sinwan-ui list`, `bunx sinwan-ui search <query>`, then `bunx sinwan-ui add <item>`. Never hand-write a component the registry has, and never copy registry files by hand.
- **Read the doc next to the copy**: `src/components/ui/llms.<item>.txt` (folder components: `src/components/ui/<item>/llms.<item>.txt`). Overlays, focus, keyboard and controlled props are explained in `node_modules/sinwan-ui-core/agents/llms.txt`.
- **The copies are the app's code.** Edit them when needed. `bunx sinwan-ui diff <item>` shows registry updates; `bunx sinwan-ui add <item> --overwrite` replaces local edits.
- **Import through the aliases**: `@/components/ui/<item>`, and `cn` from `@/lib/utils` to merge classes.
- **Controlled or not**: pass `value` / `open` / `checked` with its `on…Change`, or leave it out for internal state. Never pass `undefined` to a controlled prop (SW202): start with `""` or `null`.
- **Theme tokens, not raw colours**: `bg-background`, `text-foreground`, `bg-primary`, `text-muted-foreground`, `border-border`, `rounded-lg` (from `--radius`). The theme is `src/styles/global.css`.
- If `sinwan-ui.json` is missing, set the app up with `bunx sinwan-ui@latest init --defaults`. The CLI's own docs: the URL on the last line of `bunx sinwan-ui --help`.
