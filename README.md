# SafeLabs Report Extension

Cross-browser WebExtension for reporting blacklisted, malicious, or unwanted content from webpages. Built as a TypeScript monorepo with shared core logic, shared UI, and thin browser-specific adapters.

Supports **Chrome**, **Edge**, **Brave** (Chromium MV3), and **Firefox** (MV3).

## Architecture

```
packages/
  core/              Shared report models, metadata extraction, privacy, API client
  ui/                Shadow DOM overlay, floating button, element picker
  browser-adapter/   webextension-polyfill adapter + background handlers

extensions/
  chromium/          MV3 service worker build
  firefox/           MV3 background scripts build

mock-backend/        Local POST /v1/reports endpoint for development
```

~85% of code is shared. Browser-specific differences are limited to manifest format and background entry style.

## Prerequisites

- Node.js 20+
- pnpm 9+

## Install

```bash
pnpm install
node scripts/generate-icons.mjs
```

## Development

Start the mock API (optional, defaults to `http://localhost:3847`):

```bash
pnpm mock-server
```

Build and watch the Chromium extension:

```bash
pnpm dev:chromium
```

Build and watch the Firefox extension:

```bash
pnpm dev:firefox
```

## Build

```bash
pnpm build
```

Package distributable ZIPs:

```bash
pnpm package:chromium
pnpm package:firefox
```

Outputs land in `dist-packages/`.

## Load in browsers

### Chromium (Chrome, Edge, Brave)

1. Run `pnpm build:chromium`
2. Open `chrome://extensions` (or `edge://extensions`)
3. Enable **Developer mode**
4. Click **Load unpacked**
5. Select `extensions/chromium/dist`

### Firefox

1. Run `pnpm build:firefox`
2. Open `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on**
4. Select any file inside `extensions/firefox/dist` (e.g. `manifest.json`)

## Usage

- **Floating shield button** (bottom-right on every page) opens the report overlay.
- **Context menu** (right-click):
  - Report this page
  - Report this element (starts element picker)
  - Report ad/popup
- **Toolbar popup** — quick “Report this page” action.
- **Element picker** — hover/click to select; arrow keys navigate; Enter confirms; Esc cancels.
- **Preview** — review redacted payload before submit.
- **Screenshot** — optional viewport/crop capture (works when `activeTab` grants access; extension still works without it).

## Permissions

| Permission     | Why |
|----------------|-----|
| `activeTab`    | Screenshot + access to the current tab only when user interacts |
| `contextMenus` | Right-click report actions |
| `storage`      | Queue failed reports + settings |
| `scripting`    | Re-inject content script if needed |
| `tabs`         | Send messages / capture visible tab |
| `alarms`       | Periodic retry of queued reports |

No broad `host_permissions`, `webRequest`, or `downloads` permissions.

## Privacy model

**Collected (with preview):**

- Page URL, title, referrer
- Selected element tag, selector, bounding box, safe attributes
- Related resource URLs (src/href/poster)
- Redacted nearby text snippet
- Performance API resource metadata when available
- Optional screenshot (user can disable)

**Never collected:**

- Form field values
- Passwords, cookies, tokens, localStorage, sessionStorage
- Authorization headers

**Redaction:**

- Emails, phone numbers, long tokens
- Sensitive query parameters (`token`, `api_key`, `session`, etc.)

## API

Reports are POSTed to `/v1/reports`:

```json
{
  "reportId": "...",
  "reportType": "page | ad | popup | iframe | image | video | script | selected_area | other",
  "reason": "...",
  "page": { "url": "...", "title": "...", "referrer": "..." },
  "element": { "tagName": "...", "selector": "...", "xpath": "...", "boundingBox": {}, "attributes": {}, "resourceUrls": [] },
  "resources": [],
  "screenshot": { "included": true, "type": "viewport", "dataUrl": "..." },
  "client": { "extensionVersion": "...", "browser": "...", "platform": "..." },
  "createdAt": "..."
}
```

Failed submissions are queued in `storage.local` and retried with exponential backoff (alarm every 5 minutes).

Configure API URL in extension storage (`config.apiBaseUrl`) or change the default in `packages/browser-adapter/src/chrome-adapter.ts`.

## Testing

Unit tests:

```bash
pnpm test
```

Integration tests (requires built extensions):

```bash
pnpm build
pnpm test:integration
```

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm build` | Build all packages + both extensions |
| `pnpm dev:chromium` | Watch-build Chromium extension |
| `pnpm dev:firefox` | Watch-build Firefox extension |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest unit tests |
| `pnpm test:integration` | Playwright browser tests |
| `pnpm package:chromium` | ZIP Chromium build |
| `pnpm package:firefox` | ZIP Firefox build |
| `pnpm mock-server` | Local API on port 3847 |

## License

See [LICENSE](LICENSE).
