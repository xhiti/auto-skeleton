# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [2.0.0] - 2026-11-29

### Added

- **Measure mode, now the default.** AutoSkeleton renders the real content invisibly, measures every text line, image, icon and form field in the DOM, and draws bones over them. It works with components that render from their own props, which 1.x left untouched, and needs neither Tailwind nor a stylesheet import. The bones also update on their own:
  - when the content resizes;
  - when fonts or images load;
  - when the DOM changes.
- **`data-skeleton-bone`** turns a whole element into a single bone.
- **New props:**
  - `mode` chooses between `"measure"` and `"transform"`;
  - `loadingLabel` sets the text announced to screen readers;
  - `nonce` covers the injected `<style>` under a strict Content Security Policy, on `<AutoSkeleton>`, `<SkeletonBlock>` and `<SkeletonText>`.
- **Theming variables:** `--auto-skeleton-color`, `--auto-skeleton-highlight` and `--auto-skeleton-duration`. Animations stop under `prefers-reduced-motion`.
- **Low-level exports:** `collectBones` and `mergeLineRects`.
- **Tests and CI.**
  - 40 tests with Vitest and Testing Library, for measurement, both modes, server rendering, the hooks and the blocks.
  - CI covers Node 18, 20 and 22 with React 18 and 19, and checks that the published build keeps `"use client"`.

### Changed

- **Transform mode is still available as `mode="transform"`.** It was the only behaviour in 1.x.
- **`<SkeletonBlock>` and `<SkeletonText>` no longer need Tailwind.** They use `--auto-skeleton-color` instead of `bg-muted`.
- **`useAutoSkeleton().withLoading`** stays loading until the last promise in flight settles. The first one to finish used to end the loading state. Promises started before `reset()` no longer affect the state after it.
- **The optional `styles.css`** defaults to a translucent grey. It used to read `var(--muted)`, which is not a valid colour with shadcn/ui's Tailwind 3 variables.
- **The source is split into modules**, and the code is formatted with Prettier.

### Fixed

- **The published build had lost its `"use client"` directive.** Importing the package from a Next.js Server Component failed.
- **The README's headline example did nothing.** `<MyComponent data={data} />` was returned unchanged, because transform mode can't see inside it. Measure mode handles it.
- **Component names were matched as substrings.** A class like `vintage` counted as a "tag" badge. Names are now matched as whole words.
- **`memo()` and `forwardRef()` components** are recognised by their names in transform mode.
- **`<SkeletonBlock animate={false}>` still animated** the shimmer and wave variants.
- **Transform mode left videos playing.** It now clears `poster` and `<source>` children as well as `src`.
- **The optional stylesheet ignored `prefers-reduced-motion`**, and only read the colour variables from `:root`.
- **Transform mode no longer sets `value=""` on fields.** That made React warn when a field switched between controlled and uncontrolled. Values are hidden with `color: transparent` instead.
- **The publish workflow** runs the full check suite, and checks both builds for `"use client"`.

### Removed

- **The `lint` script.** ESLint was never installed, so the script always failed.
- **`.npmignore`.** The `files` field already defines what is published.

## 1.0.1 - 2026-02-19

Never published to npm.

### Fixed

- Removed a duplicate `"use client"` banner and normalised the repository URL.

## [1.0.0] - 2026-02-19

First release: `<AutoSkeleton>` with Tailwind-based element transformation, `<SkeletonBlock>`, `<SkeletonText>` and the loading hooks.

[2.0.0]: https://github.com/xhiti/auto-skeleton/compare/v1.0.0...v2.0.0
[1.0.0]: https://github.com/xhiti/auto-skeleton/releases/tag/v1.0.0
