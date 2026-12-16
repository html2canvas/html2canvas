---
title: 'Features'
description: 'Discover the different features supported by html2canvas'
previousUrl: './configuration'
previousTitle: 'Configuration'
nextUrl: './performance'
nextTitle: 'Performance'
---

Below is a list of all the supported CSS properties and values.

## Properties

- accent-color (`<color>` and `auto`; controls the glyph colour of checked `<input type="checkbox">` and `<input type="radio">`)
- background
    - background-attachment (`scroll`, `fixed`, `local`)
    - background-blend-mode
    - background-clip (includes `text` and `border-area`)
    - background-color
    - background-image
        - url()
        - linear-gradient()
        - radial-gradient()
        - repeating-linear-gradient()
        - repeating-radial-gradient()
        - conic-gradient()
        - repeating-conic-gradient()
        - image-set() / -webkit-image-set() (selects best candidate by device pixel ratio)
        - multiple layers supported for every gradient type
        - double-position color stops (e.g. `red 0% 25%`)
    - background-origin
    - background-position
    - background-size
- border
    - border-color
    - border-image
        - border-image-source (`url()` and all gradient types)
        - border-image-slice (number, percentage, `fill`)
        - border-image-width (length, number multiplier, percentage, `auto`)
        - border-image-outset (length, number multiplier)
        - border-image-repeat (`stretch`, `repeat`, `round`, `space`)
    - border-radius
    - border-style (`solid`, `dashed`, `dotted`, `double`, `groove`, `ridge`, `inset`, `outset`)
    - border-width
- bottom
- box-decoration-break (`slice` and `clone`)
- box-shadow
- box-sizing
- clip
- clip-path
    - inset()
    - circle()
    - ellipse()
    - polygon()
    - path()
    - rect() (CSS Basic Shapes Level 2; `auto` keyword supported)
    - xywh() (CSS Basic Shapes Level 2)
- content
- color
- direction
- display
- filter
    - blur()
    - brightness()
    - contrast()
    - drop-shadow()
    - grayscale()
    - hue-rotate()
    - invert()
    - opacity()
    - saturate()
    - sepia()
- backdrop-filter
    - blur()
    - brightness()
    - contrast()
    - drop-shadow()
    - grayscale()
    - hue-rotate()
    - invert()
    - opacity()
    - saturate()
    - sepia()
    - multiple functions supported
    - applied to already-rendered pixels (DOM clone only; content outside the clone is transparent)
- flex
- float
- font
    - font-family
    - font-size
    - font-style
    - font-variant
    - font-weight
- height
- image-rendering (`auto`, `pixelated`, `crisp-edges`, `smooth`; also `-webkit-optimize-contrast` and vendor `crisp-edges` prefixes)
- isolation (`auto`, `isolate` — creates a stacking context that scopes `mix-blend-mode` compositing of descendants)
- left
- letter-spacing
- line-break
- list-style
    - list-style-image
    - list-style-position
    - list-style-type
- margin
- max-height
- max-width
- min-height
- min-width
- mix-blend-mode
- mask
    - mask-image
        - url() — SVG and PNG images via alpha channel
        - linear-gradient(), repeating-linear-gradient()
        - radial-gradient(), repeating-radial-gradient()
        - conic-gradient(), repeating-conic-gradient()
        - image-set() / -webkit-image-set()
        - multiple layers supported
    - mask-size (`auto`, `cover`, `contain`, lengths, percentages)
    - mask-position
    - mask-repeat (`repeat`, `no-repeat`, `repeat-x`, `repeat-y`)
    - mask-origin (`border-box`, `padding-box`, `content-box`)
    - mask-clip (`border-box`, `padding-box`, `content-box`, `no-clip`)
    - mask-mode (`alpha`, `luminance`, `match-source`)
    - mask-composite (`add`, `subtract`, `intersect`, `exclude`)
    - `-webkit-mask-*` prefixed properties supported as fallback
- object-fit
- object-position
- opacity
- outline
    - outline-color
    - outline-style (`solid`, `dashed`, `dotted`, `double`, `groove`, `ridge`, `inset`, `outset`, `auto`)
    - outline-width
    - outline-offset
- overflow
- overflow-wrap
- padding
- paint-order
- position
- right
- ruby-align (`start`, `center`, `space-around`, `space-between`)
- ruby-position (`over`, `under`, `inter-character`; the `inter-character` value is only implemented by WebKit)
- text-align
- text-decoration
    - text-decoration-color (falls back to the text `color`, alpha included)
    - text-decoration-line (propagated from ancestors to inline descendants, as browsers do)
    - text-decoration-style
    - text-decoration-thickness (`auto`/`from-font` scale with the font size: 16px → 1px)
    - text-decoration-inset (**Firefox only**)
    - text-decoration-skip-ink (`auto`, `none`, `all`; underlines and overlines are cut straight across where glyphs cross them, line-through is never skipped)
    - `text-shadow` is also applied to decoration lines
- text-emphasis
    - text-emphasis-color
    - text-emphasis-style (`none`, `filled`/`open` + `dot`/`circle`/`double-circle`/`triangle`/`sesame`, custom `<string>`)
    - text-emphasis-position (`over`/`under` + `left`/`right`)
    - shorthand `text-emphasis` supported
- text-underline-offset
- text-underline-position
- text-shadow
- text-transform
- top
- transform
    - matrix()
    - matrix3d() (**3D components projected to 2D**)
    - translate()
    - translateX()
    - translateY()
    - translate3d() (**tz ignored**)
    - translateZ() (**no-op in 2D**)
    - scale()
    - scaleX()
    - scaleY()
    - scale3d() (**sz ignored**)
    - scaleZ() (**no-op in 2D**)
    - rotate()
    - rotateZ()
    - rotateX() (**no-op in 2D**)
    - rotateY() (**no-op in 2D**)
    - rotate3d() (**only z-axis rotation maps to 2D**)
    - skew()
    - skewX()
    - skewY()
    - perspective() (**no-op in 2D**)
- unicode-bidi (`bidi-override`, `isolate-override`)
- visibility
- white-space
- writing-mode (**Limited support**)
- width
- word-break
- word-spacing
- word-wrap
- z-index
- zoom (**accumulated nested zoom supported**)
- -webkit-line-clamp (truncates to N lines with a trailing ellipsis; horizontal text only)
- -webkit-text-stroke
    - -webkit-text-stroke-color
    - -webkit-text-stroke-width
- -webkit-text-fill-color (overrides `color` for the text fill layer; transparent/unset falls back to `color`)
- -webkit-box-reflect
    - `above`, `below`, `left`, `right` directions
    - length and percentage offset
    - optional gradient mask (linear-gradient fade supported; URL masks skipped)
    - values are read from the computed style (Chromium/WebKit), from the raw inline `style` attribute, or from stylesheet rules declaring the property. Stylesheet rules are collected once per capture, so pages with large stylesheets are not scanned per element.
    - **Firefox**: Firefox strips unknown CSS properties from its CSSOM, so values are recovered from the raw inline `style` HTML attribute and from the raw `cssText` of matching stylesheet rules, which Firefox keeps intact.

## Values

- bend-mode
    - multiply
    - screen
    - overlay
    - darken
    - lighten
    - color-dodge
    - color-burn
    - hard-light
    - soft-light
    - difference
    - exclusion
    - hue
    - saturation
    - color
    - luminosity
- color
    - color name
    - hexa
    - rgb()
    - hsl()
    - lch()
    - lab()
    - oklch()
    - oklab()
    - hwb()
    - color()
    - color-mix()

### Pseudo-elements

- `::before`, `::after` — `content`, `attr()`, `counter()`, `counters()`, quotes, url images
- `::first-letter` — first character wrapped in a synthetic element; supports `color`, `font-size`, `font-weight`, `font-style`, `font-family`, `text-transform`, `float`, `line-height`
- `::first-line` — partial: `color`, `font-style` only (properties that do not affect text layout); layout-affecting properties like `font-size`, `font-weight`, `letter-spacing` cannot be supported because TextBounds are measured after the native pseudo is neutralised
- `::placeholder` — `color`, `opacity`, `font-weight`, `font-style`, `background-color` on `<input>` and `<textarea>` elements when the placeholder text is shown (empty value)
- `::marker` — `color`, `font-family` on `<li>` elements; overrides the default list marker color/font

### Browser limitations

html2canvas reads the browser's computed styles and draws with its Canvas 2D API, so it is limited by what the browser running it supports.

- **WebKit / Safari**: `ctx.filter` is accepted but has no effect. html2canvas detects it and switches to a fallback for `filter`, `backdrop-filter` and the blur of `box-shadow` / `text-shadow`:
    - single-colour blurs (`box-shadow`, `text-shadow`, `drop-shadow()`) use canvas shadows, which give the same Gaussian;
    - `blur()` of coloured content is computed in software;
    - colour functions (`brightness()`, `contrast()`, `grayscale()`, `hue-rotate()`, `invert()`, `opacity()`, `saturate()`, `sepia()`) are applied per pixel.
    - The result matches Chromium's native rendering closely, but it is slower: reading pixels back from the GPU costs up to about a second on the first capture of a page.
- **WebKit / Safari**: `box-decoration-break` is only supported prefixed (`-webkit-box-decoration-break`); html2canvas reads both.
- **Firefox**: `-webkit-box-reflect` is not supported natively (see the inline-style workaround above).
- `text-decoration-inset` is currently only implemented by Firefox; the `inter-character` value of `ruby-position` only by WebKit (`over` and `under` work everywhere).

### Unsupported CSS properties

These CSS properties are **NOT** currently supported

- [font-variant-ligatures](https://github.com/niklasvh/html2canvas/pull/1085) : no canvas API
- `::selection`

## HTML elements

### Replaced elements (custom rendering)

- `<img>` — loaded via cache, supports `object-fit` and `object-position`, SVG images
- `<canvas>` — pixels captured from the original canvas (2D and WebGL)
- `<svg>` — serialised and rendered as an image
- `<video>` — current frame captured as a canvas snapshot
- `<iframe>` — content document parsed and rendered recursively
- `<object>` — rendered as image when `data` points to an image; fallback children rendered otherwise

### Form controls

- `<input type="text|password|email|tel|url|search|number">` — text rendered with vertical centering; password masked with bullets
- `<input type="checkbox">` — styled checkbox with checkmark when checked; glyph colour follows `accent-color`
- `<input type="radio">` — styled radio with filled circle when checked; glyph colour follows `accent-color`
- `<input type="range">` — track and thumb rendered based on min/max/value
- `<textarea>` — multi-line text with word-wrap, scroll offset, and letter-spacing
- `<select>` — closed dropdown: selected option text rendered; list box (`multiple` or `size > 1`): one option per line with selected rows highlighted
- `<progress>` — bar with grey track and blue fill
- `<meter>` — bar with green/yellow/red fill based on low/high/optimum thresholds
- `<button>`, `<input type="submit|reset|button">` — rendered via generic CSS (no native chrome)
- `<fieldset>`, `<legend>` — top border gap around the legend, with the legend centered on the border line

### List elements

- `<ul>`, `<ol>`, `<menu>` — list owners for marker numbering
- `<li>` — list markers rendered with `list-style-type`, `list-style-position`, `list-style-image`; supports `::marker` color/font override

### Structural elements (generic CSS rendering)

These elements have no special rendering logic — they are painted using their computed CSS styles (backgrounds, borders, text, layout):

`<div>`, `<span>`, `<p>`, `<section>`, `<article>`, `<nav>`, `<aside>`, `<main>`, `<header>`, `<footer>`, `<h1>`–`<h6>`, `<figure>`, `<figcaption>`, `<blockquote>`, `<pre>`, `<code>`, `<address>`, `<a>`, `<em>`, `<strong>`, `<b>`, `<i>`, `<u>`, `<s>`, `<small>`, `<mark>`, `<del>`, `<ins>`, `<sub>`, `<sup>`, `<abbr>`, `<cite>`, `<kbd>`, `<samp>`, `<var>`, `<time>`, `<ruby>`, `<rt>`, `<rp>`, `<bdi>`, `<bdo>`, `<wbr>`, `<br>`, `<hr>`

### Table elements

`<table>`, `<thead>`, `<tbody>`, `<tfoot>`, `<tr>`, `<td>`, `<th>`, `<caption>`

### Special handling

- `<q>` — quotation marks rendered via `::before`/`::after` with `open-quote`/`close-quote`; supports `quotes` CSS property and falls back to English-style typographic quotes (`"` `"`)
- `<details>` / `<summary>` — closed details hides all children except summary
- `<slot>` — assigned nodes are rendered instead of slot content (Shadow DOM)
- Custom elements (tags with `-`) — replaced by a generic container with copied styles
- `<style>` — CSS rules extracted and preserved in the clone
- `<script>` — always ignored

### Not supported

- `<audio>` — no visual rendering (native controls not captured)
- `<embed>` — content not accessible
- `<dialog>` `::backdrop` — dialog element renders via CSS but backdrop pseudo is not captured
