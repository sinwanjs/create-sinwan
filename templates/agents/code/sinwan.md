These are the rules agents most often get wrong. They summarise `node_modules/sinwan/agents/llms.txt` ("Start here"), which is authoritative for the installed version.

- **State is signals.** `const count = signal(0)` (`sinwan/reactivity`); read and write `count.value`. Signals are shallow: replace objects and arrays (`list.value = [...list.value, item]`), do not mutate them. For nested shared state, use a `sinway` store.
- **A component body runs once.** It is setup, not a render function. A `const` that only reads reactive state stays live: the compiler turns `const total = price.value * qty.value` or `const title = props.title` into a getter. A `const` that calls your own function (`const id = nextId(props.id)`) is read once (SW110): use `computed`, mark the helper `/** @sinwan-pure */`, or read it in JSX. An `if` in the body still runs once; use `<Show>` for branches. Define components with `cc` from `sinwan/component`.
- **Write reads directly in JSX**: `{count.value}`, `when={open.value}`, `disabled={busy.value}`. The compiler makes them reactive. No manual getters (`() => count.value`) on component props (SW101); name callbacks `onX`.
- **DOM names, not React's**: `class`, lowercase events (`onclick`, `oninput`), `for`.
- **Effects track automatically**, with no dependency array. Never write a signal inside an effect that reads it (SW208): derive it with `computed`.
- **Lifecycle and context are setup-only**: `onMounted`, `onUnmounted`, `provide`, `inject` in the component body, before any `await`.
- **Lists and conditions**: `<For each={items.value} by={(item) => item.id}>{(item) => …}</For>`, not `.map()`; `<Show when={…}>` with a boolean `when` unless the children receive the value.
- **Data**: `useFetch(url).json()` from `sinwan/hook` returns signals; read them in JSX (`{data.value?.name}`).
- **Routing**: one router (`<Routes>` in `App`); `Link` / `NavLink` for navigation; read `useParams()` and other router state where it is used. Rules: `node_modules/sinwan-router/agents/llms.txt`.
- **Diagnostics are bugs to fix.** In development the compiler prints `SW1xx` warnings in the dev-server terminal and Sinwan prints `SW2xx` warnings in the browser console; each code is explained in `node_modules/sinwan/DIAGNOSTICS.md`. Silence one only when the code is intentional, with `/* sinwan-ignore SWxxx: reason */`.
- Style with Tailwind CSS utility classes in `class`; global styles go in `src/index.css`.
