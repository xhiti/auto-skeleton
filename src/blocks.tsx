import { useInsertionEffect, type CSSProperties, type ReactNode } from "react";

import { ensureStyles } from "./css";
import { cx } from "./transform";
import type { AnimationVariant, RadiusPreset } from "./types";

const RADIUS: Record<RadiusPreset, string> = {
  none: "0px",
  sm: "2px",
  md: "4px",
  lg: "8px",
  full: "9999px",
};

const size = (value: string | number) => (typeof value === "number" ? `${value}px` : value);

const useStyles = (nonce?: string) =>
  useInsertionEffect(() => {
    ensureStyles(document, nonce);
  }, [nonce]);

export interface SkeletonBlockProps {
  /** Width of the block. Numbers are pixels. Default: "100%" */
  width?: string | number;
  /** Height of the block. Numbers are pixels. Default: "1rem" */
  height?: string | number;
  className?: string;
  /** Corner radius. Default: "md" */
  borderRadius?: RadiusPreset;
  /** Set false to turn animation off. Default: true */
  animate?: boolean;
  /** Default: "pulse" */
  animationVariant?: AnimationVariant;
  style?: CSSProperties;
  /** Nonce for the injected <style> tag under a strict Content Security Policy */
  nonce?: string;
}

/**
 * A plain placeholder block, for when there is no real content to measure.
 *
 * @example
 * ```tsx
 * <SkeletonBlock width={200} height={20} borderRadius="lg" />
 * ```
 */
export function SkeletonBlock({
  width = "100%",
  height = "1rem",
  className,
  borderRadius = "md",
  animate = true,
  animationVariant = "pulse",
  style,
  nonce,
}: SkeletonBlockProps): ReactNode {
  useStyles(nonce);
  const variant = animate ? animationVariant : "none";
  return (
    <div
      className={cx(
        "auto-skeleton-block",
        variant !== "none" && `auto-skeleton-block--${variant}`,
        className,
      )}
      style={{
        width: size(width),
        height: size(height),
        borderRadius: RADIUS[borderRadius] ?? RADIUS.md,
        ...style,
      }}
      aria-hidden="true"
      data-skeleton-type="block"
    />
  );
}

export interface SkeletonTextProps {
  /** Number of lines. Default: 1 */
  lines?: number;
  /** Width of the last line when there are several. Default: "75%" */
  lastLineWidth?: string;
  /** Width of every other line. Default: "100%" */
  width?: string;
  className?: string;
  /** Height of each line. Numbers are pixels. Default: "1rem" */
  lineHeight?: string | number;
  /** Space between lines. Numbers are pixels. Default: "0.5rem" */
  gap?: string | number;
  /** Set false to turn animation off. Default: true */
  animate?: boolean;
  /** Default: "pulse" */
  animationVariant?: AnimationVariant;
  /** Nonce for the injected <style> tag under a strict Content Security Policy */
  nonce?: string;
}

/**
 * Placeholder lines of text.
 *
 * @example
 * ```tsx
 * <SkeletonText lines={3} lastLineWidth="60%" />
 * ```
 */
export function SkeletonText({
  lines = 1,
  lastLineWidth = "75%",
  width = "100%",
  className,
  lineHeight = "1rem",
  gap = "0.5rem",
  animate = true,
  animationVariant = "pulse",
  nonce,
}: SkeletonTextProps): ReactNode {
  useStyles(nonce);
  const variant = animate ? animationVariant : "none";
  const count = Math.max(0, Math.floor(lines));
  return (
    <div
      className={className}
      style={{ display: "flex", flexDirection: "column", gap: size(gap) }}
      aria-hidden="true"
      data-skeleton-type="text-block"
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className={cx(
            "auto-skeleton-block",
            variant !== "none" && `auto-skeleton-block--${variant}`,
          )}
          style={{
            height: size(lineHeight),
            width: i === count - 1 && count > 1 ? lastLineWidth : width,
            borderRadius: RADIUS.md,
            animationDelay: variant === "wave" ? `${i * 40}ms` : undefined,
          }}
        />
      ))}
    </div>
  );
}
