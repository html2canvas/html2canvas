/**
 * Tests for the windowWidth/windowHeight default resolution (issue #1).
 *
 * Bug: when no windowWidth/windowHeight option is passed, html2canvas was
 * defaulting to window.innerWidth / window.innerHeight.  On pages with a
 * vertical scrollbar (common), innerWidth includes the ~15 px scrollbar gutter,
 * whereas the clone iframe is created with scrolling="no" and therefore has no
 * scrollbar.  The mismatch shifts `position:fixed; right:0` elements to the
 * right by the scrollbar width.
 *
 * Fix: use document.documentElement.clientWidth / clientHeight instead, which
 * excludes the scrollbar and matches the clone iframe viewport.
 */

import { Context } from '../src/core/context';
import html2canvas from '../src/index';

describe('windowWidth / windowHeight defaults', () => {
    let contextSpy: jest.SpyInstance;

    beforeEach(() => {
        // Intercept Context construction to capture the windowBounds that
        // html2canvas resolves from defaults, before the full render pipeline runs.
        contextSpy = jest.spyOn(Context.prototype, 'constructor' as never);

        // We spy on the Context constructor by wrapping it.
        // A simpler approach: spy on DocumentCloner which receives the same bounds.
        // Instead we reject early via onclone so we don't need an actual render,
        // and capture windowBounds via the Context constructor mock.

        // Reset any jsdom property overrides from a previous test.
        Object.defineProperty(document.documentElement, 'clientWidth', {
            configurable: true,
            get: () => 1000,
        });
        Object.defineProperty(document.documentElement, 'clientHeight', {
            configurable: true,
            get: () => 800,
        });
        Object.defineProperty(window, 'innerWidth', {
            configurable: true,
            get: () => 1015, // simulates a 15px scrollbar
        });
        Object.defineProperty(window, 'innerHeight', {
            configurable: true,
            get: () => 815,
        });
    });

    afterEach(() => {
        contextSpy.mockRestore();
        jest.restoreAllMocks();
    });

    /**
     * Helper: call html2canvas and return the Context that was constructed,
     * short-circuiting the render via onclone (which throws to abort early).
     */
    const getResolvedWindowBounds = async (
        extraOpts: Partial<Parameters<typeof html2canvas>[1]> = {},
    ): Promise<{ width: number; height: number }> => {
        // Spy on the Context constructor to capture windowBounds.
        const ContextModule = await import('../src/core/context');
        let captured: { width: number; height: number } | null = null;
        const OriginalContext = ContextModule.Context;
        const spy = jest.spyOn(ContextModule, 'Context' as never).mockImplementation(function (
            this: InstanceType<typeof OriginalContext>,
            ...args: ConstructorParameters<typeof OriginalContext>
        ) {
            // args[1] is the windowBounds Bounds object
            const bounds = args[1];
            captured = { width: bounds.width, height: bounds.height };
            return new OriginalContext(...args);
        } as never);

        const el = document.createElement('div');
        document.body.appendChild(el);

        try {
            await html2canvas(el, {
                logging: false,
                // Abort as early as possible so we don't need a real render.
                onclone: () => {
                    throw new Error('abort-early');
                },
                ...extraOpts,
            });
        } catch {
            // Expected: we threw from onclone to avoid the full render.
        } finally {
            document.body.removeChild(el);
            spy.mockRestore();
        }

        if (!captured) {
            throw new Error('Context was never constructed — spy did not fire');
        }
        return captured;
    };

    it('uses clientWidth (not innerWidth) as the default windowWidth', async () => {
        // clientWidth = 1000, innerWidth = 1015 (scrollbar simulation)
        const bounds = await getResolvedWindowBounds();
        expect(bounds.width).toBe(1000); // clientWidth, not 1015
    });

    it('uses clientHeight (not innerHeight) as the default windowHeight', async () => {
        // clientHeight = 800, innerHeight = 815 (scrollbar simulation)
        const bounds = await getResolvedWindowBounds();
        expect(bounds.height).toBe(800); // clientHeight, not 815
    });

    it('respects an explicit windowWidth option', async () => {
        const bounds = await getResolvedWindowBounds({ windowWidth: 1280 });
        expect(bounds.width).toBe(1280);
    });

    it('respects an explicit windowHeight option', async () => {
        const bounds = await getResolvedWindowBounds({ windowHeight: 720 });
        expect(bounds.height).toBe(720);
    });
});
