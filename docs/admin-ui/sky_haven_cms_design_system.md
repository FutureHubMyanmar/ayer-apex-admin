---
name: "Sky Haven CMS — Crimson Precision"
description: "A clean, systematic enterprise property and visitor management design system anchored by #f6f6f6 neutral canvas, #b0163f primary crimson, and #ce214b gradient accents."
---

## Overview

Sky Haven CMS is an enterprise property and visitor operations platform built for building managers, front-desk receptionists, and security supervisors. The visual language is **Corporate / Modern** with a **systematic, high-clarity** structure: a soft `#f6f6f6` neutral canvas supports crisp white surface cards, while a bold crimson primary (`#b0163f`) and rose-crimson gradient (`#ce214b` to `#b0163f`) anchor primary actions, active navigation, and overview banners.

Every screen prioritizes scannability, predictable spatial rhythm, and user-centered task completion—surfacing actionable queues and quick-entry workflows directly alongside live telemetry.

## Colors

The palette preserves the exact user-specified brand and surface hexes (`#f6f6f6` background, `#b0163f` primary / gradient 2, `#ce214b` gradient 1) paired with neutral tonal steps for typography and borders, plus accessible semantic status tokens for visitor states (Checked In, Pending Approval, Arrived, Active).

- **Primary & Gradient 2 (`#b0163f`):** Core brand action color for primary buttons, active navigation indicators, chart series, and gradient end-stop.
- **Gradient 1 (`#ce214b`):** Vibrant crimson-rose start-stop for hero module banners and primary CTA gradients.
- **Background (`#f6f6f6`):** Global application canvas providing soft separation behind elevated white cards.
- **Surface (`#FFFFFF`):** Primary card, sidebar, header, and table container surface.

```yaml
colors:
  primary: "#b0163f"
  on-primary: "#FFFFFF"
  gradient-1: "#ce214b"
  gradient-2: "#b0163f"
  primary-container: "#FFECED"
  on-primary-container: "#400010"
  bg: "#f6f6f6"
  surface: "#FFFFFF"
  on-surface: "#1A1C1C"
  surface-variant: "#F1F1F1"
  on-surface-variant: "#5D5F5F"
  outline: "#767777"
  outline-variant: "#E2E2E2"
  success: "#0A6B53"
  on-success: "#FFFFFF"
  success-container: "#BBFFE4"
  on-success-container: "#002117"
  warning: "#9A5B00"
  on-warning: "#FFFFFF"
  warning-container: "#FFF3D6"
  on-warning-container: "#3D2200"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#410002"
  info: "#2A5885"
  on-info: "#FFFFFF"
  info-container: "#E8F1FA"
  on-info-container: "#102A43"
```

## Typography

A three-family technical pairing optimized for operational dashboards: **Red Hat Display** for crisp geometric headings and KPI numerals, **Commissioner** for high-legibility UI labels and body copy, and **Reddit Mono** for timestamps, pass IDs, and tabular metrics.

```yaml
typography:
  display-lg:
    fontFamily: "Red Hat Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Red Hat Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Red Hat Display"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Red Hat Display"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "Reddit Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The desktop workspace uses a persistent `248px` left navigation rail paired with a fluid main content area (`max-w-[1440px]`) on a strict `8px` spacing grid (with `4px` micro-steps). Cards are arranged in a 12-column CSS Grid with `20px`–`24px` gutters (`gutter-lg`), ensuring equal-height rows and generous breathing room.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established through **tonal surface contrast** (`#FFFFFF` cards resting on the `#f6f6f6` canvas) and crisp `1px` `outline-variant` (`#E2E2E2`) hairline borders. Shadows are kept ultra-subtle (`0 1px 2px rgba(26, 28, 28, 0.04)`) for cards and slightly lifted only for interactive dropdowns or primary gradient banners.

## Shapes

A systematic, modern-enterprise corner radius scale: `8px` (`DEFAULT`) for buttons, inputs, and nav items; `12px` (`md`) for standard dashboard cards and panels; `16px` (`lg`) for the hero overview banner; and `9999px` (`full`) for status pills and avatar badges.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate. Hover and focus transitions on buttons, table rows, and navigation items resolve in `150ms` using `ease-out` on color, opacity, and transform only.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, operational, and calm. Labels communicate live status and next action without filler.
- **Capitalisation:** Sentence case for headings, buttons, and table headers; uppercase tracking only for compact status badges.
- **Button Labels:** Verb-first action labels (`Register visitor`, `Approve pass`, `Export report`, `Refresh data`).
- **Numbers & Timestamps:** All counts, percentages, and timestamps use `tabular-nums` and consistent `DD MMM YYYY, HH:mm MMT` formatting.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
