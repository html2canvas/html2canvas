/**
 * DOM type-guard helpers shared between node-parser.ts and element-container.ts.
 * Extracted here to break the circular dependency between those two modules.
 */

export const isHTMLElementNode = (node: Node): node is HTMLElement =>
    node.nodeType === Node.ELEMENT_NODE &&
    typeof (node as HTMLElement).style !== 'undefined' &&
    !isSVGElementNode(node as Element);

export const isSVGElementNode = (element: Element): element is SVGElement =>
    typeof (element as SVGElement).className === 'object';

export const isSVGForeignObjectElement = (node: Element): node is SVGSVGElement => node.tagName === 'foreignObject';
