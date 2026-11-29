/**
 * @xhiti/auto-skeleton
 *
 * Turns your real React UI into a skeleton loader while it loads, so the
 * loading state always matches the loaded layout.
 *
 * @packageDocumentation
 */

export { AutoSkeleton, AutoSkeleton as default, useSkeletonContext } from "./AutoSkeleton";
export type { AutoSkeletonProps } from "./AutoSkeleton";
export { SkeletonBlock, SkeletonText } from "./blocks";
export type { SkeletonBlockProps, SkeletonTextProps } from "./blocks";
export { useAutoSkeleton, useDelayedLoading, useMinimumLoadingTime } from "./hooks";
export { collectBones, mergeLineRects } from "./measure";
export type { Bone, CollectOptions, Measurer, Rect } from "./measure";
export type { AnimationVariant, RadiusPreset, SkeletonConfig } from "./types";
