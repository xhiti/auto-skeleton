/**
 * Styles for measure mode. They are injected once into the document head when
 * the first skeleton mounts, so measure mode works without importing a
 * stylesheet or configuring Tailwind.
 *
 * Theme with CSS variables on any ancestor:
 *   --auto-skeleton-color      bone colour
 *   --auto-skeleton-highlight  shimmer highlight colour
 */
export const STYLE_ID = "auto-skeleton-styles";

export const MEASURE_CSS = `
.auto-skeleton{position:relative;isolation:isolate}
.auto-skeleton__content,.auto-skeleton__content *{color:transparent!important;text-shadow:none!important;caret-color:transparent!important;-webkit-text-fill-color:transparent!important}
.auto-skeleton__content ::placeholder{color:transparent!important}
.auto-skeleton__content :is(img,svg,video,canvas,iframe,picture,object,embed){opacity:0!important}
.auto-skeleton__content [data-skeleton-hide]:not([data-skeleton-hide="false"]){visibility:hidden!important}
.auto-skeleton__content [data-skeleton-ignore]:not([data-skeleton-ignore="false"]),.auto-skeleton__content [data-skeleton-ignore]:not([data-skeleton-ignore="false"]) *{color:revert!important;-webkit-text-fill-color:currentColor!important}
.auto-skeleton__content [data-skeleton-ignore]:not([data-skeleton-ignore="false"]) :is(img,svg,video,canvas,iframe,picture,object,embed),.auto-skeleton__content :is(img,svg,video,canvas,iframe,picture,object,embed)[data-skeleton-ignore]:not([data-skeleton-ignore="false"]){opacity:1!important}
.auto-skeleton__overlay{position:absolute;inset:0;z-index:2147483647;pointer-events:none;overflow:hidden}
.auto-skeleton__bone{position:absolute;display:block;overflow:hidden;background:var(--auto-skeleton-color,rgb(128 128 128 / .2))}
.auto-skeleton--pulse .auto-skeleton__bone{animation:auto-skeleton-pulse var(--auto-skeleton-duration,1.5s) ease-in-out infinite}
.auto-skeleton--wave .auto-skeleton__bone{animation:auto-skeleton-pulse var(--auto-skeleton-duration,1.5s) ease-in-out infinite;animation-delay:calc(var(--auto-skeleton-index,0) * 40ms)}
.auto-skeleton--shimmer .auto-skeleton__bone::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--auto-skeleton-highlight,rgb(255 255 255 / .35)),transparent);animation:auto-skeleton-shimmer var(--auto-skeleton-duration,1.5s) ease-in-out infinite}
.auto-skeleton-block{position:relative;overflow:hidden;background:var(--auto-skeleton-color,rgb(128 128 128 / .2))}
:is(.auto-skeleton-block--pulse,.auto-skeleton-block--wave){animation:auto-skeleton-pulse var(--auto-skeleton-duration,1.5s) ease-in-out infinite}
.auto-skeleton-block--shimmer::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--auto-skeleton-highlight,rgb(255 255 255 / .35)),transparent);animation:auto-skeleton-shimmer var(--auto-skeleton-duration,1.5s) ease-in-out infinite}
@keyframes auto-skeleton-pulse{0%,100%{opacity:1}50%{opacity:.45}}
@keyframes auto-skeleton-shimmer{100%{transform:translateX(100%)}}
@media (prefers-reduced-motion:reduce){.auto-skeleton__bone,.auto-skeleton__bone::after,.auto-skeleton-block,.auto-skeleton-block::after{animation:none!important}}
.auto-skeleton__sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
`;

/**
 * Adds the stylesheet to the document once per nonce. Safe to call repeatedly.
 * A tag inserted without a nonce is blocked under a strict CSP, so a caller
 * with a nonce gets its own tag rather than relying on an earlier one.
 */
export function ensureStyles(doc: Document | undefined, nonce?: string) {
  if (!doc) return;
  const existing = Array.from(doc.querySelectorAll<HTMLStyleElement>(`style[data-auto-skeleton]`));
  if (existing.some((tag) => (tag.nonce || undefined) === nonce)) return;
  const style = doc.createElement("style");
  style.setAttribute("data-auto-skeleton", "");
  if (!existing.length) style.id = STYLE_ID;
  if (nonce) style.nonce = nonce;
  style.textContent = MEASURE_CSS;
  doc.head.appendChild(style);
}
