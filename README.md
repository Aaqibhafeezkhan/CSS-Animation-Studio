# CSS Animation Studio

> A React application for exploring, building, comparing, and exporting CSS animations.

CSS Animation Studio is a Progressive Web App for creative developers, with 101 curated CSS animations. It combines searchable discovery and previews with a visual keyframe builder, comparison tools, playlists, favorites, analytics, theming, CSS import/export, and offline-capable installation.

## Live app

[Open CSS Animation Studio](https://buildafolio.github.io/CSS-Animation-Studio/#/)

## Features

- **Animation library:** Search, filter, sort, and browse animations by category and tags.
- **Animation details:** Inspect previews, metadata, browser support, variants, and generated CSS/HTML.
- **Visual builder:** Create keyframes and configure timing, easing, iteration, direction, transforms, and opacity.
- **Custom animations:** Save builder creations to the library.
- **Compare mode:** Compare up to four animations side by side.
- **Favorites and playlists:** Organize animations for later reuse and share read-only playlist links, including Unicode names.
- **Analytics:** Review the studio's curated animation complexity and performance metadata.
- **CSS import:** Import supported `@keyframes` blocks through Settings.
- **Theme controls:** Adjust themes, typography, animation colors, and visual tokens.
- **Playback controls:** Configure reduced motion, autoplay, preview quality, and playback speed.
- **Keyboard shortcuts:** Navigate common actions with the keyboard.
- **PWA support:** Install the studio and use cached static assets offline.
- **Portable output:** Exported animations use CSS and HTML rather than requiring the studio's React components.

## Application areas

| Area | Route | Purpose |
| --- | --- | --- |
| Library | `/` | Search, filter, browse, and preview animations |
| Favorites | `/favorites` | Review saved favorite animations |
| Playlists | `/playlists` | Organize animations into playlists |
| Shared playlist | `/playlists/share?data=…` | Read a shared playlist without importing it into local collections |
| Builder | `/builder` | Create and save custom animations |
| Compare | `/compare` | Compare up to four animations |
| Analytics | `/analytics` | Review curated usage and complexity information |
| Documentation | `/docs` | Read usage and CSS animation guidance |
| Settings | `/settings` | Theme, playback, import, and customization controls |
| Animation details | `/animation/:slug` | Inspect an individual animation |

## Technology

- React 18 and React Router
- Vite 5
- Zustand with Immer
- Fuse.js
- Chart.js
- Mark.js
- FileSaver
- dnd-kit
- Marked
- Vanilla CSS
- Vitest and Testing Library
- vite-plugin-pwa

## Getting started

### Requirements

- Node.js 20 or newer
- npm

### Install dependencies

```bash
git clone https://github.com/Aaqibhafeezkhan/CSS-Animation-Studio.git
cd CSS-Animation-Studio
npm ci
```

### Run locally

```bash
npm run dev
```

Vite prints the local development URL.

### Run tests and build

```bash
npm test -- --run
npm run build
npm run preview
```

## Using the builder

1. Open **Builder** from the application navigation.
2. Enter an animation name.
3. Configure duration, delay, easing, iterations, and direction.
4. Adjust the preview element's dimensions and appearance.
5. Add keyframe stops and configure transforms, opacity, and corner radius. The **Border radius** control applies to the selected stop and accepts 0–120 px, with 12 px as the default.
6. Review the generated CSS. It keeps the configured animation by default and disables it when the visitor requests reduced motion.
7. Select **Save to Library** to keep the custom animation.

## Importing CSS

Open **Settings → Import Custom CSS** and paste CSS containing supported `@keyframes` blocks. The studio parses the definitions and adds them to the library.

## Theming

The studio exposes CSS custom properties for visual customization, including:

- `--primary-color`
- `--secondary-color`
- `--accent-color`
- `--animation-speed-multiplier`
- `--border-radius-base`
- `--global-easing`
- `--shadow-intensity`
- `--blur-amount`

Theme values can be changed from Settings and exported as CSS.

## Progressive Web App

The application can be installed as a standalone application in supported browsers. Cached static assets support offline use after they have been loaded. The GitHub Pages build uses relative asset paths for the repository URL.

## Deployment

GitHub Pages deployment is **manual-only**. GitHub Actions does not run on pushes or pull requests. To publish the current `main` branch, open **Actions → Build and deploy to GitHub Pages → Run workflow**, select `main`, and start the workflow. The single job installs the locked dependencies, runs the production build once, and publishes `dist/` to GitHub Pages. Run the test suite locally before publishing; it is not part of the deployment workflow.

You can preview a production build locally:

```bash
npm run build
npm run preview
```

The library contains 101 curated animations. The performance and complexity values are curated catalogue metadata; property tiers use static CSS-property heuristics. Neither is a live browser benchmark.

### Deployment verification and rollback

Before publishing, run `npm ci`, `npm test -- --run`, and `npm run build`. Start `npm run preview` and verify the library, animation detail, compare, playlists, shared-playlist route, and PWA manifest from the production build. Check the deployed repository subpath URL after the manual Pages workflow completes.

GitHub Pages remains manual-only. To roll back a faulty release, revert the offending commit on `main`, run the manual deployment workflow for the resulting `main` commit, and verify the same routes and assets again.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Changes should follow the existing animation module structure under `src/animations/`, preserve portable CSS output, and include regression tests when behavior changes.

Community policies: [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Support](SUPPORT.md).

## License

This project is licensed under the [MIT License](LICENSE).
