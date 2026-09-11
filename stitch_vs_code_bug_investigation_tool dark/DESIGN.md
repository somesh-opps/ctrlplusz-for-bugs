---
name: Dark+ Developer Webview
colors:
  surface: '#131313'
  surface-dim: '#131313'
  surface-bright: '#393939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1b1b1c'
  surface-container: '#202020'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353535'
  on-surface: '#e5e2e1'
  on-surface-variant: '#c0c7d3'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#303030'
  outline: '#8a919d'
  outline-variant: '#404751'
  surface-tint: '#9fcaff'
  primary: '#9fcaff'
  on-primary: '#003258'
  primary-container: '#007acc'
  on-primary-container: '#ffffff'
  inverse-primary: '#0061a4'
  secondary: '#6fdd78'
  on-secondary: '#00390e'
  secondary-container: '#01872e'
  on-secondary-container: '#f7fff1'
  tertiary: '#ffb4ac'
  on-tertiary: '#690007'
  tertiary-container: '#da3b36'
  on-tertiary-container: '#ffffff'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#d1e4ff'
  primary-fixed-dim: '#9fcaff'
  on-primary-fixed: '#001d36'
  on-primary-fixed-variant: '#00497d'
  secondary-fixed: '#8bfb91'
  secondary-fixed-dim: '#6fdd78'
  on-secondary-fixed: '#002106'
  on-secondary-fixed-variant: '#005319'
  tertiary-fixed: '#ffdad6'
  tertiary-fixed-dim: '#ffb4ac'
  on-tertiary-fixed: '#410002'
  on-tertiary-fixed-variant: '#93000d'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353535'
typography:
  headline-xl:
    fontFamily: Geist
    fontSize: 1.75rem
    fontWeight: '600'
    lineHeight: 2.25rem
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Geist
    fontSize: 1.375rem
    fontWeight: '600'
    lineHeight: 1.75rem
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Geist
    fontSize: 1.125rem
    fontWeight: '600'
    lineHeight: 1.5rem
  title-md:
    fontFamily: Geist
    fontSize: 0.9375rem
    fontWeight: '500'
    lineHeight: 1.375rem
  body-md:
    fontFamily: Geist
    fontSize: 0.8125rem
    fontWeight: '400'
    lineHeight: 1.25rem
  body-sm:
    fontFamily: Geist
    fontSize: 0.75rem
    fontWeight: '400'
    lineHeight: 1.125rem
  code-md:
    fontFamily: JetBrains Mono
    fontSize: 0.8125rem
    fontWeight: '400'
    lineHeight: 1.375rem
  code-sm:
    fontFamily: JetBrains Mono
    fontSize: 0.6875rem
    fontWeight: '400'
    lineHeight: 1.125rem
  label-md:
    fontFamily: Geist
    fontSize: 0.75rem
    fontWeight: '500'
    lineHeight: 1rem
  label-mono:
    fontFamily: JetBrains Mono
    fontSize: 0.6875rem
    fontWeight: '500'
    lineHeight: 0.875rem
    letterSpacing: 0.04em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 0.75rem
  gutter-compact: 0.5rem
  margin: 1rem
  margin-compact: 0.5rem
  space-xs: 0.125rem
  space-sm: 0.25rem
  space-md: 0.5rem
  space-lg: 0.75rem
  space-xl: 1rem
---

## Brand & Style

This design system targets developers, engineering leads, and DevOps specialists operating within an embedded VS Code webview or tightly coupled browser extension ecosystem. The visual language captures the trusted ergonomics of the classic Dark+ IDE theme: focused, dense, utilitarian, and low-fatigue. 

The aesthetic is grounded in industrial minimalism combined with developer-focused precision. Surfaces emulate native IDE chrome through strict 1px framing, low-contrast panel separation, and high typographic discipline. By prioritizing raw clarity over decorative flourishes, the interface recedes to let source code, AST trees, telemetry panels, and diagnostic outputs remain the primary focus.

## Colors

The palette reproduces the VS Code Dark+ color logic with strict roles for canvas backgrounds, surface hierarchies, boundary lines, and diagnostic status cues.

### Canvas & Surface Hierarchies
- **Root Background (`#181818`)**: Used for root container shells, bottom panels, and status bars.
- **Editor Base Canvas (`#1e1e1e`)**: Default background for the main webview viewport and primary content sections.
- **Card Base Surface (`#252526`)**: Structural container surface for cards, collapsible trees, tables, and sidebars.
- **Card Elevated Surface (`#2d2d30`)**: Elevated dropdown popovers, context menus, tooltips, and hovered list items.

### Borders & Separators
- **Subtle Border (`#383838`)**: Default 1px outline for interior dividers, table grid lines, and unselected panel edges.
- **Strong Border (`#454545`)**: Focused borders, active tabs, modal seams, and structural card outlines.

### Typography Colors
- **Foreground Primary (`#cccccc`)**: Standard body text, active labels, and general content.
- **Foreground Elevated (`#ffffff`)**: Active breadcrumbs, key headers, selected items, and bold callouts.
- **Foreground Secondary (`#858585`)**: Secondary descriptions, file metadata, line numbers, and placeholder text.

### Semantics & Status
- **Primary Accent (`#007acc`)**: Primary actions, link states, active tab highlights, and focus rings.
- **Diff Added / Success (`#2ea043`)**: Additions, passing test indicators, and successful build pipelines.
- **Diff Removed / Diagnostic Error (`#f85149`)**: Compiler errors, failing test suites, and destructive triggers.
- **Diagnostic Warning (`#d29922`)**: Warnings, linting notices, and stale cache warnings.

## Typography

Typography relies on a bifurcated pair: **Geist** handles human-interface prose, menus, and structural labels with crisp neo-grotesque clarity, while **JetBrains Mono** powers syntax tokens, inline diffs, telemetry keys, and terminal-adjacent metrics.

Sizes default to a dense IDE scale (11–13px / `0.6875rem`–`0.8125rem` for general working elements) to optimize real estate in restricted webview sidebars and split-window panels. Use `code-md` for interactive code snippets and single-line command prompts; reserve `label-mono` for diagnostic tags, commit hashes, and badge metrics.

## Layout & Spacing

The layout model is driven by a flexible, dockable grid structure optimized for nested pane layouts, split panels, and contextual inspectors. Spacing adheres to a dense 4px base increment (`0.25rem`), discarding generous marketing-style whitespace in favor of rapid visual scanning.

### Grid & Density Modes
- **Compact Viewport (< 600px width / Secondary Sidebar)**: Gutters collapse to `gutter-compact` (`0.5rem`), outer boundaries to `margin-compact` (`0.5rem`). Stack all auxiliary controls vertically; collapse multi-column key-value metrics into single-column rows.
- **Expanded Viewport (≥ 600px width / Editor Tab Webview)**: Operates on a dynamic multi-pane fluid model with `gutter` (`0.75rem`) and `margin` (`1rem`). Data grids and key-value inspect panes can stretch to fill column splits (50/50, 60/40, or 70/30).

## Elevation & Depth

This design system avoids soft, decorative shadows in favor of **tonal layering coupled with low-contrast 1px outlines**. Visual separation mimics native desktop IDE UI paradigms.

### Surface Tiers
1. **Tier 0 (Root Canvas - `#181818`)**: Root viewport frames, status ribbons, and collapsed sidebar channels.
2. **Tier 1 (Default Canvas - `#1e1e1e`)**: Primary viewpane, editor webview base layer, and log viewers.
3. **Tier 2 (Structured Panel - `#252526`)**: Cards, collapsible accordions, list-tree containers, and input fields. Outlined with 1px solid `#383838`.
4. **Tier 3 (Floating Overlays - `#2d2d30`)**: Popovers, command palettes, autocompletion menus, and context menus. Outlined with 1px solid `#454545`, supported by a direct, low-bleed drop shadow: `0 4px 8px rgba(0, 0, 0, 0.45)`.

Focus states reject fuzzy glows; elements render a sharp 1px outline in `#007acc` with an optional 1px outer transparent offset.

## Shapes

The geometric framework is strictly controlled between `0px` and `4px` to fit inside the sharp architectural styling of VS Code.

- **4px (`roundedness: 1` / `0.25rem`)**: Standard for buttons, input fields, contextual cards, badges, and code blocks.
- **2px (`0.125rem`)**: Internal sub-elements such as checkboxes, radio inner pips, and split-button toggles.
- **0px (Sharp)**: Panel view headers, window split gutters, tab headers, and table row selections.
- Fully rounded pills are explicitly prohibited to prevent consumer-app aesthetics from diluting developer ergonomics.

## Components

### Buttons
- **Primary**: Background `#007acc`, text `#ffffff`, border none, border-radius `4px`, padding `4px 12px`, font `Geist` 500 (`0.8125rem`). Hover state `#0062a3`. Active state `#00538a`.
- **Secondary**: Background `#383838`, text `#cccccc`, border 1px solid `#454545`, border-radius `4px`, padding `4px 12px`. Hover state `#454545` with text `#ffffff`.
- **Destructive**: Background transparent, text `#f85149`, border 1px solid `#f85149`. Hover state `#f85149` with text `#ffffff`.
- **Ghost / Icon Action**: Background transparent, text `#858585`, border-radius `4px`, padding `4px`. Hover background `#2d2d30` with text `#cccccc`.

### Badges & Diagnostic Chips
- Built with `JetBrains Mono` at `label-mono` size, border-radius `3px`, padding `1px 6px`.
- **Error Badge**: Background `rgba(248, 81, 73, 0.15)`, text `#f85149`, border 1px solid `rgba(248, 81, 73, 0.3)`.
- **Warning Badge**: Background `rgba(210, 153, 34, 0.15)`, text `#d29922`, border 1px solid `rgba(210, 153, 34, 0.3)`.
- **Success / Added Badge**: Background `rgba(46, 160, 67, 0.15)`, text `#2ea043`, border 1px solid `rgba(46, 160, 67, 0.3)`.
- **Neutral Info Badge**: Background `#2d2d30`, text `#cccccc`, border 1px solid `#383838`.

### Inputs & Text Areas
- Background `#181818`, border 1px solid `#383838`, border-radius `4px`, color `#cccccc`, placeholder `#858585`, padding `4px 8px`.
- **Focus**: Border 1px solid `#007acc`, outline none.
- **Invalid**: Border 1px solid `#f85149`.

### Checkboxes & Radios
- Checkbox container: `14px` by `14px`, border-radius `2px`, background `#181818`, border 1px solid `#383838`.
- Checked state: Background `#007acc`, border-color `#007acc`, glyph `#ffffff` centered.
- Radio buttons: `14px` circle, background `#181818`, border 1px solid `#383838`, checked pip `#007acc` (`6px` solid center).

### Cards & Panels
- Background `#252526`, border 1px solid `#383838`, border-radius `4px`, padding `12px`.
- Panel Header: Height `28px`, background `#1e1e1e`, border-bottom 1px solid `#383838`, padding `0 8px`, typography uppercase `label-mono` tracking 0.05em text `#858585`.

### List Trees & Selectable Rows
- Items: Height `24px`, padding `0 8px`, border-radius `2px`, color `#cccccc`.
- Hover: Background `rgba(255, 255, 255, 0.04)`.
- Selected / Focused: Background `#094771` (Dark+ highlight blue) with text `#ffffff`.
- Diagnostic row states: Tint left border 2px solid with semantic color (`#f85149` for errors, `#d29922` for warnings).