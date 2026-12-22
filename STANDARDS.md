# Engineering Standards

## General rules

- Prefer a small explicit surface over convenience wrappers with hidden
  behavior.
- Keep BUSINESS.md, ARCHITECTURE.md, and this file in step with material
  behavior changes.
- Runtime text contains no emoji.
- Comments explain constraints and intent, not syntax. No commented-out code.
- No `console.log` of tokens, request headers, response bodies, or session
  content. Treat all of them as secret.
- Do not modify dependencies without explicit user authorization.

## Source organization

- Vue 3 single-file components with `<script setup lang="ts">`.
- TypeScript strict as configured by `@vue/tsconfig`. No `any` at a trust
  boundary. Parse wire data from `unknown` into explicit types in `protocol`.
- Path alias `@/` maps to `src/`. shadcn-vue aliases are in `components.json`
  (`@/components`, `@/components/ui`, `@/lib`, `@/composables`).
- ES modules only. `erasableSyntaxOnly` is on: no enums, no parameter
  properties, no namespaces.
- One component per `.vue` file. File name equals the component name in
  PascalCase. Other modules use kebab-case file names.
- Wire shapes are written down explicitly, field by field, matching
  `../CrystalCode/docs/server.md`. Do not infer a shape from one sample.
- Dependency direction is in [ARCHITECTURE.md](ARCHITECTURE.md). Do not add an
  import that reverses it.
- No top-level `await`, no module-level side effects that open a connection.

## Network and storage

- Only `connection` reads `window.location`, `localStorage`, or
  `sessionStorage` for addresses and tokens.
- Send only these custom request headers: `Authorization`, `Content-Type`,
  `X-Crystal-Client`, `Last-Event-ID`. Any other header fails the server's
  CORS preflight.
- `X-Crystal-Client` is a random id chosen once per page: letters, digits,
  `-`, `_`, `.`, at most 128 characters.
- Every request is cancellable with `AbortController`. Cancel on disconnect
  and on page unload.
- Reject addresses with embedded credentials. Normalize IPv6 literals.
- Reject a path the server's `--api-base` rules refuse; check the typed text,
  because `URL` rewrites dot segments and encodes characters.- Never concatenate user or server text into a URL without encoding.
- Tokens: memory by default. `sessionStorage` only after an explicit choice.
  Never `localStorage`, cookies, URLs, or logs.
- Attachments and exports are fetched with the `Authorization` header into
  a blob. Use local object URLs for previews and revoke them when done.
- Keep attachment identity and order in structured parts. The browser's
  native undo edits text. The composer removes attachments through their
  own controls.

## Hosted page security

- The site is served by a public host, so a compromise of the deployed files
  is remote access to operators' servers. Treat every change as a supply-chain
  change: pin dependency versions and review what the build bundles.
- No script, style, font, image, or frame from another origin. No analytics.
  `index.html` and CSS reference only bundled files.
- The address and token fields are filled only from operator input. Reading
  the page URL to prefill, connect, or select a server is not allowed.
- The CSP in ARCHITECTURE.md ("Hosted-page trust") is a deployment
  requirement. Do not add inline scripts or `eval`, which that policy forbids.
- A request to a hostname the client cannot classify may carry
  `targetAddressSpace` only when the operator chose "local network" or "this
  computer" for that server.

## Rendering untrusted text

- Never use `v-html` or `innerHTML` on model output, tool output, server
  messages, filenames, or workspace paths. Markdown goes through `render`.
- markdown-it runs with `html: false`. Links open with `rel="noopener noreferrer"`
  and only `http:`, `https:`, and `mailto:` are linked. Remote images in
  Markdown are shown as links, not loaded.
- shiki output is inserted only from its own token output, with escaped text.
  Grammars and themes are bundled, loaded lazily, and never fetched from a CDN.

## Interface

- Responsive on desktop, tablet, and phone. Test at narrow widths.
- Visual language follows `../CrystalCode.Website`: Archivo and IBM Plex Mono
  from bundled files, the same palette, borders, focus rings, and motion
  timing, with light, dark, and auto themes. Copy design assets by hand; do
  not redesign them here. One owner-approved deviation: the dark background,
  surface, raised, and field colors in `src/style.css` are lighter than the
  website's, because the website's near-black was too heavy in a long session.
- Respect `prefers-reduced-motion`.
- All controls are keyboard reachable with visible focus. Dialogs trap focus
  and return it on close. Streaming text does not steal focus or scroll the
  reader away from earlier content.
- i18n is hand-written. English is the source. `zh-cn`, `zh-tw`, and `ja` mirror it
  page by page. Do not machine-translate and publish as final. Do not add an
  i18n library. Missing keys fall back to English.
- Interface text says "Crystal Code", not "Crystal Code Web".

## Dependencies

Package manager: pnpm only. npm is not allowed, and there is no
`package-lock.json`.

Authorized today (from `package.json` and owner decisions):

- Runtime: `vue`, `tailwindcss`, `@tailwindcss/vite`, `@lucide/vue` (the one
  icon library), `class-variance-authority`, `cn` (maintained by shadcn;
  `src/lib/utils.ts` re-exports `cn`, a replacement for `clsx` plus
  `tailwind-merge`, so those two are not added).
- Runtime, approved by the owner on 2026-10-26 and installed with exact
  versions: `markdown-it` 15.0.3 (ships its own types) and `shiki` 4.5.0, for
  rendering model output. Render untrusted model output with `html: false` and
  never insert it with `v-html` without that setting.
- Sky Mirror uses the owner-approved `three` 0.187.0 at runtime and
  `@types/three` 0.187.0 for development. Load the renderer only for this scene.
- Runtime, pulled in by the shadcn-vue components the owner approved:
  `reka-ui`, `@vueuse/core`, `vue-sonner`.
- Development: `vite`, `@vitejs/plugin-vue`, `typescript`, `vue-tsc`,
  `@vue/tsconfig`, `@types/node`, `tw-animate-css`.

shadcn-vue components: the owner allows agents to add them with
`pnpm dlx shadcn-vue@<version> add <names>`; the packages the CLI brings are
expected. Installed on 2026-10-26: alert, alert-dialog, badge, button,
checkbox, collapsible, command, dialog, dropdown-menu, input, kbd, label,
popover, progress, radio-group, scroll-area, select, separator, sheet,
skeleton, sonner, spinner, switch, table, tabs, textarea, toggle,
toggle-group, tooltip. After each run, check `src/style.css`: the CLI adds a
Google Fonts `@import` at the top (because `components.json` has `font` set to
inter). Remove it every time.

Do not add any other dependency without asking. A dependency needs the user's
confirmation that it is safe and trustworthy. No CDN script, font, or style
link in `index.html` or CSS.

Fonts are local files in `src/assets/fonts`, wired in `src/style.css`.
Archivo and IBM Plex Mono (copied from `../CrystalCode.Website`, licenses
alongside) come first. The Noto Sans files are the fallback, and the owner
wants them kept: `Noto Sans` for Latin gaps, `Noto Sans Mono`, and
`Noto Sans SC`, `TC`, `HK`, `JP` for Han and kana. `html:lang(zh-CN)`,
`html:lang(zh-TW)`, and `html:lang(ja)` reorder the stack so each locale gets its own glyph forms.
Do not delete these files or reintroduce a remote font.

Sakura, Pride, Sky Mirror, and Lavender share Resource Han Rounded, one variable WOFF2 per region under
`src/assets/fonts/resource-han-rounded/`, with its OFL text in
`OFL-Resource-Han-Rounded.txt`. Its faces are declared in `src/style.css` and
stacked only when the rounded face is selected.

## Verification

```bash
pnpm install --frozen-lockfile
pnpm build
```

`pnpm build` runs `vue-tsc -b && vite build`. `pnpm dev` starts Vite and does
not exit; start it in the background and stop it when done.

For status-bar changes, verify the default compact layout below 768 px, the
full details with the side panel disabled, and the saved preference after a
reload. Verify that the desktop layout and server-defined fields are unchanged.

For message quick navigation changes, verify the following against a real session.

- Hover for 180 ms and focus ticks with the keyboard. Check the single-message,
  plain-text preview stays within three lines, closes on Escape or leaving the
  interaction, and leaves no persistent text. Exercise arrows, Home, End, and Enter.
  Check target highlighting fades in and out, leaves room around the message,
  and preserves its dimensions, including with reduced motion enabled.
- Check the default enabled/right position, both Left and Right settings in the
  separate browser group under Conversation, and the current dot while scrolling.
  Exercise Compact, Standard and Comfortable spacing, reload each choice, and
  verify the current tick remains visible after changing density.
- Check the transcript scrollbar stays at the message area's outer right edge in
  both positions, with no overlap between the rail, scrollbar, and full-width text.
- Turn navigation off and reload. Check its space is removed and the prior layout
  returns. Reload each saved side setting and inspect storage to confirm only
  on/off, side and density values are saved for this feature, with no message content.
- During streaming, jump to a historical message within the near-bottom threshold.
  Confirm new output leaves the reading position in place until following resumes.
- On touch and narrow screens, open the message list in the bottom Sheet. Selecting
  a message closes the Sheet and focuses the target in the transcript. Dismissing
  without selecting returns focus to the navigation button.
- Resize the viewport and transcript content. Check the current marker continues
  tracking the visible message.
- Replay or resume a conversation and clear it. Check targets refresh correctly
  and an empty transcript has no rail.
- With more than 100 messages, scroll an overflowing rail and reach the first and
  last messages by pointer and keyboard.

## Release

CI lives in `.github/workflows`, copied in shape from `../CrystalCode`.

- `test.yml` runs on a push to the `test` branch: `pnpm install
  --frozen-lockfile` and `pnpm build`.
- `release.yml` runs on a push to `release`, a published release, or a manual
  run with a tag. It builds and archives the contents of `dist/` as
  `CrystalCode-Web.zip`, with `index.html` at the archive root and no outer
  folder. A release and a manual run upload the zip to the release, then
  `checksum.txt` (SHA-256). A push to `release` keeps `dist` as a build
  artifact only.
- The Crystal Code install script downloads `CrystalCode-Web.zip`. Do not
  rename it or add an outer folder without changing that script.
- Workflow actions are pinned by major version: `actions/checkout`,
  `actions/setup-node`, `actions/upload-artifact`, `pnpm/action-setup`. Node and
  pnpm versions are set in the workflow because `package.json` has no
  `packageManager` field.

There is no unit test, component test, lint, or format command. Test framework
is an Open question: Vitest is a candidate. Do not add one without approval,
and do not claim coverage that does not exist.

Manual check against a real server before handing off a connection or session
change. Start the server with the options in `../CrystalCode/docs/server.md`
and cover the cases that apply:

- loopback, with the generated token and with `--auth none`;
- a LAN IP address with `--listen 0.0.0.0:<port>`;
- the page served from a different origin than the server, with that origin
  in `--allow-origin`, and a missing `--allow-origin` and `--allow-host` to
  confirm the checklist names both flags and the page origin;
- an HTTPS page against a public or local server with TLS;
- an HTTPS page against a plain HTTP LAN or loopback server in Chrome or Edge,
  with the permission granted and denied, and against a plain HTTP public
  server to confirm the advisory;
- a copy of the build served over HTTP on a LAN against a LAN server;
- a dropped and restored connection, and a `resync`;
- the page served by the server itself: `/config` with `authentication` false
  (nothing is asked), and true (only a token is asked), and a static host with
  no `/config` (the address form shows).

Never write a real token, certificate, or key into the repository, a
screenshot, or a commit.

## Open questions

- Test framework and lint tooling.

