# Data model, calculations and operational limits

## Ownership and storage

| Firestore path | Stored value |
| --- | --- |
| users/{uid}/days/{YYYY-MM-DD} | date, timezone and entries keyed by 00 through 23 |
| users/{uid}/items/settings | display name, time and week preferences, theme, reminders and default view |
| users/{uid}/items/{UUID} | a typed goal, subject or routine template |
| users/{uid} | reserved for an account erasure lock |

A day is a sparse map. There is at most one value per nominal hour. A study entry stores activity, subject and note. Other entries store activity and note. The local and JSON versions use an explicit null for a non-study subject. Each existing key means exactly 60 minutes. Missing keys are unlogged. Empty day documents can remain after clearing the last hour. The rules use a valid default value when checking absent map keys. That value is only evaluated inside a rule and never written to a record.

Example Firestore day with two logged hours:

```json
{
  "date": "2027-01-01",
  "timezone": "Asia/Kolkata",
  "entries": {
    "00": { "activity": "sleep", "note": "" },
    "19": { "activity": "study", "subject": "DSA", "note": "Two pointers" }
  }
}
```

Firestore requires the matching Firebase Auth UID. The rules restrict allowed paths, object keys, field types, sizes, slot identifiers, activity names and subject presence. Client validation additionally enforces real calendar dates, supported time zones and canonical names. Security rules do not validate the complete IANA database or every possible civil date. The app renders strings as text. A malformed document from an external writer can trigger a validation error and block that snapshot. Correct the specific record in the Firebase console after exporting cached data. Avoid other writers to this database.

Each account uses its own IndexedDB database, scoped by Firebase project and UID. The separate device-only store is shared by local users of that browser origin. Auth sessions persist across reloads. A sign-out switches away from the signed-in store. Signed-in caches and credentials are sensitive, even after logging out. Use a trusted, locked device. IndexedDB is accessible to code served from the same origin. GitHub Pages project paths on a shared username.github.io hostname have the same origin. For sensitive logs use a dedicated hostname, keep other code on it trusted and secure the GitHub account.

To delete an account, finish syncing and export first. Open Settings → Delete account & data. Reauthenticate with the password or Google. The client writes a one-way lock that requires recent authentication, deletes day and item documents in batches, then deletes the Auth user and requests deletion of its local database. Close other sessions first. The UID-keyed deletion lock remains to stop stale writes. It contains no profile or log fields. If deletion is interrupted, sign back in and repeat the deletion. The project owner can complete cleanup manually if auth or network failures persist. Other devices’ caches and previously downloaded exports cannot be remotely erased. Device-only clear affects only the local profile.

## Offline and conflicts

The service worker precaches the application shell, icons, font and lazy page chunks. Network requests for private Firebase data do not use a generic service-worker HTTP cache. Open the installed application online before its first offline session. Previously viewed ranges are available in IndexedDB. A date never fetched on this device can look empty offline. Review it after reconnecting. Use the full backup panel online and wait for Synced to populate the archive locally before a long trip.

Saving writes both the local change and, for authenticated profiles, its queue record in one IndexedDB transaction. Queue records drain in local order while the app runs. Successful Firestore acknowledgement removes each pending operation. On reload or reconnection, remaining operations retry. Server snapshots overlay queued edits before replacing the cached range. Web Locks serialize a queue across supported tabs and BroadcastChannel refreshes other tabs. On browsers without Web Locks, use a single tab. Retry is available on synchronization errors. Preserve an export before troubleshooting.

Different hours are patched separately using Firestore merge field paths. Concurrent edits to one hour resolve by last server commit, including replay of offline writes. A pending edit from an older device can take precedence on reconnect. Preference documents, goals and templates use whole-item last-commit-wins. The client has no version archive. Avoid simultaneous edits to the same hour or concurrent imports. An interrupted cloud import may leave intermediate results on other devices until the entire queue drains. Large restores and account erasure can require multiple reads and writes per day.

| Status | Meaning |
| --- | --- |
| Device only | Local persistence, no account backup |
| Offline | Network unavailable. The counter includes pending writes |
| Syncing | Waiting for initial server snapshots or reconnecting |
| Pending changes | At least one IndexedDB operation awaits acknowledgement |
| Synced | Active range and item snapshots arrived and the write queue is empty |
| Synchronization failed | A storage, permission, schema or network error needs attention |

A successful sync is not a point-in-time backup. Deletions propagate too. Keep periodic full JSON exports. Private browsing, operating system storage eviction, clearing browser data and origin changes can remove or isolate unsent changes. Closing a PWA does not guarantee background synchronization.

## Time and analytics

- Dates are local calendar keys. The IANA setting selects the clock used to determine today and the highlighted hour. Existing date and slot identifiers never shift across time zone changes. The day document retains its original zone when edited locally. A concurrent write from a different zone can update the metadata.
- Every day has 24 nominal slots, even during daylight saving changes. A repeated hour cannot be recorded twice. A skipped civil hour still has a slot. Sub-hour entries are outside the model.
- Available hours equal 24 times the inclusive day count. Weeks have 168 hours. Ordinary and leap years have 8,760 and 8,784 hours. Elapsed hours count completed slots before the current local hour, clipped to the selected interval. Remaining includes the current slot. Missed hours are empty elapsed slots. Unlogged covers all empty slots, past and future.
- Entered hours include future slots assigned by hand or template. The allocation table uses all available hours. The donut uses logged hours. Subject shares use study hours. Equivalent days equal hours divided by 24. Daily averages use every date in the selected period. Bars for partial weeks count only overlap with the selected range. Comparison uses the previous calendar period or an equally long interval for custom ranges.
- Study consistency is the fraction of elapsed dates including today with at least one study entry. A streak survives an unfinished today when yesterday was logged. Future dates do not extend it. Ties for best study day use the earliest date. The current-period streak is bounded by the selected dates. All-time longest uses all stored days.
- A minimum goal succeeds at its target. A maximum goal is evaluated from recorded entries at period end, so missing entries can make maximum targets look better than reality. Usage percentages can exceed 100%. Maximum targets show remaining allowance. Do not interpret missing data as proof of behavior. There is no productivity score.
- No summary documents can go stale. Computations run from day records. Today reads the selected and previous date, calendar uses the displayed month, and ordinary analytics covers the current and preceding periods. Goal history loads from the earliest goal period. All-time analytics, subject history, full search and backup can read every day. Current and previous annual views may read about 730 documents if fully populated. Reopening ranges, reconnecting, rule-dependent document checks and multiple devices can add billable reads. Monitor Firebase usage. Free-tier capacity and long-term availability are not guaranteed. The largest bundles are lazy-loaded charts and Firebase. Offline precaching downloads them once per affected release.

## Reminder delivery

Notifications are optional. The app requests permission only when an alert is enabled or the explicit device permission action is used. A foreground check runs about once a minute. After the configured time, eligible alerts are combined at most once per local date and browser profile. Weekly review uses the final day of the configured week. Study reminders use cached daily entries and minimum goals. Backgrounded tabs can be suspended. No push backend is deployed.

An optional calendar integration exports a recurring .ics event with a display alarm at your selected wall-clock time. Import into a trusted calendar, check the calendar’s alert settings and remove the old event if you change the schedule. This independent alarm cannot inspect missing hours or goals. For conditional push while closed, a separate trusted scheduler and push subscription service would be needed. Keep privileged credentials on the server and obtain permission per device.

## Release boundaries

The test suite covers Chromium, deterministic date cases, the Firebase Auth and Firestore emulators, and a simulated project subpath. Production OAuth consent, reset email delivery, live database settings, actual Pages publication, native iOS installation, browser-specific notification policies and real-world battery or storage pressure require release checks. The portable file has no service worker or cloud access. GitHub Pages requires HTTPS for installation. The application does not include a hosted multi-tenant operations service, encrypted backup service, or an automated disaster-recovery guarantee.
