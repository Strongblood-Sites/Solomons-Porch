# Solomon’s Porch Website

This is the source code for the Solomon’s Porch website. The site is built with **TypeScript,
React, and CSS**. If you are learning, start with the sermon list or the home page; the interactive
church directory is a larger example.

## Where to Start

- `app/page.tsx` builds the home page.
- `app/layout.tsx` wraps every page with the shared header, styles, and metadata.
- `app/SiteHeader.tsx` contains navigation, the mobile menu, and the light/dark toggle.
- `app/sermons/page.tsx` contains the saved sermon records shown even if YouTube is unavailable.
- `app/sermons/SermonArchive.tsx` loads, combines, and sorts those records with YouTube’s results.
- `app/api/youtube-feed/route.ts` reads YouTube’s Videos and Streams tabs and filters Shorts.
- `app/api/youtube-live/route.ts` checks whether the church channel is live.
- `app/directory/page.tsx` contains the church directory search and listing data.
- `app/directory/InteractiveMap.tsx` draws the map and responds to marker clicks.
- `app/directory/nameFormatting.ts` adjusts capitalization for display without changing stored names.
- `app/directory/lwb-churches.json` is the large imported church list. JSON does not allow comments,
  so its structure is explained here and in the directory code instead of inside the data file.
- `app/resources/` and `app/team/` contain mostly static page content.
- `app/globals.css` and `app/additions.css` style the site.
- `components/ui/` contains reusable UI building blocks; most are starter-library code, not directory logic.

## Edit Site Pages

Open `/admin` and choose **Edit site pages**. Pick a page and click its outlined text to edit.
**Preview** shows the working copy without the text outlines. **Save draft** keeps the changes
private, and **Publish site changes** makes all pending page edits public. The church directory
has an **Edit listing** link for records stored in D1.

The directory admin also includes a command console and CSV import. Choose **Add new and update matches** to add unmatched rows and update matched listings, or **Update existing only** to skip unmatched rows and update existing records. Preview the CSV before applying it. The console's `import update` command previews in update-only mode; `import apply` applies the preview.

The editor uses the directory's Cloudflare Access application and `DB` binding.
Protect `/admin*` with that Access application. On the Worker, configure
`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, and `ADMIN_EMAILS`. For the manual GitHub deployment
workflow, set the repository variable `DIRECTORY_D1_DATABASE_ID` to the existing D1 database ID.
For a local build, pass the same variable in the build environment.

Apply `database/migrations/0002_site_content.sql` to the existing D1 database before deploying the
editor. For a new database, apply `0001_directory.sql` first. The editor starts with the page text
from the repository and stores subsequent changes in D1.

## Bible Studies

The public archive is at `/bible-studies`, linked in both the main navigation and Resources.
Open `/admin/bible-studies` from the existing Cloudflare Access-protected administration portal.

The editor uses the open-source MIT-licensed **Tiptap / ProseMirror** engine with a locally
bundled, version-locked dependency set. It does not connect to a Tiptap cloud service.
Features include headings, fonts and sizes, a theme-aware text-color palette, alignment,
indentation, line spacing, lists, RTL/LTR text, resizable tables with row/column editing and
merged cells, Scripture and sermon quotations, linked footnotes, images with descriptions
and captions, a live document outline, find/replace, undo/redo, focus mode and dark mode.
Find/replace matches exact text within a single formatted text run. Images currently use HTTPS
addresses; no image-upload storage is configured. Markdown supports common syntax including
tables and nested lists; specialized styles may be simplified in Markdown. HTML export preserves
rich formatting, and the JSON backup is the lossless study format. The editor keeps unsaved
recovery data in the same browser tab’s session only and clears it after a successful save.

A valid title and address enable autosave. Each study has a fixed URL after its first save.
Optimistic revision checks prevent overwriting another tab’s edits. Immediate or scheduled
publication captures a separate document snapshot; later draft saves do not modify public
or scheduled copies. Scheduled snapshots become visible when due. The public reader renders
published studies on the server when the D1 binding is available, uses the public API as a
fallback, supports full-text search, dynamic article metadata, a table of contents, print and
copy-link controls. The reader selects only currently visible snapshots, never draft data.

The additive migration `database/migrations/0004_bible_studies.sql` creates only the new table,
also initialized automatically on the first Bible Studies API request through the existing D1
binding. The validated document tree is compatible with studies created in the earlier editor.
The build generates an ignored editor bundle at `worker/generated/bible-study-admin.js`;
use `npm run build:study-editor` to rebuild only the editor, or `npm run build` for the entire site.
For browser regression testing run `npx playwright install chromium` then
`npm run build && npm run test:editor`. Deployment CI runs the authenticated editor test
against an in-memory database, never the live studies database.

## Directory Feedback

Visitors can report a directory listing or submit a church. Admins review both under
**Pending submissions and reports** at `/admin`. Review a church to prefill the directory
form. Verify the coordinates and select **Approve and publish** to add it.

Production uses the existing `DB` binding. The first feedback request creates the
feedback tables and approval trigger from `database/migrations/0003_directory_feedback.sql`.
The migration keeps existing directory listings and site edits in place.

For notifications, onboard `solomonsporchchurch.com` under Cloudflare Email Sending and
verify each recipient in Cloudflare if using the Workers Free plan. Set the GitHub Actions
repository variable `DIRECTORY_EMAIL_TO` to one address or a comma-separated list, then deploy.
The workflow restricts the email binding to those recipients. Reports and submissions are saved in D1 if
an email fails.

## A Quick Guide for Python and C++ Programmers

The website uses TypeScript and React. TypeScript adds checks to JavaScript, and JSX is the
HTML-like syntax used to describe what React should put on the page. You can read most files from
top to bottom: imports first, helper functions and data next, then the page component's `return`.

| In this project                           | Rough comparison                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A TypeScript `type`                       | A C++ `struct` describing fields; similar to Python type hints, but checked during the build.                      |
| `{ name: "A", city: "B" }`                | A JavaScript object, roughly like a Python dictionary or a named C++ struct value.                                 |
| `ChurchListing[]`                         | An array of records, similar to a Python list or `std::vector<ChurchListing>`.                                     |
| `.map(...)`, `.filter(...)`, `.find(...)` | Transform, keep, or find array items; similar to Python comprehensions and C++ loops/algorithms.                   |
| `useState(...)`                           | State that React watches; changing it schedules the page to redraw. Think of a member variable plus a render step. |
| `useEffect(...)`                          | Work that runs after a page render, such as a network request; it can return cleanup code.                         |
| `useMemo(...)`                            | A cached calculation that is repeated only when its input values change.                                           |
| `useRef(...)`                             | A persistent handle or flag that can change without redrawing the page.                                            |
| `async` / `await`                         | JavaScript's way to wait for network work, similar to Python `async` / `await`.                                    |
| `<section>...</section>`                  | JSX markup. `{value}` inserts a JavaScript value into that markup.                                                 |

### How Directory ZIP Search Works

1. Typing changes the `query` state. A five-digit value is treated as a US ZIP; a Canadian postal
   code has its own pattern.
2. The entered code supplies the map center. Known codes use the small coordinate table; other
   codes are looked up online. The visitor's device location does not replace a manually entered
   code.
3. The directory calculates each church's distance, sorts from closest to farthest, and uses the
   closest three visible listings as map markers. The scrolling results can still show every
   nearby church and any enabled VGR offices.
4. Pressing Enter submits the same form as the Search button. The handler scrolls the page to the
   map, then centers it on the ZIP or matching church.
5. Clicking a church name selects that record and moves the map to its coordinates. The selected
   church is added to the map marker set even if it was farther than the nearest three.

### How the Map Works

`app/directory/page.tsx` owns search, results, and selected-church state. It passes the map a list
of marker records plus a separate focus request. `InteractiveMap.tsx` creates MapLibre once,
turns records into clickable HTML markers, and calls `flyTo` when the focus request changes.
Keeping those jobs separate is similar to passing data into a C++ class method: the directory
chooses the data, and the map displays it.

### Run and Format the Code

On Linux, install Node.js `>=22.13.0`, then run `npm install` and `npm run dev` from this folder.
The terminal will show the local preview address. Use `npm run format` to keep the source tidy and
`npm run format:check` to check formatting without changing files. `npm run build` verifies that
the site can be prepared for publishing.

## Original Starter Notes

The project began from the vinext starter, so its hosting and build notes are kept below.

A clean full-stack starter running on [vinext](https://github.com/cloudflare/vinext), with optional Cloudflare D1 and Drizzle support.

## Prerequisites

- Node.js `>=22.13.0`
- Linux with `flock`, `curl`, and GNU `timeout`

## Sites Lifecycle

The Sites lifecycle CLI runs the locked dependency install before returning this checkout. Edit the source under `app/`, then checkpoint when a coherent milestone is ready to inspect or share. The remote Sites builder runs `npm run build` against the pushed commit. Do not repeat install or build as a normal pre-checkpoint step.

This starter does not use `wrangler.jsonc`.

`install:ci` is intentionally a single, non-retrying `npm ci`. It refuses a concurrent install for the same project, consumes a matching image-seeded npm cache with `--prefer-offline` while retaining registry fallback for a missing cache object, otherwise downloads and verifies the complete vinext tarball recorded in `package-lock.json`, limits npm to one socket, and terminates a stalled install. `build` applies a short timeout. These helpers target Linux and use GNU `timeout`; they are not native macOS scripts.

Scripts that need writable project-scoped home, npm, XDG, and temporary paths use `scripts/sites-env.sh`. The `dev` and `start` scripts honor the caller's runtime environment and keep Wrangler logs inside the checkout. The generated `.sites-runtime/` directory is disposable and ignored by Git.

## Included Shape

- edit site code under `app/`
- `app/chatgpt-auth.ts` provides optional dispatch-owned ChatGPT sign-in helpers
- `.openai/hosting.json` declares optional Sites D1 and R2 bindings
- `vite.config.ts` simulates declared bindings for local development
- `db/index.ts` reads the D1 binding from the Cloudflare Worker environment
- `db/schema.ts` starts intentionally empty
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Workspace Auth Headers

OpenAI workspace sites can read the current user's email from `oai-authenticated-user-email`.

SIWC-authenticated workspace sites may also receive `oai-authenticated-user-full-name` when the user's SIWC profile has a non-empty `name` claim. The full-name value is percent-encoded UTF-8 and is accompanied by `oai-authenticated-user-full-name-encoding: percent-encoded-utf-8`.

Treat the full name as optional and fall back to email when it is absent:

```tsx
import { headers } from "next/headers";

export default async function Home() {
  const requestHeaders = await headers();
  const email = requestHeaders.get("oai-authenticated-user-email");
  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  const fullName =
    encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") === "percent-encoded-utf-8"
      ? decodeURIComponent(encodedFullName)
      : null;

  const displayName = fullName ?? email;
  // ...
}
```

## Optional Dispatch-Owned ChatGPT Sign-In

Import the ready-to-use helpers from `app/chatgpt-auth.ts` when the site needs optional or required ChatGPT sign-in:

- Use `getChatGPTUser()` for optional signed-in UI.
- Use `requireChatGPTUser(returnTo)` for server-rendered pages that should send anonymous visitors through Sign in with ChatGPT.
- In a Server Component, start sign-in with `<a href={chatGPTSignInPath(returnTo)} target="_top">`. The auth helper module is server-only; do not import it into a Client Component.
- Do not use `fetch`, XHR, a client-side router, or a framework link that can prefetch the sign-in route. SIWC must start as a top-level navigation.
- Never request the AuthAPI authorization endpoint directly. The dispatch-owned `/signin-with-chatgpt` route must start the SIWC flow.
- Use `chatGPTSignOutPath(returnTo)` for browser sign-out links or actions.
- Pass a same-origin relative `returnTo` path for the destination after sign-in or sign-out. The helper validates and safely encodes it.
- Mark protected pages with `export const dynamic = "force-dynamic"` because they depend on per-request identity headers.

Dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, the OAuth cookies, and identity header injection. Do not implement app routes for those reserved paths. Routes that do not import and call the helper remain anonymous-compatible.

SIWC establishes identity only; it does not prove workspace membership. Use the Sites hosting platform's access policy controls for workspace-wide restrictions, or enforce explicit server-side membership or allowlist checks.

Use SIWC for account pages, user-specific dashboards, saved records, and write actions tied to the current ChatGPT user. Leave public content anonymous.

## Diagnostic Commands

- `npm run install:ci`: perform the one bounded lockfile install
- `npm run dev`: start the Vite/Vinext development server
- `npm run build`: build the deployable Sites artifact
- `npm run start`: start the built Vinext application
- `npm test`: build and verify the rendered development-preview metadata
- `npm run db:generate`: generate Drizzle migrations after schema changes

Use build commands for targeted diagnosis after a remote failure, not as part of the normal checkpoint path.

The timeout defaults can be overridden for a controlled canary with `SITES_INSTALL_TIMEOUT`, `SITES_INSTALL_KILL_AFTER`, `SITES_BUILD_TIMEOUT`, and `SITES_BUILD_KILL_AFTER`. A timeout fails the command; the helpers never retry an unchanged install or build.

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)


## Bible Studies notifications (free-tier setup)

The public archive and articles offer optional email and Web Push subscriptions.
The protected editor has a first-publication notification checkbox and a
[Notifications dashboard](/admin/study-notifications) (counts and delivery history).
A five-minute Cloudflare Cron Trigger looks for newly visible studies, including
due scheduled publications. It never sends for drafts, existing studies at
installation, or ordinary revisions. Each study URL is announced at most once
per confirmed subscriber/device. A provider acceptance is not proof of delivery
to an inbox or that a notification was seen. Confirmed subscribers are eligible
only for studies published after their confirmation. Pending work is cancelled
if a reader unsubscribes or the study is unpublished.

### Device notifications

No external notification service, App Store account, API key or paid add-on is
required. The Worker generates a stable VAPID signing key in private D1 storage
and uses encrypted, browser-standard Web Push. Preserve the D1 database; a reset
rotates the key and requires readers to resubscribe. Push services may expire
subscriptions; the worker removes expired devices. iPhone/iPad readers must add
the Bible Studies page to their Home Screen and open the installed web app before
enabling notifications. The service worker has no offline caching or fetch
interceptor.

### Optional email configuration (free dedicated Gmail account)

The private Gmail bridge is a Google Apps Script running **as the dedicated
church Gmail account**, not a publicly deployed web app. It polls the Worker
every five minutes, sends using Google's send-only MailApp service, and reports
acceptance. The website never receives the Gmail password, reads the inbox, or
insert a residential address into these free, opt-in, noncommercial
study notices. Check applicable email rules if the purpose of these messages
changes.

1. Sign into the dedicated church Gmail account
   (`solomonsporchmessagechurch@gmail.com`) at [script.google.com](https://script.google.com/).
2. Create a new Apps Script project. Copy [Code.gs](integrations/gmail-notifications/Code.gs)
   into the editor, save it, and name it Solomon's Porch Bible Studies Mail.
   If the address differs from the preferred default, set the Script Property
   `STUDY_GMAIL_FROM` to the actual dedicated account before running setup.
3. Run `prepareStudyMail` from the Apps Script function selector and authorize
   the script. In Project Settings → Script Properties, copy the generated
   `STUDY_GMAIL_BRIDGE_SECRET` privately; do not expose it in source, chat, or logs.
4. In Cloudflare Dashboard → Workers & Pages → `solomons-porch` → Settings →
   Variables and Secrets, add `STUDY_GMAIL_BRIDGE_SECRET` as a **secret** with
   the identical value. The sender defaults to `solomonsporchmessagechurch@gmail.com`;
   only add `STUDY_GMAIL_FROM` as a text variable if the sender ever changes.
   Save/deploy these settings.
5. Back in Apps Script, choose and run `installStudyMailTrigger`. The script
   verifies the sender and secret, authorizes MailApp, and creates a five-minute
   trigger. Do **not** deploy the script as a public web application.
6. Open the protected `/admin/study-notifications` dashboard. It should show
   Gmail connected, and the public signup form should become available.
   Subscribe a test email, check the confirmation email, and unsubscribe after
   testing. A first publication after confirmation triggers a study message.
   Notifications can take up to ten minutes (five-minute site and Gmail timers).

The email signup is disabled until a recently authenticated bridge heartbeat is
received. Readers must explicitly confirm their address; every study message
has an unsubscribe link. The Worker allows at most 20 new confirmation requests
and 80 outbound message claims per UTC day; Apps Script also checks Google's
actual remaining free MailApp quota (normally 100 recipients per day for a
consumer Gmail account). Once exhausted, the next timer can pick up remaining
queued messages when quota returns. No paid services are provisioned.

The queue contains subscriber IDs and publication IDs only, not copies of
subscriber addresses or HTML. The private bridge uses a high-entropy bearer
secret. Each claim can be acknowledged only once; ambiguous deliveries are
recorded as unknown rather than replayed. A queued reader who unsubscribes or
a study which is unpublished is cancelled before it is claimed. Unconfirmed
addresses expire after 48 hours; opted-out addresses are deleted. Google
necessarily processes recipient addresses in order to send the emails. Browser
push remains direct; the existing church directory mail routing is unchanged.
