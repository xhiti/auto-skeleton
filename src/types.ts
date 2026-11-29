export type AnimationVariant = "pulse" | "shimmer" | "wave" | "none";
export type RadiusPreset = "sm" | "md" | "lg" | "full" | "none";

/** Configuration shared by everything inside one <AutoSkeleton>. */
export interface SkeletonConfig {
  isLoading: boolean;
  skeletonBgClass: string;
  textMaskClass: string;
  imageMaskClass: string;
  buttonMaskClass: string;
  iconMaskClass: string;
  inputMaskClass: string;
  badgeMaskClass: string;
  avatarMaskClass: string;
  animate: boolean;
  animationDuration: string;
  animationVariant: AnimationVariant;
  /** A Tailwind rounded-* class in transform mode. */
  borderRadius: string;
}
