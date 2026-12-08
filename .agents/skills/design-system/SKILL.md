---
name: design-system
description: >-
  Chessley Chess.com-inspired Game Review & Analysis Design System.
  Defines the warm charcoal surface palette, signature green 3D buttons,
  board presets, move classification colors, and 3-column workstation layout.
---

# Chessley Chess.com Design System

Chessley follows the visual language, color palette, and 3-column Game Review & Analysis layout of Chess.com Dark Mode.

## 1. Color Tokens

### Surfaces
- `--bg-canvas`: `#302e2b` (Main stage)
- `--bg-sidebar`: `#262421` (Left rail, right analysis panel, modals)
- `--bg-surface-2`: `#21201d` (Headers, footers, control bars, chart backdrop)
- `--bg-row-alt`: `#2b2926` (Zebra-striped move list alternate rows)
- `--bg-surface-3`: `#363431` (Inputs, secondary buttons, hovered cells)
- `--bg-surface-active`: `#484541` (Active move highlight)

### Brand & Actions
- `--chess-green`: `#81b64c`
- `--chess-green-hover`: `#95c65f`
- `--chess-green-shadow`: `#45753c`

### Move Classifications
- Brilliant (`!!`): `#1baca6`
- Great (`!`): `#5c8bb0`
- Best (`★`) / Excellent (`✓`): `#96bc4b`
- Good (`✓`): `#95af8a`
- Book (`📖`): `#a88865`
- Inaccuracy (`?!`): `#f7c631`
- Mistake (`?`): `#ffa459`
- Blunder (`??`): `#fa412d`
- Miss (`✕`): `#ff7769`

## 2. Layout Architecture
- **Desktop (`> 1024px`)**: 3-column grid (`152px` left rail, flexible centered board stage, `420px` right analysis/review sidebar).
- **Mobile / Tablet (`<= 1024px`)**: Sticky compact header, centered board stack, move navigation controls, and tabbed analysis/review drawer.
