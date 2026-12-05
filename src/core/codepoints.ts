/**
 * Returns the string corresponding to a Unicode code point.
 * Replaces `fromCodePoint` from css-line-break.
 * Accepts either a single code point or an array/spread of code points.
 */
export const fromCodePoint = (...codePoints: number[]): string => String.fromCodePoint(...codePoints);

/**
 * Returns an array of Unicode code points from a string.
 * Replaces `toCodePoints` from css-line-break.
 */
export const toCodePoints = (str: string): number[] => Array.from(str, c => c.codePointAt(0) as number);
