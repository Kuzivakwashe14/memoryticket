# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

Single owner (personal, private use) capturing everyday moments and milestones on an Android phone and collecting them as customizable ticket stubs.

## Product Purpose

Turn personal photos into collectible, customizable ticket stubs stored in a private gallery that is easy to browse, filter, revisit through throwback moments, export as images, and back up locally.

## Positioning

A 100% offline-first personal keepsake cabinet for Android — no accounts, no cloud sync, and no social feeds — combining quick camera/gallery capture with EXIF date and location auto-fill, rich ticket-stub customization, and 1:1 matching PNG exports.

## Operating Context

Portrait-oriented Android phone use (verified in Expo Go and distributed to the owner's device as a standalone Android APK). Core flows: capture a photo or pick one from the gallery, extract EXIF date and GPS city before cropping to 4:5, customize the ticket stub, save to on-device SQLite and local photo storage, browse/search/filter the collection or cycle throwback memories, export individual stubs as PNGs, and run full `.zip` backup/restore from Settings.

## Capabilities and Constraints

- 100% offline-first with zero accounts or cloud services; all tickets, photos, and `.zip` backups stay local on the device.
- Android-only portrait Expo (SDK 58, React Native, TypeScript) app (`com.personal.memoryticket`).
- Automatic EXIF date and GPS location extraction prior to image cropping, with manual editing supported.
- Ticket Customization Studio (silhouettes, paper stocks, font pairings, photo frames, mood tints, optional 1–5 star rating, footer modes, and optional stub tagline) must export PNGs that match the on-screen ticket stub identically.
- Gallery supports search, filtering (Year, Category, With Quote, Rated), Throwback / On This Day resurfacing, and quick ticket creation from any tab.
- Device permissions scoped to Camera, Media Library (read photos and save PNG exports), and optional Location while in use.

## Brand Commitments

- Name: **Memory Ticket** (`memory-ticket`, URL scheme `memoryticket`).
- Existing custom app icon, adaptive Android icon layers, and splash assets in `assets/` (`icon.png`, `splash-icon.png`, `android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png`).

## Evidence on Hand

- Working Expo app in `src/` with Gallery Home (`src/app/(tabs)/index.tsx`), Create/Edit Ticket (`src/app/create.tsx`), Ticket Detail (`src/app/ticket/[id].tsx`), and Settings (`src/app/(tabs)/settings.tsx`).
- Custom icon and splash assets in `assets/`.
- Unit tests in `tests/`.
- No public marketing site, testimonials, or cloud backend; future work must not invent social proof, accounts, or cloud sync claims.

## Product Principles

- **Private and offline by default:** Every memory, exported PNG, and `.zip` backup remains on-device under the owner's full control.
- **Fast capture with smart defaults:** Extract EXIF date and location automatically so saving a memory feels effortless, while keeping every detail editable.
- **Faithful archival output:** What the owner designs in the ticket studio must match the exported PNG and survive full `.zip` backup and restore intact.
- **Built for revisiting:** Search, filters, and throwback resurfacing keep the personal collection rewarding to browse over time.
