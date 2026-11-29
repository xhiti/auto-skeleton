/**
 * Transform mode: rewrites the React element tree passed as children, adding
 * skeleton classes to text, images, icons, buttons, inputs and more.
 *
 * It only sees elements written directly in the JSX given to <AutoSkeleton>.
 * Components that render content from their own props are opaque to it, which
 * is why measure mode is the default.
 */

import React, {
  Children,
  cloneElement,
  isValidElement,
  type CSSProperties,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";

import type { SkeletonConfig } from "./types";

/**
 * Transparent 1x1 pixel GIF data URI.
 * Used to replace actual images while maintaining their dimensions.
 */
const TRANSPARENT_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/**
 * Default skeleton classes optimized for shadcn/ui and Tailwind CSS.
 * These use standard Tailwind utilities + shadcn CSS variables for
 * automatic Dark/Light mode support.
 */
export const DEFAULT_CLASSES = {
  skeletonBg: "bg-muted",
  textMask: "text-transparent bg-muted select-none",
  imageMask: "bg-muted",
  buttonMask: "relative overflow-hidden",
  iconMask: "text-transparent bg-muted/50",
  inputMask: "bg-muted border-muted",
  badgeMask: "bg-muted text-transparent",
  avatarMask: "bg-muted",
} as const;

/**
 * Border radius presets
 */
export const BORDER_RADIUS_MAP: Record<string, string> = {
  none: "rounded-none",
  sm: "rounded-sm",
  md: "rounded",
  lg: "rounded-lg",
  full: "rounded-full",
};

/**
 * HTML table structural elements — must preserve DOM order
 */
const TABLE_STRUCTURAL_ELEMENTS = new Set([
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "colgroup",
  "col",
  "caption",
]);

/**
 * Elements that typically contain inline/text content
 */
const TEXT_CONTAINER_ELEMENTS = new Set([
  "p",
  "span",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "label",
  "a",
  "li",
  "dt",
  "dd",
  "em",
  "strong",
  "b",
  "i",
  "u",
  "small",
  "mark",
  "del",
  "ins",
  "sub",
  "sup",
  "abbr",
  "cite",
  "q",
  "time",
  "figcaption",
  "blockquote",
  "code",
  "pre",
  "kbd",
  "samp",
  "var",
]);

/**
 * Form elements that need special skeleton treatment
 */
const FORM_ELEMENTS = new Set(["input", "textarea", "select", "progress", "meter"]);

/**
 * Icon-related keywords in className or displayName
 */
const ICON_KEYWORDS = ["lucide", "icon", "heroicon", "radix-icon", "phosphor", "tabler-icon"];

/**
 * Avatar-related keywords
 */
const AVATAR_KEYWORDS = ["avatar", "profile-image", "user-image"];

/**
 * Badge-related keywords
 */
const BADGE_KEYWORDS = ["badge", "chip", "tag", "pill"];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Safely merges CSS class names, filtering out falsy values.
 */
export function cx(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(" ");
}

/**
 * Gets the animation class based on the variant.
 */
export function getAnimationClass(config: SkeletonConfig): string {
  if (!config.animate || config.animationVariant === "none") return "";

  switch (config.animationVariant) {
    case "shimmer":
      return "skeleton-shimmer";
    case "wave":
      return "skeleton-wave";
    case "pulse":
    default:
      return "animate-pulse";
  }
}

/**
 * Gets the animation style object for custom duration.
 */
function getAnimationStyle(config: SkeletonConfig): CSSProperties | undefined {
  if (!config.animate || config.animationVariant === "none") return undefined;
  return { animationDuration: config.animationDuration };
}

/**
 * Get the display name of a React element's type.
 */
function getDisplayName(element: ReactElement): string {
  return typeName(element.type);
}

type ComponentLike = {
  displayName?: string;
  name?: string;
  render?: ComponentLike;
  type?: ComponentLike;
};

/** Names plain, memo() and forwardRef() components alike. */
function typeName(type: unknown, depth = 0): string {
  if (typeof type === "string") return type;
  if (!type || depth > 3) return "";
  const component = type as ComponentLike;
  if (component.displayName) return component.displayName;
  if (typeof type === "function" && component.name) return component.name;
  // memo(Component) keeps it in .type, forwardRef(render) in .render
  return typeName(component.type ?? component.render, depth + 1);
}

/**
 * Splits names and class lists into lowercase words, so "UserAvatar",
 * "user-avatar" and "avatar" all contain "avatar", but "vintage" doesn't
 * contain "tag".
 */
function words(value: string): string[] {
  return (
    value
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .toLowerCase()
      // Digits split words too: bundlers rename shadowed functions to "Badge2".
      .split(/[^a-z]+/)
      .filter(Boolean)
  );
}

function hasKeyword(element: ReactElement, keywords: readonly string[]): boolean {
  const tokens = new Set([...words(getDisplayName(element)), ...words(getClassName(element))]);
  return keywords.some((keyword) => keyword.split("-").every((part) => tokens.has(part)));
}

/**
 * Get className from element props safely.
 */
function getClassName(element: ReactElement): string {
  return ((element.props as HTMLAttributes<HTMLElement>)?.className as string) || "";
}

// ============================================================================
// ELEMENT DETECTION FUNCTIONS
// ============================================================================

/**
 * Checks if an element has the `data-skeleton-ignore` attribute.
 * Ignored elements are NOT styled but their children ARE still recursed into.
 */
function shouldIgnoreElement(element: ReactElement): boolean {
  const props = element.props as Record<string, unknown>;
  return props["data-skeleton-ignore"] === "true" || props["data-skeleton-ignore"] === true;
}

/**
 * Checks if an element has the `data-skeleton-hide` attribute.
 * Hidden elements are completely removed from the skeleton output.
 */
function shouldHideElement(element: ReactElement): boolean {
  const props = element.props as Record<string, unknown>;
  return props["data-skeleton-hide"] === "true" || props["data-skeleton-hide"] === true;
}

/**
 * Checks if an element has a `data-skeleton-class` attribute.
 * If present, this class replaces the default skeleton styling.
 */
function getCustomSkeletonClass(element: ReactElement): string | undefined {
  const props = element.props as Record<string, unknown>;
  return typeof props["data-skeleton-class"] === "string"
    ? (props["data-skeleton-class"] as string)
    : undefined;
}

/**
 * Detects if an element is likely an icon component.
 * Works with lucide-react, heroicons, Radix Icons, Phosphor, and custom SVG icons.
 */
function isIconElement(element: ReactElement): boolean {
  // Check if it's a native SVG element
  if (element.type === "svg") return true;

  const className = getClassName(element).toLowerCase();

  // Check displayName and className for icon-related keywords
  if (hasKeyword(element, ICON_KEYWORDS)) return true;

  // Common icon naming patterns
  const nameWords = words(getDisplayName(element));
  if (nameWords[0] === "icon" || nameWords[nameWords.length - 1] === "icon") return true;

  // Lucide-react specific: components named like "ChevronDown", "ArrowLeft" with small sizes
  if (
    className.includes("lucide") ||
    (className.includes("w-") &&
      className.includes("h-") &&
      !className.includes("w-full") &&
      !className.includes("h-full"))
  ) {
    // Small fixed-size element — check if it has icon-like dimensions
    const sizePattern = /(?:w-[3-6]|h-[3-6]|size-[3-6])/;
    if (sizePattern.test(className) && !className.includes("text-")) {
      // Additional check: if it also has rounded-full, likely an icon
      if (className.includes("rounded")) return true;
    }
  }

  return false;
}

/**
 * Detects if an element is an image element (native `<img>` or Next.js `Image`).
 */
function isImageElement(element: ReactElement): boolean {
  if (element.type === "img") return true;

  const displayName = getDisplayName(element);
  return displayName === "Image" || displayName === "NextImage";
}

/**
 * Detects if an element is a video element.
 */
function isVideoElement(element: ReactElement): boolean {
  if (element.type === "video" || element.type === "iframe") return true;
  const displayName = getDisplayName(element);
  return displayName === "Video" || displayName === "ReactPlayer";
}

/**
 * Detects if an element is a button or button-like component.
 */
function isButtonElement(element: ReactElement): boolean {
  if (element.type === "button") return true;

  const props = element.props as HTMLAttributes<HTMLElement>;
  if (props.role === "button") return true;

  return words(getDisplayName(element)).includes("button");
}

/**
 * Detects if an element is an avatar component.
 */
function isAvatarElement(element: ReactElement): boolean {
  return hasKeyword(element, AVATAR_KEYWORDS);
}

/**
 * Detects if an element is a badge/chip/tag component.
 */
function isBadgeElement(element: ReactElement): boolean {
  return hasKeyword(element, BADGE_KEYWORDS);
}

/**
 * Checks if an element is a form field.
 */
function isFormElement(element: ReactElement): boolean {
  if (typeof element.type === "string" && FORM_ELEMENTS.has(element.type)) return true;
  const name = words(getDisplayName(element));
  return name.includes("input") || name.includes("textarea") || name.includes("select");
}

/**
 * Checks if an element is a table cell (`<td>` or `<th>`).
 */
function isTableCell(element: ReactElement): boolean {
  return element.type === "td" || element.type === "th";
}

/**
 * Checks if an element is a table structural element.
 */
function isTableStructural(element: ReactElement): boolean {
  return typeof element.type === "string" && TABLE_STRUCTURAL_ELEMENTS.has(element.type);
}

/**
 * Checks if an element is a link/anchor.
 */
function isLinkElement(element: ReactElement): boolean {
  if (element.type === "a") return true;
  const displayName = getDisplayName(element);
  return displayName === "Link" || displayName === "NextLink";
}

/**
 * Checks if an element is a separator/divider.
 */
function isSeparatorElement(element: ReactElement): boolean {
  if (element.type === "hr") return true;
  const name = words(getDisplayName(element));
  return name.includes("separator") || name.includes("divider");
}

/**
 * Checks if the element is a React Fragment.
 */
function isFragment(element: ReactElement): boolean {
  return element.type === React.Fragment;
}

// ============================================================================
// CORE TRANSFORMATION FUNCTIONS
// ============================================================================

/**
 * Transforms a text string into a skeleton span.
 *
 * This is the key to "pixel-perfect" skeletons — the text still takes up
 * the exact same physical space in the DOM (same font, same line breaks),
 * but it's invisible with a pulsing muted background.
 */
function transformTextNode(text: string, config: SkeletonConfig, key?: string | number): ReactNode {
  // Preserve whitespace-only nodes for layout spacing
  if (!text.trim()) return text;

  return (
    <span
      key={key}
      className={cx(config.textMaskClass, getAnimationClass(config), config.borderRadius)}
      style={getAnimationStyle(config)}
      aria-hidden="true"
      data-skeleton-type="text"
    >
      {text}
    </span>
  );
}

/**
 * Transforms an image element into a skeleton placeholder.
 * Maintains original dimensions while hiding the actual image.
 */
function transformImageElement(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as Record<string, unknown>;
  const originalClassName = (props.className as string) || "";

  return cloneElement(element, {
    src: TRANSPARENT_PIXEL,
    srcSet: undefined,
    loading: undefined, // Remove lazy loading for skeleton
    className: cx(
      originalClassName,
      config.imageMaskClass,
      getAnimationClass(config),
      config.borderRadius,
    ),
    style: {
      ...((props.style as CSSProperties) || {}),
      ...getAnimationStyle(config),
      objectFit: "cover",
    },
    alt: "",
    "aria-hidden": true,
    "data-skeleton-type": "image",
  });
}

/**
 * Transforms a video/iframe element into a skeleton placeholder.
 */
function transformVideoElement(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as Record<string, unknown>;
  const originalClassName = (props.className as string) || "";

  // Replace with a div that maintains dimensions
  return cloneElement(element, {
    src: undefined,
    poster: undefined,
    // <source> children would still load and play.
    children: null,
    className: cx(
      originalClassName,
      config.imageMaskClass,
      getAnimationClass(config),
      config.borderRadius,
    ),
    style: {
      ...((props.style as CSSProperties) || {}),
      ...getAnimationStyle(config),
    },
    "aria-hidden": true,
    "data-skeleton-type": "video",
  });
}

/**
 * Transforms an icon element into a skeleton placeholder.
 * Icons get a muted circular/square treatment.
 */
function transformIconElement(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as HTMLAttributes<HTMLElement>;
  const originalClassName = props.className || "";

  return cloneElement(element, {
    className: cx(originalClassName, config.iconMaskClass, getAnimationClass(config), "rounded-sm"),
    style: {
      ...(props.style || {}),
      ...getAnimationStyle(config),
    },
    "aria-hidden": true,
    "data-skeleton-type": "icon",
  } as HTMLAttributes<HTMLElement>);
}

/**
 * Transforms a button element with an overlay skeleton effect.
 * The button structure is preserved but covered with a pulsing overlay.
 */
function transformButtonElement(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as HTMLAttributes<HTMLElement>;
  const originalClassName = props.className || "";

  // Recursively transform button children (text, icons inside)
  const children = props.children;
  const transformedChildren =
    children !== undefined && children !== null ? transformChildren(children, config) : children;

  return cloneElement(element, {
    className: cx(originalClassName, config.buttonMaskClass, getAnimationClass(config)),
    style: {
      ...(props.style || {}),
      ...getAnimationStyle(config),
    },
    disabled: true,
    "aria-hidden": true,
    tabIndex: -1,
    children: transformedChildren,
    "data-skeleton-type": "button",
  } as HTMLAttributes<HTMLElement>);
}

/**
 * Transforms an avatar component.
 */
function transformAvatarElement(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as HTMLAttributes<HTMLElement>;
  const originalClassName = props.className || "";

  return cloneElement(element, {
    className: cx(
      originalClassName,
      config.avatarMaskClass,
      getAnimationClass(config),
      "rounded-full",
    ),
    style: {
      ...(props.style || {}),
      ...getAnimationStyle(config),
    },
    "aria-hidden": true,
    children: null, // Remove avatar content
    "data-skeleton-type": "avatar",
  } as HTMLAttributes<HTMLElement>);
}

/**
 * Transforms a badge/chip element.
 */
function transformBadgeElement(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as HTMLAttributes<HTMLElement>;
  const originalClassName = props.className || "";
  const children = props.children;

  return cloneElement(element, {
    className: cx(originalClassName, config.badgeMaskClass, getAnimationClass(config)),
    style: {
      ...(props.style || {}),
      ...getAnimationStyle(config),
    },
    "aria-hidden": true,
    children:
      children !== undefined && children !== null ? transformChildren(children, config) : children,
    "data-skeleton-type": "badge",
  } as HTMLAttributes<HTMLElement>);
}

/**
 * Transforms a form input/select/textarea into a skeleton placeholder.
 * Disables the element and applies muted background.
 */
function transformFormElement(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as Record<string, unknown>;
  const originalClassName = (props.className as string) || "";

  return cloneElement(element, {
    // The value is left alone (switching a field between controlled and
    // uncontrolled makes React warn); it is hidden with color: transparent.
    disabled: true,
    readOnly: true,
    placeholder: "",
    className: cx(
      originalClassName,
      config.inputMaskClass,
      getAnimationClass(config),
      config.borderRadius,
    ),
    style: {
      ...((props.style as CSSProperties) || {}),
      ...getAnimationStyle(config),
      color: "transparent",
    },
    "aria-hidden": true,
    tabIndex: -1,
    "data-skeleton-type": "input",
  });
}

/**
 * Transforms a separator/divider — keeps it but applies muted styling.
 */
function transformSeparatorElement(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as HTMLAttributes<HTMLElement>;
  const originalClassName = props.className || "";

  return cloneElement(element, {
    className: cx(originalClassName, config.skeletonBgClass),
    "aria-hidden": true,
    "data-skeleton-type": "separator",
  } as HTMLAttributes<HTMLElement>);
}

/**
 * Transforms a link — disables navigation and recursively processes children.
 */
function transformLinkElement(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as HTMLAttributes<HTMLElement>;
  const children = props.children;
  const transformedChildren =
    children !== undefined && children !== null ? transformChildren(children, config) : children;

  return cloneElement(element, {
    onClick: (e: React.MouseEvent) => e.preventDefault(),
    tabIndex: -1,
    "aria-hidden": true,
    style: {
      ...(props.style || {}),
      pointerEvents: "none" as const,
      cursor: "default",
    },
    children: transformedChildren,
    "data-skeleton-type": "link",
  } as HTMLAttributes<HTMLElement>);
}

/**
 * Transforms a table cell (`<td>` or `<th>`) with skeleton content.
 * Special handling to maintain strict table DOM structure.
 */
function transformTableCell(element: ReactElement, config: SkeletonConfig): ReactElement {
  const props = element.props as HTMLAttributes<HTMLElement>;
  const originalClassName = props.className || "";
  const children = props.children;

  let transformedChildren: ReactNode;

  if (typeof children === "string") {
    // Direct text content — wrap it in a skeleton span
    transformedChildren = transformTextNode(children, config);
  } else if (typeof children === "number") {
    transformedChildren = transformTextNode(String(children), config);
  } else if (children !== undefined && children !== null) {
    // Has nested elements — recurse
    transformedChildren = transformChildren(children, config);
  } else {
    // Empty cell — add a non-breaking space as placeholder
    transformedChildren = (
      <span
        className={cx(config.textMaskClass, getAnimationClass(config))}
        style={getAnimationStyle(config)}
      >
        &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
      </span>
    );
  }

  return cloneElement(element, {
    className: cx(originalClassName),
    children: transformedChildren,
  } as HTMLAttributes<HTMLElement>);
}

/**
 * Generic element transformation — recursively processes children
 * while preserving the element's own structure.
 */
function transformGenericElement(
  element: ReactElement,
  config: SkeletonConfig,
  extraClasses?: string,
): ReactElement {
  const props = element.props as HTMLAttributes<HTMLElement>;
  const children = props.children;

  // Self-closing / leaf elements without children
  if (children === undefined || children === null) {
    if (extraClasses) {
      return cloneElement(element, {
        className: cx(props.className, extraClasses),
      } as HTMLAttributes<HTMLElement>);
    }
    return element;
  }

  // Recursively transform children
  const transformedChildren = transformChildren(children, config);

  if (extraClasses) {
    return cloneElement(element, {
      className: cx(props.className, extraClasses),
      children: transformedChildren,
    } as HTMLAttributes<HTMLElement>);
  }

  return cloneElement(element, {
    children: transformedChildren,
  } as HTMLAttributes<HTMLElement>);
}

/**
 * Main recursive transformation function.
 *
 * This is the heart of "Ghost Rendering" — it walks the entire React element
 * tree using React.Children.map and applies specific transformations based
 * on element type:
 *
 *  1. Text nodes → wrapped in invisible spans with muted bg
 *  2. Images → src replaced with transparent pixel
 *  3. Icons → muted color treatment
 *  4. Buttons → disabled with overlay
 *  5. Avatars → circular muted placeholder
 *  6. Badges → muted with transparent text
 *  7. Form inputs → disabled with muted bg
 *  8. Table cells → text content masked
 *  9. Links → navigation disabled
 * 10. Separators → muted styling
 * 11. Everything else → children recursed
 */
export function transformChildren(children: ReactNode, config: SkeletonConfig): ReactNode {
  // Handle null/undefined/boolean
  if (children === null || children === undefined || typeof children === "boolean") {
    return children;
  }

  // Handle text nodes (strings and numbers)
  if (typeof children === "string") {
    return transformTextNode(children, config);
  }
  if (typeof children === "number") {
    return transformTextNode(String(children), config);
  }

  // Handle arrays and single elements via React.Children.map
  return Children.map(children, (child, index) => {
    // Non-element children (strings, numbers from within arrays)
    if (!isValidElement(child)) {
      if (typeof child === "string" || typeof child === "number") {
        return transformTextNode(String(child), config, index);
      }
      return child;
    }

    // ── data-skeleton-hide: completely remove from output ──
    if (shouldHideElement(child)) {
      return null;
    }

    // ── data-skeleton-class: use custom classes instead ──
    const customClass = getCustomSkeletonClass(child);
    if (customClass) {
      const props = child.props as HTMLAttributes<HTMLElement>;
      return cloneElement(child, {
        className: cx(props.className, customClass),
        "aria-hidden": true,
      } as HTMLAttributes<HTMLElement>);
    }

    // ── data-skeleton-ignore: don't style THIS element, but still recurse ──
    if (shouldIgnoreElement(child)) {
      return transformGenericElement(child, config);
    }

    // ── React Fragments: transparently recurse ──
    if (isFragment(child)) {
      const props = child.props as { children?: ReactNode };
      return (
        <React.Fragment key={child.key}>{transformChildren(props.children, config)}</React.Fragment>
      );
    }

    // ── Determine element type and apply transformation ──
    // Order matters: more specific checks come first!

    // 1. Images (native <img> and Next.js Image)
    if (isImageElement(child)) {
      return transformImageElement(child, config);
    }

    // 2. Video/iframe elements
    if (isVideoElement(child)) {
      return transformVideoElement(child, config);
    }

    // 3. Avatar components
    if (isAvatarElement(child)) {
      return transformAvatarElement(child, config);
    }

    // 4. Icon elements (SVG, lucide-react, heroicons, etc.)
    if (isIconElement(child)) {
      return transformIconElement(child, config);
    }

    // 5. Badge/chip/tag elements
    if (isBadgeElement(child)) {
      return transformBadgeElement(child, config);
    }

    // 6. Button elements
    if (isButtonElement(child)) {
      return transformButtonElement(child, config);
    }

    // 7. Form elements (input, textarea, select)
    if (isFormElement(child)) {
      return transformFormElement(child, config);
    }

    // 8. Link/anchor elements — disable navigation
    if (isLinkElement(child)) {
      return transformLinkElement(child, config);
    }

    // 9. Separator/divider elements
    if (isSeparatorElement(child)) {
      return transformSeparatorElement(child, config);
    }

    // 10. Table cells (must come before table structural)
    if (isTableCell(child)) {
      return transformTableCell(child, config);
    }

    // 11. Table structural elements — preserve DOM, just recurse
    if (isTableStructural(child)) {
      return transformGenericElement(child, config);
    }

    // 12. Text container elements — recurse into children
    if (typeof child.type === "string" && TEXT_CONTAINER_ELEMENTS.has(child.type)) {
      return transformGenericElement(child, config);
    }

    // 13. Everything else (divs, custom components, etc.) — recurse
    return transformGenericElement(child, config);
  });
}
