# Publishing WASALNY

## Once

1. **Support email.** Pick a public address. Add it as `NEXT_PUBLIC_SUPPORT_EMAIL` in Vercel and as the GitHub variable `SUPPORT_EMAIL`.
2. **Deploy the website first.** The apps need the new API, privacy and account-deletion pages.
3. **Google Play Console account.** A personal account opened after 13 Nov 2023 must run a closed test with at least 12 people for 14 days in a row before it can publish. Start this early.
4. **Apple Developer Program account.** Note the Team ID, then create an App Store Connect API key (Users and Access → Integrations).
5. **Android upload key.** Run this yourself, and keep the file and passwords somewhere safe outside the project:

       keytool -genkeypair -v -keystore wasalny-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000

   (needs Java)
6. **GitHub secrets** (repository → Settings → Secrets → Actions). The names are at the top of `.github/workflows/mobile.yml`.

## Each release

1. Raise the version in `android/app/build.gradle` (`versionName`) and `ios/App/App.xcodeproj` (`MARKETING_VERSION`). Build numbers rise by themselves.
2. GitHub → Actions → **Mobile apps** → Run workflow.
3. Android: download `wasalny-play-bundle` and upload it in Play Console. iOS: the build appears in TestFlight.
4. Try it on real phones before releasing: location prompt, a real trip with alerts, reminders, back button, airplane mode.

## Working on the apps

- `npm run sync:mobile` rebuilds the screens and copies them into `android/` and `ios/`.
- To see the app's screens in a browser: `npm run dev`, then `WASALNY_API_BASE= npm run build:mobile`, then `node scripts/preview-mobile.mjs`. **Run `npm run sync:mobile` afterwards**, or the app will have no server address.
- `node scripts/make-icons.mjs` redraws icons; `node scripts/store-screenshots.mjs` retakes screenshots.
- `mobile/offline-rail.json` is the metro data shipped inside the app. Refresh it from `/api/offline/rail` when fares or stations change.
