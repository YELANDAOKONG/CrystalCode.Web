# Product Definition

Recorded 2026-10-26 from `../CrystalCode` (`docs/server.md`, `BUSINESS.md`,
`ARCHITECTURE.md`, `STANDARDS.md`, `CrystalCode.Server/Security`), the sibling
sites `../CrystalCode.Website` and `../CrystalCode.Website.Documents`, and the
owner's answers. The two sibling sites lag the product; where they disagree
with `../CrystalCode`, the product repository wins.

Status words used in this file: Current, Planned, Deferred, Forbidden, Open
question.

## Mission

Crystal Code Web is a browser front end for `crystal server`, the HTTP surface
of Crystal Code (`../CrystalCode`). It is deployed once as a public HTTPS site,
for example `https://example.com`. An operator starts `crystal server` in a
workspace, opens that site in any browser, types the server's address (public
or local network) and a token if one is needed, and drives the one active
coding session from the browser. The site holds no list of servers and is tied
to no address.

It is a front end. It holds no product logic. Approval, trust, the workspace
fence, compaction, and tool execution stay in the server process. The client
shows what the server reports and sends what the operator chooses.

## Intended users

- Developers who already run Crystal Code in a terminal and want a graphical
  view of the same session, on the same machine, on another machine in the
  local network, or on a server reachable over the internet.
- Operators who start `crystal server` from a wrapper or a remote shell and
  need a client that is not tied to one address.

The client is not written for people without a running `crystal server`. It
does not start, install, or manage one.

## Terminology

| Term | Meaning |
| :--- | :--- |
| Crystal Code | The product (`../CrystalCode`). This is also the name shown in this client's interface, page title, and window chrome. |
| Crystal Code Web | This repository and project, in documents and conversation. Package name stays `crystalcode-web`. Do not show "Crystal Code Web" in the interface. |
| Server | A running `crystal server` process. One server hosts one active session. |
| Client | One browser page of this project, identified to the server by `X-Crystal-Client`. |
| Scope | `observe`, `operate`, or `admin`. Granted to a token by the server. |
| Interaction | A question the server needs an operator to answer: `approval`, `question`, `trust`, `choose_session`, `choose_child`, or `login`. |
| Snapshot | The state returned by `GET /snapshot`. Authoritative for redraw. |

## Current product

Current: a Vue 3 + TypeScript + Vite + Tailwind 4 client with connection,
protocol, session, and interface implementations. There is no test framework.
The planned capabilities below are the acceptance target, not a claim that
every item has been verified against the current server.

## Planned product (first release)

The first release targets the full capability set of the server, not a subset.
The server lists its own capabilities in `GET /info` (`operations`,
`eventTypes`, `interactionKinds`, `slashCommands`). The client covers all of
them or records an exclusion under "Exclusions" below.

Connection:

- Connect to any address the operator types: host and port, with a scheme.
  Public and local network addresses are equal cases. Nothing about a specific
  address is built in.
- When a Crystal Code server serves this page, the page asks its own origin for
  `/config` and connects to that server with no address typed. A server
  without authentication needs nothing typed at all; otherwise only a token is
  asked for. See ARCHITECTURE.md, Hosted mode.- The address may carry the server's `--api-base` as a path, such as
  `https://example.com/api`. The page sends every route under it and rejects a
  path the server would refuse (empty, `.` or `..` segment, or `{ } % * \`).- Send a bearer token when the operator provides one. A server started with
  `--auth none` needs none.
- Remember addresses between visits. Keep the token in memory only unless the
  operator ticks a box to keep it for the current tab (see Data).
- Show the server state (`starting`, `awaiting_operator`, `ready`, `closing`,
  `failed`) and the granted scope.
- Detect connections the browser may block before connecting. The main case
  is the public HTTPS page reaching an `http://` server. Say why, and list the
  legal ways out. Do not work around them. Where a browser asks the operator
  for the Local Network Access permission, explain the prompt. See
  [ARCHITECTURE.md](ARCHITECTURE.md).
- Tell the operator the server must be started with `--allow-origin` naming
  this site's origin, and show the exact flag, since every first connection
  needs it.
- Turn server failures into specific messages: 401 token, 403 scope, 429 rate
  limit, 503 session not ready, 421 host not allowed. Only a rejected Origin
  (403) reaches the page as a network failure; for a failed first request show
  a combined checklist instead of one guessed cause (see
  [ARCHITECTURE.md](ARCHITECTURE.md)).

Session:

- Draw the session from a snapshot, then follow the event stream by sequence
  number. Streamed text, readable reasoning, tool calls and results, retries,
  usage, context estimate, todos, follow-up queue, status fields, and
  activity.
- Reconnect by event sequence number. Redraw on `resync`, `conversation.cleared`,
  and `conversation.replayed`.
- Send prompts, slash commands, and follow-ups through `POST /input`. Several
  follow-ups can wait, and the composer lists each one. Empty text releases
  the oldest follow-up. Up and Down at the edge of the box walk prompt history, including
  prompts sent on this page. Ctrl+C with no selection clears the box when
  idle, takes the newest queued follow-up back into the box when the server
  lists `POST /queue/retract`, recalls the turn's message before the model
  has shown output, and otherwise interrupts. A selection still copies. A
  deferred `/clear`, `/resume`, or `/fork` stays queued. On a server without
  that route, Ctrl+C does nothing while a follow-up is queued. Repeated Ctrl+C
  cannot interrupt and release the remaining queue while a draft is in the
  box. Failed submissions and retracted text that cannot fit in the box stay
  available as separate drafts to restore. Interrupt,
  recall, and switch modes. The composer and session settings list Work and Plan first,
  followed by custom modes.
- Toggle verbose targets and report draft changes, as the terminal does.
- Run every slash command the server lists. Reports (`report.help`,
  `report.models`, `report.access`, `report.status`, `report.stats`, `report.tools`, `report.todos`)
  are shown to the client that asked. Directory access cards show the workspace
  and session rules for `/access`, or stored defaults for `/access default`.
  The full status report shows per-group request
  diagnostics when the server supplies them, including cache usage and
  reporting coverage. The stats report shows historical cache totals, read
  rate, coverage, and the request time window when the server supplies them.
- Settings that the server defers during a turn show the active value and what
  waits. Pursue configuration changes are refused while a turn or compaction runs.
- Show the approval and extended approval reviewers.
- Live Bash above the composer shows foreground output for pending calls when
  the server advertises GET /bash/previews. The Live Bash group in Conversation settings
  offers Off, Compact (last line, default) and Expanded (3, 6, 8, 12 or 16 lines, default 8).
  Live output arrives through the session event stream. A 300 ms display delay
  keeps short commands from briefly shifting the conversation.
  Each preview toggles independently and disappears when the call finishes.
  In the catalog, Tasks updates automatically. Expand a task to follow its
  retained log, pause automatic scrolling, jump to the bottom or copy the log.
  The server does not offer a background stop route.
- A catalog dialog for the structured queries: saved sessions (resume), models
  (switch), Agents, skills (switch, rescan), MCP servers, plugins, and
  background tasks with their logs. A tab shows only when `GET /info` lists its
  route. Prompt set and the feature switches come from `GET /options` and
  change through `PUT /options/{id}`. When offered, the Native tools switch
  controls the current provider for this session and explains that remote
  tools can run without per-call approval.
- The session catalog and resume dialog offer search and category counts.
  With category support they open on Interactive and can show Automation,
  Archived, or All. Current and locked rows have distinct labels. When the
  server is ready administrators can move saved sessions or restore their
  configured default. Locked sessions remain visible without action buttons.
- MCP in the catalog: the master switch, reconnect, and a switch for every
  configured server. A disabled server stays in `GET /mcp`, so it can be turned
  back on. A session server (supplied by a front end), an invalid definition,
  and a replaced one show no switch.
- Resource description models (image, audio, video, document), the topic model and its
  switch, and the session topic, as session options in settings. The default child
  Agent model and its tuning also appear when the server offers them. Dedicated
  model switches sit beside their model pickers; a stored model and its available
  tuning can be edited while disabled. A model must be selected before enabling
  a dedicated model. The topic is
  the title of a saved session in the catalog.
- Show `report.document` results, such as `/skills` and plugin commands.
- Side questions (`/btw`) with cancel and clear.
- Attach images, audio, video, and documents by choosing, pasting, or dropping
  files. The attachment list sits above the editable text and shows upload
  status, retry, and removal. Ctrl+Z and Cmd+Z edit the text only. A selected
  file keeps its insertion position when the message is sent. Sending waits
  for uploads and requires a failed upload to be retried or removed. The
  server decides which attachment sizes it accepts for the active model.
  The progress row shows Uploading while the server prepares provider files,
  including after a reconnect during that activity.
- Open attachment previews from a draft, message, or tool result. Images
  open full-size. Audio and video use the browser's playback controls.
  Plain text opens in the dialog. PDF opens in the browser's viewer.
  Attachments can be downloaded when the browser cannot preview their format.
  The dialog supports keyboard navigation across attachments. History,
  recalls, and queue retractions use the attachment references sent by
  Server and preserve their order among text parts.
- Quick prompts: list, fill into the composer, and send.
- Pursue: the side panel shows an objective summary with status, phase, and
  retained check count above the child agents. The summary is available in the
  mobile side panel too. When the server advertises the detail routes, selecting
  the summary opens a sheet showing the
  objective, phase, reason, next step, identities, and per-run counters. Check
  history loads oldest first in pages of 50, with a Load more action. Each check
  expands to its verdict, reason, next step, waited task ids, usage, and cited
  evidence exactly as returned by the server. The latest check is also available
  while earlier pages remain unread. The progress row shows checking
  the objective or waiting for a task. Reconnect and resync reload history.
- Pursue configuration in session settings, even without an objective: checker
  and checker compaction models with server-provided tuning choices, plus
  continuations, stalls, model calls, tool calls, duration, and task-wait limits.
  Times are in seconds. Each limit has an explicit Save action; all but stalls
  can be unlimited. Admin scope is required to edit, and controls are disabled
  during a turn or compaction. Observe and operate scopes can inspect values.
  Opening settings, reconnecting, model option updates, and Refresh read the
  configuration; limit writes return the current configuration. Failed saves
  preserve the edited input.
- Child Agents: inspect in a side panel or a read-only full-page view with
  the session background, conversation width, model, call counts and token usage.
  Appearance offers three full-page layouts saved in the browser. Inline keeps
  the task card below the conversation and the details and notes in the header.
  Combined shows tasks, details and notes in one collapsible sidebar. Tabs puts
  only tasks in Activity and details and notes in Session. Combined is the
  default. Sidebar tasks use plain rows, and the sidebar shares the main
  session sidebar's transparency. On phones the sidebar opens as a bottom sheet.
  Switching views retains the reading position and manual folds. A running child shows its work as it
  happens: reply text, reasoning, tool calls and results, errors, and what it
  is doing now. The server saves a child's archive only when an invocation
  starts and ends, so the live view is built from the child's events. A page
  that opens mid-run misses the earlier steps and says so; they appear when
  the child finishes.
- Export the conversation as Markdown or JSON through `GET /export`.
- Answer all six interaction kinds. For account login, an admin can open the
  server-provided HTTP(S) link by explicit click, submit the final browser
  address, or cancel. The address contains a one-time code and is not stored
  or logged. An approval shows the call, its
  classification, the primary and extended review verdicts, and only the
  choices the server offers. When rejection is offered, the operator may add
  a reason, including after automated review. The server sends the reason to
  the model. When the summary starts with the server's
  child prefix, the dialog shows the agent, label and full child ID above
  the tool. This formatting has no effect on permissions or answers.
  All interaction dialogs put the local hide action on the left and keep
  server decisions on the right. Approvals share one action row when space
  permits, with the choices stacking below the hide action on phones.
- Admin features when the token has the scope: issue and revoke tokens, and
  stop the server.

Interface:

- English is the source language. `zh-cn`, `zh-tw`, and `ja` are written by hand,
  page by page. Missing translations fall back to English.
- A supporting browser can install Crystal Code as a standalone web app from
  the HTTPS site or a loopback address. Its installed icon always uses the
  default Crystal Code mark. On its first online launch in standalone mode,
  the app prepares all bundled resources in the background and reports when
  it can open without internet access. It can connect to a reachable LAN
  server subject to the usual browser permissions.
- Visual language follows `../CrystalCode.Website`: Archivo and IBM Plex Mono,
  the cool ivory, blue-gray, and ice palette, light, dark, and auto themes,
  the crystal mark. Planned; the current stylesheet is still the starter.
- Rounded corners use continuous curvature (`corner-shape: squircle`) where the
  browser supports it, and circular arcs elsewhere. It is not a setting.
- Appearance settings let the operator pick a background image, including SVG,
  from a local file or an HTTP or HTTPS URL. The operator can use one shared
  image or one each for light and dark, with a blur amount per image. A show switch hides the background without deleting the
  saved images. There is no acrylic switch: while an image is set, the
  panel opacity can range from 0% to 95%, with a separate panel blur slider.
  Without a background, panels are opaque. An image beside opaque panels looks broken, so that
  state does not exist. Popups stay opaque. A background URL is the one place
  the browser contacts a host the operator did not name as a server. Built-in
  palettes: Crystal (default), Ocean, Forest, and Graphite.
- The theme picker is grouped. Color holds Crystal (default), Ocean, Forest, and
  Graphite. Product holds Crystal Intelligence (the Crystal palette under the
  product's name), Frontier Intelligence (warm ivory and clay),
  Open Intelligence (neutral gray and jade), Twin Stars (blue-gray surfaces
  and indigo accents), Deep Sea
  Thought (cool neutral gray surfaces with one electric blue accent), Deep
  Exploration (paper-white surfaces by day and ink-teal black by night, with a
  turquoise accent), Boundless Dark (true black and white with no hue, the
  accent being the ink itself), and Ember Current (cream by day and warm
  near-black by night, with an orange accent). Crystal Intelligence keeps the
  Crystal Code diamond. The other seven themes take visual cues from Claude,
  ChatGPT, Gemini,
  DeepSeek, Perplexity, Grok, and Mistral AI respectively. They use original
  drawings and keep commercial names and logos out of the interface. Color themes set colors
  only. A product theme sets colors by default and may carry a few light
  switches of its own; it stays a product theme and does not become a
  combination theme with artwork, particles, and many settings.
  Frontier Intelligence has one switch, on by default. A clay sunburst with
  alternating rays around an open centre replaces the diamond in the header
  and browser tab. The large connection page diamond stays the same.
  Open Intelligence and Twin Stars follow Frontier Intelligence in the picker.
  Each has only a mark switch, on by default, and keeps the default connection
  heading. Their marks are three interlocking jade loops and a pair of
  blue-to-violet stars respectively.
  Deep Sea Thought has two, both on by default: the connection page heading
  becomes the slogan ("Into the Unknown", "探索未至之境" in Chinese, and a
  hand-written Japanese line) instead of "Connect to a server", and the header and
  browser tab mark becomes a whale drawn only with lines in the accent blue.
  The whale is original line work, not a copy of any product's mark.
  Deep Exploration has the same two, both on by default: the heading becomes
  "Where Knowledge Begins" ("求知自此启程" in Chinese, and a hand-written
  Japanese line), and the mark becomes straight lines in the accent turquoise,
  two folded pages with a rising spine. It is original line
  work in the geometric spirit of the product, not a copy of its mark.
  Boundless Dark has the same two, both on by default: the heading becomes
  "Understand the Universe" ("洞悉宇宙之理" in Chinese, and a hand-written
  Japanese line), and the mark becomes a ring open at the upper right with a
  small moon in the opening and a tapered diagonal sweep, in the theme's plain ink. It is original
  geometry, not a copy of the product's mark.
  Ember Current has the same two, both on by default: the heading becomes
  "Intelligence Without Borders" ("智慧不设疆界" in Chinese, and a
  hand-written Japanese line), and the mark becomes a flame built from square
  pixels in the accent orange that cool toward the tip. It is original pixel
  art, not a copy of the product's mark.
  Sakura, Pride, Sky Mirror, and Lavender can also set a
  font: Resource Han Rounded (SIL OFL 1.1), all five regions (CN, TW, HK, JP,
  KR), each a variable font of weights 200 to 900 with the rounded axis on.
  The browser fetches a region's file only when the rounded face is
  selected and a character needs it. Ink and Lavender
  offer local serif faces. The other themes use the bundled Archivo and Noto
  faces.
  Custom themes may follow.
- Changes to the palette or the effective light/dark mode crossfade on
  browsers that support it. First load and reduced motion apply them directly.
- Combination themes bring more than colors. Sakura is the first: a blossom
  palette for day and night, built-in artwork (an SVG per mode, bundled, never
  fetched), a softer radius and rose-tinted shadows, drifting petals, a petal
  shower when a turn completes, a petal in place of the progress spinner (the operator picks one of four shapes, the turning petal by default), and a
  blossom mark and tab icon. The built-in artwork has its own panel blur
  setting, which defaults to 3 px. Reduced
  motion leaves the petals still and skips the shower. The effects are
  decorative: hidden from assistive technology and paused in a hidden tab.
- Pride is a combination theme based on the transgender flag. Pearl and
  lilac surfaces by day become ink violet at night, with rose accents and
  blue details. The operator picks one of thirteen built-in pictures, each with a light and
  a dark version, bundled and never fetched: Classic (satin folds with small
  bows and hearts), Ribbon (the default, plain ribbons from the corners),
  Dawn (a sunrise over five bands of land in blue, pink, white, pink, and
  blue), Room by the window (curtains, an arched window, a plant, and a cup),
  Garden (flowers along the edges of a hill, with fireflies at night),
  Paper Plane (a flight above the clouds with a trail in the five bands of
  the transgender flag), A Letter to My Future Self (a pink envelope with
  a heart on its wax seal, blank stationery, dried flowers, a blue fountain
  pen, and warm lights at night), Star Wish (a shooting star and a blue,
  pink, and white aurora reflected in a still lake at first light or at night),
  Dream in the Clouds (a crescent moon between four hanging stars above
  five banks of clouds in the flag colors), Under Clear Skies (the
  transgender flag billowing above the clouds in sunlight or moonlight),
  Bay Line (a blue, pink, and white train crossing a waterfront city
  with a steel observation tower, a turning Ferris wheel, tree-lined paths, drifting clouds,
  a ferry and rippling reflections. Daytime swallows and the train cross
  at independent speeds and intervals. Fireflies
  and shooting stars appear at night. The wheel hub and ferry carry
  the narutomaki mark), Coast (a Japanese seaside village, an offshore
  torii, a swaying glass wind chime and waves washing up the beach),
  and The Fish Who Wanted to Be an Eagle (a tribute to Su Yuqing in
  药娘的天空, with Cookie, a diary and a sunset sketch overlooking a
  small-town night market after rain).
  All three animated scenes pause when hidden and show a still frame under
  reduced motion.
  None contains a figure or a before-and-after story. Each keeps the middle
  open for the conversation. The artwork's panel opacity defaults to 62% and
  its panel blur to 2 px, each kept separately from the operator's own
  background. The assets folder retains the glass pair, the original Letter
  and Dream pairs, and the ornate Dream pair. The picker and production
  build omit these archived versions. Drifting glints, hearts, and
  narutomaki can appear together or individually. A completed
  turn sends a brief shower with its own count and speed. The pink brush
  spiral, called narutomaki in the theme controls, draws on the spiral on
  the Progynova packaging. It appears in the header and browser tab and
  is the default progress mark. The other progress styles are a beating
  heart, orbiting hearts, and a breathing narutomaki. The theme shares
  Sakura's rules for particle placement, reduced motion, and custom
  background priority. Pride stores its own choices.
- Ink is a combination theme with a Chinese ink-wash landscape of misty
  mountains, pines, and a river. The embedded SVG switches between warm paper
  and charcoal-gray ink as the color mode changes. The artwork has its own
  opacity and panel blur settings, with a default blur of 1 px. Ink offers an
  optional book-style serif face. Drifting drops, pine needles, and dry brush
  flecks use the same placement, count, speed,
  completion shower, and reduced-motion rules as Pride. The brush-ring mark
  appears in the header and browser tab. The progress indicator offers a turning ring,
  a brush stroke, orbiting drops, and a breathing ring. Ink keeps its own
  settings and uses the same custom-background priority as the other
  combination themes.
- Lavender is a combination theme with lilac paper by day and blue-violet
  surfaces at dusk. The bundled artwork is a lavender field: in daylight, rows
  of lavender under a pale sun, and at dusk, the same field under a crescent
  moon with fireflies. The middle stays calm for the conversation. The artwork
  has its own opacity and panel blur settings, with a default blur of 5 px.
  Lavender defaults to a local book-style serif with standard corners.
  Turning the serif switch off restores the default page font. A second
  switch, off by default, applies the rounded font and corner radius shared
  with Sakura and Pride together. It disables the serif switch until turned
  off, then restores the saved serif preference. Code stays monospaced.
  Drifting buds, small blossoms, and leaves use the same
  placement, count, speed, completion shower, and reduced-motion rules as Ink
  and Pride. The sprig mark appears in the header and browser tab. The progress
  indicator offers a swaying sprig, a breathing sprig, orbiting buds, and a
  twisting bud. Lavender keeps its own settings in the browser and uses the
  same custom-background priority as the other combination themes. Localized
  theme names follow the combination-theme format, with the English name
  followed by the translation in parentheses.
- Sky Mirror is a separate combination theme with ice-blue surfaces by day,
  indigo at night and a cloud over water in the header and browser tab.
  Its summer clouds and low islands reflect in a rippling sea. Animation
  pauses when hidden and respects reduced motion. Each page load picks a new scene
  number by default. Shuffle draws a new scene immediately. Disabling
  randomization saves the current number and allows entry of a number from
  0 to 999999999999. The number controls cloud bank count, spacing, height,
  width and tilt. Zero variation keeps the same layout for every number.
  Changing mode, resizing or switching themes preserves that number.
  Variation, cloud cover, wind speed, ripple strength and distant islands
  have independent browser settings. The theme tab previews the active
  scene. Its own panel opacity and blur default to 58% and 1 px.
  The classic mirror view is the default. An optional 3D ocean and island
  view shares its scene number, weather, clock and lighting. Switching back
  retains camera height, vertical field of view, swell height, turquoise tint
  and island relief. Browsers without WebGL 2 use the classic Canvas view.
  Scene time follows the interface by default (14:00 or 02:00). Alternatives
  are fixed time, random time per reload, local time or a 1–120 minute cycle
  with a chosen start time. Sunrise and sunset are stylized at 06:00 and
  18:00. The clock does not change interface colors. Cloud rendering is always configurable
  and defaults to smooth interpolation. Power saver holds each sample
  for about 160 ms and Every frame recalculates clouds on every draw. Browser controls cover
  the shared solar and lunar arc, sun, moon and star brightness, halo, haze,
  cloud scattering, rim light, shafts, cloud shadows on water, glitter,
  rain illumination, lens flare and highlight compression. Lens flare defaults off.
  Evolving clouds and variable wind are independent and off by default.
  Evolving banks enter from upwind, cross the view and leave before they
  are replaced. Seeded fair-weather intervals can have only scattered puffs,
  thin ribbons or small patches. Rain keeps the main storm bank. Variable
  wind eases around the selected speed and also affects rain and swell.
  Zero wind pauses cloud motion. Disabling evolving clouds
  restores the original layout without changing the scene number.
  Optional rain develops the main bank into an anvil-topped cumulonimbus
  even at low cloud cover. Wind steers the drops. Rain intensity controls
  streak density, distant mist and water disturbance. Rain defaults off,
  stores its intensity independently and leaves the scene number unchanged.
  Larger corners are fixed as in Sakura and Pride. The local rounded font
  defaults on and can be switched off.
  The progress row defaults to a drifting cloud. Alternatives are expanding
  ripples, orbiting stars, a breathing cloud and the standard spinner.
  Drifting stars and droplets and the turn-completion shower are opt-in.
  They share a shape choice and have separate counts and speeds. Placement
  and reduced motion follow the other combination themes.
- For combination themes, the built-in artwork takes priority over an operator
  background by default. Turning off the priority switch gives the operator's
  image priority. Particles never intercept clicks. Placement choices are in
  front of everything, behind the panels, in front on idle screens (connect
  page and empty session), or both behind the panels and in front on idle
  screens. The default is in front of everything.
- A theme with choices of its own, including Deep Sea Thought, gets a Theme tab in Settings. The tab exists
  only while such a theme is selected. Its choices are browser-only and are
  kept when the operator switches away and back.
- Settings have four tabs, and a fifth Theme tab while the chosen theme has
  choices. Session and Server settings change the server, Conversation
  holds the server's verbose switches and the browser's layout choices, and Appearance
  holds language, theme, width, and title choices. Each group says whether it applies
  on the server or only in this browser.
- Message quick navigation applies to the main transcript only. A separate browser
  group in Settings > Conversation offers an on/off switch, Left or Right
  position, and Compact, Standard or Comfortable density. It starts enabled on
  the right with Standard density. Desktop tick spacing is 16, 24 or 32 px;
  touch-list targets keep their larger size. Desktop shows a thin rail with long
  user ticks, short assistant ticks, and a dot for the current message. Hovering
  for 180 ms previews one message as plain text in at most three lines. Preview
  text appears only while interacting. Clicking jumps to the message and briefly
  highlights it with a 200 ms fade and inset space around its content, without
  changing message layout. Historical jumps pause bottom following. Arrow keys, Home, End, Enter, and
  Escape support keyboard navigation. On touch or narrow screens, a Message
  navigation button opens a bottom Sheet listing messages. The current marker
  tracks scrolling and resizing, and an overflowing rail scrolls. Empty
  conversations have no rail. Turning navigation off removes its reserved space
  and restores the previous layout. Only the on/off and side preferences are
  saved in the browser.
- Pending interactions can be hidden locally and reopened from a persistent
  request banner. Hiding does not answer or cancel the server's request, and
  remains available to clients without permission to answer. The `/resume`
  picker grows with the session list up to the Settings dialog's desktop
  height limit and leaves a margin around the viewport. The list scrolls above
  a shared footer for declining the selection and hiding the dialog.
- Settings show server-confirmed active and pending values. A global request
  counter is not a save-success signal; failures use the existing error notice.
- Responsive on desktop, tablet, and phone. On phones, the composer keeps the
  current mode visible and wraps its controls. The header groups analytics, catalog,
  export, language, and color mode under More actions, with icons for both
  preference entries. Color mode offers System, Light, and Dark and keeps the
  selected palette. The standalone language and color mode menus leave the
  page scrollbar in place.
- Appearance enables the compact mobile status bar by default. On narrow screens,
  approval, context use, the queue, and pending settings stay visible; the
  details button opens the other fields and the full selectable session ID.
  Turning the preference off restores the full bar. Desktop and server-defined
  status lines are unchanged.
- Both composer sizes explain near-limit and oversized messages. Command
  suggestions associate the selected option with the focused input and support
  keyboard, mouse, and touch selection.
- The side panel defaults to Session and remembers the selected tab. Activity
  keeps tasks, Pursue, child sessions and side questions together. Session
  shows settings, context, session and request tokens, reported cache totals,
  activity, last turn, workspace and session ID. Restore the active turn's
  elapsed time and completed tool count on reconnect. Show the previous
  turn's final duration separately. Hide unavailable details.
  Settings > Appearance > Customize panel offers Default, Standard, Minimal, Full and
  Custom. Default keeps the existing fields and context progress bar. Standard
  adds remaining tokens, cache miss rate, output speed, tool success rate and
  compaction count. Full includes performance, session totals, tool outcomes
  and compaction history. Full and Custom also offer the currently effective
  token estimator, the automatic compaction threshold and remaining tokens
  before it, finite model and tool call budgets for the active turn, and remote
  attachment upload reuse for the last reported main model attempt. Upload reuse is
  separate from prompt cache and excludes inline attachments.
  Compare session and last request tokens and cache
  when reported. Missing measurements stay distinct from reported zero.
  Choose groups and fields, reorder groups and optionally fold them. Folding
  starts off. The last Custom selection survives switching presets. Reset
  restores the default panel, including group order and folding, without
  changing panel visibility, the selected tab or the bottom status bar.
  The built-in context and token readout opens Session. Turning off session
  status in Appearance restores the original panel without tabs or shortcut.
- Remember whether the desktop side panel is open as a browser preference.
  The mobile side panel opens separately and is not restored on refresh.
- Appearance settings can expand the conversation, progress row, and composer
  to the available width. The default is a centered, limited-width layout; the
  preference is stored in the browser.
- Child session and pursue panels use the same conversation components as the
  main view: no role label, folded tool calls, folded thinking, and copy on
  every message. Their identifiers and model details are folded under a
  Details or Identifiers row.
- The default conversation is compact: messages carry no role label, consecutive
  tool calls fold into one line, a single call is a group of one, and while a
  reply runs the newest tool call, thinking block, and run of steps stay open
  while earlier ones fold unless the reader opened them. Once the reply is done
  its steps fold automatically and stay folded when another reply starts.
  Conversation settings choose how tool calls appear (one card
  per call; consecutive calls folded with a single call as a card, a quiet line,
  or a group), and for tool calls, thinking blocks, and runs of steps whether
  and when they fold (never, all but the newest, or all after the reply). A run
  is the thinking and tool steps between two messages. An optional setting
  lets the latest automatically folded steps reopen when another reply starts
  and fold again as newer steps replace them. It defaults to off. These
  preferences are stored in the browser. Every message has a copy action.
- Long text-only user messages default to a 16-line preview based on rendered line
  breaks. Each preview can be expanded or collapsed with a keyboard-accessible
  control. Conversation layout settings offer 4, 8, 12, 16, 24, 32, or 64 lines,
  or always showing full text. The browser remembers the choice. Copy
  always returns the full text. Messages with attachments stay expanded so
  the attachment and its surrounding text remain visible.
- Browser tab titles default to the server-provided session topic, falling back
  to the first user message with whitespace collapsed as in the saved-session
  preview, followed by Crystal Code. For browser titles only, control characters,
  bidi formatting controls, zero-width spaces, soft hyphens, and word joiners
  are removed. Script joiners and variation selectors are preserved. The
  displayed session text is capped at 80 grapheme clusters, including an ellipsis
  when truncated. An empty sanitized topic falls back to the first message;
  empty sanitized messages and empty conversations use Crystal Code.
  Titles include attention, reconnecting, or disconnected prefixes when
  applicable. The connection page uses a localized connection title. Interface
  settings can keep the title fixed as Crystal Code instead; this preference
  is stored only in the browser, without storing the topic.
- The page header's first line shows the session topic, or the workspace path
  when the session is unnamed. Appearance settings can show the workspace path
  instead. The choice is stored only in the browser. `/clear`, `/new`, and
  `/fork` arrive with an empty topic, so the header returns to the workspace
  path. The tab title drops the old topic and uses the first message of what
  is on screen, or Crystal Code when the conversation is empty.

Model output is untrusted. It is rendered as Markdown with code highlighting
(markdown-it and shiki, approved by the owner) and never as raw HTML.

- When `GET /stats` is available, open read-only usage analytics from the header
  without changing `/stats`. Filter by scope and rolling days; show UTC activity,
  model usage, tool outcomes and latency. Older history can lack activity rows.

## Token estimates

Operators can explicitly send a text-only draft to the connected server for
an estimate. Typing alone never requests an estimate. The progress display
uses server estimates when enabled. Session settings distinguish the active
estimator from the saved choice for the next server launch. Administrators
can save a choice or confirm a reset of shared learning data while idle.

## Acceptance for the first release

1. The public HTTPS site connects to an `https://` server with a trusted
   certificate, public or local, with and without a token.
2. The public HTTPS site connects to an `http://` loopback server, and to an
   `http://` local network server in Chrome and Edge after the operator grants
   the permission.
3. Against an `http://` public server, or where the browser refuses, the client
   reports the restriction and the options instead of a generic network
   error.
4. A copy of the same build served over `http://` on a local network connects
   to a local network server.
5. Every entry in `operations`, `eventTypes`, `interactionKinds`, and
   `slashCommands` returned by `GET /info` is handled or listed under
   Exclusions. An unknown entry is ignored without breaking the page.
6. After a dropped connection the client resumes with no duplicated and no
   missing events, and redraws after `resync`.
7. A token never appears in a URL, in `localStorage`, in logs, in an error
   message, or in an export.
8. A model reply containing HTML or script text renders as inert text.
9. The build output contains no server address, origin, or token. A link to
   the site never connects or fills a token by itself.

## Exclusions

These are not part of the product:

- Embedding in Crystal Code. The client ships and runs separately and is not
  hosted by `crystal server`.
- A backend, proxy, or relay of our own, including a hosted relay for servers
  behind a firewall or a proxy to get around mixed-content blocking. The
  browser talks to the server directly. Reaching a server from the internet is
  the operator's setup (TLS, port, firewall).
- Several active sessions in one server. The server is one process, one
  session (deferred in `../CrystalCode/TODO.md`). A user who wants more
  connects to more servers.
- Reading the server discovery file (`~/.crystal/server/<pid>.json`). A
  browser cannot read it. The operator types the address and token.
- Starting, installing, or configuring `crystal server`, providers, or
  `config.json`.
- Network discovery of servers on the LAN.
- Product logic in the client: approval decisions, risk classification,
  compaction, budgets, trust, and the workspace fence.
- Account sign-in, user management, and cloud sync.
- Reading the server's clipboard. The page uploads files it receives from
  the browser's clipboard.
- Status-line gauges and ordering (`statusLineRules`, `statusLineDrop`, theme
  gauges). The client draws the server's `statusFields` text as received and
  does not color or reorder it.
- Writing an export to the server's disk. `/export` is passed through to the
  server as typed, and the download button uses `GET /export`.

Forbidden:

- Putting a long-lived token in a URL.
- Rendering model output, server text, or tool output as HTML.
- Fetching remote images named in model Markdown automatically.
- Automatic requests to a host other than the server the operator entered and
  the site that served the page. This includes web fonts, analytics, and icon
  CDNs. The only exceptions are a user-initiated navigation to a
  server-provided sign-in link, and a background image URL the operator typed
  in Appearance settings (the page discloses this next to the field).
- Connecting, or filling an address or token, from the page URL.
- Changing `../CrystalCode` from this repository.

## Deferred

Not scheduled. Do not implement without a new decision.

- Offline session history and queued submissions.
- A browser-side permission to remember tokens beyond the tab.
- A desktop or mobile wrapper.

## Data

The client stores in the browser only:

- the list of server addresses the operator saved, in `localStorage`;
- interface preferences such as theme and language, in `localStorage`;
- background images the operator uploaded (up to 50 MB each), in IndexedDB;
- optionally, one token per address in `sessionStorage` when the operator ticks
  the box. It is cleared with the tab.

The client does not store conversation content, images, or exports. The server
owns session persistence under `~/.crystal`.

An address with embedded credentials (`user:pass@host`) is rejected.

## Relationship to Crystal Code

`../CrystalCode` is read only for this repository. Its `docs/server.md` and the
code under `CrystalCode.Server` are the protocol contract. The protocol has no
version identifier. The client learns what a server supports from `GET /info`
and does not assume a build.

When the client needs a server change, record it as a requirement for the
server owner. Do not edit `../CrystalCode`. Known requirement notes live in
[ARCHITECTURE.md](ARCHITECTURE.md) under "Server facts the client depends on".

The sibling sites describe the product's audience and position, not this
client. Their wording lags the product. Do not copy their feature claims.

## Runtime language

Interface text is English by default and localized to `zh-cn`, `zh-tw`, and `ja`
through hand-written resources. Text produced by the server (problem details,
notes, errors, tool output, slash command reports) is shown exactly as
received and is not translated. Interface text contains no emoji.

## Open questions

- Which browsers are supported. Chrome and Edge behavior for HTTPS to local
  network is documented (Chrome 142, Edge 143); Firefox and Safari behavior is
  not verified.
- Whether one page may hold several server connections at once. Recommended
  default: one active connection per tab.
- How the terminal shortcuts (Tab and Shift+Tab mode cycle, F6 quick prompts,
  F7 child picker, Ctrl+O and Ctrl+G verbose) map to the browser, where several
  are reserved by the browser. Ctrl+C in the composer is mapped: a selection
  copies; otherwise it clears, takes back the newest queued follow-up, recalls,
  or interrupts. It does not exit the server. A server that does not list
  `POST /queue/retract` still cannot pop one queued follow-up.
- The scheme to assume when the operator types `host:port` with no scheme.
  Recommended default: `https://`, with the scheme shown and editable, because
  the hosted page is HTTPS and an `http://` guess would be blocked.
- The official hosting domain and platform. `example.com` is a placeholder
  and appears nowhere in the build.
- Whether to ship a documented self-host recipe for the HTTP local network
  case (a static folder served by any web server) or only mention it.

## Side model thinking

Show the server's follow-session thinking choice separately from Default.
When thinking is the only adjustment, expose it directly. For topic naming
and the pursue checker using the session model, explain that service tier,
speed and context already follow the session.
