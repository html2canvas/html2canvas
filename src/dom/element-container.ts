import { Context } from '../core/context';
import { DebuggerType, isDebugging } from '../core/debugger';
import { CSSParsedDeclaration, parse as parseCSSProperty } from '../css/index';
import { Bounds, parseBounds } from '../css/layout/bounds';
import { webkitBoxReflect as webkitBoxReflectDescriptor } from '../css/property-descriptors/webkit-box-reflect';
import { DATA_ATTR_BOX_REFLECT } from './clone-attributes';
import { isHTMLElementNode } from './node-guards';
import { TextContainer } from './text-container';

export const enum FLAGS {
    CREATES_STACKING_CONTEXT = 1 << 1,
    CREATES_REAL_STACKING_CONTEXT = 1 << 2,
    IS_LIST_OWNER = 1 << 3,
    DEBUG_RENDER = 1 << 4,
}

export class ElementContainer {
    readonly styles: CSSParsedDeclaration;
    readonly textNodes: TextContainer[] = [];
    readonly elements: ElementContainer[] = [];
    bounds: Bounds;
    flags = 0;
    /** Computed styles for ::first-line, populated by parseNodeTree when the pseudo-element has effective styling. */
    firstLineStyles: CSSParsedDeclaration | null = null;
    /**
     * Bounds of the direct <legend> child of a <fieldset>, when present.
     * Browsers render the fieldset's top border with a gap where the legend sits
     * (the legend straddles the top border, centred vertically on it).
     * The renderer uses these bounds to punch that gap in the top border.
     */
    readonly legendBounds?: Bounds;

    constructor(
        protected readonly context: Context,
        element: Element,
    ) {
        if (isDebugging(element, DebuggerType.PARSE)) {
            debugger;
        }

        const computedStyle = (element.ownerDocument?.defaultView ?? window).getComputedStyle(element, null);

        // Detect the effective CSS zoom factor by comparing the visual size
        // (getBoundingClientRect, post-zoom accumulated) with the layout size
        // (offsetWidth/offsetHeight, pre-zoom of this element only).
        //
        // We use offsetWidth rather than computedStyle.width because:
        //   - computedStyle.zoom returns only the element's own zoom (not accumulated)
        //   - offsetWidth is in CSS pixels of the current element, unaffected by
        //     ancestor zoom, so rect.width / offsetWidth gives the full accumulated factor.
        //
        // Temporarily neutralise transform so getBoundingClientRect reflects
        // only zoom, not any CSS transform on this element.
        //
        // Edge case: position:absolute elements with no explicit width/height whose
        // children are all position:absolute have offsetWidth === offsetHeight === 0.
        // In that case we fall back to document.documentElement, which always has a
        // non-zero size and carries the same accumulated zoom factor.
        let zoomFactor = 1;
        if (isHTMLElementNode(element)) {
            const htmlEl = element as HTMLElement;
            let savedTransform: string | null = null;
            if (computedStyle.transform !== 'none') {
                savedTransform = htmlEl.style.transform;
                htmlEl.style.transform = 'none';
            }
            const rect = htmlEl.getBoundingClientRect();
            if (savedTransform !== null) {
                htmlEl.style.transform = savedTransform ?? '';
            }

            // Prefer width, fall back to height, then fall back to documentElement.
            const offsetWidth = htmlEl.offsetWidth;
            const offsetHeight = htmlEl.offsetHeight;
            const referenceSize = offsetWidth || offsetHeight;

            if (referenceSize > 0) {
                const rectSize = offsetWidth ? rect.width : rect.height;
                const ratio = rectSize / referenceSize;
                // Only treat it as a real zoom if the ratio deviates by more than
                // 0.5% to avoid floating-point noise on non-zoomed elements.
                if (Math.abs(ratio - 1) > 0.005) {
                    zoomFactor = ratio;
                }
            } else {
                // Both offsetWidth and offsetHeight are 0 (e.g. position:absolute with
                // only position:absolute children). Infer zoom from documentElement.
                const docEl = htmlEl.ownerDocument?.documentElement;
                if (docEl && docEl !== htmlEl) {
                    const docRect = docEl.getBoundingClientRect();
                    const docOffset = docEl.offsetWidth;
                    if (docOffset > 0) {
                        const ratio = docRect.width / docOffset;
                        if (Math.abs(ratio - 1) > 0.005) {
                            zoomFactor = ratio;
                        }
                    }
                }
            }
        }

        this.styles = new CSSParsedDeclaration(context, computedStyle, zoomFactor);

        // On Firefox, -webkit-box-reflect is not in getComputedStyle. The document-cloner
        // stores the value in a data attribute; read it here and override the parsed style.
        if (isHTMLElementNode(element)) {
            const reflectAttr = (element as HTMLElement).getAttribute(DATA_ATTR_BOX_REFLECT);
            if (reflectAttr && this.styles.webkitBoxReflect === null) {
                const parsed = parseCSSProperty(context, webkitBoxReflectDescriptor, reflectAttr);
                if (parsed !== null) {
                    this.styles.webkitBoxReflect = parsed;
                }
            }
        }

        if (isHTMLElementNode(element)) {
            if (this.styles.animationDuration.some(duration => duration > 0)) {
                element.style.animationDuration = '0s';
            }

            if (this.styles.transform !== null) {
                // getBoundingClientRect takes transforms into account
                element.style.transform = 'none';
            }
        }

        this.bounds = parseBounds(this.context, element);

        // --- <fieldset> / <legend> support ---
        // In Chromium, getBoundingClientRect() on a fieldset returns a rect whose top
        // is at the top of the <legend> (which overflows above the border line).
        // We capture legendBounds for the gap rendering and correct bounds.top so that
        // BoundCurves places the top border at the legend's vertical centre, matching
        // the visual rendering.
        if (element.tagName === 'FIELDSET') {
            const legend = element.querySelector(':scope > legend') as HTMLElement | null;
            if (legend) {
                const legendBounds = parseBounds(this.context, legend);
                (this as { legendBounds?: Bounds }).legendBounds = legendBounds;

                // Top border sits at: legend centre - borderTopWidth / 2
                const legendCentreY = legendBounds.top + legendBounds.height / 2;
                const borderBoxTop = legendCentreY - this.styles.borderTopWidth / 2;
                // Only correct when the bounding rect top is genuinely above the border edge
                // (display:block case in Chromium). Use a 1px threshold to avoid FP noise.
                if (borderBoxTop - this.bounds.top > 1) {
                    this.bounds = new Bounds(
                        this.bounds.left,
                        borderBoxTop,
                        this.bounds.width,
                        this.bounds.height - (borderBoxTop - this.bounds.top),
                    );
                }
            }
        }

        if (isDebugging(element, DebuggerType.RENDER)) {
            this.flags |= FLAGS.DEBUG_RENDER;
        }
    }
}
