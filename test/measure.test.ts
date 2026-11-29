import { describe, expect, it } from "vitest";

import { collectBones, mergeLineRects, type Measurer, type Rect } from "../src/measure";

const rect = (left: number, top: number, width: number, height: number): Rect => ({
  left,
  top,
  width,
  height,
});

/** A measurer driven by data attributes, so the walk can be tested without layout. */
const fakeMeasurer = (textRects: Map<string, Rect[]> = new Map()): Measurer => ({
  textRects: (node) => textRects.get(node.data) ?? [],
  elementRect: (element) => {
    const r = element.getAttribute("data-rect");
    if (!r) return null;
    const [l, t, w, h] = r.split(",").map(Number);
    return rect(l, t, w, h);
  },
  borderRadius: (element) => element.getAttribute("data-radius") ?? undefined,
  isRendered: (element) => element.getAttribute("data-hidden") === null,
});

const html = (markup: string) => {
  const root = document.createElement("div");
  root.innerHTML = markup;
  return root;
};

describe("mergeLineRects", () => {
  it("joins touching boxes on the same line", () => {
    expect(mergeLineRects([rect(10, 0, 30, 16), rect(41, 0, 20, 16)])).toEqual([
      rect(10, 0, 51, 16),
    ]);
  });

  it("keeps separate lines and far-apart boxes apart", () => {
    const merged = mergeLineRects([
      rect(0, 0, 100, 16),
      rect(0, 20, 60, 16),
      rect(200, 20, 10, 16),
    ]);
    expect(merged).toHaveLength(3);
  });

  it("drops empty boxes and sorts top to bottom", () => {
    expect(mergeLineRects([rect(0, 20, 5, 16), rect(0, 0, 0, 16), rect(0, 0, 5, 16)])).toEqual([
      rect(0, 0, 5, 16),
      rect(0, 20, 5, 16),
    ]);
  });
});

describe("collectBones", () => {
  it("draws one bone per text line, thinner than the line and centred", () => {
    const root = html("<p>Hello world</p>");
    const bones = collectBones(
      root,
      { left: 100, top: 50 },
      fakeMeasurer(new Map([["Hello world", [rect(110, 60, 80, 20), rect(110, 80, 40, 20)]]])),
      { textHeightRatio: 0.5 },
    );
    expect(bones).toEqual([
      { x: 10, y: 15, width: 80, height: 10, radius: undefined, kind: "text" },
      { x: 10, y: 35, width: 40, height: 10, radius: undefined, kind: "text" },
    ]);
  });

  it("merges one visual line split across inline elements", () => {
    const root = html("<p>Hello <b>world</b></p>");
    const texts = new Map([
      ["Hello ", [rect(0, 0, 40, 20)]],
      ["world", [rect(40, 0, 35, 20)]],
    ]);
    const bones = collectBones(root, { left: 0, top: 0 }, fakeMeasurer(texts));
    expect(bones).toHaveLength(1);
    expect(bones[0].width).toBe(75);
  });

  it("skips whitespace-only text", () => {
    expect(collectBones(html("<div>   </div>"), { left: 0, top: 0 }, fakeMeasurer())).toEqual([]);
  });

  it("draws media and controls as single bones with their own radius", () => {
    const root = html(
      '<img data-rect="0,0,56,56" data-radius="9999px"><input data-rect="0,70,200,36"><svg data-rect="0,120,16,16"><text>ignored</text></svg>',
    );
    const bones = collectBones(
      root,
      { left: 0, top: 0 },
      fakeMeasurer(new Map([["ignored", [rect(0, 0, 9, 9)]]])),
    );
    // Bones come out top to bottom.
    expect(bones.map((b) => [b.kind, b.radius, b.width])).toEqual([
      ["media", "9999px", 56],
      ["control", undefined, 200],
      ["media", undefined, 16],
    ]);
  });

  it("honours data-skeleton-hide, -ignore and -bone", () => {
    const root = html(
      '<div data-skeleton-hide><p>hidden</p></div><div data-skeleton-ignore><p>kept</p></div><div data-skeleton-bone data-rect="0,0,50,50"><p>inside</p></div>',
    );
    const texts = new Map([
      ["hidden", [rect(0, 0, 10, 10)]],
      ["kept", [rect(0, 0, 10, 10)]],
      ["inside", [rect(0, 0, 10, 10)]],
    ]);
    const bones = collectBones(root, { left: 0, top: 0 }, fakeMeasurer(texts));
    expect(bones).toEqual([
      { x: 0, y: 0, width: 50, height: 50, radius: undefined, kind: "media" },
    ]);
  });

  it('treats data-skeleton-*="false" as absent', () => {
    const root = html('<p data-skeleton-hide="false">shown</p>');
    const bones = collectBones(
      root,
      { left: 0, top: 0 },
      fakeMeasurer(new Map([["shown", [rect(0, 0, 10, 10)]]])),
    );
    expect(bones).toHaveLength(1);
  });

  it("skips elements that aren't rendered, scripts and styles", () => {
    const root = html("<p data-hidden>gone</p><style>.a{}</style><script>x</script>");
    const bones = collectBones(
      root,
      { left: 0, top: 0 },
      fakeMeasurer(new Map([["gone", [rect(0, 0, 9, 9)]]])),
    );
    expect(bones).toEqual([]);
  });

  it("drops bones below the minimum size", () => {
    const root = html("<p>x</p>");
    const bones = collectBones(
      root,
      { left: 0, top: 0 },
      fakeMeasurer(new Map([["x", [rect(0, 0, 0.5, 20)]]])),
    );
    expect(bones).toEqual([]);
  });
});
