import { fixSerializedCss } from '../document-cloner';

describe('fixSerializedCss', () => {
    it('turns the WebKit legacy line-clamp serialization back into -webkit-line-clamp', () => {
        expect(fixSerializedCss('.c { display: -webkit-box; line-clamp: 2 -webkit-legacy; overflow: hidden; }')).toBe(
            '.c { display: -webkit-box; -webkit-line-clamp: 2; overflow: hidden; }',
        );
    });

    it('handles the last declaration, !important and several rules', () => {
        expect(fixSerializedCss('.a{line-clamp:3 -webkit-legacy}.b { line-clamp: 1 -webkit-legacy !important; }')).toBe(
            '.a{-webkit-line-clamp: 3}.b { -webkit-line-clamp: 1 !important; }',
        );
    });

    it('leaves other rules untouched', () => {
        const css = '.a { line-clamp: 2; -webkit-line-clamp: 4; color: red; }';
        expect(fixSerializedCss(css)).toBe(css);
    });
});
