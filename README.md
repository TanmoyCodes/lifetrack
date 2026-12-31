# LifeTrack · Every Hour Counts

Track your time. Understand your habits. Improve your life.

LifeTrack is a React/TypeScript app with an installable offline shell, a local IndexedDB journal, Firebase Auth and a per-user Firestore database. You can run the daily tracker on one device without an account. To use the same history on your phone and computer, follow [Firebase and Pages setup](docs/SETUP.md) and sign in on each device.

## Start locally

Use Node.js 24 and npm. From the folder containing package.json run the following commands.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The development server does not install a service worker. Test the real offline shell with a production build.

```sh
npm run build
npm run preview
```

The build output is in `dist/`. Serve it over HTTPS or localhost. Opening a file from this folder directly bypasses Vite’s deployment path and browser service worker requirements.

For an optional self-contained, device-only copy, run `npm run portable` and open `portable/LifeTrack.html` in a browser that supports IndexedDB on local files. Use a desktop browser for this copy. File previews, mobile file viewers and browsers with restricted storage may block scripts or storage. The installed HTTPS app is the intended daily version. Keep a backup before changing browser, file path or origin.

## First day

1. Choose your name, clock, time zone and week start under **Settings**. The device-only profile starts with the name Tanmoy and Asia/Kolkata. A signed-in account uses its own profile.
2. On **Today**, select the midnight row and set **End** to 7 AM. Choose **Sleep** and press **Save 7h**. The end is exclusive. The final end choice represents midnight the following day. Split an overnight activity between two days.
3. Choose **Study** for DSA (Data Structures and Algorithms), AI (Artificial Intelligence), Java, Springboard or Others. Type a name for Others. The name becomes reusable. Notes are optional. Learning new things is separate from Study.
4. Use the plus or pencil to log or revise an hour. Select an occupied row to delete it. Bulk edits apply the same note to each selected hour. A short-lived Undo reverses the affected slots when no newer change conflicts. Quick log uses the current hour today or the first empty historical slot.
5. Save a day with **Templates**, apply it on another date, or use **Copy previous day**. A routine copies only filled hours. Confirm before overwriting overlaps. The Today sidebar follows the timeline on phones.
6. Use **Calendar** to choose a month and date. Search covers the displayed month by default. Enable search across years to load the entire archive.
7. Set minimum or maximum goals. The first period includes existing records in the same calendar period. Pause hides a goal from active summaries. Re-enabling and editing compute history using the current definition. A maximum remains open until the end of its period unless already exceeded.
8. Choose **Analytics → Yearly** for the annual heatmap. Tap a day to inspect it. Switch to **Study** for subject trends. The study cards marked current follow the live clock, while the remaining metrics follow the selected dates.

## Backups

Open **Settings → Export or restore**. For a complete backup, disable both filters and export JSON after synchronization finishes. Save it outside the browser. CSV exports one row per logged hour, with spreadsheet formula prefixes neutralized. JSON stores calendar dates, entries, item IDs, goals, routines, subjects and saved display preferences. It excludes credentials, provider tokens, account email, browser permissions and the internal sync queue. A filtered JSON export contains only matching hours. Files are unencrypted and may include private notes.

Use a full JSON export to move from device-only mode to a signed-in account. Export before signing in, then open the signed-in account’s restore panel and choose Merge. Review the overlap count. Existing hour keys and item IDs win in Merge. Replace with a full backup removes hours and items missing from the file. Replace with a partial file clears the entire dates included in the file before restoring their selected hours. This includes other activities. Export a fresh backup first and keep other devices idle during restore. Imported data is validated and committed locally in one transaction. Cloud writes drain per document, so keep LifeTrack open until Synced. If a transfer is interrupted, open the same account and check the queue before making further changes.

## Verification

```sh
npm test
npx playwright install --with-deps chromium
VITE_BASE_PATH=/lifetrack/ npm run build
npm run e2e
```

The local Playwright suite expects the build under `/lifetrack/` without Firebase variables. On PowerShell set `$env:VITE_BASE_PATH='/lifetrack/'` before running the build. To use a system Chromium set the CHROME environment variable to its executable path. The cloud case is selected separately. Use Java 21 and the Firebase CLI, from the project root.

```sh
npm install -g firebase-tools
npm run build:emulator
firebase emulators:exec --project demo-lifetrack --only auth,firestore "npm run test:rules && VITE_EMULATORS=true npm run test:cloud"
```

For PowerShell set `$env:VITE_EMULATORS='true'` and use `"npm run test:rules && npm run test:cloud"` as the final command argument. Remove this variable afterwards. The emulator build uses only the dummy values in .env.emulator on 127.0.0.1. Never publish dist-emu. Negative rules tests intentionally produce PERMISSION_DENIED messages. Check the test summary.

## Source map

| Area | Code |
| --- | --- |
| Routes, app shell and update prompt | src/main.tsx |
| Schema, limits, 17 colors and icons | src/model.ts |
| Reactive state, date range and session boundaries | src/store.ts |
| Journal, queue, reconciliation and field patches | src/services/repository.ts |
| Firebase Auth, listeners and account erasure | src/services/firebase.ts |
| Date arithmetic, rollups and goal evaluation | src/services/stats.ts |
| CSV, JSON, restore and reminders | src/services/backup.ts and reminders.ts |
| Views, forms and charts | src/pages and src/components |
| Security policy and emulator configuration | firestore.rules, firebase.json |
| Static hosting and installability | vite.config.ts, public and .github/workflows |
| Automated checks | src/tests, tests and e2e |

See [Data model, calculations and operational limits](docs/RELIABILITY.md) before relying on multi-device sync. [Setup and installation](docs/SETUP.md) includes the release checklist.
