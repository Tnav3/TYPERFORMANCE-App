# App Store / Google Play: what's ready, what's left

The store app is the same web app inside a native wrapper (Capacitor). Payments never happen
in the app: clients pay on GoHighLevel / the website, then sign in. Apple and Google take no cut.

## Ready in the app (2 Dec 2026)
- **Store mode.** The wrapper must add `TYPApp` to the user agent:
  `capacitor.config.ts` → `appendUserAgent: "TYPApp"`. In that mode:
  - the shop pages (prices, buy links) redirect home;
  - the 1:1 coaching page has no "message your coach about coaching" button;
  - referral rewards are hidden.
  The browser version is unchanged.
- **Account deletion in the app:** Profile → Delete my account (type DELETE). Removes their files,
  login and all data. Needs `SUPABASE_SERVICE_ROLE_KEY` on the server (already used by payments).
  Coach accounts can't be deleted from the app.
- **Privacy policy:** `/privacy` (public). Linked from login and profile. Use
  `https://<live app>/privacy` as the Privacy Policy URL in App Store Connect and Google Play.
  Set `NEXT_PUBLIC_PRIVACY_EMAIL` in Vercel to show your contact email (otherwise it says
  "message your coach in the app"). Have it read over before submitting.
- **Reviewer login:** sign up an account yourself with an email containing `demo` or `review`
  (e.g. apple-review@yourdomain), approve it, then on their client page use **Demo account →
  Fill with demo data**. Give that email and password to Apple/Google in the review notes.
- **Pay → sign-in flow (tested):** GHL payment → account activated, or invite created → client
  signs up with that email → auto-approved; shop buyers start program-only with their program
  assigned.

## Left for the store build
- Capacitor wrapper project, icons, splash screen, `appendUserAgent: "TYPApp"`.
- Apple Developer (US$99/yr) and Google Play (US$25 once) accounts. Check current prices.
- Store listing text and screenshots; App Privacy answers (match /privacy).
- Permission wording for anything native (Health, Bluetooth, camera, notifications).
- Review notes: "Accounts are created by the coach after a client signs up for coaching
  outside the app. No purchases are available in the app." plus the demo login.
