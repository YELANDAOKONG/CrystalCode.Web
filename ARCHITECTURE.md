# Architecture

Describes the structure and constraints of Crystal Code Web. Product scope is
in [BUSINESS.md](BUSINESS.md).

## Position

Crystal Code Web is a static single-page application. The primary deployment
is one public HTTPS site (for example `https://example.com`) that any operator
opens and points at their own server, public or on a local network. It also
works when the same build is served from another static host.

It talks to one `crystal server` at a time over HTTP and server-sent events.
There is no server-side code in this repository, no proxy, and no shared
process with the server. Every request goes from the operator's browser
straight to the address the operator entered. An operator may also explicitly
open a server-provided sign-in link in a separate browser tab.

The wire contract belongs to `../CrystalCode` (`docs/server.md`). The client
adapts to the server and never the reverse.

## Dependency direction

```text
components  ->  session  ->  protocol
connection  ->  protocol
components  ->  connection
render, i18n, theme: leaf modules used by components only
```

Rules:

- `protocol` depends on nothing in this repository, does not import Vue, and
  does not read `window.location` or any browser storage.
- `session` may import `protocol` and Vue reactivity. It must not import
  components.
- `connection` may import `protocol`. It is the only module that reads page
  location and browser storage for addresses and tokens.
- Components do not call `fetch` or open streams directly.
- `render` turns untrusted text into safe output and imports nothing from the
  session.

The folder names are a proposal (Open question below). The ownership is
binding.

## Components

| Component | Owns | Does not own |
| :--- | :--- | :--- |
| `protocol` | Request building, response and problem-details parsing, event envelope and SSE parsing, wire types, the headers sent, request ids | Page state, storage, retries that need UI, any rendering |
| `connection` | Address parsing and validation, the mixed-content advisory, credential handling (memory and optional tab storage), connect and disconnect, reconnect and backoff, failure diagnosis | Session content, wire types |
| `session` | The reducer that applies snapshot and events to view state, `lastSeq`, interaction queue, pending requests, per-scope capability flags from `GET /info` | Any decision the server makes (approval, trust, classification, budgets) |
| `render` | Markdown to safe output, code highlighting, link handling, image policy | Fetching remote content |
| `components` | Layout, composer, transcript, cards, dialogs, shadcn-vue UI primitives under `components/ui`, decorative theme effects under `components/ambient` | Network calls, storage |
| `i18n` | Hand-written message tables for `en`, `zh-cn`, `zh-tw`, `ja`, the lookup, and the fallback to English | Server-authored text |
| `theme` | Design tokens, fonts, light, dark, and auto themes, the theme registry, bundled theme artwork and marks, theme preferences (a product theme's few switches live beside the combination themes' larger ones) | Behavior |

Theme-specific modules live in `src/theme/themes/`. Theme artwork lives in
`src/assets/themes/<theme>/`. Bundled fonts live in `src/assets/fonts/`,
including fonts shared by multiple themes.

## Runtime flow

1. The operator enters an address and optionally a token. `connection`
   validates the address, builds the advisory (below), and shows it before
   the request when the browser will likely block it. A path in the address is
   the server's `--api-base`; every route is requested under it, and a 404
   there is reported as a likely prefix mismatch.
   A server that serves this page itself skips this step; see Hosted mode.
2. `GET /health` (no token) confirms a server answers and reads its state.
   The page's `Origin` header applies to this request too.
3. `GET /info` (needs a token unless `--auth none`) returns the scope, build
   identity, and capability lists. The client enables features from these
   lists, not from a build assumption. Steps 2 and 3 are sent together; the
   health result is judged first, so a failure is still reported from it.
4. `GET /snapshot` returns the session state and `lastSeq`. `session` draws
   from it.
5. The event stream starts with `after=lastSeq`. Each event updates view
   state through the reducer. Unknown event types and fields are ignored.
6. Operator input goes out as a request carrying `X-Crystal-Client` and, for
   state changes, a `clientRequestId`. The result arrives as events, not as
   the response body. An approval denial includes `reason` only when the
   operator provided nonblank text. The draft belongs to the current dialog
   and is not stored by the client.
7. On a dropped stream, `connection` reconnects with `Last-Event-ID`. A
   `resync` event or an expired cursor means: fetch a new snapshot and
   restart from its `lastSeq`.
8. On `conversation.cleared` or `conversation.replayed`, `session` redraws
   from the snapshot. `/clear`, `/resume`, and `/fork` publish `chrome.changed`
   first, with the new session id and topic. `/clear` (`/new`) and `/fork`
   send an empty topic. The page applies that chrome as the event arrives.
   A snapshot is loaded only when its `lastSeq` covers the events already
   applied, so an earlier snapshot leaves the current topic in place and is
   retried until a current snapshot can be applied.

A child's events arrive with `source` and are never applied to the parent
conversation. `session` folds them into a per-child trace with the same round
assembler the parent uses. A snapshot discards traces, because events may have
been missed, and the next event of a running child starts an incomplete one.
The sheet shows `GET /children/{id}` first, then the trace, and drops the trace
once the child stops and the saved archive has been read again.

The read-only child sheet switches between a side panel and a full-page view in place.
Appearance stores a child-specific layout preference with three choices. Inline
keeps the task card after the transcript and details and notes in the header,
with no sidebar button. Combined, the default, puts tasks, details and notes in
one sidebar. Tabs places tasks in Activity and details and notes in Session.
Sidebar tasks render as plain rows. The desktop sidebar uses the main sidebar's
320 px width and `bg-card` surface, and remembers its own open state. Below
768 px it opens in a bottom sheet with independent transient visibility.
The full-page shell is transparent over the existing theme scene. Its transcript
owns the translucent page fill, and its sidebar uses one surface layer so it
matches the main sidebar's opacity. The parent session and mobile panel stay
mounted but hidden.
Both transcripts share step grouping and automatic folding through `useTranscriptSteps`.
The child sheet exposes its full child session id in its details. The session
status bar spans the page below both the conversation and the side panel, with
the current session id aligned to the right. Both ids are selectable text and
wrap on narrow screens in the full layout. The browser-only compact status-bar
preference applies to the built-in footer below the existing 768 px layout
breakpoint. Its details popover reads the same session model and does not depend
on the side panel or its field configuration. The compact preference defaults on.
The connection and session layouts fit the viewport. Overflow on the
connection page scrolls inside that view, so entering the session keeps the
viewport width and the fixed theme background steady. Idle theme particles
stay mounted while the first session snapshot loads.
Appearance selects Bay Line, Coast, The Fish Who Wanted to Be an Eagle
and Sky Mirror through the same priority rules as still artwork.
Only while selected and visible as the background, App mounts ThemeScene
behind the interface. Its canvas caches static scenery and respects the shared
background blur, page visibility and reduced motion preferences.
Sky Mirror lazily loads the bundled Three.js renderer for WebGL 2. Both rendering paths use the same seeded cloud cells.
The sky pass samples a generated 3D noise field for cloud density and shadows.
Both paths derive the sun or moon position and twilight from the scene clock.
Cycle elapsed seconds are measured separately from the wind and ripple clock.
The WebGL sky target stores open sky in alpha. During a cycle the sun or moon,
halo, reflections and preview update on each scene frame (up to 60 fps),
while cloud lighting has its own cadence. Smooth mode predicts one volume
sample 160 ms ahead and blends color and visibility at scene frame rate.
Power saver holds one sample and Every frame bypasses the interval.
Classic WebGL cloud motion also uses up to 60 scene frames per second
outside cycles, with a 30 fps preview cap. Smooth mode aligns moving
cloud samples by wind displacement above the island silhouettes.
Canvas 2D blends successive cloud layers in smooth mode.
A second pass at sky resolution
samples that mask toward the light for shafts and flare, then compresses
highlights. Water uses the same mask for cloud shadows and light visibility
and samples the lit sky through local wave distortions. Canvas 2D approximates
the clock, disc, halo, cloud shading, rain illumination and reflected glints.
Shafts, projected shadows, rim light, lens flare and highlight compression
require WebGL 2.
The optional 3D view replaces the classic water pass and disables the sky
shader's island silhouettes. A perspective camera views displaced sea and
terrain grids. A mirrored camera renders the sky and terrain into a cached
reflection target when lighting changes. The scene owns these resources
only while the 3D setting is active. Both views share the sky, rain overlay,
scene clock and preview. Canvas fallback always uses the classic view.
ThemeScene keeps wind time independent of the day cycle and preserves
displacement across wind changes. Predicted and live frames use the same
analytic integral of seeded gusts. Both renderers sample the same stream
of cloud banks. Adjacent generations coexist beyond the viewport so a
bank is replaced only after its trailing edge exits. The distant rain shaft
follows the main bank. The sky noise moves with the banks while the terrain
seed stays fixed. Cloud rendering cadence is independent of both the day cycle and cloud evolution.
Rain extends the seeded cloud cells without reseeding the underlying sky.
Both renderers share a transparent rain canvas driven by the scene clock.
Each streak and its impact ring use the same position and time. The settings
preview composites both layers before the page blur. When
WebGL 2 is unavailable or lost, a fresh Canvas 2D surface uses procedural
clouds and reflected strips. The theme module owns the page seed and saved
controls, so resizing the renderer does not select a new sky. The transcript and side
panel scroll independently. Each todo row contains its absolutely positioned
screen-reader label so it cannot extend the document's scroll range.
The desktop side panel's open state is a browser preference. The mobile sheet
has separate transient state, so opening or dismissing it does not change the
desktop preference. The mobile sheet's header handle switches between its
usual height and full viewport height by swipe or press; the scrollable content
keeps its own touch behavior. Closing resets the height. Both layouts share the selected tab and the Appearance
preference for session status. PanelContent keeps tabs above the scrolling
content. Session status reads the existing model without polling.
SessionStatus uses the snapshot's optional `sessionStats` and replaces it
from parent `session.stats.changed` events for that session. The existing
snapshot supplies the same statistics and cursor as `GET /session/stats`,
so the panel needs no additional fetch. A session change, clear or replay
discards old statistics. The server supplies context estimates, cache rates,
performance, tool outcomes and compaction metrics. Older servers fall back
to usage, context and cache events. The footer keeps its existing inputs.
The estimator row reads only the effective selection from optional snapshot
and `chrome.changed` fields. SessionStatus displays the difference between the
server's threshold and reported or estimated context use. The session reducer
keeps finite parent `turn.budget` counts until the turn settles and the latest
parent `attachments.uploads` count until the next `round.started`. These two
live metrics are absent from snapshots, so a fresh snapshot clears both until
the next report. The browser does not set or enforce budgets or thresholds.
`composables/session-layout` owns preset and field definitions. It stores
only known layout keys, order and folding preferences in browser storage.
AppearanceSettings places SessionPanelSettings directly below the session
visibility switch. It expands inline and shares definitions on desktop and mobile,
with arrow buttons alongside desktop drag handles for group ordering.
The snapshot and parent `cache-usage.changed` events replace `cacheUsage`
including null. The server supplies the read rate and miss count.
The snapshot restores `turnElapsedMilliseconds` and `turnToolCalls`.
A local monotonic clock advances the visible timer and parent `tools.results`
batches advance the count. A new turn resets both. The server provides
the final duration in `turn.finished` and `lastTurn.elapsedMilliseconds`.
Clearing or replaying the conversation resets turn and cache details.
`SessionView` owns transient interaction visibility. A new first pending
interaction opens its dialog; hiding it preserves the server request and returns
focus to the persistent request banner. Reopening never sends an answer.
The hide button sits at the left of the dialog's action row, opposite the
response buttons. The row wraps only when the available width requires it.
Settings do not infer save success from `pendingActions`, which includes reads
and failed requests. Active and deferred values come from server state, while
request failures use the existing error notices.

The conversation width is another browser preference. It controls the width
of the transcript, progress row, and composer together, within the space left
by the side panel. The default keeps their centered maximum width.

Main-transcript quick navigation uses `composables/message-navigation.ts` for
the enabled, side and density preferences through the existing preference APIs.
`composables/transcript-navigation.ts` owns transient DOM state, message targets,
and current-message tracking as scrolling, resizing, streaming, or replay changes
the transcript. `components/session/MessageNavigation.vue` owns the rail, delayed
plain-text preview, keyboard interaction, and touch or narrow-screen bottom Sheet.
`Transcript` supplies message elements and reserves space only while navigation
is enabled and messages exist. Content padding reserves the desktop rail's gutter
without moving the transcript scrollbar or the centered column. The touch button
has a separate toolbar row above the scroller. Historical jumps pause `stick-to-bottom` following,
including when the target is within its usual near-bottom threshold. Only the
on/off, side and density values are persisted. Message content, previews, DOM references,
and the current marker stay in memory.

The transcript uses the conversation position at `turn.started` to limit
automatic expansion to the active reply when folding after a reply. The
browser can opt in to considering earlier steps for automatic expansion
while a reply is active. A snapshot uses the most recent user message as the
boundary. Manual disclosure state belongs to the individual transcript blocks.

`MessageBlock` caps the preview for text-only user messages. Expansion is
local to the message. The line limit is a browser preference owned by
`display-style` and shared by the conversation and child transcript.
`OrderedContent` renders text and attachment runs in the order received.
Copy uses the plain text projection.

While the server state is not `ready`, requests that need the session return
503. The client shows the state and an `awaiting_operator` interaction if one
is pending, and waits.

## Event transport

Open question, with a recommended default.

- Native `EventSource` cannot set headers and cannot take fetch options such
  as `targetAddressSpace` (see below). The server offers `POST /auth/ticket`:
  a single-use ticket valid for 30 seconds, accepted only by
  `GET /events?ticket=`. A reconnect by `EventSource` reuses the old URL and
  its spent ticket, so the page would have to replace the connection on every
  drop.
- A `fetch` stream with `Authorization`, `X-Crystal-Client`, and
  `Last-Event-ID` headers avoids tickets, keeps the token out of every URL,
  and can carry `targetAddressSpace`. The client then parses the SSE frames
  itself.

Recommended: `fetch` streaming through `protocol`. The ticket path with
`EventSource` cannot reach an HTTP server on a private network from the public
HTTPS page, so it is not a fallback for that case. Do not implement until the
owner confirms.

## Mixed content and local network access

The hosted page is HTTPS, so it is a secure context. The operator may type any
target: a public server with TLS, a public server without TLS, a LAN address,
or localhost. The browser decides what is allowed from the page's scheme and
the target's address space. The client cannot observe a block directly: a
blocked request looks like any other network failure. So `connection` computes
an advisory from the page and the target before connecting, and uses it to
explain a later failure.

Address spaces (MDN "Local network access"): loopback (`localhost`,
`127.0.0.0/8`, `::1`), local (private IP literals such as `192.168.0.1`, and
`.local` names), and public. `connection` classifies a typed host from its
text only. A hostname such as `nas.home.lan`, or a public name that resolves to
a private address, looks public to the client and may be local to the browser.

Result for an HTTPS page, as documented for Chrome and Edge:

| Target | Browser behavior | Client behavior |
| :--- | :--- | :--- |
| `https://` public | Allowed if the certificate is trusted. | Connect. |
| `https://` local or loopback | Allowed if the certificate is trusted. Chrome 142+ and Edge 143+ ask the operator for the Local Network Access permission. | Connect. Say a permission prompt is expected. |
| `http://` public | Blocked as mixed content. No permission relaxes it. | Warn before connecting. The only way out is TLS on the server. |
| `http://` private IP literal or `.local` | Blocked as mixed content until the operator grants Local Network Access in Chrome or Edge, which then relaxes the check. | Warn. Allow the attempt. List the options. |
| `http://localhost` or another loopback address | Chrome and Edge gate it behind the loopback permission and relax mixed content once granted. | Allow the attempt. Explain the prompt. |
| `http://` hostname that resolves to a private or loopback address | Treated as public unless the request declares `targetAddressSpace`. | Offer an operator choice "this server is on my local network" or "on this computer" that sets `targetAddressSpace` to `local` or `loopback`. |

Firefox and Safari: behavior for these cases is not verified. Until it is,
treat every `http://` target from the HTTPS page as blocked there and show the
warning. The advisory text must say "may be blocked", not "is blocked".

Permission state: `navigator.permissions.query` with `local-network` or
`loopback-network` (MDN names; Edge's guide uses `local-network-access`) can
tell the client whether the operator already granted it. Unsupported or
unknown states are not an error. Which name each browser accepts is an Open
question.

Options the client lists for an `http://` target, and nothing beyond them:

1. Start the server with TLS (`--tls-cert` and `--tls-key`) behind a
   certificate the browser trusts, and connect by `https://`. The private key
   password comes from `CRYSTAL_SERVER_TLS_PASSWORD`, never a flag.
2. Chrome or Edge, local or loopback target: allow the Local Network Access
   permission for this site when prompted.
3. Open a copy of this client served over `http://` on the same network. The
   build needs no rewrite rules, so any static file server works.
   Whether a LAN-hosted HTTP page reaches a LAN HTTP server without a prompt
   is by the same specification (local to local is not gated); not verified.

A self-signed server certificate fails until the browser trusts it. The client
tells the operator to open the server's address once in the browser and accept
the certificate, then retry. Whether that exception applies to cross-origin
`fetch` in each browser is not verified.

Sources checked on 2026-10-26: MDN "Local network access", Microsoft Edge
"Adapting your website for new Local Network Access restrictions" (updated
2026-03-09), and the Chrome 142 release notes.

## Hosted-page trust

The hosted page runs code that holds the operator's token and can send input
to a session that executes tools on the operator's machine. A compromised
hosted page is therefore remote access to every server whose operator opens it.
The deployment must not weaken this:

- No third-party script, style, font, or frame on the page. All assets are
  built into the deployment.
- The page is served with a Content Security Policy header: `default-src 'self'`,
  `script-src 'self'` with no `unsafe-inline` or `unsafe-eval`, `object-src 'none'`,
  `base-uri 'none'`, `frame-ancestors 'none'`. `connect-src` cannot be
  narrowed because the target is operator-chosen, so it allows `https:` and
  `http:`. Whether the hosting platform allows setting headers is an Open
  question; a `<meta>` CSP cannot set `frame-ancestors`.
- The `img-src` directive allows `'self'`, `data:` for embedded SVG artwork
  and tab icons, `blob:` for attachment previews, and HTTP(S) for background URLs
  entered by the operator. Use `media-src 'self' blob:` for audio and video.
  PDF opens through an explicit browser viewer link to a local blob. The
  background picker recognizes .svg file names
  when the platform reports a generic file type. It normalizes the type to
  `image/svg+xml` and checks that the browser can decode the file before saving.
  The editor preview and page background use image URLs, so uploaded SVGs
  stay in the browser's image processing mode.
- Dependencies are pinned and audited (see STANDARDS.md).
- The client sends the token only to the address the operator entered and
  confirmed. A link, a query parameter, or a fragment never pre-fills and
  connects. Otherwise a crafted link could send a token to an attacker's
  server.
- A login interaction may expose a server-provided HTTP(S) sign-in link only
  for an explicit admin click, in a separate tab without a referrer or opener.
  The callback address contains a one-time code and stays in the dialog until
  submitted to the selected server or dismissed; it is not stored or logged.
- Because any operator-chosen server can return arbitrary content, every
  server-supplied string is untrusted (see Invariants).

## Installed web app

The page links to the same-origin `manifest.json` and an Apple touch icon.
The manifest launches the site root in a standalone window. The 192 px and
512 px manifest icons and the 180 px Apple touch icon are fixed PNG exports of
`public/favicon.svg`. Theme changes update the browser tab icon through
`theme/favicon.ts`. The installed app starts through the ordinary page entry
point and uses the same connection flow.

The production build generates a versioned service worker from the build
output and the fixed public assets. Standalone launches register it after
page load. The worker downloads its list sequentially and activates after the
full version is cached. A completed update waits for the old clients to close
before replacing the previous cache. Browser tabs on the same origin can
share an existing registration.

The build hashes the files to name the cache. The worker embeds the built
entry HTML and retains the site's response security headers so edge-injected
markup stays out of the offline page. It accepts CDN transformations without
comparing response bytes to build hashes. It checks HTTP status, rejects HTML
asset responses, checks script and stylesheet MIME types, and retries a failed
download once with a version query. These checks cannot detect a stale or
modified file with a valid type. The host and CDN are trusted to serve code
and the worker. Disable third-party script injection at the host.

The worker serves the cached entry page and exact same-origin asset URLs
from the build list. API requests, `/config`, event streams, and external
resources use the page's normal network path. The installed frontend can
start when the public host is unavailable and still connect to a reachable
LAN server through the existing browser permission and connection flow.

## Hosted mode

A Crystal Code server may serve this page itself. The page then asks its own
origin for `GET /config` once at start:

```json
{ "product": "crystal-code", "apiBase": "/api", "authentication": true }
```

- `connection/deployment.ts` accepts the answer only when `product` is
  `crystal-code` and `apiBase` is a plain path (the same rules as an address
  path). Anything else, including a 404, a page returned by a static host, or
  a request error, means the page is not hosted and the operator types the
  address as before.
- The answer holds no token and no host. The address is always the page's own
  origin plus `apiBase`, so it cannot point the page elsewhere.
- The address form, saved list, and address-space choice are not shown. With
  `authentication: false` the page connects at once and never asks for a token.
  With `true` it asks for a token only, or connects at once when this tab kept
  one. `authentication` only decides which fields show: a 401 from a server that
  said `false` still shows the token field.
- A failure in hosted mode gets its own text, with no address checklist: the
  address, scheme, certificate, and origin list cannot be the cause on one
  origin. A network failure says the server may have stopped, and the button
  becomes "Try again". A rejected token is dropped from tab storage so a
  reload does not send it again, and the token field takes focus.
- Requirement for the server: `GET /config` is same-origin, needs no token, sits
  outside `--api-base`, and is not cached. Recorded for the owner of
  `../CrystalCode`.

## Server facts the client depends on

Verified in `../CrystalCode/CrystalCode.Server/Security/AccessGuard.cs` and
`docs/server.md`. Each is a requirement on how the operator starts the server.
The client reports the matching failure; it cannot fix any of them.

- CORS is off unless `--allow-origin` lists the page's origin. A request with
  an unlisted `Origin` gets 403, even with `--auth none`. This applies to
  `GET /health` as well. An operator using the hosted page must start the
  server with `--allow-origin https://example.com` (the hosting origin). This
  is a setup step every operator performs.
- A page whose origin is listed gets CORS headers on every response, including
  401, 421, and 429 (`AccessGuard.InvokeAsync`). So for a listed origin, 421
  (Host not allowed), 401, 403 scope, 429, and 503 are all readable statuses.
  A page whose origin is not listed gets no CORS header on its 403, so the
  browser hides that response. The client then sees a network failure that it
  cannot tell apart from a wrong address, a down server, a certificate error,
  or a mixed-content block. For a failed first request the client shows one
  combined checklist, including the exact `--allow-origin` flag with the
  page's `window.location.origin`, and does not claim one cause. A readable
  421 is reported on its own: the server needs that address in `--allow-host`.
- The `Host` header must name `localhost`, an IP literal, or an `--allow-host`
  value (`AccessGuard.cs`). Otherwise 421. A server reached by a DNS name,
  including through a reverse proxy that preserves Host, needs that name in
  `--allow-host`. A LAN IP literal does not.
- Preflight allows only these request headers: `Authorization`,
  `Content-Type`, `X-Crystal-Client`, `Last-Event-ID`. Allowed methods: GET,
  POST, PUT, DELETE, OPTIONS. The client sends no other custom header.
- Scripts can read `Retry-After`, `Content-Disposition`, and
  `WWW-Authenticate` on responses to a listed origin. The client uses
  `Retry-After` after a 429 and `Content-Disposition` to name a download.
  Other headers are readable only if the operator adds them with
  `--expose-header`; the client does not depend on any.
- Twenty failed authentications from one address in a minute return 429 for
  the rest of that minute.
- JSON bodies are limited to 1 MiB. Image upload is limited to 20 MiB.
- A non-loopback listener without TLS is allowed by the server with a
  warning; tokens and session content then travel in clear text. The client
  shows a persistent notice when it connects to such a server.
- `--allow-private-network` (or `server.allowPrivateNetwork` in `config.json`)
  makes the server answer a Private Network Access preflight with
  `Access-Control-Allow-Private-Network: true`. It is off by default. Current
  Chrome asks the operator instead of sending this preflight, so the client
  does not tell operators to turn it on for Chrome 142+ or Edge 143+. It may
  matter for older browsers; not verified.
- `--allow-origin` and `--allow-host` also live in `config.json` under
  `server` (`allowOrigins`, `allowHosts`). The client may show either form.
- Service tier and speed list `unset` first, and `/tier unset` or
  `PUT /options/{id}` with `unset` clears the slot. `unset` is reserved and is
  never a catalog token. A value with no command (an unconfigured model, or a
  stored model that left the catalog) appears only while current and is never
  offered as a change.
- Progress. `activity.changed` reports loading, compaction, topic naming,
  provider uploads, model waiting, pursue, and idle activities. `loading.progressed` names the
  tool set, plugin, or MCP server being loaded; the snapshot can also restore the current item. The
  progress row reads everything else from events the way the terminal does
  (`SessionRenderer`, `ProgressText`): `stream.reasoning` is Thinking,
  `stream.text` is Writing, `stream.tool-call` is Calling, `tools.called` and
  `approval.passed` are Running with the terminal's wording per tool,
  `tools.results` returns to Waiting, `retry.scheduled` counts down and puts
  that event's `message` on the row and on the live round, and
  `approval.reviewing` is Reviewing. A pending approval or question wins. The
  session sidebar uses the same step and pending interactions to show short
  English activity labels in Title Case, including Idle when inactive. The progress
  row is one line and does not grow the column; a long reason stays in full
  on the live round. The session keeps the step start across remounts.
  A fresh snapshot restores the phase and elapsed milliseconds from
  `progress`, including retry deadlines. Pending approvals and questions
  use their own age. Older servers only provide activity and live output,
  so a same-session resync retains the start of an unchanged inferred step.
  `SessionModel.step`
  holds the step; `session/progress.ts` turns it into text. `checking_objective`
  and `waiting_for_task` are activity steps too, and the next `idle` ends them.
  A snapshot's `live` has the retry count and no message, so a refresh during
  the wait keeps the count and drops the reason.
- Compaction summaries are in the snapshot. Every summary is a `system`
  message in `conversation` (heading `## Earlier context`), whatever the
  summary display setting says, so a refresh keeps it. The live
  `compaction.finished` event carries `summary` and `shown`; the client draws
  the summary from the `note` the server still sends when the setting shows it.
- An `error` with `turnFailure: true` appends a `turn_failure` item to the
  conversation. The snapshot and archive replay supply the same item, so
  refreshing or resuming shows the error in place without adding a second
  copy. When present, its structured `failure` details show the summary, HTTP
  status, provider code, and provider message; older servers fall back to
  `text`. Ordinary errors and notes use the live notice list.
- Follow-up queue. `POST /input` returns when the prompt has been accepted, not
  when the turn ends. Another `POST /input` while a turn or compaction is
  running is queued. Empty text releases the oldest follow-up. The snapshot and
  `queue.changed` list every waiting item, oldest first. Deferred `/clear`,
  `/resume`, and `/fork` stay at the front of that list. `prompt-history.loaded`
  is sent once, at session start, so prompts submitted later are remembered
  only in the page. `POST /queue/retract` returns the newest follow-up with its
  ordered content parts. It does not interrupt, and a deferred
  `/clear`, `/resume`, or `/fork` stays queued. `queue.changed` then goes to
  every client. Ctrl+C in an empty composer calls it when `GET /info` lists
  the route, and restores that draft. When the route is absent, that
  key does nothing while the queue is non-empty, because an interrupt sends
  the oldest follow-up. A retract in flight ignores repeated Ctrl+C; with a non-empty
  draft and a remaining queue, Ctrl+C leaves both alone. A retract that returns
  after the operator starts typing is kept as a recoverable draft. Failed
  concurrent submissions are likewise retained individually until restored.
- The composer keeps plain text and attachment positions separately. A
  native text edit adjusts the attachment positions in the draft. Native
  text undo leaves the set of attached files alone. The compact and full
  editors share the same draft. Attachment uploads, draft cleanup, and
  prompt acceptance are serialized while the composer remains editable.
  Ready files are retained in memory while the draft is active, being sent,
  or awaiting recovery. The client can upload them again if an accepted
  prompt releases their drafts on the server.
- Upload and preview use `/resources/{kind}` and `/resources/{kind}/{number}`
  with the same client identity as submission. The server applies its current
  model's size limits and the browser presents the returned error detail.
  Media transfers have a longer request timeout than JSON operations.
  Draft cleanup and mixed
  submissions send `content` arrays. Restored transcript items, tool results,
  recalls, and queue items use the same parts. An image URL from a message
  remains an explicit link. The client revokes blob URLs when previews or
  drafts leave use and invalidates attachment state on
  `attachments.invalidated` or a new session.
- The composer and session settings share the mode choices from the server's
  `/mode` arguments. Work and Plan appear first when offered, in that order.
  Custom modes follow in server order.
- Next-turn settings. A mode, approval, thinking, model, context, tier, or
  speed change made while a turn or compaction runs is recorded and applied on
  the next turn. `POST /input` answers `accepted: false` for a refused input
  and `pending: true` for a recorded one; the chrome's `pending` object lists
  what waits. The settings page keeps showing the active value and adds the
  waiting one as a note. It no longer disables model, context, or thinking
  during a turn. The status bar lists the waiting values.
- `report.models` groups the ordered `models` array by provider, displays literal
  model names and marks the server-reported current selection in the card.
- `report.access` carries ordered `rules` with literal paths and read or write
  modes. Session scope adds the workspace rule and server description.
  Default scope shows only the stored rules or an empty state. A malformed
  report displays an error so missing rules cannot look like an empty list.
- Full `report.status` displays the optional `status.requestUsage` groups
  from the server. It shows HTTP attempts, request and report counts, token
  totals, per-field coverage, and cache writes by lifetime. Explicit zero is
  displayed as zero. Missing token values are unknown. Older servers that
  omit the array keep the existing report layout.
- `report.stats` displays server-supplied token coverage and optional cache
  data. The server supplies the read percentage, per-field coverage, write
  lifetimes, and any request time window. Nullable token counts remain
  unknown; an explicit zero remains zero.
- `report.document` carries a titled document with `paragraph`, `keyValues`,
  `table`, and `list` blocks (for example `/skills` and plugin commands). Every
  cell is drawn as text; an unknown block type falls back to its lines.
- Pursue. The snapshot's `pursue` and each `pursue.changed` carry the
  objective's `id`, `runId`, status, phase, per-run counters, retained
  `checkCount`, `latestCheck`, and next step, or null when there is no objective.
  `pursue.checked` also carries a full retained check. `SidePanel` shows an
  objective summary above the child agents; it opens `PursueSheet` only when
  the detail routes are advertised. `SessionView` owns the detail sheet, outside
  the desktop/mobile side panel, and closes the mobile panel when opening it.
  The footer has no pursue entry. The sheet reads
  `GET /pursue` and pages `GET /pursue/checks?after=...&limit=50`; each check
  can be refreshed through `GET /pursue/checks/{id}`. Evidence content is
  rendered as text, never mapped to parent conversation indexes. Paging uses
  the server offset, deduplicates by check id, and rejects another objective's
  response. Snapshot replacement, objective/session changes, and reconnects
  invalidate the pages. In-flight requests are aborted when the sheet closes
  or its data source changes, and stale results cannot replace new state.
- Dedicated model settings group each advertised enable switch with its model
  picker and server-provided tuning. Switches and pickers use their separate
  `PUT /options/{id}` values. A disabled model remains editable; `unset` is a
  display state, and enabling waits until a model has been selected. Older
  servers can still expose extended approval as a single picker.
- Pursue settings. `PursueSettings` reads `GET /pursue/configuration` without
  requiring an objective. `SideModelSettings` renders `pursue_*` and
  `pursue_compaction_*` options and writes through `PUT /options/{id}`. The
  `session` choice inherits the session model for the checker and session
  compaction settings for its compaction model; runtime resolution stays on
  the server. `PursueLimitSetting` validates integer input and sends each
  explicit Save to `PUT /pursue/limits/{name}` with an integer or null. Names
  are `continuations`, `stalls`, `model-calls`, `tool-calls`, `duration`, and
  `wait`; the last two use seconds, and stalls cannot be unlimited. The
  response replaces the configuration. There is no limit-change event, so
  opening, Refresh, and reconnect read it again; model option changes trigger
  a read too. Reads and writes are cancelled on unmount or source changes.
  Route availability controls visibility; admin scope, connection, and busy
  state control edits. Server validation remains authoritative.
- BashPreview matches pending foreground calls to bash.preview SSE tails.
  Each active call has a 300 ms reveal delay from first observation. New output
  leaves its deadline unchanged. Finished calls cancel pending reveals.
  Browser preferences persist mode and expanded line count. The selected call
  has a fixed header and a separate scrolling area capped at 22dvh.
  CatalogTasks applies bash.task events. Both views subscribe before loading
  GET /bash/previews or GET /tasks on open, reconnect or visibility recovery.
  Changes received during the read take precedence for their IDs.
  TaskLog appends SSE suffixes, reads gaps by offset, drops expired prefixes
  and caps its plain text at 1,048,576 UTF-16 units. Scrolling does not toggle
  automatic following. Live queries suspend on hidden pages and abort when
  leaving the view or disconnecting. They do not count as pending actions.
- AnalyticsWindow queries `GET /stats` separately from `report.stats`. Load one
  activity kind at a time, cancelling on close or query changes. Never combine
  request usage with logical rounds. Only display preferences may persist.
- Structured queries. `components/catalog` holds one tab per route
  (`/sessions`, `/models`, `/agents`, `/skills`, `/mcp`, `/plugins`, `/tasks`
  with `/tasks/{id}/logs`). Each loads on open and on the refresh button, with automatic task updates as above; the
  page keeps no copy and gets no event for them. An action is the same slash
  command the terminal uses, sent through `POST /input`, so the server keeps
  the scope rules (`/resume`, `/model`, `/skills` need admin). `GET /options`
  and `PUT /options/{id}` feed the prompt set and the feature switches on the
  settings page; `options.changed` keeps `SessionModel.options` current.
  A task log is plain text read from `logStartOffset`, in chunks. `GET /mcp`
  lists every configured server with `enabled` and `effective`; a server
  switch sends `/mcp enable|disable <name> <source>`. `GET /sessions` can take
  over a second on a large history and the server answers one such query at a
  time, so a tab that opens while it runs waits behind it.
- `SessionBrowser` presents the catalog and `choose_session` rows. It filters
  the received list locally by category and by title, preview, id or workspace.
  Category switches keep search results mounted and toggle row visibility.
  The list creates one shared move menu on demand, anchored to the invoking
  button, so large lists do not mount a menu for every session.
  `GET /info` supplies `sessionCategories` and advertises
  `PUT /sessions/{id}/category`. Without those capabilities the list remains
  usable. An admin can send an explicit category or null with a request id.
  A successful move updates the dialog and triggers a catalog reload. The
  server supplies the default category and checks locks again at write time.
  Catalog resume uses `POST /input`. A picker answers the pending interaction.
- Server start time. `GET /info` carries `startedUtc`, fixed for the life of
  the process and unchanged by `/clear` and `/resume`. After the stream drops,
  a different value means a new process, so the page loads the snapshot again
  instead of resuming from its old event cursor. A server that does not report
  it falls back to the session id. The settings page shows it with the uptime.
- In-flight feedback. A control that sends a change shows a spinner, ignores
  input until the server answers, and never sends twice (`composables/busy.ts`,
  keyed per control). Ordinary requests time out after 30 seconds and report a
  network failure; the event stream has no limit. `server.pendingActions`
  counts requests in flight for anything that needs a global signal.
- Session topic. `chrome.topic` in `session.started`, `chrome.changed`, and
  the snapshot is the session topic, or empty. `/clear`, `/resume`, and
  `/fork` publish `chrome.changed` before `conversation.cleared` or
  `conversation.replayed`. `/clear` and `/fork` start with an empty topic.
  The header and the browser title both read this field. A later naming run
  sends another `chrome.changed`.
- The chrome's `reviewer` and `extendedApproval` are `null` while off. The
  settings page shows them read-only.
- The toaster (`vue-sonner`) ships its own stylesheet and does not inject it.
  `ui/sonner/Sonner.vue` imports `vue-sonner/style.css`; without it the toasts
  render unpositioned at the bottom of the page.

## Token estimator integration

The protocol client validates structured estimator selections and reads
status, available choices and learning statistics from advertised routes.
The server resolves the active strategy and owns learning state. A PUT saves
the next launch selection. DELETE resets statistics for the active learner,
provider and model across sessions. The settings view refreshes after writes.
The composer discards obsolete preview requests on edits and session or model
changes. Stream progress uses counts from events without issuing preview
requests. Servers without these capabilities need no client-side estimator.

## Invariants

- The client holds no product logic. It does not decide, rank, or rewrite
  approval, trust, risk classification, compaction, or budgets.
- An approval or question answer is one the interaction payload offered. The
  client never invents a choice.
- A long-lived token appears only in the `Authorization` header. Never in a
  URL, a log, an error message, a stored address, or an export.
- Model output, tool output, server notes and errors, and Markdown are
  untrusted. They are never inserted as HTML. Markdown is rendered with raw
  HTML disabled. Remote images in Markdown are not loaded automatically.
- The build contains no server address, no origin, no token, and makes no
  request to any host but the server the operator entered. Fonts and icons are
  bundled.
- The page never connects, and never fills the address or token, from its own
  URL (path, query, or fragment). Only the operator's typed input does, or the
  `/config` answer of a server hosting the page (Hosted mode).
- The page needs no server-side routing or rewrite rules. If routing is
  added, it is hash based.
- The client tolerates unknown event types, fields, operations, and
  interaction kinds. It never throws on them.
- The client does not depend on a server build. Capabilities come from
  `GET /info`.
- State-changing requests carry a `clientRequestId`. A retry of the same
  action reuses the id.

## Enforcement

Nothing enforces the dependency direction or the invariants today. There is
no test framework and no lint rule. See Open questions.

## Open questions

- Event transport: `fetch` stream or ticket plus `EventSource` (above).
  Recommended: `fetch` stream.
- Whether the hosting platform can set response headers, so the Content
  Security Policy above can include `frame-ancestors`.
- The permission name each browser accepts in `navigator.permissions.query`,
  and Firefox and Safari behavior for HTTPS to HTTP targets.
- Whether a self-signed server certificate accepted in a browser tab applies
  to cross-origin `fetch` from the hosted page.
- Folder names for `protocol`, `connection`, `session`, `render`, `i18n`, and
  `theme`. The scaffold has `src/components` and `src/lib` (shadcn aliases in
  `components.json`).
- How to enforce the dependency direction and the parity requirement (every
  `GET /info` capability handled or excluded). Needs a test framework or a
  lint tool, both of which need dependency approval.
- Whether the build uses a relative `base` so it can live under any path.
  The invariant that it needs no rewrite rules stands. Until it does, the
  `CrystalCode-Web.zip` release archive works only at the root of a site.
