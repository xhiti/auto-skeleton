import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { ensureStyles } from "./css";
import { collectBones, domMeasurer, type Bone } from "./measure";
import { BORDER_RADIUS_MAP, cx, DEFAULT_CLASSES, transformChildren } from "./transform";
import type { AnimationVariant, RadiusPreset, SkeletonConfig } from "./types";

export interface AutoSkeletonProps {
  /** Whether to show the skeleton state or the actual content */
  isLoading: boolean;
  /** The content to turn into a skeleton while loading */
  children: ReactNode;
  /**
   * How the skeleton is built.
   * - "measure" (default): renders the real content invisibly, measures where
   *   its text, images and controls are, and draws bones over them. Works with
   *   any component and needs no CSS framework.
   * - "transform": rewrites the JSX passed as children with Tailwind classes,
   *   as in 1.x. It can't see inside components that render from their props.
   */
  mode?: "measure" | "transform";
  /** Optional className for the skeleton wrapper */
  className?: string;
  /** Custom CSS style for the skeleton wrapper */
  style?: CSSProperties;
  /** Animation duration (CSS time value). Default: "1.5s" */
  animationDuration?: string;
  /** Enable/disable animations. Default: true */
  animate?: boolean;
  /** Animation variant. Default: "pulse" */
  animationVariant?: AnimationVariant;
  /** Corner radius of the bones. Default: "md" (4px) */
  borderRadius?: RadiusPreset;
  /** Always render the wrapper div, even when not loading. Default: false */
  forceWrapper?: boolean;
  /** Rendered as-is in both states, e.g. a progress bar */
  persistentChildren?: ReactNode;
  /** Text announced to screen readers while loading. Default: "Loading…" */
  loadingLabel?: string;
  /** Nonce for the injected <style> tag under a strict Content Security Policy */
  nonce?: string;

  /** Transform mode only: background class for separators. Default: "bg-muted" */
  skeletonBgClass?: string;
  /** Transform mode only: classes for text */
  textMaskClass?: string;
  /** Transform mode only: classes for images */
  imageMaskClass?: string;
  /** Transform mode only: classes for buttons */
  buttonMaskClass?: string;
  /** Transform mode only: classes for icons */
  iconMaskClass?: string;
  /** Transform mode only: classes for inputs */
  inputMaskClass?: string;
  /** Transform mode only: classes for badges */
  badgeMaskClass?: string;
  /** Transform mode only: classes for avatars */
  avatarMaskClass?: string;
}

const RADIUS_PX: Record<RadiusPreset, string> = {
  none: "0px",
  sm: "2px",
  md: "4px",
  lg: "8px",
  full: "9999px",
};

const SkeletonContext = createContext<SkeletonConfig | null>(null);

/** The configuration of the closest loading <AutoSkeleton>, or null outside one. */
export function useSkeletonContext(): SkeletonConfig | null {
  return useContext(SkeletonContext);
}

// useLayoutEffect warns during server rendering; nothing is measured there anyway.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const sameBones = (a: Bone[], b: Bone[]) =>
  a.length === b.length &&
  a.every(
    (bone, i) =>
      Math.abs(bone.x - b[i].x) < 0.5 &&
      Math.abs(bone.y - b[i].y) < 0.5 &&
      Math.abs(bone.width - b[i].width) < 0.5 &&
      Math.abs(bone.height - b[i].height) < 0.5 &&
      bone.radius === b[i].radius &&
      bone.kind === b[i].kind,
  );

/**
 * AutoSkeleton turns your real UI into a skeleton loader while `isLoading` is
 * true, so the loading state always has the same layout as the loaded one.
 *
 * @example
 * ```tsx
 * <AutoSkeleton isLoading={isLoading}>
 *   <UserCard user={user ?? placeholderUser} />
 * </AutoSkeleton>
 * ```
 */
export function AutoSkeleton({
  isLoading,
  children,
  mode = "measure",
  className,
  style,
  animationDuration = "1.5s",
  animate = true,
  animationVariant = "pulse",
  borderRadius = "md",
  forceWrapper = false,
  persistentChildren,
  loadingLabel = "Loading…",
  nonce,
  skeletonBgClass = DEFAULT_CLASSES.skeletonBg,
  textMaskClass = DEFAULT_CLASSES.textMask,
  imageMaskClass = DEFAULT_CLASSES.imageMask,
  buttonMaskClass = DEFAULT_CLASSES.buttonMask,
  iconMaskClass = DEFAULT_CLASSES.iconMask,
  inputMaskClass = DEFAULT_CLASSES.inputMask,
  badgeMaskClass = DEFAULT_CLASSES.badgeMask,
  avatarMaskClass = DEFAULT_CLASSES.avatarMask,
}: AutoSkeletonProps): ReactNode {
  const config = useMemo<SkeletonConfig>(
    () => ({
      isLoading,
      skeletonBgClass,
      textMaskClass,
      imageMaskClass,
      buttonMaskClass,
      iconMaskClass,
      inputMaskClass,
      badgeMaskClass,
      avatarMaskClass,
      animate,
      animationDuration,
      animationVariant,
      borderRadius: BORDER_RADIUS_MAP[borderRadius] ?? BORDER_RADIUS_MAP.md,
    }),
    [
      isLoading,
      skeletonBgClass,
      textMaskClass,
      imageMaskClass,
      buttonMaskClass,
      iconMaskClass,
      inputMaskClass,
      badgeMaskClass,
      avatarMaskClass,
      animate,
      animationDuration,
      animationVariant,
      borderRadius,
    ],
  );

  if (!isLoading) {
    if (forceWrapper || className || style) {
      return (
        <div className={className} style={style}>
          {children}
          {persistentChildren}
        </div>
      );
    }
    return (
      <>
        {children}
        {persistentChildren}
      </>
    );
  }

  const shared = {
    className,
    style,
    loadingLabel,
    persistentChildren,
  };

  return (
    <SkeletonContext.Provider value={config}>
      {mode === "transform" ? (
        <TransformSkeleton {...shared} config={config}>
          {children}
        </TransformSkeleton>
      ) : (
        <MeasureSkeleton
          {...shared}
          variant={animate ? animationVariant : "none"}
          duration={animationDuration}
          radius={RADIUS_PX[borderRadius] ?? RADIUS_PX.md}
          nonce={nonce}
        >
          {children}
        </MeasureSkeleton>
      )}
    </SkeletonContext.Provider>
  );
}

type SharedProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  loadingLabel: string;
  persistentChildren?: ReactNode;
};

const statusProps = (loadingLabel: string) => ({
  role: "status",
  "aria-busy": true,
  "aria-live": "polite" as const,
  "data-skeleton-active": "true",
  "aria-label": loadingLabel,
});

function MeasureSkeleton({
  children,
  className,
  style,
  loadingLabel,
  persistentChildren,
  variant,
  duration,
  radius,
  nonce,
}: SharedProps & { variant: AnimationVariant; duration: string; radius: string; nonce?: string }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [bones, setBones] = useState<Bone[]>([]);

  useInsertionEffect(() => {
    ensureStyles(document, nonce);
  }, [nonce]);

  const measure = useCallback(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!wrapper || !content) return;
    const box = wrapper.getBoundingClientRect();
    // Bones are positioned inside the wrapper's border.
    const origin = { left: box.left + wrapper.clientLeft, top: box.top + wrapper.clientTop };
    const next = collectBones(content, origin, domMeasurer);
    setBones((previous) => (sameBones(previous, next) ? previous : next));
  }, []);

  // Measure after every render, before the browser paints.
  useIsomorphicLayoutEffect(() => {
    const content = contentRef.current;
    // Keep focus and clicks out of the hidden content (set once, so the
    // MutationObserver below doesn't see it as a change).
    if (content && !content.hasAttribute("inert")) content.setAttribute("inert", "");
    measure();
  });

  // Measure again when the content changes size or shape without re-rendering
  // this component: fonts loading, images arriving, child state, window resizes.
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    resize?.observe(wrapperRef.current!);
    content.querySelectorAll("*").forEach((element) => resize?.observe(element));

    const mutations =
      typeof MutationObserver === "undefined" ? null : new MutationObserver(schedule);
    mutations?.observe(content, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });

    window.addEventListener("resize", schedule);
    document.fonts?.ready.then(schedule).catch(() => undefined);
    content.addEventListener("load", schedule, true);

    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      mutations?.disconnect();
      window.removeEventListener("resize", schedule);
      content.removeEventListener("load", schedule, true);
    };
  }, [measure]);

  return (
    <div
      ref={wrapperRef}
      className={cx("auto-skeleton", variant !== "none" && `auto-skeleton--${variant}`, className)}
      style={
        {
          pointerEvents: "none",
          userSelect: "none",
          "--auto-skeleton-duration": duration,
          ...style,
        } as CSSProperties
      }
      {...statusProps(loadingLabel)}
    >
      <div
        ref={contentRef}
        className="auto-skeleton__content"
        style={{ display: "contents" }}
        aria-hidden="true"
      >
        {children}
      </div>
      <div className="auto-skeleton__overlay" aria-hidden="true">
        {bones.map((bone, index) => (
          <span
            key={index}
            className="auto-skeleton__bone"
            data-skeleton-type={bone.kind}
            style={
              {
                left: bone.x,
                top: bone.y,
                width: bone.width,
                height: bone.height,
                borderRadius: bone.kind === "text" ? radius : (bone.radius ?? radius),
                "--auto-skeleton-index": index,
              } as CSSProperties
            }
          />
        ))}
      </div>
      {persistentChildren}
      <span className="auto-skeleton__sr">{loadingLabel}</span>
    </div>
  );
}

function TransformSkeleton({
  children,
  className,
  style,
  loadingLabel,
  persistentChildren,
  config,
}: SharedProps & { config: SkeletonConfig }) {
  return (
    <div
      className={cx("auto-skeleton-wrapper", className)}
      style={{ pointerEvents: "none", userSelect: "none", ...style }}
      {...statusProps(loadingLabel)}
    >
      {transformChildren(children, config)}
      {persistentChildren}
      <span
        className="sr-only"
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          borderWidth: 0,
        }}
      >
        {loadingLabel}
      </span>
    </div>
  );
}

export default AutoSkeleton;
