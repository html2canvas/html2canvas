import {
    AmountFilter,
    BlurFilter,
    CSSFilterList,
    DropShadowFilter,
    filterListToString,
    FilterType,
    HueRotateFilter,
} from '../../css/property-descriptors/filter';
import { asString, PackedColor } from '../../css/types/color';
import { CanvasPool } from './canvas-pool';

/**
 * CSS filter support for the Canvas 2D renderer, with a fallback for engines
 * where `CanvasRenderingContext2D.filter` is accepted but has no effect
 * (WebKit / Safari).
 *
 * Fallback strategy:
 *  - single-colour blurs (box-shadow, text-shadow, drop-shadow) use the canvas
 *    shadow pipeline (`shadowBlur`), which every engine implements with the same
 *    Gaussian as `ctx.filter`. The shape is drawn off-canvas and only its shadow
 *    is brought back with `shadowOffsetX`;
 *  - `blur()` of coloured content is a software Gaussian (3 box passes);
 *  - colour functions use the Filter Effects matrices, per pixel.
 *
 * Lengths follow the `ctx.filter` semantics used by the callers: they are in
 * device pixels and not affected by the context transform.
 */

let canvasFilterSupport: boolean | undefined;

/**
 * True when `ctx.filter` actually filters pixels. Detected once by blurring a
 * small square and checking that the blur spread outside of it. When detection
 * is impossible (no 2D context, e.g. jsdom) native support is assumed.
 */
export function supportsCanvasFilter(ownerDocument: Document = document): boolean {
    if (canvasFilterSupport !== undefined) {
        return canvasFilterSupport;
    }
    try {
        const canvas = ownerDocument.createElement('canvas');
        canvas.width = canvas.height = 12;
        const ctx = canvas.getContext('2d');
        if (!ctx || typeof ctx.getImageData !== 'function') {
            canvasFilterSupport = true;
            return canvasFilterSupport;
        }
        ctx.filter = 'blur(2px)';
        ctx.fillRect(4, 4, 4, 4);
        canvasFilterSupport = ctx.getImageData(1, 6, 1, 1).data[3] > 0;
    } catch {
        canvasFilterSupport = true;
    }
    return canvasFilterSupport;
}

/** Test hook: force (or reset with `undefined`) the detected support. */
export function setCanvasFilterSupport(value: boolean | undefined): void {
    canvasFilterSupport = value;
}

// ---------------------------------------------------------------------------
// Shadow-based blur (single colour)
// ---------------------------------------------------------------------------

/**
 * Horizontal device-space shift used to draw a shape outside of the canvas so
 * that only its shadow (offset back by the same amount) is visible.
 */
const offCanvasShift = (ctx: CanvasRenderingContext2D): number => {
    const { width, height } = ctx.canvas;
    return 4 * Math.max(width, height) + 1000;
};

/**
 * Uniform scale of the context transform (device px per user-space px).
 * `ctx.filter` and `shadowBlur` lengths are in device pixels and ignore the
 * transform, so user-space blur radii must be multiplied by this factor
 * (covers `options.scale` and CSS transforms such as `scale()`).
 */
export const transformScale = (ctx: CanvasRenderingContext2D): number => {
    if (typeof ctx.getTransform !== 'function') {
        return 1;
    }
    const m = ctx.getTransform();
    const s = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
    return isFinite(s) && s > 0 ? s : 1;
};

/** Same colour, fully opaque (the shadow takes its alpha from the source). */
const opaque = (color: PackedColor): string => asString(((color & 0xffffff00) | 0xff) >>> 0);

/**
 * Runs `draw` so that only its Gaussian-blurred shadow is painted.
 *
 * `draw` must paint in the current transform (it is shifted in device space)
 * and may call `setTransform(1, 0, 0, 1, 0, 0)` through `deviceShift`.
 */
function paintShadowOnly(
    ctx: CanvasRenderingContext2D,
    sigma: number,
    shadowColor: string,
    offsetX: number,
    offsetY: number,
    draw: (deviceShift: number) => void,
): void {
    const shift = offCanvasShift(ctx);
    const m = ctx.getTransform();
    ctx.save();
    ctx.setTransform(m.a, m.b, m.c, m.d, m.e + shift, m.f);
    ctx.shadowColor = shadowColor;
    // Canvas shadows: standard deviation = shadowBlur / 2.
    ctx.shadowBlur = sigma * 2;
    ctx.shadowOffsetX = offsetX - shift;
    ctx.shadowOffsetY = offsetY;
    draw(shift);
    ctx.restore();
}

/**
 * Draws an image blurred by `blur` user-space pixels (standard deviation).
 * The image is expected to be painted in a single colour (`color`), as for
 * text-shadow layers.
 */
export function drawImageBlurred(
    ctx: CanvasRenderingContext2D,
    image: CanvasImageSource,
    blur: number,
    color: PackedColor,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
): void {
    const sigma = blur * transformScale(ctx);
    if (sigma <= 0) {
        ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
        return;
    }
    if (supportsCanvasFilter(ctx.canvas.ownerDocument ?? document)) {
        ctx.save();
        ctx.filter = `blur(${sigma}px)`;
        ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
        ctx.restore();
        return;
    }
    // The source alpha already carries the colour alpha: use an opaque shadow colour.
    paintShadowOnly(ctx, sigma, opaque(color), 0, 0, () => ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh));
}

/**
 * Fills the path produced by `buildPath` with `color`, blurred by `blur`
 * user-space pixels (standard deviation). `buildPath(deviceShift)` must begin a
 * new path; any part built in device space (identity transform) must be offset
 * by `deviceShift`.
 */
export function fillBlurred(
    ctx: CanvasRenderingContext2D,
    blur: number,
    color: PackedColor,
    buildPath: (deviceShift: number) => void,
): void {
    const sigma = blur * transformScale(ctx);
    if (sigma <= 0 || supportsCanvasFilter(ctx.canvas.ownerDocument ?? document)) {
        ctx.save();
        if (sigma > 0) {
            ctx.filter = `blur(${sigma}px)`;
        }
        buildPath(0);
        ctx.fillStyle = asString(color);
        ctx.fill();
        ctx.restore();
        return;
    }
    paintShadowOnly(ctx, sigma, asString(color), 0, 0, shift => {
        buildPath(shift);
        ctx.fillStyle = '#000';
        ctx.fill();
    });
}

// ---------------------------------------------------------------------------
// Full filter list (filter / backdrop-filter)
// ---------------------------------------------------------------------------

/** Copy of a length with its value multiplied by `scale`. */
const scaleLength = <T extends { number: number }>(length: T, scale: number): T => ({
    ...length,
    number: length.number * scale,
});

/**
 * Converts the CSS-px lengths of a filter list (blur radius, drop-shadow
 * offsets and blur) to device pixels. Colour functions are unit-less.
 */
export function scaleFilterList(filters: CSSFilterList, scale: number): CSSFilterList {
    if (scale === 1) {
        return filters;
    }
    return filters.map(f => {
        if (f.type === FilterType.BLUR) {
            return { ...f, radius: scaleLength((f as BlurFilter).radius, scale) };
        }
        if (f.type === FilterType.DROP_SHADOW) {
            const ds = f as DropShadowFilter;
            return {
                ...ds,
                offsetX: scaleLength(ds.offsetX, scale),
                offsetY: scaleLength(ds.offsetY, scale),
                blur: scaleLength(ds.blur, scale),
            };
        }
        return f;
    });
}

/**
 * Draws `source` into `target` (same size, identity transform) through the
 * filter list. Uses `ctx.filter` when supported, the fallback otherwise.
 *
 * `source` / `target` are in device pixels while filter lengths are in CSS
 * pixels: `scale` (device px per CSS px, i.e. `options.scale`) converts them.
 */
export function applyCanvasFilters(
    pool: CanvasPool,
    source: HTMLCanvasElement,
    target: HTMLCanvasElement,
    cssFilters: CSSFilterList,
    scale = 1,
): void {
    const filters = scaleFilterList(cssFilters, scale);
    const targetCtx = target.getContext('2d') as CanvasRenderingContext2D;
    if (supportsCanvasFilter(target.ownerDocument ?? document)) {
        targetCtx.filter = filterListToString(filters);
        targetCtx.drawImage(source, 0, 0);
        targetCtx.filter = 'none';
        return;
    }

    const { width, height } = source;
    let current = source;
    let i = 0;
    while (i < filters.length) {
        const f = filters[i];
        const next = pool.acquire(width, height);
        // No `willReadFrequently` on pooled canvases: observed in WebKit 26, the
        // result of the pass is then lost when blitted (content ends up blank).
        const nextCtx = next.getContext('2d') as CanvasRenderingContext2D;
        if (f.type === FilterType.BLUR) {
            nextCtx.drawImage(current, 0, 0);
            gaussianBlur(nextCtx, (f as BlurFilter).radius.number);
            i++;
        } else if (f.type === FilterType.DROP_SHADOW) {
            const ds = f as DropShadowFilter;
            // Measured on ctx.filter: drop-shadow's blur length is the standard deviation.
            paintShadowOnly(nextCtx, ds.blur.number, asString(ds.color), ds.offsetX.number, ds.offsetY.number, () =>
                nextCtx.drawImage(current, 0, 0),
            );
            nextCtx.drawImage(current, 0, 0);
            i++;
        } else {
            // Batch consecutive colour functions into a single pixel pass.
            let j = i;
            while (
                j < filters.length &&
                filters[j].type !== FilterType.BLUR &&
                filters[j].type !== FilterType.DROP_SHADOW
            ) {
                j++;
            }
            nextCtx.drawImage(current, 0, 0);
            applyColorFilters(nextCtx, filters.slice(i, j));
            i = j;
        }
        if (current !== source) {
            pool.release(current);
        }
        current = next;
    }

    targetCtx.drawImage(current, 0, 0);
    if (current !== source) {
        pool.release(current);
    }
}

// ---------------------------------------------------------------------------
// Colour functions (Filter Effects Module Level 1, sRGB)
// ---------------------------------------------------------------------------

/** rgb' = M · [r, g, b, 1] (3×4, row-major), alpha' = alpha · a. */
interface ColorOp {
    m: number[];
    a: number;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const linear = (slope: number, intercept: number): ColorOp => ({
    m: [slope, 0, 0, intercept, 0, slope, 0, intercept, 0, 0, slope, intercept],
    a: 1,
});

const matrix3 = (r: number[]): ColorOp => ({
    m: [r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0],
    a: 1,
});

export function colorOpFor(f: AmountFilter | HueRotateFilter): ColorOp {
    if (f.type === FilterType.HUE_ROTATE) {
        const rad = (f.angle * Math.PI) / 180;
        const c = Math.cos(rad);
        const s = Math.sin(rad);
        return matrix3([
            0.213 + c * 0.787 - s * 0.213,
            0.715 - c * 0.715 - s * 0.715,
            0.072 - c * 0.072 + s * 0.928,
            0.213 - c * 0.213 + s * 0.143,
            0.715 + c * 0.285 + s * 0.14,
            0.072 - c * 0.072 - s * 0.283,
            0.213 - c * 0.213 - s * 0.787,
            0.715 - c * 0.715 + s * 0.715,
            0.072 + c * 0.928 + s * 0.072,
        ]);
    }
    const amount = f.amount;
    switch (f.type) {
        case FilterType.BRIGHTNESS:
            return linear(amount, 0);
        case FilterType.CONTRAST:
            return linear(amount, 0.5 - 0.5 * amount);
        case FilterType.INVERT: {
            const a = clamp01(amount);
            return linear(1 - 2 * a, a);
        }
        case FilterType.OPACITY:
            return { m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], a: clamp01(amount) };
        case FilterType.GRAYSCALE: {
            const g = 1 - clamp01(amount);
            return matrix3([
                0.2126 + 0.7874 * g,
                0.7152 - 0.7152 * g,
                0.0722 - 0.0722 * g,
                0.2126 - 0.2126 * g,
                0.7152 + 0.2848 * g,
                0.0722 - 0.0722 * g,
                0.2126 - 0.2126 * g,
                0.7152 - 0.7152 * g,
                0.0722 + 0.9278 * g,
            ]);
        }
        case FilterType.SEPIA: {
            const s = 1 - clamp01(amount);
            return matrix3([
                0.393 + 0.607 * s,
                0.769 - 0.769 * s,
                0.189 - 0.189 * s,
                0.349 - 0.349 * s,
                0.686 + 0.314 * s,
                0.168 - 0.168 * s,
                0.272 - 0.272 * s,
                0.534 - 0.534 * s,
                0.131 + 0.869 * s,
            ]);
        }
        case FilterType.SATURATE:
        default: {
            const s = amount;
            return matrix3([
                0.213 + 0.787 * s,
                0.715 - 0.715 * s,
                0.072 - 0.072 * s,
                0.213 - 0.213 * s,
                0.715 + 0.285 * s,
                0.072 - 0.072 * s,
                0.213 - 0.213 * s,
                0.715 - 0.715 * s,
                0.072 + 0.928 * s,
            ]);
        }
    }
}

/**
 * Applies colour ops to non-premultiplied RGBA bytes in place. Each op is
 * clamped to [0, 1], like each filter primitive in the browser.
 */
export function applyColorOps(data: Uint8ClampedArray, ops: ColorOp[]): void {
    for (let p = 0; p < data.length; p += 4) {
        let alpha = data[p + 3] / 255;
        if (alpha === 0) {
            continue;
        }
        let r = data[p] / 255;
        let g = data[p + 1] / 255;
        let b = data[p + 2] / 255;
        for (const { m, a } of ops) {
            const nr = m[0] * r + m[1] * g + m[2] * b + m[3];
            const ng = m[4] * r + m[5] * g + m[6] * b + m[7];
            const nb = m[8] * r + m[9] * g + m[10] * b + m[11];
            r = clamp01(nr);
            g = clamp01(ng);
            b = clamp01(nb);
            alpha *= a;
        }
        data[p] = r * 255;
        data[p + 1] = g * 255;
        data[p + 2] = b * 255;
        data[p + 3] = alpha * 255;
    }
}

function applyColorFilters(ctx: CanvasRenderingContext2D, filters: CSSFilterList): void {
    const { width, height } = ctx.canvas;
    const image = ctx.getImageData(0, 0, width, height);
    applyColorOps(
        image.data,
        filters.map(f => colorOpFor(f as AmountFilter | HueRotateFilter)),
    );
    ctx.putImageData(image, 0, 0);
}

// ---------------------------------------------------------------------------
// Software Gaussian blur (coloured content)
// ---------------------------------------------------------------------------

/** Box sizes approximating a Gaussian of `sigma` with `n` passes (Kovesi). */
export function boxesForGauss(sigma: number, n = 3): number[] {
    const wIdeal = Math.sqrt((12 * sigma * sigma) / n + 1);
    let wl = Math.floor(wIdeal);
    if (wl % 2 === 0) {
        wl--;
    }
    const wu = wl + 2;
    const mIdeal = (12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4);
    const m = Math.round(mIdeal);
    const sizes: number[] = [];
    for (let i = 0; i < n; i++) {
        sizes.push(i < m ? wl : wu);
    }
    return sizes;
}

/** One box pass along rows (`horizontal`) or columns, zero outside the region. */
function boxPass(src: Float32Array, dst: Float32Array, w: number, h: number, r: number, horizontal: boolean): void {
    const lines = horizontal ? h : w;
    const len = horizontal ? w : h;
    const step = horizontal ? 4 : w * 4;
    const lineStep = horizontal ? w * 4 : 4;
    const norm = 1 / (2 * r + 1);
    for (let line = 0; line < lines; line++) {
        const base = line * lineStep;
        for (let ch = 0; ch < 4; ch++) {
            let sum = 0;
            // Initial window [-r, r] around index 0.
            for (let k = 0; k <= r && k < len; k++) {
                sum += src[base + k * step + ch];
            }
            for (let k = 0; k < len; k++) {
                dst[base + k * step + ch] = sum * norm;
                const add = k + r + 1;
                const sub = k - r;
                if (add < len) {
                    sum += src[base + add * step + ch];
                }
                if (sub >= 0) {
                    sum -= src[base + sub * step + ch];
                }
            }
        }
    }
}

/**
 * Gaussian blur (`sigma` in device pixels) of the canvas content, in place.
 * Works on premultiplied colours, only over the bounding box of non-transparent
 * pixels expanded by 3σ.
 */
function gaussianBlur(ctx: CanvasRenderingContext2D, sigma: number): void {
    if (sigma <= 0) {
        return;
    }
    const { width, height } = ctx.canvas;
    const full = ctx.getImageData(0, 0, width, height).data;

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (full[(y * width + x) * 4 + 3] !== 0) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }
    if (maxX < 0) {
        return;
    }
    const spread = Math.ceil(sigma * 3);
    const x0 = Math.max(0, minX - spread);
    const y0 = Math.max(0, minY - spread);
    const w = Math.min(width, maxX + spread + 1) - x0;
    const h = Math.min(height, maxY + spread + 1) - y0;

    const image = ctx.getImageData(x0, y0, w, h);
    const data = image.data;
    const a = new Float32Array(w * h * 4);
    const b = new Float32Array(w * h * 4);
    for (let p = 0; p < data.length; p += 4) {
        const alpha = data[p + 3] / 255;
        a[p] = data[p] * alpha;
        a[p + 1] = data[p + 1] * alpha;
        a[p + 2] = data[p + 2] * alpha;
        a[p + 3] = data[p + 3];
    }

    for (const size of boxesForGauss(sigma)) {
        const r = (size - 1) / 2;
        boxPass(a, b, w, h, r, true);
        boxPass(b, a, w, h, r, false);
    }
    // Each horizontal + vertical pair ends in `a`: un-premultiply back into `data`.
    for (let p = 0; p < data.length; p += 4) {
        const alpha = a[p + 3];
        if (alpha <= 0) {
            data[p] = data[p + 1] = data[p + 2] = data[p + 3] = 0;
            continue;
        }
        const k = 255 / alpha;
        data[p] = a[p] * k;
        data[p + 1] = a[p + 1] * k;
        data[p + 2] = a[p + 2] * k;
        data[p + 3] = alpha;
    }
    ctx.putImageData(image, x0, y0);
}
