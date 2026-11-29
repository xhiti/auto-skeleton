/**
 * Measure mode: find where the visible content of a rendered subtree is, so
 * skeleton "bones" can be drawn over it.
 *
 * Works on the real DOM, so it sees inside any component, including ones that
 * render their content from props. Nothing here mutates the DOM React owns.
 */

/** A rectangle relative to the skeleton wrapper, in CSS pixels. */
export interface Bone {
  x: number;
  y: number;
  width: number;
  height: number;
  /** CSS border-radius for this bone, or undefined to use the default. */
  radius?: string;
  kind: "text" | "media" | "control";
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** How the DOM is read. Swappable so the logic can be tested without a layout engine. */
export interface Measurer {
  textRects(node: Text): Rect[];
  elementRect(element: Element): Rect | null;
  borderRadius(element: Element): string | undefined;
  isRendered(element: Element): boolean;
}

/** Elements drawn as one solid bone and not looked inside. */
const MEDIA = new Set(["IMG", "SVG", "VIDEO", "CANVAS", "IFRAME", "PICTURE", "OBJECT", "EMBED"]);
const CONTROLS = new Set(["INPUT", "TEXTAREA", "SELECT", "PROGRESS", "METER"]);
/** Never contain visible content. */
const SKIPPED = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT", "HEAD"]);

export interface CollectOptions {
  /** Fraction of a text line's height the bone covers, centred. Default 0.72. */
  textHeightRatio?: number;
  /** Bones narrower or shorter than this, in pixels, are dropped. Default 1. */
  minSize?: number;
}

const isElement = (node: Node): node is Element => node.nodeType === 1;
const isText = (node: Node): node is Text => node.nodeType === 3;

const hasFlag = (element: Element, name: string) => {
  const value = element.getAttribute(name);
  return value !== null && value !== "false";
};

/**
 * Walks `root` and returns one bone per text line, media element and form
 * control, positioned relative to `origin` (usually the wrapper's top-left).
 *
 * - `data-skeleton-hide`: the element and everything in it are skipped.
 * - `data-skeleton-ignore`: the element stays visible and gets no bones.
 * - `data-skeleton-bone`: the element is drawn as a single bone.
 */
export function collectBones(
  root: Element,
  origin: { left: number; top: number },
  measurer: Measurer,
  options: CollectOptions = {},
): Bone[] {
  const ratio = options.textHeightRatio ?? 0.72;
  const minSize = options.minSize ?? 1;
  const bones: Bone[] = [];
  const textLines: Rect[] = [];

  const push = (rect: Rect, kind: Bone["kind"], radius?: string) => {
    if (rect.width < minSize || rect.height < minSize) return;
    bones.push({
      x: rect.left - origin.left,
      y: rect.top - origin.top,
      width: rect.width,
      height: rect.height,
      radius,
      kind,
    });
  };

  const visit = (node: Node) => {
    if (isText(node)) {
      if (node.data.trim()) textLines.push(...measurer.textRects(node));
      return;
    }
    if (!isElement(node)) return;

    const tag = node.tagName.toUpperCase();
    if (SKIPPED.has(tag)) return;
    if (hasFlag(node, "data-skeleton-hide") || hasFlag(node, "data-skeleton-ignore")) return;
    if (!measurer.isRendered(node)) return;

    if (hasFlag(node, "data-skeleton-bone") || MEDIA.has(tag) || CONTROLS.has(tag)) {
      const rect = measurer.elementRect(node);
      if (rect) push(rect, CONTROLS.has(tag) ? "control" : "media", measurer.borderRadius(node));
      return;
    }

    for (const child of Array.from(node.childNodes)) visit(child);
  };

  for (const child of Array.from(root.childNodes)) visit(child);

  // Merge across text nodes, so "Hello <b>world</b>" on one line is one bar.
  for (const line of mergeLineRects(textLines)) {
    const height = line.height * ratio;
    push({ ...line, top: line.top + (line.height - height) / 2, height }, "text");
  }
  return bones.sort((a, b) => a.y - b.y || a.x - b.x);
}

/**
 * Joins rectangles that sit on the same line and touch or nearly touch, so a
 * line split across several boxes still reads as one bar.
 */
export function mergeLineRects(rects: Rect[], gap = 2): Rect[] {
  const sorted = rects
    .filter((r) => r.width > 0 && r.height > 0)
    .sort((a, b) => a.top - b.top || a.left - b.left);

  const merged: Rect[] = [];
  for (const rect of sorted) {
    const last = merged[merged.length - 1];
    const sameLine =
      last && Math.abs(last.top - rect.top) < 1 && Math.abs(last.height - rect.height) < 1;
    if (sameLine && rect.left <= last.left + last.width + gap) {
      const right = Math.max(last.left + last.width, rect.left + rect.width);
      last.width = right - last.left;
    } else {
      merged.push({ ...rect });
    }
  }
  return merged;
}

const toRect = (r: DOMRect | DOMRectReadOnly): Rect => ({
  left: r.left,
  top: r.top,
  width: r.width,
  height: r.height,
});

/** Reads layout from the live DOM. */
export const domMeasurer: Measurer = {
  textRects(node) {
    const range = node.ownerDocument.createRange();
    // Environments without layout (jsdom) have no Range#getClientRects.
    if (typeof range.getClientRects !== "function") return [];
    range.selectNodeContents(node);
    return Array.from(range.getClientRects(), toRect);
  },
  elementRect(element) {
    return toRect(element.getBoundingClientRect());
  },
  borderRadius(element) {
    const view = element.ownerDocument.defaultView;
    const radius = view?.getComputedStyle(element).borderRadius;
    return radius && radius !== "0px" ? radius : undefined;
  },
  isRendered(element) {
    const view = element.ownerDocument.defaultView;
    if (!view) return true;
    const style = view.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  },
};
