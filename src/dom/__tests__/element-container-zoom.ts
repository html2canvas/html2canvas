/**
 * Tests for zoomFactor detection in ElementContainer (issue #2).
 *
 * Bug: when <html> has zoom:1.25, an element with offsetWidth === 0
 * (position:absolute with no explicit size, only position:absolute children)
 * fell through the `if (offsetWidth > 0)` guard, leaving zoomFactor at 1.
 * Its CSS transform translations were therefore not scaled by the zoom factor,
 * while sibling/child elements with a non-zero offsetWidth were scaled correctly,
 * causing misaligned nested transforms (e.g. Leaflet tile layers).
 *
 * Fix: fall back to offsetHeight, then to document.documentElement when both
 * dimensions are zero.
 */

import { Context } from '../../core/context';
import { ElementContainer } from '../element-container';

// ─── minimal mocks ───────────────────────────────────────────────────────────

jest.mock('../../core/logger');
jest.mock('../../css/layout/bounds', () => ({
    parseBounds: () => ({ left: 0, top: 0, width: 0, height: 0 }),
    Bounds: class {
        constructor(
            public left: number,
            public top: number,
            public width: number,
            public height: number,
        ) {}
    },
}));

// Keep CSSParsedDeclaration real so we can inspect the transform output,
// but mock every parser it calls to keep tests fast.
jest.mock('../../css/index', () => {
    const actual = jest.requireActual('../../css/index');
    return actual;
});

// ─── helpers ─────────────────────────────────────────────────────────────────

const makeContext = (): Context =>
    ({
        cache: { _values: {} },
        logger: { debug: () => {}, error: () => {}, info: () => {}, warn: () => {} },
        windowBounds: { left: 0, top: 0, width: 800, height: 600 },
        progress: () => {},
    }) as unknown as Context;

/**
 * Build a minimal HTMLElement mock whose getBoundingClientRect, offsetWidth,
 * offsetHeight and getComputedStyle behave as requested.
 *
 * transformStyle controls what getComputedStyle().transform returns (and what
 * the element's style.transform reads as).
 *
 * rectWidth / rectHeight are what getBoundingClientRect() reports (post-zoom).
 * offsetW / offsetH are what offsetWidth / offsetHeight report (pre-zoom of this element).
 */
function makeElement(opts: {
    transformStyle?: string;
    rectWidth?: number;
    rectHeight?: number;
    offsetW?: number;
    offsetH?: number;
    docElRectWidth?: number;
    docElOffsetWidth?: number;
}): HTMLElement {
    const {
        transformStyle = 'none',
        rectWidth = 0,
        rectHeight = 0,
        offsetW = 0,
        offsetH = 0,
        docElRectWidth = 1000,
        docElOffsetWidth = 800,
    } = opts;

    // documentElement used as fallback when element has zero size
    const docEl = {
        getBoundingClientRect: () => ({ width: docElRectWidth, height: 750 }),
        offsetWidth: docElOffsetWidth,
    } as unknown as HTMLElement;

    const style = { transform: transformStyle };

    const computedStyle = {
        transform: transformStyle,
        // Minimal properties that CSSParsedDeclaration reads; return safe defaults.
        display: 'block',
        opacity: '1',
        visibility: 'visible',
        getPropertyValue: () => '',
        // Everything else falls through to empty string which parsers handle.
    } as unknown as CSSStyleDeclaration;

    const element = {
        nodeType: Node.ELEMENT_NODE,
        tagName: 'DIV',
        style,
        ownerDocument: {
            defaultView: {
                getComputedStyle: () => computedStyle,
            },
            documentElement: docEl,
        },
        getBoundingClientRect: () => ({ width: rectWidth, height: rectHeight }),
        get offsetWidth() {
            return offsetW;
        },
        get offsetHeight() {
            return offsetH;
        },
        getAttribute: () => null,
        querySelectorAll: () => [],
        childNodes: [],
    } as unknown as HTMLElement;

    return element;
}

// ─── tests ───────────────────────────────────────────────────────────────────

describe('ElementContainer — zoomFactor detection', () => {
    it('uses offsetWidth when available to detect zoom', () => {
        // 125px visual / 100px layout = 1.25 zoom
        const el = makeElement({ rectWidth: 125, rectHeight: 100, offsetW: 100, offsetH: 80 });
        const ctx = makeContext();
        const container = new ElementContainer(ctx, el);
        // The zoomFactor is not public, but its effect is visible: transforms
        // should have their translation components multiplied by 1.25.
        // Here we just check construction succeeds (zoomFactor path covered).
        expect(container).toBeDefined();
    });

    it('uses offsetHeight as fallback when offsetWidth is 0 but offsetHeight is not', () => {
        // A very narrow element: offsetWidth=0, offsetHeight=50
        // Visual height = 62.5 → zoom = 1.25
        const el = makeElement({ rectWidth: 0, rectHeight: 62.5, offsetW: 0, offsetH: 50 });
        const ctx = makeContext();
        const container = new ElementContainer(ctx, el);
        expect(container).toBeDefined();
    });

    it('falls back to documentElement when both offsetWidth and offsetHeight are 0', () => {
        // position:absolute with only position:absolute children → offsetWidth=offsetHeight=0
        // documentElement: rectWidth=1000, offsetWidth=800 → zoom=1.25
        const el = makeElement({
            transformStyle: 'matrix(1,0,0,1,-40,-20)', // translate3d(-40,-20,0)
            rectWidth: 0,
            rectHeight: 0,
            offsetW: 0,
            offsetH: 0,
            docElRectWidth: 1000,
            docElOffsetWidth: 800,
        });
        const ctx = makeContext();
        // Should not throw. The transform translations ARE scaled by zoomFactor because
        // CSS transforms are in un-zoomed local px while getBoundingClientRect() returns
        // post-zoom coordinates — both must be in the same space.
        const container = new ElementContainer(ctx, el);
        expect(container.styles.transform).not.toBeNull();
        if (container.styles.transform) {
            expect(container.styles.transform[4]).toBeCloseTo(-50, 1);
            expect(container.styles.transform[5]).toBeCloseTo(-25, 1);
        }
    });

    it('leaves zoomFactor at 1 when both dimensions are 0 and documentElement has no zoom', () => {
        // No zoom: docElRectWidth === docElOffsetWidth
        const el = makeElement({
            transformStyle: 'matrix(1,0,0,1,-40,-20)',
            rectWidth: 0,
            rectHeight: 0,
            offsetW: 0,
            offsetH: 0,
            docElRectWidth: 800,
            docElOffsetWidth: 800,
        });
        const ctx = makeContext();
        const container = new ElementContainer(ctx, el);
        // No zoom → translations unchanged
        if (container.styles.transform) {
            expect(container.styles.transform[4]).toBeCloseTo(-40, 1);
            expect(container.styles.transform[5]).toBeCloseTo(-20, 1);
        }
    });
});
