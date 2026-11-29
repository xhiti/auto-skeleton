import { act, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  SkeletonBlock,
  SkeletonText,
  useAutoSkeleton,
  useDelayedLoading,
  useMinimumLoadingTime,
} from "../src";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useDelayedLoading", () => {
  it("only reports loading after the delay", () => {
    const { result, rerender } = renderHook(({ loading }) => useDelayedLoading(loading, 200), {
      initialProps: { loading: true },
    });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe(true);
    rerender({ loading: false });
    expect(result.current).toBe(false);
  });

  it("never shows for fast loads", () => {
    const { result, rerender } = renderHook(({ loading }) => useDelayedLoading(loading, 200), {
      initialProps: { loading: true },
    });
    act(() => vi.advanceTimersByTime(100));
    rerender({ loading: false });
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBe(false);
  });
});

describe("useMinimumLoadingTime", () => {
  it("holds the skeleton for the minimum time", () => {
    const { result, rerender } = renderHook(({ loading }) => useMinimumLoadingTime(loading, 500), {
      initialProps: { loading: true },
    });
    act(() => vi.advanceTimersByTime(100));
    rerender({ loading: false });
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(400));
    expect(result.current).toBe(false);
  });

  it("starts hidden when not loading", () => {
    const { result } = renderHook(() => useMinimumLoadingTime(false));
    expect(result.current).toBe(false);
  });
});

describe("useAutoSkeleton", () => {
  it("stays loading until the last promise settles", async () => {
    vi.useRealTimers();
    const { result } = renderHook(() => useAutoSkeleton(false));
    let resolveA!: () => void;
    let resolveB!: () => void;
    const a = new Promise<void>((r) => (resolveA = r));
    const b = new Promise<void>((r) => (resolveB = r));

    let pa!: Promise<void>, pb!: Promise<void>;
    act(() => {
      pa = result.current.withLoading(a);
      pb = result.current.withLoading(b);
    });
    expect(result.current.isLoading).toBe(true);
    await act(async () => {
      resolveA();
      await pa;
    });
    expect(result.current.isLoading).toBe(true);
    await act(async () => {
      resolveB();
      await pb;
    });
    expect(result.current.isLoading).toBe(false);
  });

  it("ignores promises started before reset()", async () => {
    vi.useRealTimers();
    const { result } = renderHook(() => useAutoSkeleton(false));
    let resolveOld!: () => void;
    let resolveNew!: () => void;
    let pOld!: Promise<void>, pNew!: Promise<void>;
    act(() => {
      pOld = result.current.withLoading(new Promise<void>((r) => (resolveOld = r)));
    });
    act(() => result.current.reset());
    act(() => {
      pNew = result.current.withLoading(new Promise<void>((r) => (resolveNew = r)));
    });
    await act(async () => {
      resolveOld();
      await pOld;
    });
    // The stale promise must not end the new request's loading state.
    expect(result.current.isLoading).toBe(true);
    await act(async () => {
      resolveNew();
      await pNew;
    });
    expect(result.current.isLoading).toBe(false);
  });

  it("captures errors and rethrows them", async () => {
    vi.useRealTimers();
    const { result } = renderHook(() => useAutoSkeleton());
    await act(async () => {
      await expect(result.current.withLoading(Promise.reject(new Error("boom")))).rejects.toThrow(
        "boom",
      );
    });
    expect(result.current.error?.message).toBe("boom");
    expect(result.current.isLoading).toBe(false);
  });
});

describe("SkeletonBlock and SkeletonText", () => {
  it.each(["pulse", "shimmer", "wave"] as const)("turns off %s with animate={false}", (variant) => {
    const { container } = render(
      <SkeletonBlock width={120} height={20} animationVariant={variant} animate={false} />,
    );
    const block = container.firstElementChild as HTMLElement;
    expect(block.style.width).toBe("120px");
    expect(block.className).toBe("auto-skeleton-block");
  });

  it("draws the requested lines with a shorter last line", () => {
    const { container } = render(<SkeletonText lines={3} lastLineWidth="40%" />);
    const lines = container.querySelectorAll<HTMLElement>(".auto-skeleton-block");
    expect(lines).toHaveLength(3);
    expect(lines[2].style.width).toBe("40%");
    expect(lines[0].style.width).toBe("100%");
  });
});
