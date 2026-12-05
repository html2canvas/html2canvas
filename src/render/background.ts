import { Bounds } from '../css/layout/bounds';
import { BACKGROUND_ATTACHMENT } from '../css/property-descriptors/background-attachment';
import { BACKGROUND_CLIP } from '../css/property-descriptors/background-clip';
import { BACKGROUND_ORIGIN } from '../css/property-descriptors/background-origin';
import { BACKGROUND_REPEAT } from '../css/property-descriptors/background-repeat';
import { BACKGROUND_SIZE, BackgroundSizeInfo } from '../css/property-descriptors/background-size';
import { MASK_CLIP } from '../css/property-descriptors/mask-clip';
import { CSSValue, isIdentToken } from '../css/syntax/parser';
import { getAbsoluteValue, getAbsoluteValueForTuple, isLengthPercentage } from '../css/types/length-percentage';
import { ElementContainer } from '../dom/element-container';
import { contentBox, paddingBox } from './box-sizing';
import { Path } from './path';
import { Vector } from './vector';

export const calculateBackgroundPositioningArea = (
    backgroundOrigin: BACKGROUND_ORIGIN,
    element: ElementContainer,
): Bounds => {
    if (backgroundOrigin === BACKGROUND_ORIGIN.BORDER_BOX) {
        return element.bounds;
    }

    if (backgroundOrigin === BACKGROUND_ORIGIN.CONTENT_BOX) {
        return contentBox(element);
    }

    return paddingBox(element);
};

export const calculateBackgroundPaintingArea = (backgroundClip: BACKGROUND_CLIP, element: ElementContainer): Bounds => {
    if (backgroundClip === BACKGROUND_CLIP.BORDER_BOX) {
        return element.bounds;
    }

    if (backgroundClip === BACKGROUND_CLIP.CONTENT_BOX) {
        return contentBox(element);
    }

    // For background-clip: text, use padding-box as the initial painting area.
    // The actual text-shape clipping happens at render time via canvas compositing.
    if (backgroundClip === BACKGROUND_CLIP.TEXT) {
        return paddingBox(element);
    }

    // For background-clip: border-area, the painting area spans the full border-box
    // so the background covers the border ring. The evenodd clip applied at render
    // time cuts out the interior (padding-box), leaving only the border ring visible.
    if (backgroundClip === BACKGROUND_CLIP.BORDER_AREA) {
        return element.bounds;
    }

    return paddingBox(element);
};

export const calculateBackgroundRendering = (
    container: ElementContainer,
    index: number,
    intrinsicSize: [number | null, number | null, number | null],
    viewportBounds?: Bounds,
): [Path[], number, number, number, number] => {
    const attachment = getBackgroundValueForIndex(container.styles.backgroundAttachment, index);

    // For background-attachment: fixed, the positioning area is the viewport.
    // The background is positioned and sized relative to the viewport, but
    // the painting area (clip) still follows the element's background-clip.
    const isFixed = attachment === BACKGROUND_ATTACHMENT.FIXED && viewportBounds;

    const backgroundPositioningArea = isFixed
        ? viewportBounds
        : calculateBackgroundPositioningArea(
              getBackgroundValueForIndex(container.styles.backgroundOrigin, index),
              container,
          );

    const backgroundPaintingArea = calculateBackgroundPaintingArea(
        getBackgroundValueForIndex(container.styles.backgroundClip, index),
        container,
    );

    const backgroundImageSize = calculateBackgroundSize(
        getBackgroundValueForIndex(container.styles.backgroundSize, index),
        intrinsicSize,
        backgroundPositioningArea,
    );

    let [sizeWidth, sizeHeight] = backgroundImageSize;

    const position = getAbsoluteValueForTuple(
        getBackgroundValueForIndex(container.styles.backgroundPosition, index),
        backgroundPositioningArea.width - sizeWidth,
        backgroundPositioningArea.height - sizeHeight,
    );

    const path = calculateBackgroundRepeatPath(
        getBackgroundValueForIndex(container.styles.backgroundRepeat, index),
        position,
        backgroundImageSize,
        backgroundPositioningArea,
        backgroundPaintingArea,
    );

    const offsetX = Math.round(backgroundPositioningArea.left + position[0]);
    const offsetY = Math.round(backgroundPositioningArea.top + position[1]);

    sizeWidth = Math.max(1, sizeWidth);
    sizeHeight = Math.max(1, sizeHeight);

    return [path, offsetX, offsetY, sizeWidth, sizeHeight];
};

export const isAuto = (token: CSSValue): boolean => isIdentToken(token) && token.value === BACKGROUND_SIZE.AUTO;

const hasIntrinsicValue = (value: number | null): value is number => typeof value === 'number';

export const calculateBackgroundSize = (
    size: BackgroundSizeInfo[],
    [intrinsicWidth, intrinsicHeight, intrinsicProportion]: [number | null, number | null, number | null],
    bounds: Bounds,
): [number, number] => {
    const [first, second] = size;

    if (!first) {
        return [0, 0];
    }

    if (isLengthPercentage(first) && second && isLengthPercentage(second)) {
        return [getAbsoluteValue(first, bounds.width), getAbsoluteValue(second, bounds.height)];
    }

    const hasIntrinsicProportion = hasIntrinsicValue(intrinsicProportion);

    if (isIdentToken(first) && (first.value === BACKGROUND_SIZE.CONTAIN || first.value === BACKGROUND_SIZE.COVER)) {
        if (hasIntrinsicValue(intrinsicProportion)) {
            const targetRatio = bounds.width / bounds.height;

            return targetRatio < intrinsicProportion !== (first.value === BACKGROUND_SIZE.COVER)
                ? [bounds.width, bounds.width / intrinsicProportion]
                : [bounds.height * intrinsicProportion, bounds.height];
        }

        return [bounds.width, bounds.height];
    }

    const hasIntrinsicWidth = hasIntrinsicValue(intrinsicWidth);
    const hasIntrinsicHeight = hasIntrinsicValue(intrinsicHeight);
    const hasIntrinsicDimensions = hasIntrinsicWidth || hasIntrinsicHeight;

    // If the background-size is auto or auto auto:
    if (isAuto(first) && (!second || isAuto(second))) {
        // If the image has both horizontal and vertical intrinsic dimensions, it's rendered at that size.
        if (hasIntrinsicWidth && hasIntrinsicHeight) {
            return [intrinsicWidth as number, intrinsicHeight as number];
        }

        // If the image has no intrinsic dimensions and has no intrinsic proportions,
        // it's rendered at the size of the background positioning area.

        if (!hasIntrinsicProportion && !hasIntrinsicDimensions) {
            return [bounds.width, bounds.height];
        }

        // TODO If the image has no intrinsic dimensions but has intrinsic proportions, it's rendered as if contain had been specified instead.

        // If the image has only one intrinsic dimension and has intrinsic proportions, it's rendered at the size corresponding to that one dimension.
        // The other dimension is computed using the specified dimension and the intrinsic proportions.
        if (hasIntrinsicDimensions && hasIntrinsicProportion) {
            const width = hasIntrinsicWidth
                ? (intrinsicWidth as number)
                : (intrinsicHeight as number) * (intrinsicProportion as number);
            const height = hasIntrinsicHeight
                ? (intrinsicHeight as number)
                : (intrinsicWidth as number) / (intrinsicProportion as number);
            return [width, height];
        }

        // If the image has only one intrinsic dimension but has no intrinsic proportions,
        // it's rendered using the specified dimension and the other dimension of the background positioning area.
        const width = hasIntrinsicWidth ? (intrinsicWidth as number) : bounds.width;
        const height = hasIntrinsicHeight ? (intrinsicHeight as number) : bounds.height;
        return [width, height];
    }

    // If the image has intrinsic proportions, it's stretched to the specified dimension.
    // The unspecified dimension is computed using the specified dimension and the intrinsic proportions.
    if (hasIntrinsicProportion) {
        let width = 0;
        let height = 0;
        if (isLengthPercentage(first)) {
            width = getAbsoluteValue(first, bounds.width);
        } else if (isLengthPercentage(second)) {
            height = getAbsoluteValue(second, bounds.height);
        }

        if (isAuto(first)) {
            width = height * (intrinsicProportion as number);
        } else if (!second || isAuto(second)) {
            height = width / (intrinsicProportion as number);
        }

        return [width, height];
    }

    // If the image has no intrinsic proportions, it's stretched to the specified dimension.
    // The unspecified dimension is computed using the image's corresponding intrinsic dimension,
    // if there is one. If there is no such intrinsic dimension,
    // it becomes the corresponding dimension of the background positioning area.

    let width = null;
    let height = null;

    if (isLengthPercentage(first)) {
        width = getAbsoluteValue(first, bounds.width);
    } else if (second && isLengthPercentage(second)) {
        height = getAbsoluteValue(second, bounds.height);
    }

    if (width !== null && (!second || isAuto(second))) {
        height =
            hasIntrinsicWidth && hasIntrinsicHeight
                ? (width / (intrinsicWidth as number)) * (intrinsicHeight as number)
                : bounds.height;
    }

    if (height !== null && isAuto(first)) {
        width =
            hasIntrinsicWidth && hasIntrinsicHeight
                ? (height / (intrinsicHeight as number)) * (intrinsicWidth as number)
                : bounds.width;
    }

    if (width !== null && height !== null) {
        return [width, height];
    }

    throw new Error(`Unable to calculate background-size for element`);
};

export const getBackgroundValueForIndex = <T>(values: T[], index: number): T => {
    const value = values[index];
    if (typeof value === 'undefined') {
        return values[0];
    }

    return value;
};

export const calculateBackgroundRepeatPath = (
    repeat: BACKGROUND_REPEAT,
    [x, y]: [number, number],
    [width, height]: [number, number],
    backgroundPositioningArea: Bounds,
    backgroundPaintingArea: Bounds,
): [Vector, Vector, Vector, Vector] => {
    switch (repeat) {
        case BACKGROUND_REPEAT.REPEAT_X:
            return [
                new Vector(Math.round(backgroundPositioningArea.left), Math.round(backgroundPositioningArea.top + y)),
                new Vector(
                    Math.round(backgroundPositioningArea.left + backgroundPositioningArea.width),
                    Math.round(backgroundPositioningArea.top + y),
                ),
                new Vector(
                    Math.round(backgroundPositioningArea.left + backgroundPositioningArea.width),
                    Math.round(height + backgroundPositioningArea.top + y),
                ),
                new Vector(
                    Math.round(backgroundPositioningArea.left),
                    Math.round(height + backgroundPositioningArea.top + y),
                ),
            ];
        case BACKGROUND_REPEAT.REPEAT_Y:
            return [
                new Vector(Math.round(backgroundPositioningArea.left + x), Math.round(backgroundPositioningArea.top)),
                new Vector(
                    Math.round(backgroundPositioningArea.left + x + width),
                    Math.round(backgroundPositioningArea.top),
                ),
                new Vector(
                    Math.round(backgroundPositioningArea.left + x + width),
                    Math.round(backgroundPositioningArea.height + backgroundPositioningArea.top),
                ),
                new Vector(
                    Math.round(backgroundPositioningArea.left + x),
                    Math.round(backgroundPositioningArea.height + backgroundPositioningArea.top),
                ),
            ];
        case BACKGROUND_REPEAT.NO_REPEAT:
            return [
                new Vector(
                    Math.round(backgroundPositioningArea.left + x),
                    Math.round(backgroundPositioningArea.top + y),
                ),
                new Vector(
                    Math.round(backgroundPositioningArea.left + x + width),
                    Math.round(backgroundPositioningArea.top + y),
                ),
                new Vector(
                    Math.round(backgroundPositioningArea.left + x + width),
                    Math.round(backgroundPositioningArea.top + y + height),
                ),
                new Vector(
                    Math.round(backgroundPositioningArea.left + x),
                    Math.round(backgroundPositioningArea.top + y + height),
                ),
            ];
        default:
            return [
                new Vector(Math.round(backgroundPaintingArea.left), Math.round(backgroundPaintingArea.top)),
                new Vector(
                    Math.round(backgroundPaintingArea.left + backgroundPaintingArea.width),
                    Math.round(backgroundPaintingArea.top),
                ),
                new Vector(
                    Math.round(backgroundPaintingArea.left + backgroundPaintingArea.width),
                    Math.round(backgroundPaintingArea.height + backgroundPaintingArea.top),
                ),
                new Vector(
                    Math.round(backgroundPaintingArea.left),
                    Math.round(backgroundPaintingArea.height + backgroundPaintingArea.top),
                ),
            ];
    }
};

// ---------------------------------------------------------------------------
// Mask rendering geometry
// ---------------------------------------------------------------------------

/**
 * Resolves the mask painting area for a given mask-clip value.
 * MASK_CLIP.NO_CLIP means the mask is not clipped — we return the element
 * bounds expanded by a generous margin so patterns / gradients can bleed out.
 */
export const calculateMaskPaintingArea = (clip: MASK_CLIP, element: ElementContainer): Bounds => {
    switch (clip) {
        case MASK_CLIP.PADDING_BOX:
            return paddingBox(element);
        case MASK_CLIP.CONTENT_BOX:
            return contentBox(element);
        case MASK_CLIP.NO_CLIP:
            // Return the element bounds — the caller will skip clipping.
            return element.bounds;
        case MASK_CLIP.BORDER_BOX:
        default:
            return element.bounds;
    }
};

/**
 * Calculates the geometry needed to render one mask-image layer:
 * [paintPath, offsetX, offsetY, sizeWidth, sizeHeight].
 *
 * Mirrors calculateBackgroundRendering but reads mask-* properties.
 * mask-attachment is not supported (no CSS property for it); the mask
 * is always positioned relative to the border-box / padding-box / content-box
 * according to mask-origin.
 */
export const calculateMaskRendering = (
    container: ElementContainer,
    index: number,
    intrinsicSize: [number | null, number | null, number | null],
): [Path[], number, number, number, number] => {
    const styles = container.styles;

    // mask-origin → positioning area (same enum values as background-origin)
    const origin = getBackgroundValueForIndex(styles.maskOrigin, index) as unknown as BACKGROUND_ORIGIN;
    const maskPositioningArea = calculateBackgroundPositioningArea(origin, container);

    // mask-clip → painting area
    const clip = getBackgroundValueForIndex(styles.maskClip, index);
    const maskPaintingArea = calculateMaskPaintingArea(clip, container);

    // mask-size
    const maskImageSize = calculateBackgroundSize(
        getBackgroundValueForIndex(styles.maskSize, index),
        intrinsicSize,
        maskPositioningArea,
    );

    let [sizeWidth, sizeHeight] = maskImageSize;

    // mask-position
    const position = getAbsoluteValueForTuple(
        getBackgroundValueForIndex(styles.maskPosition, index),
        maskPositioningArea.width - sizeWidth,
        maskPositioningArea.height - sizeHeight,
    );

    // mask-repeat
    const repeat = getBackgroundValueForIndex(styles.maskRepeat, index) as BACKGROUND_REPEAT;
    const path = calculateBackgroundRepeatPath(repeat, position, maskImageSize, maskPositioningArea, maskPaintingArea);

    const offsetX = Math.round(maskPositioningArea.left + position[0]);
    const offsetY = Math.round(maskPositioningArea.top + position[1]);

    sizeWidth = Math.max(1, sizeWidth);
    sizeHeight = Math.max(1, sizeHeight);

    return [path, offsetX, offsetY, sizeWidth, sizeHeight];
};
