# Memory Ticket

A personal, 100% offline-first Android app built with **Expo (SDK 58, React Native, TypeScript)** that turns your photos into customizable, collectible ticket stubs.

## Features

- **Ticket Customization Studio**:
  - **5 Vector Silhouettes**: `Scalloped`, `Cinema`, `Boarding Pass`, `Postage Stamp`, and `Archival Minimal`.
  - **10 Collectible Paper Stocks**: Classic White, Warm Cream, Vintage Kraft, Soft Sage, Blush, Sky Ticket, Buttercream, Terracotta, Ink Navy, and Midnight.
  - **5 Bundled Font Pairings**: Classic, Editorial (`Playfair Display`), Typewriter (`Space Mono`), Journal (`Caveat`), and Modern (`Space Grotesk`).
  - **4 Photo Frames & 5 Analog Mood Tints**: Sharp, Rounded, 35mm Film (with sprocket holes), and Gallery Mat + Warm Film, Cool Fade, Golden Hour, and Soft Vignette overlays (100% identical in PNG exports).
  - **Personal Extras**: Optional 1–5 star rating, Stamp / Vector SVG Barcode / Minimal footer modes, and optional uppercase stub tagline (e.g., `ADMIT ONE`, `19:30`).
- **App-Wide Themes & Modern Floating Dock**:
  - **4 Surface Modes**: Dark Charcoal, True AMOLED Black, Light, and System.
  - **7 App Accent Colors**: Violet, Rose, Amber, Emerald, Ocean, Coral, and Monochrome.
  - **Floating Pill Bottom Bar**: Modern hovering dock (`Tickets` | centered `+` Create | `Settings`) with instant photo/gallery capture from any tab.
- **Branded Splash Screen & Custom Icons**: Custom scalloped-ticket app icon + animated Reanimated/SVG first-open welcome splash and snappy repeat-launch transition.
- **Camera + Gallery with EXIF Auto-Fill & Interactive 4:5 Cropper**: Automatically extracts photo date & GPS city name before cropping (preserving EXIF) with smooth pinch-to-zoom & pan framing.
- **Gallery, Filters, Export & Full ZIP Backup**: 2-column grid of custom ticket silhouettes, Throwback / On This Day card, search & filters (Year, Category, With Quote, Rated), high-res PNG save/share, and full `.zip` backup/restore in Settings.

## Development & Phone Testing (Expo Go — 0 EAS Builds Used)

1. Install **Expo Go** on your Android phone from the Google Play Store.
2. Start the dev server on your PC:
   ```powershell
   npm start
   ```
3. Scan the QR code with **Expo Go** on your phone (make sure PC and phone are on the same Wi-Fi, or run `npx expo start --tunnel`).

## Local Verification Commands

```powershell
npm test                                    # Run 37 unit tests across 7 suites
npx tsc --noEmit                            # Strict TypeScript check
npx expo-doctor                             # Verify Expo SDK 58 & config health (20/20)
npx expo export --platform android          # Verify Android Hermes bundle builds cleanly
```

## Building Your Standalone Production Android APK (Uses 1 EAS Build)

Only run this once you've verified everything in **Expo Go** to preserve your 15/month free EAS build quota:

```powershell
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

When the cloud build completes, open the link / scan the QR code on your Android phone to download and install the permanent `.apk` directly—no Play Store or Android Studio required.
