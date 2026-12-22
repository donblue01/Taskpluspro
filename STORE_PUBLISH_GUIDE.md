# TaskPulse Pro — Google Play Store & Apple App Store Publishing Guide

## 1. Prerequisites
- Node.js 20+
- **Android (Google Play Store):** Android Studio + Google Play Console account ($25 one-time)
- **iOS (App Store):** macOS with Xcode 15+ + Apple Developer Program ($99/year)

## 2. Build Native Projects (Capacitor 6)
Run inside this unzipped folder:
```bash
npm install
npm run cap:add:android
npm run cap:add:ios
npm run cap:sync
```

## 3. Add Required Mic & Camera Permissions
- **Android:** Copy the permissions from `native-configs/AndroidManifest.permissions.xml` into `android/app/src/main/AndroidManifest.xml`.
- **iOS:** Copy the usage strings from `native-configs/Info.plist.permissions.xml` into `ios/App/App/Info.plist`.

## 4. App Icons & Signing
- Export `www/icon.svg` to a **1024×1024 PNG** (no transparency for App Store) and **512×512 PNG** (Google Play Store).
- Generate native assets: `npx @capacitor/assets generate`.

## 5. Publish to Google Play Store (.aab)
1. Run `npm run open:android`.
2. In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)**.
3. Upload the `.aab` file to **Google Play Console → Production / Internal testing**.
4. Complete the Data Safety form (declare Microphone/Audio, optional Camera, and Crypto/AI disclosures).

## 6. Publish to Apple App Store (.ipa)
1. Run `npm run open:ios` (on macOS).
2. In Xcode: select your Team under **Signing & Capabilities**.
3. **Product → Archive → Distribute App → App Store Connect**.
4. Fill in App Privacy labels, include a privacy policy URL, and submit for TestFlight / App Store Review.

## 7. App Review Compliance Checklist
- Never embed live exchange API secrets or Nuance master `nk_...` keys inside `www/index.html`.
- Deploy `api/nuance-token.js`, `api/crypto-trade.js`, and `api/auto-reply.js` to Vercel/Netlify with environment variables.
- Include a clear financial risk disclaimer if enabling live crypto trading, and keep the Nuance biometric consent checkbox active before mic/camera streaming.
