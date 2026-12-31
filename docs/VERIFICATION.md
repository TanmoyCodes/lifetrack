# Local verification record

The source was exercised with Node 24, Chromium, Java 21 and the Firebase Emulator Suite using the demo-lifetrack project. Test data lived only in isolated browser contexts and emulator storage. Production loads a blank history by default.

| Check | Coverage |
| --- | --- |
| TypeScript and Vite production build | Generated the Pages subpath assets, standalone manifest and Workbox precache |
| Vitest, 16 tests | Entries, custom activities and subjects, field-patch order, date boundaries, weeks, leap years, elapsed time, progress, streaks, preferences, JSON and CSV |
| Firestore emulator, 6 tests | Full study and non-study days, custom activities, templates, preferences, field edits, owner access, denied anonymous and other-user access, invalid entries and deletion lock |
| Playwright, 5 local scenarios | Add, bulk, edit, delete, undo, custom activities and subjects, study, semantic calendar states, statistics and chart point labels, daily initials, allocation sorting and zero-hour disclosure, templates, copying, goals, mobile goal order, saved timeline filter, time-of-day appearance, four hero phases, themes, icon colors, fonts, export, restore, offline restart, empty charts and subpath routing |
| Playwright, 1 signed-in scenario | Register, sign in on another client, write on separate devices, reopen while offline, reconnect, verify both hours on both clients and sign out |
| Standalone HTML smoke check | Open the local file in Chromium, save a slot, reload, verify the saved value and render Analytics |

The local and emulator Playwright invocations intentionally select different cases. Run both to reproduce coverage. The rules suite intentionally attempts unauthorized operations. Expected denial messages are visible even on success. See the README for commands.

## Before real data

- Publish the rules and check your Firebase project ID and allowed hostname.
- Test your own Google sign-in, password reset email and permanent deletion with a disposable account.
- Deploy from your repository, install on your target devices, test offline launch and confirm the displayed account is correct.
- Export a full JSON backup and perform a practice restore. Store the backup securely and repeat periodically.
- Measure the deployed HTTPS origin on representative mobile hardware. Local performance results vary with available CPU and do not predict the load time of a specific phone.
