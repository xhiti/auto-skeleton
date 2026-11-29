# @xhiti/auto-skeleton

**Turns your real React UI into a skeleton loader while it loads.** It measures what your components actually render, so the loading state always has the same layout as the loaded one, with no second "skeleton version" of every component to write.

[![npm version](https://img.shields.io/npm/v/@xhiti/auto-skeleton.svg)](https://www.npmjs.com/package/@xhiti/auto-skeleton)
[![CI](https://github.com/xhiti/auto-skeleton/actions/workflows/ci.yml/badge.svg)](https://github.com/xhiti/auto-skeleton/actions/workflows/ci.yml)
[![bundle size](https://img.shields.io/bundlephobia/minzip/@xhiti/auto-skeleton)](https://bundlephobia.com/package/@xhiti/auto-skeleton)
![React 18 and 19](https://img.shields.io/badge/React-18%20%7C%2019-61dafb?logo=react)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

<img src="docs/images/comparison.png" alt="A profile card and an orders table, loaded and as skeletons" width="640" />

```tsx
import { AutoSkeleton } from "@xhiti/auto-skeleton";

<AutoSkeleton isLoading={isLoading}>
  <UserCard user={user ?? placeholderUser} />
</AutoSkeleton>;
```

## Why

Hand-written skeletons drift: every change to a component needs the same change in its skeleton, and hard-coded heights stop matching on other screen sizes. AutoSkeleton renders your actual component, hides its content, and draws a bone over every line of text, image, icon and form field it finds. Wrapped text gets one bone per line, tables keep their columns, and the bones follow the layout when the window resizes.

## Installation

```bash
npm install @xhiti/auto-skeleton
```

Requires React 18 or newer (CI tests 18 and 19). Nothing else: no stylesheet to import and no Tailwind configuration.

## Usage

Render the real component while loading, with placeholder data so it has something to lay out:

```tsx
const placeholderUser = {
  name: "Placeholder Name",
  role: "Job title",
  bio: "A couple of lines of text so the paragraph has its usual height.",
  avatar: "",
};

function Profile({ userId }: { userId: string }) {
  const { data, isLoading } = useUser(userId);

  return (
    <AutoSkeleton isLoading={isLoading}>
      <UserCard user={data ?? placeholderUser} />
    </AutoSkeleton>
  );
}
```

When `isLoading` is false the children render exactly as they are, with no wrapper (unless you pass `className`, `style` or `forceWrapper`).

### Theming

Bones use a translucent grey that reads on light and dark backgrounds. Set CSS variables on any ancestor to match your design:

```css
:root {
  --auto-skeleton-color: #e2e8f0; /* bone colour, e.g. hsl(var(--muted)) with shadcn/ui */
  --auto-skeleton-highlight: rgb(255 255 255 / 0.4); /* shimmer highlight */
}

.dark {
  --auto-skeleton-color: rgb(255 255 255 / 0.08);
}
```

### Controlling what becomes a bone

| Attribute              | Effect                                                                      |
| ---------------------- | --------------------------------------------------------------------------- |
| `data-skeleton-hide`   | The element is hidden and gets no bones. Handy for counters and timestamps. |
| `data-skeleton-ignore` | The element stays fully visible, e.g. a section heading or a logo.          |
| `data-skeleton-bone`   | The whole element becomes one bone instead of one per line, e.g. a chart.   |

```tsx
<AutoSkeleton isLoading={isLoading}>
  <h2 data-skeleton-ignore>Recent orders</h2>
  <OrdersTable orders={orders} />
  <div data-skeleton-bone>
    <Chart data={series} />
  </div>
</AutoSkeleton>
```

## API

### `<AutoSkeleton />`

| Prop                 | Type                                       | Default      | Description                                               |
| -------------------- | ------------------------------------------ | ------------ | --------------------------------------------------------- |
| `isLoading`          | `boolean`                                  | required     | Show the skeleton instead of the content                  |
| `children`           | `ReactNode`                                | required     | The real content                                          |
| `mode`               | `"measure" \| "transform"`                 | `"measure"`  | How bones are built; see [Modes](#modes)                  |
| `animationVariant`   | `"pulse" \| "shimmer" \| "wave" \| "none"` | `"pulse"`    | Animation style                                           |
| `animationDuration`  | `string`                                   | `"1.5s"`     | Length of one animation cycle                             |
| `animate`            | `boolean`                                  | `true`       | Set `false` for static bones                              |
| `borderRadius`       | `"none" \| "sm" \| "md" \| "lg" \| "full"` | `"md"`       | Corner radius of text bones (media keep their own radius) |
| `className`, `style` | —                                          | —            | Applied to the wrapper `<div>` while loading              |
| `forceWrapper`       | `boolean`                                  | `false`      | Keep the wrapper `<div>` when not loading too             |
| `persistentChildren` | `ReactNode`                                | —            | Rendered normally in both states, e.g. a progress bar     |
| `loadingLabel`       | `string`                                   | `"Loading…"` | Announced to screen readers                               |
| `nonce`              | `string`                                   | —            | Nonce for the injected `<style>` under a strict CSP       |

Animations stop for users who set `prefers-reduced-motion`.

### Hooks

```tsx
// Show the skeleton only if loading takes longer than 200 ms
const delayed = useDelayedLoading(isLoading, 200);

// Once shown, keep it up for at least 500 ms so it doesn't blink
const held = useMinimumLoadingTime(isLoading, 500);

// Track one or more promises
const { isLoading, error, withLoading, reset } = useAutoSkeleton();
useEffect(() => {
  withLoading(fetchUser(id)).then(setUser);
}, [id]);
```

`withLoading` keeps `isLoading` true until the last promise in flight settles, records rejections in `error`, and rethrows them.

### Standalone placeholders

For areas with no real content to measure:

```tsx
<SkeletonBlock width={200} height={20} borderRadius="lg" />
<SkeletonText lines={3} lastLineWidth="60%" />
```

Both accept `animate`, `animationVariant` and `nonce`, and use the same colour variables.

### Low-level

`collectBones(root, origin, measurer)` and `mergeLineRects(rects)` are exported for building your own overlays.

## Modes

**`measure` (default).** The content renders invisibly inside the wrapper: text turns transparent and media fade out, while borders and backgrounds stay. After layout, AutoSkeleton reads the position of every text line (`Range.getClientRects`), image, SVG, video and form field, and draws bones over them. It measures again when the content resizes, fonts load or the DOM changes. Because it reads the rendered DOM, it works with any component and any styling approach. Bones appear once the component mounts on the client, so in server-rendered HTML they are drawn after hydration.

**`transform`.** The 1.x behaviour. It rewrites the JSX passed as `children` with Tailwind classes such as `bg-muted`, `text-transparent` and `animate-pulse`.

- **It can't see inside components that render from their own props.** `<UserCard user={user} />` is left untouched. It works when the content is written inline in the `children`.
- **It only recognises components by name.** Badges, avatars and buttons are detected by their component name or class, and those components must pass extra props through to the DOM.
- **Tailwind must see the package's classes.**
  - Tailwind v3: add `"./node_modules/@xhiti/auto-skeleton/dist/**/*.js"` to `content`.
  - Tailwind v4: add `@source "../node_modules/@xhiti/auto-skeleton/dist";`.
- **Shimmer and wave need the stylesheet:** `import "@xhiti/auto-skeleton/styles.css"`.

## Next.js

The package ships with `"use client"`, so you can import it from Server Components and App Router pages and pass server-rendered children to it.

## Upgrading from 1.x

- **Measure is now the default.** Transform mode was the only mode in 1.x. Measure skeletons components that 1.x left untouched, so loading states will look different, usually more complete. To keep the old output exactly, pass `mode="transform"`.
- **`<SkeletonBlock>` and `<SkeletonText>` changed.** They no longer need Tailwind, and they use `--auto-skeleton-color` instead of `bg-muted`.
- **Unchanged:** every 1.x prop and export still exists, and the `*MaskClass` props apply in transform mode.

See [CHANGELOG.md](CHANGELOG.md) for the full list.

## Development

```bash
npm install
npm test             # Vitest + Testing Library (jsdom)
npm run check        # typecheck, Prettier, tests and build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch and release flow.

## License

[MIT](LICENSE) © 2026 Mexhit Kurti
