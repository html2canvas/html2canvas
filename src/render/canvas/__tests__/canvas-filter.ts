import { AmountFilter, FilterType, HueRotateFilter } from '../../../css/property-descriptors/filter';
import {
    applyColorOps,
    boxesForGauss,
    colorOpFor,
    setCanvasFilterSupport,
    supportsCanvasFilter,
} from '../canvas-filter';

const px = (r: number, g: number, b: number, a = 255): Uint8ClampedArray => new Uint8ClampedArray([r, g, b, a]);

const run = (filter: AmountFilter | HueRotateFilter, data: Uint8ClampedArray): number[] => {
    applyColorOps(data, [colorOpFor(filter)]);
    return Array.from(data);
};

const amount = (type: AmountFilter['type'], value: number): AmountFilter => ({ type, amount: value });

describe('canvas-filter', () => {
    describe('colour functions', () => {
        it('brightness scales the channels and clamps', () => {
            expect(run(amount(FilterType.BRIGHTNESS, 2), px(100, 200, 10))).toEqual([200, 255, 20, 255]);
        });

        it('contrast(0) gives mid grey', () => {
            expect(run(amount(FilterType.CONTRAST, 0), px(0, 255, 30))).toEqual([128, 128, 128, 255]);
        });

        it('invert(1) inverts, invert(0.5) gives mid grey', () => {
            expect(run(amount(FilterType.INVERT, 1), px(255, 0, 55))).toEqual([0, 255, 200, 255]);
            expect(run(amount(FilterType.INVERT, 0.5), px(255, 0, 55))).toEqual([128, 128, 128, 255]);
        });

        it('opacity multiplies alpha only', () => {
            expect(run(amount(FilterType.OPACITY, 0.5), px(10, 20, 30, 200))).toEqual([10, 20, 30, 100]);
        });

        it('grayscale(1) uses luminance weights', () => {
            const [r, g, b] = run(amount(FilterType.GRAYSCALE, 1), px(255, 0, 0));
            expect(r).toBe(g);
            expect(g).toBe(b);
            expect(r).toBe(Math.trunc(0.2126 * 255));
        });

        it('amount 0 / angle 0 are identities', () => {
            const source = [12, 140, 250, 255];
            for (const type of [FilterType.GRAYSCALE, FilterType.SEPIA, FilterType.INVERT] as const) {
                expect(run(amount(type, 0), new Uint8ClampedArray(source))).toEqual(source);
            }
            expect(run(amount(FilterType.SATURATE, 1), new Uint8ClampedArray(source))).toEqual(source);
            expect(run({ type: FilterType.HUE_ROTATE, angle: 0 }, new Uint8ClampedArray(source))).toEqual(source);
        });

        it('hue-rotate(360deg) is close to identity', () => {
            const out = run({ type: FilterType.HUE_ROTATE, angle: 360 }, px(200, 50, 100));
            expect(Math.abs(out[0] - 200)).toBeLessThanOrEqual(1);
            expect(Math.abs(out[1] - 50)).toBeLessThanOrEqual(1);
            expect(Math.abs(out[2] - 100)).toBeLessThanOrEqual(1);
        });

        it('leaves fully transparent pixels untouched', () => {
            expect(run(amount(FilterType.BRIGHTNESS, 3), px(10, 20, 30, 0))).toEqual([10, 20, 30, 0]);
        });
    });

    describe('boxesForGauss', () => {
        it('returns three odd box sizes whose variance matches sigma', () => {
            for (const sigma of [1, 2.5, 4, 10]) {
                const sizes = boxesForGauss(sigma);
                expect(sizes).toHaveLength(3);
                sizes.forEach(size => expect(size % 2).toBe(1));
                // Variance of a box of width w is (w² - 1) / 12.
                const variance = sizes.reduce((sum, w) => sum + (w * w - 1) / 12, 0);
                expect(Math.abs(Math.sqrt(variance) - sigma)).toBeLessThan(0.6);
            }
        });
    });

    describe('supportsCanvasFilter', () => {
        afterEach(() => setCanvasFilterSupport(undefined));

        it('assumes native support when no 2D context is available', () => {
            setCanvasFilterSupport(undefined);
            const doc = { createElement: () => ({ getContext: () => null }) } as unknown as Document;
            expect(supportsCanvasFilter(doc)).toBe(true);
        });

        it('detects a no-op ctx.filter', () => {
            setCanvasFilterSupport(undefined);
            const ctx = {
                filter: 'none',
                fillRect: () => undefined,
                getImageData: () => ({ data: new Uint8ClampedArray(4) }),
            };
            const doc = { createElement: () => ({ getContext: () => ctx }) } as unknown as Document;
            expect(supportsCanvasFilter(doc)).toBe(false);
        });
    });
});
