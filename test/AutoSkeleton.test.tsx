import { render, screen } from "@testing-library/react";
import { forwardRef, memo, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AutoSkeleton, useSkeletonContext } from "../src";
import { STYLE_ID } from "../src/css";

const Profile = ({ name }: { name: string }) => (
  <div>
    <img src="/avatar.png" alt="avatar" />
    <h3>{name}</h3>
    <input defaultValue="ada@example.com" />
  </div>
);

describe("not loading", () => {
  it("renders children untouched, with no wrapper", () => {
    const { container } = render(
      <AutoSkeleton isLoading={false}>
        <p>Hello</p>
      </AutoSkeleton>,
    );
    expect(container.innerHTML).toBe("<p>Hello</p>");
  });

  it("adds a wrapper when asked", () => {
    const { container } = render(
      <AutoSkeleton isLoading={false} className="box">
        <p>Hello</p>
      </AutoSkeleton>,
    );
    expect(container.innerHTML).toBe('<div class="box"><p>Hello</p></div>');
  });
});

describe("measure mode", () => {
  // jsdom has no layout engine, so give every text line and element a size.
  beforeEach(() => {
    Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
    vi.spyOn(Range.prototype, "getClientRects").mockImplementation(
      () => [new DOMRect(10, 10, 80, 20)] as unknown as DOMRectList,
    );
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      return this.classList.contains("auto-skeleton")
        ? new DOMRect(0, 0, 300, 200)
        : new DOMRect(5, 5, 40, 40);
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.querySelectorAll("style[data-auto-skeleton]").forEach((tag) => tag.remove());
  });

  it("draws bones over content rendered by any component", () => {
    const { container } = render(
      <AutoSkeleton isLoading>
        <Profile name="Ada Lovelace" />
      </AutoSkeleton>,
    );
    const bones = Array.from(container.querySelectorAll<HTMLElement>(".auto-skeleton__bone"));
    expect(bones.map((b) => b.dataset.skeletonType).sort()).toEqual(["control", "media", "text"]);
    const text = bones.find((b) => b.dataset.skeletonType === "text")!;
    expect(text.style.width).toBe("80px");
  });

  it("hides the real content from assistive technology and the keyboard", () => {
    const { container } = render(
      <AutoSkeleton isLoading>
        <Profile name="Ada" />
      </AutoSkeleton>,
    );
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-busy")).toBe("true");
    const content = container.querySelector(".auto-skeleton__content")!;
    expect(content.getAttribute("aria-hidden")).toBe("true");
    expect(content.hasAttribute("inert")).toBe(true);
    expect(screen.getByText("Loading…")).toBeTruthy();
  });

  it("injects its stylesheet once per nonce", () => {
    render(
      <>
        <AutoSkeleton isLoading>
          <p>a</p>
        </AutoSkeleton>
        <AutoSkeleton isLoading>
          <p>b</p>
        </AutoSkeleton>
        <AutoSkeleton isLoading nonce="abc">
          <p>c</p>
        </AutoSkeleton>
      </>,
    );
    const styles = Array.from(
      document.querySelectorAll<HTMLStyleElement>("style[data-auto-skeleton]"),
    );
    // One tag without a nonce, and one with it: under a strict CSP the first would be blocked.
    expect(styles.map((s) => s.nonce)).toEqual(["", "abc"]);
    expect(styles[0].id).toBe(STYLE_ID);
  });

  it("applies the animation variant and duration", () => {
    const { container } = render(
      <AutoSkeleton isLoading animationVariant="shimmer" animationDuration="3s">
        <p>a</p>
      </AutoSkeleton>,
    );
    const wrapper = container.querySelector<HTMLElement>(".auto-skeleton")!;
    expect(wrapper.className).toContain("auto-skeleton--shimmer");
    expect(wrapper.style.getPropertyValue("--auto-skeleton-duration")).toBe("3s");

    const still = render(
      <AutoSkeleton isLoading animate={false}>
        <p>a</p>
      </AutoSkeleton>,
    );
    expect(still.container.querySelector(".auto-skeleton")!.className).toBe("auto-skeleton");
  });

  it("keeps persistent children outside the skeleton", () => {
    render(
      <AutoSkeleton isLoading persistentChildren={<progress aria-label="progress" />}>
        <p>a</p>
      </AutoSkeleton>,
    );
    expect(screen.getByLabelText("progress").closest(".auto-skeleton__content")).toBeNull();
  });
});

describe("transform mode", () => {
  const renderT = (children: ReactNode) =>
    render(
      <AutoSkeleton isLoading mode="transform">
        {children}
      </AutoSkeleton>,
    );

  it("masks text and swaps image sources", () => {
    const { container } = renderT(
      <div>
        <h3>Title</h3>
        <img src="/photo.jpg" alt="photo" />
      </div>,
    );
    const text = container.querySelector('[data-skeleton-type="text"]')!;
    expect(text.textContent).toBe("Title");
    expect(text.className).toContain("text-transparent");
    expect(container.querySelector("img")!.getAttribute("src")).toMatch(/^data:image\/gif/);
  });

  it("disables form fields without changing their value", () => {
    const { container } = renderT(<input defaultValue="ada" placeholder="Email" />);
    const input = container.querySelector("input")!;
    expect(input.disabled).toBe(true);
    expect(input.value).toBe("ada");
    expect(input.placeholder).toBe("");
  });

  it("supports hide, ignore and custom classes", () => {
    const { container } = renderT(
      <div>
        <p data-skeleton-hide>secret</p>
        <p data-skeleton-class="my-bone">custom</p>
        <div data-skeleton-ignore>
          <span>inner</span>
        </div>
      </div>,
    );
    expect(container.textContent).not.toContain("secret");
    expect(container.querySelector(".my-bone")!.textContent).toBe("custom");
    expect(container.querySelector('[data-skeleton-type="text"]')!.textContent).toBe("inner");
  });

  it("recognises memo and forwardRef components by name", () => {
    // Transform mode marks the element's props, so components must pass them on.
    const Badge = memo(function Badge(props: { children: ReactNode }) {
      return <span {...props} />;
    });
    const UserAvatar = forwardRef<HTMLSpanElement, { children?: ReactNode }>(
      function UserAvatar(props, ref) {
        return <span ref={ref} {...props} />;
      },
    );
    const { container } = renderT(
      <div>
        <Badge>New</Badge>
        <UserAvatar>AL</UserAvatar>
      </div>,
    );
    expect(container.querySelector('[data-skeleton-type="badge"]')).toBeTruthy();
    expect(container.querySelector('[data-skeleton-type="avatar"]')).toBeTruthy();
  });

  it("matches keywords as whole words, so 'vintage' is not a tag", () => {
    const { container } = renderT(<span className="vintage-label">Old</span>);
    expect(container.querySelector('[data-skeleton-type="badge"]')).toBeNull();
  });

  it("keeps table structure valid", () => {
    const { container } = renderT(
      <table>
        <tbody>
          <tr>
            <td>Cell</td>
            <td />
          </tr>
        </tbody>
      </table>,
    );
    const cells = container.querySelectorAll("table > tbody > tr > td");
    expect(cells).toHaveLength(2);
    // An empty cell gets a placeholder so the row keeps its height.
    expect(cells[1].textContent!.length).toBeGreaterThan(0);
  });

  it("empties videos so neither poster nor sources load", () => {
    const { container } = renderT(
      <video poster="/poster.jpg">
        <source src="/clip.mp4" />
      </video>,
    );
    const video = container.querySelector("video")!;
    expect(video.getAttribute("poster")).toBeNull();
    expect(video.querySelector("source")).toBeNull();
  });

  it("does not treat names that merely contain 'icon' as icons", () => {
    const Iconography = (props: { children?: ReactNode }) => <div {...props} />;
    const { container } = renderT(<Iconography>Type scale</Iconography>);
    expect(container.querySelector('[data-skeleton-type="icon"]')).toBeNull();
  });

  it("disables links and buttons", () => {
    const { container } = renderT(
      <div>
        <a href="/x">Go</a>
        <button>Save</button>
      </div>,
    );
    expect(container.querySelector("a")!.style.pointerEvents).toBe("none");
    expect(container.querySelector("button")!.disabled).toBe(true);
  });
});

describe("context", () => {
  it("is available inside a loading skeleton only", () => {
    const seen: unknown[] = [];
    const Probe = () => {
      seen.push(useSkeletonContext()?.isLoading ?? null);
      return null;
    };
    render(<Probe />);
    render(
      <AutoSkeleton isLoading mode="transform">
        <Probe />
      </AutoSkeleton>,
    );
    expect(seen).toEqual([null, true]);
  });
});
