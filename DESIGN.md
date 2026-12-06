---
name: Memory Ticket
description: Tactile Gallery Vitrine — borderless obsidian-first Android keepsake vault where monochrome ink anchors actions and user photos carry all color.
colors:
  obsidian-ground: "#0B0B0D"
  obsidian-tray: "#151518"
  obsidian-elevated: "#1F1F24"
  obsidian-subtle: "#1A1A1E"
  amoled-ground: "#000000"
  amoled-tray: "#101012"
  alabaster-ground: "#F2F1EC"
  alabaster-tray: "#FFFFFF"
  alabaster-elevated: "#E8E6DF"
  alabaster-subtle: "#F7F6F2"
  chalk-ink: "#F5F4F0"
  obsidian-ink: "#121214"
  ash-secondary: "#B4B3AE"
  stone-muted: "#8E8D88"
  slate-secondary-light: "#4A4A4F"
  pebble-muted-light: "#666560"
  moss-dark: "#63A375"
  ochre-dark: "#D8A24E"
  terracotta-dark: "#DC7B5C"
  signal-dark: "#E05A5A"
  slate-dark: "#7BA1C2"
  plum-dark: "#A88ECF"
  success-dark: "#4FA87B"
  danger-dark: "#E05A5A"
  stat-tint-a-dark: "#17171D"
  stat-tint-b-dark: "#151B18"
  stat-tint-c-dark: "#1B1815"
typography:
  display-lead:
    fontFamily: "SpaceGrotesk_400Regular, sans-serif"
    fontSize: "28px"
    fontWeight: 400
    lineHeight: "34px"
    letterSpacing: "-0.7px"
  display-strong:
    fontFamily: "SpaceGrotesk_700Bold, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: "34px"
    letterSpacing: "-0.8px"
  headline:
    fontFamily: "SpaceGrotesk_700Bold, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: "26px"
    letterSpacing: "-0.4px"
  section-title:
    fontFamily: "SpaceGrotesk_700Bold, sans-serif"
    fontSize: "15.5px"
    fontWeight: 700
    lineHeight: "21px"
    letterSpacing: "-0.2px"
  title:
    fontFamily: "Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: "22px"
    letterSpacing: "-0.2px"
  body:
    fontFamily: "Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "21px"
  label:
    fontFamily: "Roboto, sans-serif"
    fontSize: "13.5px"
    fontWeight: 600
    lineHeight: "18px"
    letterSpacing: "-0.1px"
  caption:
    fontFamily: "Roboto, sans-serif"
    fontSize: "12.5px"
    fontWeight: 500
    lineHeight: "17px"
  stat:
    fontFamily: "SpaceGrotesk_700Bold, sans-serif"
    fontSize: "25px"
    fontWeight: 700
    lineHeight: "30px"
    letterSpacing: "-0.6px"
rounded:
  sm: "10px"
  md: "14px"
  lg: "18px"
  xl: "24px"
  sheet: "28px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.chalk-ink}"
    textColor: "{colors.obsidian-ground}"
    rounded: "{rounded.pill}"
    height: "52px"
    padding: "0 24px"
  button-circle-control:
    backgroundColor: "{colors.obsidian-tray}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.pill}"
    size: "48px"
  fab-create:
    backgroundColor: "{colors.chalk-ink}"
    textColor: "{colors.obsidian-ground}"
    rounded: "{rounded.pill}"
    size: "56px"
  chip-active:
    backgroundColor: "{colors.chalk-ink}"
    textColor: "{colors.obsidian-ground}"
    rounded: "{rounded.pill}"
    padding: "8px 15px"
  chip-inactive:
    backgroundColor: "{colors.obsidian-tray}"
    textColor: "{colors.ash-secondary}"
    rounded: "{rounded.pill}"
    padding: "8px 15px"
  card-tray:
    backgroundColor: "{colors.obsidian-tray}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.xl}"
    padding: "16px"
  input-search:
    backgroundColor: "{colors.obsidian-tray}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 16px"
  dock-nav:
    backgroundColor: "{colors.obsidian-tray}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.pill}"
    height: "58px"
    padding: "0 5px"
---

# Design System: Memory Ticket

## Overview

**Creative North Star: "The Tactile Gallery Vitrine"**

Memory Ticket is a private, 100% offline Android keepsake archive designed to recede behind the owner's photographs and physical-feel ticket stubs. The interface treats the phone screen like a museum display tray: deep matte obsidian by default (with a pitch-black AMOLED mode and a warm gallery alabaster light companion), sculpted borderless containers, and monochrome high-contrast ink actions so the 10 customizable paper stocks and photographs inside `TicketStub` carry all the visual color.

The visual system explicitly rejects default AI-generated dark-mode templates — cool purple-slate surfaces, neon violet drop-shadow glows, repetitive 1px wireframe borders around every card, and uppercase eyebrow badges stacked above headings. Every interactive surface obeys Android thumb-first ergonomics (48dp minimum touch targets, edge-to-edge safe-area insets, native System Back dismissal, and font-scale resilience).

**Key Characteristics:**
- **Obsidian-first with an Alabaster twin:** Matte dark obsidian ground by default, paired with AMOLED pitch and warm stone-alabaster light surfaces.
- **Monochrome Ink primary actions:** Chalk ink on dark and Obsidian ink on light anchor active pills, primary CTAs, and the floating `+` FAB, alongside six muted archival accent palettes in Settings.
- **Borderless tonal layering:** Surfaces separate through calm tonal elevation and generous 24–28dp corner radii instead of uniform 1px wireframe strokes.
- **Editorial mixed-weight headers:** `Space Grotesk` pairs regular muted lead words with bold primary-ink anchors and tabular numerals, while body copy and controls stay in crisp native Roboto.
- **Separated circular FAB + floating pill dock:** A standalone 56dp circular `+` control sits beside a compact pill switcher for `Tickets` and `Settings`.
- **Sacred ticket canvas:** `TicketStub` and `MiniTicketCard` silhouettes, paper stocks, font pairings, and transparent-edge 1:1 PNG `ViewShot` captures stay completely isolated from app-chrome theming.

## Colors

The palette is strictly restrained and neutral-led so user photography and custom paper stocks never compete with interface chrome.

### Primary
- **Chalk Ink (Dark Default)** (`chalk-ink`): Primary action fill, active filter pills, segmented selection pills, and the separated circular `+` FAB on Dark and AMOLED surfaces, paired with **Obsidian Ground** (`obsidian-ground`) foreground ink.
- **Obsidian Ink (Light Companion)** (`obsidian-ink`): Primary action fill and active pills on Alabaster Light surfaces, paired with warm off-white foreground ink.
- **Curated Editorial Accents (Optional in Settings)**: **Moss** (`moss-dark`), **Ochre** (`ochre-dark`), **Terracotta** (`terracotta-dark`), **Signal** (`signal-dark`), **Slate** (`slate-dark`), and **Plum** (`plum-dark`), each calibrated with dedicated dark/light shades maintaining at least 5.3:1 contrast on active fills.

### Neutral
- **Obsidian Ground / Tray / Elevated / Subtle** (`obsidian-ground`, `obsidian-tray`, `obsidian-elevated`, `obsidian-subtle`): Four-step neutral obsidian ramp for the default dark shell, with **AMOLED Ground / Tray** (`amoled-ground`, `amoled-tray`) for true-black OLED displays.
- **Alabaster Ground / Tray / Elevated / Subtle** (`alabaster-ground`, `alabaster-tray`, `alabaster-elevated`, `alabaster-subtle`): Warm stone-porcelain ramp for daytime light mode, where crisp white cards lift naturally off the warm alabaster canvas.
- **Text Hierarchy** (`chalk-ink` / `ash-secondary` / `stone-muted` in dark; `obsidian-ink` / `slate-secondary-light` / `pebble-muted-light` in light): Every text token clears WCAG AA (>=4.6:1) against its ground and card surfaces.
- **Tonal Metric Tints** (`stat-tint-a-dark`, `stat-tint-b-dark`, `stat-tint-c-dark` and warm pastel light counterparts): Whisper-tinted neutral surfaces reserved exclusively for Settings' three collection telemetry tiles (`Tickets`, `Places`, `Storage`).
- **Semantic States** (`success-dark`, `danger-dark`): Calibrated muted emerald for GPS/offline confirmation and muted crimson for isolated destructive actions (`Delete Ticket`).

### Named Rules
**The Photos Own Color Rule.** App chrome defaults to monochrome Ink and neutral surfaces; never flood backgrounds, card borders, or drop shadows with saturated accent hues.

**The Single Accent Slot Rule.** Accent color applies only to primary CTAs, active selections, and focused input rings — never to inactive borders, decorative halos, or ambient glows.

## Typography

**Display Font:** Space Grotesk (`SpaceGrotesk_400Regular`, `SpaceGrotesk_700Bold` with `fontWeight: 'normal'` on Android to prevent faux-bold synthesis)
**Body Font:** System Android sans (Roboto)

**Character:** Editorial geometric display headings pair a muted regular lead word (`Memory`, `Your`) with a tight-tracked bold anchor (`Ticket`, `Settings`), while native Roboto handles body copy, form fields, tabs, and filter controls for instantaneous Android scanability and system font-scale legibility.

### Hierarchy
- **Display Lead & Strong** (`display-lead` / `display-strong`, 28px/34px): Mixed-weight top-of-screen titles (`Memory Ticket`, `Your Settings`, Splash wordmark).
- **Headline** (`headline`, 20px/26px): Bottom sheet titles (`Add Memory`, `Restyle Ticket`, `Memory Photo`) and empty-state anchors.
- **Section Title** (`section-title`, 15.5px/21px): Title-case group headings (`Appearance`, `New Ticket Defaults`, `Backup & Restore`, `Details`).
- **Title** (`title`, 16px/22px): Primary item titles inside `ThrowbackCard` and modal headers.
- **Body & Label** (`body` 15px/21px, `label` 13.5px/18px): Form inputs, action rows, navigation tabs, and filter chips.
- **Caption** (`caption`, 12.5px/17px): Metadata lines, helper descriptions, and tabular date/count readouts.
- **Stat Numerals** (`stat`, 25px/30px, tabular-nums): Oversized numeric counters in Settings metric tiles (`Tickets`, `Places`, `Storage`).

### Named Rules
**The Zero Eyebrow Rule.** Never place uppercase micro-labels or kickers above headings. Title-case headings and card titles carry their own hierarchy without preamble.

**The Tabular Figures Rule.** Every count badge, year chip, character counter, date readout, and storage metric uses `tabular-nums` so numbers align cleanly and never jitter.

## Layout

Memory Ticket is a portrait-only Android phone interface using a `16px` (`SPACING.lg`) horizontal gutter across all screens, `14px` column and row gaps on the 2-column ticket grid, and `24px` (`SPACING.xl`) separation between major vertical sections. Top headers clear `insets.top`, scrollable lists reserve `FLOATING_TAB_BAR_CLEARANCE (104px) + insets.bottom` so content never hides behind the floating dock, and `KeyboardAvoidingView` protects form editing on Create/Edit. Every interactive control satisfies Android's `48×48dp` minimum tap target (via explicit sizing or `hitSlop`) and adapts cleanly down to 360dp widths at `1.3x` system font scale using `minWidth`/`minHeight`, `flexShrink`, and bounded `maxFontSizeMultiplier` on compact dock/stat labels.

## Elevation & Depth

Depth is primarily tonal rather than shadowed. Ground, tray, subtle inset, and elevated control tones establish clear spatial hierarchy on both Obsidian Dark and Alabaster Light without wrapping cards in `1px` borders. Shadows are reserved strictly for floating overlay chrome in Light mode (`FloatingTabBar`, Ticket Detail circular floating buttons) and the Splash ticket emblem.

### Named Rules
**The Declare Elevation Once Rule.** Never combine a `1px` border with a wide drop shadow on the same surface. Floating navigation chrome uses a soft neutral offset shadow (with no border) in Light mode, and a quiet hairline stroke (with no muddy black drop shadow) in Dark and AMOLED modes.

**The Zero Colored Glow Rule.** Never apply `shadowColor: palette.accent` to buttons, FABs, or splash emblems.

## Shapes

The system pairs generous soft-organic containers (`RADIUS.xl` = `24px` cards and pedestals, `RADIUS.sheet` = `28px` bottom sheets) with pure circular utility buttons (`44–56px` diameter) and full pill controls (`RADIUS.pill` = `999px`) for search, filter chips, studio tabs, segmented controls, and primary CTAs. Form inputs and compact square cards (font/style tiles, star buttons) step down cleanly to `14–18px` (`RADIUS.md` / `RADIUS.lg`). Ticket silhouette scallops, notches, and postage perforations belong exclusively to `TicketStub` and `MiniTicketCard`.

## Components

Controls feel tactile, calm, and unmistakably interactive without ornamental clutter.

### Buttons
- **Primary Pill CTA (`button-primary`):** Full pill (`999px`), `52–54px` height, solid Ink fill (`palette.accent`) with inverted high-contrast text (`palette.accentOnColor`), pressed fill shift (`palette.accentPressed`), disabled opacity `0.35`.
- **Circular Icon Control (`button-circle-control`):** `48×48px` (or `52×52px` on Ticket Detail dock) circle on `palette.surface` (or `palette.surfaceElevated` inside cards), shifting to `palette.surfaceElevated` on press.
- **Separated Create FAB (`fab-create`):** `56×56px` solid Ink circle positioned beside the floating navigation pill, scaling subtly (`0.94`) on press.

### Chips
- **Filter & Studio Pills (`chip-active`, `chip-inactive`):** Borderless full pills (`minHeight: 38px` + vertical `hitSlop` to `48dp`), solid Ink fill when selected and quiet tonal tray fill when unselected.

### Cards / Containers
- **Sculpted Tonal Tray (`card-tray`):** `24px` radius, `palette.surface` fill over `palette.background`, zero border and zero shadow at rest, `16px` internal padding. Nested controls inside a tray step to `palette.surfaceSubtle` or `palette.surfaceElevated` rather than nesting a second card of the same color.
- **Throwback Card:** Borderless `24px` tray pairing the ticket's own 4:5 framed paper thumbnail on the left, title-first text hierarchy in the middle, and a circular shuffle button on the right.

### Inputs / Fields
- **Pill Search (`input-search`):** `48px` height full pill on `palette.surface`, borderless at rest with a `1.5px` Ink focus stroke (`palette.accent`) and a `48dp`-hitSlop clear button.
- **Form Fields:** `50px` minimum height, `14px` radius (`RADIUS.md`), `palette.surfaceSubtle` fill inside the `palette.surface` Details card, `1.5px` focus-only border.

### Navigation
- **Separated Floating Dock (`dock-nav`):** Anchored cleanly above `insets.bottom`, pairing the `56px` circular `+` button with a `58px`-tall floating pill housing `48px`-tall `Tickets` and `Settings` tabs (`flexShrink: 1`, `maxWidth: '100%'`).
- **Bottom Sheets (`AddMemorySheet`, Detail Restyle, Photo Picker):** `28px` top corners, `40×4px` drag handle, borderless tonal rows with circular icon medallions, native Android Back dismissal, and deliberately isolated `Delete Ticket` row separated from non-destructive actions.

### Signature Component: Open Gallery Detail Stage
Ticket Detail strips boxed top bars and hairline-divided footers, leaving two floating `48px` circular controls (`Back`, `Restyle/More`) at the top and a `52px` Download / `Edit Ticket` / Share dock at the bottom so the physical `<TicketStub>` (wrapped in transparent `<ViewShot>`) commands the center stage uninterrupted.

## Do's and Don'ts

### Do:
- **Do** keep `TicketStub` and `MiniTicketCard` styling, paper stocks, and 1:1 transparent-edge PNG `ViewShot` output untouched when evolving app chrome.
- **Do** ensure every interactive control (chips, clear icons, inline text buttons, segmented items) achieves at least a `48×48dp` Android touch target via sizing or `hitSlop`.
- **Do** supply `progressBackgroundColor={palette.surface}` on Android `RefreshControl` and explicit `<StatusBar style="light" />` inside always-dark modals like `TicketCropper`.
- **Do** use `minWidth`/`minHeight` rather than fixed pixel widths on labeled swatches and cards so `1.3x` Android font scaling never clips text.
- **Do** isolate destructive actions (`Delete Ticket`) with clear vertical separation and muted semantic danger tokens.

### Don't:
- **Don't** reintroduce neon violet defaults, cool purple-slate dark backgrounds (`#0A0A0D` / `#141419`), or colored drop-shadow halos (`shadowColor: palette.accent`).
- **Don't** place uppercase eyebrow/kicker labels above headings or card titles.
- **Don't** wrap every card, input, or chip in uniform `1px` wireframe borders or combine `1px` borders with wide drop shadows.
- **Don't** use monospace fonts as decorative chrome outside actual ticket stub typography.
- **Don't** set `fontWeight: '700'` on top of `SpaceGrotesk_700Bold` on Android (keep `fontWeight: 'normal'` to avoid faux-bold rendering).
