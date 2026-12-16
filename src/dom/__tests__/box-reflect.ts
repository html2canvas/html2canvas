/**
 * Tests for the `-webkit-box-reflect` clone fast path (issue #4).
 *
 * Regression: DocumentCloner used to scan every rule of every stylesheet for
 * every cloned element, making the clone step O(elements × rules). The rules
 * declaring the property are now collected once per capture
 * (collectBoxReflectRules) and only those are matched per element
 * (getBoxReflectValue), preserving the previous resolution order:
 * computed style, then inline style, then first matching rule in stylesheet
 * order.
 */
import { BoxReflectRule, collectBoxReflectRules, getBoxReflectValue } from '../document-cloner';

const STYLE_TEXT = [
    '.unrelated { color: red; }',
    '.reflect-a { color: blue; -webkit-box-reflect: below 4px linear-gradient(transparent, rgba(255, 255, 255, 0.8)); }',
    '.reflect-none { -webkit-box-reflect: none; }',
    '.reflect-b { -webkit-box-reflect: above 12px }',
].join('\n');

describe('collectBoxReflectRules', () => {
    let rules: BoxReflectRule[];

    beforeAll(() => {
        const style = document.createElement('style');
        style.textContent = STYLE_TEXT;
        document.head.appendChild(style);
        rules = collectBoxReflectRules(document);
    });

    it('collects only the rules declaring a non-none reflection', () => {
        expect(rules.map(rule => rule.selector)).toEqual(['.reflect-a', '.reflect-b']);
    });

    it('keeps stylesheet order and extracts the raw declaration value', () => {
        expect(rules[0].value).toBe('below 4px linear-gradient(transparent, rgba(255, 255, 255, 0.8))');
        expect(rules[1].value).toBe('above 12px');
    });

    it('skips stylesheets whose cssRules access throws (cross-origin)', () => {
        const fakeDoc = {
            styleSheets: [
                {
                    get cssRules(): CSSRuleList {
                        throw new Error('SecurityError');
                    },
                },
            ],
        } as unknown as Document;
        expect(collectBoxReflectRules(fakeDoc)).toEqual([]);
    });
});

describe('getBoxReflectValue', () => {
    const noReflectComputed = {
        getPropertyValue: (property: string): string => (property === '-webkit-box-reflect' ? 'none' : ''),
    } as unknown as CSSStyleDeclaration;

    const reflectComputed = {
        getPropertyValue: (): string => 'right 5px',
    } as unknown as CSSStyleDeclaration;

    it('returns the computed value when the engine exposes it (Chromium)', () => {
        const element = document.createElement('div');
        expect(getBoxReflectValue(element, reflectComputed, [])).toBe('right 5px');
    });

    it('reads an inline declaration from the raw style attribute', () => {
        const element = document.createElement('div');
        element.setAttribute('style', 'color: red; -webkit-box-reflect: below 8px');
        expect(getBoxReflectValue(element, noReflectComputed, [])).toBe('below 8px');
    });

    it('matches pre-collected stylesheet rules in stylesheet order', () => {
        const rules: BoxReflectRule[] = [
            { selector: '.later', value: 'above 2px' },
            { selector: '.target', value: 'below 10px' },
        ];
        const element = document.createElement('div');
        element.className = 'target';
        // First matching rule (.later does not match) wins.
        expect(getBoxReflectValue(element, noReflectComputed, rules)).toBe('below 10px');
        element.className = 'later';
        expect(getBoxReflectValue(element, noReflectComputed, rules)).toBe('above 2px');
    });

    it('returns an empty string when nothing declares a reflection', () => {
        const element = document.createElement('div');
        element.setAttribute('style', 'color: red');
        expect(getBoxReflectValue(element, noReflectComputed, [])).toBe('');
    });
});
