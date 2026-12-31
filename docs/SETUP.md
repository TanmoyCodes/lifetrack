# Firebase, GitHub Pages and mobile installation

## 1. Prepare Firebase

1. In the [Firebase console](https://console.firebase.google.com/) choose **Create project**. A personal deployment can start on the Spark plan. Google Analytics is optional and unused by this app.
2. Register a Web app using the web icon in Project overview. Choose a nickname. Leave Firebase Hosting off. Copy the web configuration values from Project settings → General → Your apps → SDK setup and configuration.
3. Open **Authentication → Get started → Sign-in method**. Enable Email/Password and Google. Choose a support address for Google and save. Configure password requirements and inspect the reset email template.
4. Under **Authentication → Settings → Authorized domains**, add the hostname of the Pages site, such as `username.github.io`. Do not include a protocol, slash or repository path. Add a custom hostname if used. Add localhost or 127.0.0.1 when testing the real providers locally. Keep the Firebase auth domain from the web configuration.
5. In **Firestore Database** create the default database in Native mode. Choose a region appropriate to the user before creating it. Start in production mode. Do not enable public test access. Use a dedicated project because these rules deny all other data paths.

## 2. Publish the rules

Review firestore.rules and deploy from the unpacked project directory. Substitute the actual Firebase project ID.

```sh
npm install -g firebase-tools
firebase login
firebase projects:list
firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID
```

Alternatively copy the entire firestore.rules to Firestore Database → Rules → Publish. Rules validate one changed hour per write to stay within Firestore's rule-evaluation limit; the app splits full-day and template syncs into individual hour writes. Publish the client update first, then deploy the rules; a cached older client may still attempt bulk writes that the stricter rules reject. No custom composite indexes are required. GitHub Actions publishes the web client only. Repeat rule deployment for schema changes. The repository needs no Firebase administrative credentials.

## 3. Connect a local build

Copy .env.example to .env.local. In PowerShell use `Copy-Item .env.example .env.local`. Fill in the four web values and restart Vite.

| Variable | Web config key |
| --- | --- |
| VITE_FIREBASE_API_KEY | apiKey |
| VITE_FIREBASE_AUTH_DOMAIN | authDomain |
| VITE_FIREBASE_PROJECT_ID | projectId |
| VITE_FIREBASE_APP_ID | appId |
| VITE_BASE_PATH | Optional. Use / for a root domain or /lifetrack/ for a project site. |

Variables prefixed VITE_ are visible to browsers. Only use the Firebase Web SDK configuration. Never provide a private key, service account JSON, Admin SDK credential or personal access token. Apply appropriate API key restrictions in Google Cloud, allowing your deployed and test origins. Recheck sign-in after restricting the key. An incomplete local configuration starts device-only mode. The deployment workflow requires all four values.

Run `npm ci` and `npm run dev`. Visit Settings → Sign in or register. Register with email, sign out, log in and test password reset. Try Google sign-in in a normal browser window allowing popups. Verify an entry appears in Firestore under the authenticated UID.

## 4. Deploy the source

1. Create a new empty GitHub repository named lifetrack under your account. A public repository is suitable when Pages is unavailable for private repositories on your plan. Keep all personal exports and local credentials outside the repo.
2. Under **Settings → Secrets and variables → Actions → Variables**, create four repository variables using the exact Firebase names above. The workflow reads variables, not secrets. For a user site or custom domain at the root, add VITE_BASE_PATH with value `/`. Otherwise the workflow derives the path from the repository name.
3. Under **Settings → Pages → Build and deployment**, choose **GitHub Actions**. Enable Actions if disabled. If GitHub requires a first commit before showing these settings, configure them after pushing and manually rerun the workflow.
4. From the folder containing package.json run the commands below. Replace USERNAME. Check that the hidden .github folder, .env.example and .gitignore are included. Only stage the project source.

```sh
git init -b main
git add .github .env.example .env.emulator .gitignore .prettierrc src public scripts docs tests e2e
git add README.md package.json package-lock.json index.html tsconfig.json vite.config.ts playwright.config.ts firebase.json firestore.rules firestore.indexes.json
git status
git commit -m "Build LifeTrack PWA"
git remote add origin https://github.com/USERNAME/lifetrack.git
git push -u origin main
```

5. In **Actions → Test and publish LifeTrack**, check both jobs. The first installs locked dependencies, runs unit tests, checks required variables, type checks and bundles dist. The second deploys that artifact with the GitHub Pages token. Use **Run workflow** on main to rebuild after changing variables. No Node server runs on the deployed site.
6. Open https://USERNAME.github.io/lifetrack/ using your own username. Follow the exact case of the repository. Refresh the analytics link ending in `#/analytics`. Inspect manifest.webmanifest, icons and sw.js under the same subpath if installation is unavailable.

## 5. Install

- **iPhone**. Open the HTTPS link in Safari outside an embedded browser. Tap Share, then Add to Home Screen. If hidden, use Edit Actions. Turn on Open as Web App if shown, then Add. Launch from the LifeTrack icon while online and sign in again if needed. Safari and the installed app may use different local stores. Export first when migrating device-only data.
- **Android**. Open the site in Chrome. Use the browser menu → Install app or Add to Home screen and confirm.
- **Windows**. Use the install button in Chrome or the Apps menu in Edge.
- **macOS**. Use the browser install action in Chrome or File → Add to Dock in supporting versions of Safari.

## 6. Verify the release

Check the first online launch, a full-day save, a change from a second signed-in device, and an account with no access to the first account’s logs. In airplane mode, edit an hour, close and reopen, reconnect and confirm Synced on the first device and the updated hour on the other. Check a leap year, backup restoration in a test profile and native notification permission. Run Lighthouse against the deployed HTTPS build. Recheck icon, scope and installation on actual target devices. Review billing and usage after importing many years.

For a blank page, check the exact trailing slashes and base path. For unauthorized-domain errors, compare the hostname with the Firebase list. For permission-denied errors, verify the selected project, sign-in state, rules and document schemas. Export cached data before any repair. Clearing site storage erases the queue. A new deployment can show an update prompt after a new worker downloads.

## Reference documentation

[Firebase web setup](https://firebase.google.com/docs/web/setup) · [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin) · [User management](https://firebase.google.com/docs/auth/web/manage-users) · [Firestore fields](https://firebase.google.com/docs/firestore/security/rules-fields) · [Vite static deployment](https://vite.dev/guide/static-deploy.html) · [Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
