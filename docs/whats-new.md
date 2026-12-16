---
title: "What's New"
description: 'Release notes for @html2canvas/html2canvas since the fork from v1.4.1'
previousUrl: './proxy'
previousTitle: 'Proxy'
nextUrl: './faq'
nextTitle: 'FAQ'
---

This page summarises every release since the fork from the original **html2canvas** project at
`v1.4.1`. Versions are listed newest-first.

---

## Unreleased

### Fixes

- **Clone-phase performance** — reading `-webkit-box-reflect` used to scan every stylesheet rule for every cloned element, making the clone step O(elements × rules) on large pages (about 80 s with Bootstrap-sized stylesheets and several thousand nodes). The rules declaring the property are now collected once per capture and only that list is matched per element, with unchanged rendering results (issue [#4](https://github.com/html2canvas/html2canvas/issues/4)).

---

## v1.16.0 — 2026-12-05

### Features

- **`background-clip: border-area`** — clips the background to the ring between the border-box outer edge and the padding-box inner edge, leaving the element interior transparent. Works with solid colours, gradients, `border-radius`, and `box-decoration-break`. Uses an even-odd canvas clip (two sub-paths: border-box outer + padding-box inner).

### Bug Fixes

- **`windowWidth` / `windowHeight` defaults** — changed from `window.innerWidth/innerHeight` (includes scrollbar) to `document.documentElement.clientWidth/clientHeight` (excludes scrollbar). The clone iframe is created with `scrolling="no"` so its viewport has no scrollbar; using `innerWidth` caused `position: fixed; right: 0` elements to be shifted by the scrollbar width (~15 px). Falls back to `innerWidth/innerHeight` when `documentElement` is unavailable. _(fixes #1)_
- **Nested `transform` with CSS `zoom` on `<html>`** — a `position: absolute` ancestor element with no explicit size (`offsetWidth === offsetHeight === 0`, e.g. a wrapper containing only absolutely-positioned children) was silently skipping the zoom factor calculation, leaving its CSS transform translations unscaled while its children were scaled correctly. The asymmetry produced a visible positional offset equal to `(ancestor translation) × (zoom − 1)`, matching exactly the Leaflet tile-layer misalignment reported. Fix: fall back to `offsetHeight`, then to `document.documentElement` to infer the accumulated zoom. _(fixes #2)_
- **`<select>` current value** — when the selected option is changed by script after page load, the screenshot now shows the currently visible option instead of the one with the `selected` HTML attribute. The document-cloner serialises via `outerHTML` + `document.write()`, which only preserves the `selected` attribute; the fix updates those attributes in the clone to match the live selection before serialisation. _(fixes #3)_

### Refactoring

- **Native text segmentation** — `css-line-break` and `text-segmentation` dependencies removed. Line breaking now uses `Intl.Segmenter` (granularity: `word`) and grapheme splitting uses `Intl.Segmenter` (granularity: `grapheme`). `Intl.Segmenter` is Baseline since April 2024 (96.8% browser support) so the `SUPPORT_NATIVE_TEXT_SEGMENTATION` guard is removed.
- **Circular dependency elimination** — node guard functions (`isHTMLElementNode`, `isSVGElementNode`, etc.) extracted into `dom/node-guards.ts` to break circular imports between `element-container.ts`, `core/features.ts` and `node-parser.ts`.

---

## v1.15.0 — 2026-11-29

### Features

- **`-webkit-box-reflect`** — reflections below, above, left and right, with optional offset and mask
- **`-webkit-text-fill-color`** — overrides the text fill color independently of `color`
- **`accent-color`** — applied to checkbox and radio inputs
- **`clip-path` shapes** — `rect()` and `xywh()` function shapes added
- **`image-set()` / `-webkit-image-set()`** — best image candidate selected based on device pixel ratio
- **`isolation: isolate`** — creates a stacking context without other side-effects
- **`text-emphasis`** — color, style and position (`text-emphasis-color`, `text-emphasis-style`, `text-emphasis-position`)
- **`text-decoration-skip-ink`** — ink-skip behaviour for underlines and overlines
- **CSS `backdrop-filter`** — extended with canvas filter fallback for WebKit
- **CSS `mask` / `mask-image`** — extended support
- **CSS `outline`** — extended support
- **`imageResolver` hook** — extended support
- **`onProgress` callback** — extended support
- **Browser comparison viewer** — `tests/visual/compare.html` for side-by-side diffing

### Bug Fixes

- Default underline position and thickness corrected per engine
- `FontMetrics` measurement isolated from page CSS
- `line-through` thickness on Firefox and half-pixel offset on Chromium corrected
- Lint errors in `isolation`, `text-emphasis-position` and `canvas-form-renderer` resolved
- Offscreen stacks clipped by a preceding sibling's `clip-path` fixed
- Lint errors in `mask-mode` and `mask-size` resolved
- Blur lengths now scaled with the device scale factor
- Text baseline and `-webkit-line-clamp` clone on WebKit corrected
- Text decorations in sideways writing modes fixed
- `text-decoration` propagation, proportional thickness and `text-shadow` support improved
- `text-emphasis` mark glyphs and placement corrected

---

## v1.14.0 — 2026-10-19

### Features

- **CSS `backdrop-filter`** — full support (`blur`, `brightness`, `contrast`, `drop-shadow`, `grayscale`, `hue-rotate`, `invert`, `opacity`, `saturate`, `sepia`; multiple functions)
- **CSS `mask` / `mask-image`** — images, all gradient types, multiple layers, `mask-size`, `mask-position`, `mask-repeat`, `mask-origin`, `mask-clip`, `mask-mode`, `mask-composite`; `-webkit-mask-*` fallback supported
- **CSS `outline`** — `outline-color`, `outline-style`, `outline-width`, `outline-offset`
- **`imageResolver` hook** — bypass CORS restrictions by providing a custom image-loading function
- **`onProgress` callback** — rendering progress events with phase and clone sub-step details

### Bug Fixes

- Lint errors in `mask-mode` and `mask-size` resolved

---

## v1.13.0 — 2026-09-28

### Bug Fixes

- **Gradients** — double-position color stops (e.g. `red 0% 25%`) now parse and render correctly
- **List markers** — `::marker` `font-size` honoured when drawing list markers; markers now align with the first text line; `linear-gradient` `list-style-image` markers supported
- **Group opacity** — elements with `opacity < 1` composited correctly on an offscreen surface, eliminating bleed-through artefacts

---

## v1.12.0 — 2026-09-04

### Features

- **Borders** — `groove`, `ridge`, `inset`, `outset` border styles; `<fieldset>`/`<legend>` top-border gap
- **Image cache** — `Cache.clear()` method; `clearImageCache` option; LRU-bounded cache via `maxCacheSize`; `isResourceSameOrigin` override option
- **`onError` callback** — notified when any resource fails to load
- **`image-rendering`** — `pixelated`, `crisp-edges`, `smooth` and vendor prefixes respected
- **Ruby annotations** — `ruby-align` and `ruby-position` rendered
- **`-webkit-line-clamp`** — truncates to N lines with a trailing ellipsis
- **`unicode-bidi`** — `bidi-override` for `<bdo>` elements

### Bug Fixes

- Border corner seams on solid borders eliminated
- Document clone serialised with a valid doctype (keeps standards mode)
- `<select>` list-box rendering corrected across browser engines

### Performance

- Rasterised `linear-gradient` canvases cached and reused
- Resized background images memoised
- Opt-in viewport culling of offscreen nodes (`viewportCulling` option)
- Offscreen canvas pool reduces GC pressure
- Native `ctx.letterSpacing` used where available with per-grapheme fallback

---

## v1.11.0 — 2026-08-31

### Features

- **Pseudo-elements** — `::first-letter`, `::first-line`, `::placeholder`, `::marker`
- **`<canvas>` elements** — actual pixel content of the canvas captured
- **`<details>` / `<summary>`** — open/closed state respected
- **`background-attachment`** — `scroll`, `fixed`, `local`
- **`<object>` element** — rendered as image when `data` points to an image; fallback children otherwise
- **`border-image`** — full shorthand plus `border-image-source`, `slice`, `width`, `outset`, `repeat`
- **`object-position`** — controls the alignment of replaced elements

### Bug Fixes

- `::placeholder` improved; input text vertical centering fixed
- Per-layer `background-clip` with `border-radius` applied correctly
- `<q>` element `open-quote`/`close-quote` rendered via `quotes: auto`

---

## v1.10.0 — 2026-08-28

### Features

- **`text-decoration-style: wavy`** — continuous wavy underlines
- **`text-decoration-inset`** and **`text-underline-offset`** / **`text-underline-position`**
- **CSS `zoom`** — accumulated nested zoom supported
- **`box-decoration-break`** — `slice` and `clone` for inline elements

### Bug Fixes

- `linear-gradient` offscreen canvas height restored
- Text-decoration lines drawn once per visual line (performance and visual correctness)

---

## v1.9.0 — 2026-08-23

### Features

- **CSS `clip-path`** — `inset()`, `circle()`, `ellipse()`, `polygon()`, `path()`; legacy `clip: rect()` also supported
- **Full CSS `transform`** — all 2D functions; 3D functions projected to 2D
- **Additional gradient types** — `repeating-linear-gradient`, `repeating-radial-gradient`, `conic-gradient`, `repeating-conic-gradient`

### Bug Fixes

- Stylesheet rules applied correctly in Chromium iframe clone
- `iframeLoader` race condition in Firefox resolved
- `getComputedStyle` now uses the element's own `window`

---

## v1.8.0 — 2026-08-22

### Features

- **`background-blend-mode`** — all blend modes
- **`background-clip: text`**
- **CSS `filter`** — `blur`, `brightness`, `contrast`, `drop-shadow`, `grayscale`, `hue-rotate`, `invert`, `opacity`, `saturate`, `sepia`; rendered via offscreen canvas
- **`mix-blend-mode`** — all blend modes
- **`text-decoration-style`** and **`text-decoration-thickness`**
- **`text-transform`** — `full-width`, `full-size-kana`, `math-auto`

### Bug Fixes

- `text-shadow` and `text-decoration-color` rendering improved

---

## v1.7.1 — 2026-08-20

### Build

- Proper TypeScript type declarations added to build output
- Unbundled ESM build added to deduplicate **colorjs.io** in TypeScript projects

### Performance

- Hot paths in CSS parsing, DOM cloning, and rendering optimised
- Bundle size reduced via minimal **colorjs.io** import

---

## v1.7.0 — 2026-08-20

### Features

- **`writing-mode`** — `vertical-rl`, `vertical-lr`, `sideways-rl`, `sideways-lr` on text and list markers
- **Form elements** — `<input type="range">`, `<meter>`, `<progress>` rendered
- **Extended color functions** — `oklab()`, `oklch()`, `lch()`, `lab()`, `hwb()`, `hsl()`, `color()`, `color-mix()` via [colorjs.io](https://colorjs.io/)
- **`calc()`** — supported in CSS length and other numeric values

### Bug Fixes

- **`<textarea>`** — multi-line wrapping on word boundaries, explicit newlines, `padding`, `line-height`, `letter-spacing`, `scrollTop`; long words break character by character; break after hyphens
- **`letter-spacing`** — inter-character gaps rendered and wrap-budget calculated correctly
- **`box-shadow`** — Bézier curves rebuilt with spread-adjusted `border-radius`
- **Text baseline** — measured font baseline used for consistent cross-browser vertical alignment
- **CSS custom properties** — performance issue fixed; associated `box-shadow` regression resolved
- **SVG** — embedded images inside `<svg>` elements render correctly

### Infrastructure

- Documentation migrated from Gatsby to **Astro**
- Bundler migrated from webpack to **Rollup**

---

## v1.6.3 — 2024-07-18

### Bug Fixes

- Build for browsers fixed
- `TextNode` content no longer overlooked during rendering
- Characters moving up in non-Firefox browsers corrected
- `textDecorationLine` offset on high-resolution devices corrected (uses element heights)

---

## v1.6.2 — 2024-06-15

### Bug Fixes

- Underline rendering fixed
- `renderBackgroundImage` no longer crashes on zero-width or zero-height images
- Font loading fixed
- Concurrent invocations now clean up all created iframes on completion
- CORS and browser-extension image handling fixed
- Global cache used; images retried after cache eviction

---

## v1.6.1 — 2024-06-04

### Features

- CSS `lch()` color function parsed and rendered

### Bug Fixes

- Image loading in Firefox fixed

---

## v1.6.0 — 2024-05-08

> First release after forking to `@html2canvas/html2canvas`

### Features

- **`object-fit`** for `<img>` elements (`contain`, `cover`, `fill`, `scale-down`, `none`)
- `style.content` accepts the `"normal"` value
- Vertical text alignment improvements

### Bug Fixes

- Text alignment issues resolved
- Rendering order of `transform` and `clip` effects corrected
- `object-fit` on SVG images in Safari fixed
- Deprecated `String.prototype.substr()` replaced
- `<base>` tag added to iframe clone to fix relative URL resolution
- Duplicate `LIST_STYLE_TYPE` enum value removed
- `box-shadow` without `inset`, and blur-radius rendering fixed
- `willReadFrequently` attribute set on canvases to suppress Chrome warnings
