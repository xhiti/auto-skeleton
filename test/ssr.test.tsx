// @vitest-environment node
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AutoSkeleton, SkeletonText } from "../src";

describe("server rendering", () => {
  it("renders without window or document", () => {
    expect(typeof window).toBe("undefined");
    const html = renderToString(
      <>
        <AutoSkeleton isLoading>
          <p>server</p>
        </AutoSkeleton>
        <SkeletonText lines={2} />
      </>,
    );
    expect(html).toContain("auto-skeleton__content");
    expect(html).toContain("server");
    expect(html).toContain('data-skeleton-type="text-block"');
  });
});
