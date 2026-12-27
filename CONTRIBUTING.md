# Contributing to CSS Animation Studio

Thanks for taking the time to contribute. Changes should preserve the existing React/Vite architecture and the browser-based animation authoring workflow.

## Development setup

Use Node.js 20 or newer and npm.

```bash
git clone https://github.com/Aaqibhafeezkhan/CSS-Animation-Studio.git
cd CSS-Animation-Studio
npm ci
npm run dev
```

Vite prints the local development URL after startup.

## Project conventions

- Add built-in animation definitions under `src/animations/` and follow the existing module shape.
- Keep generated CSS portable. Exported animations should not depend on the studio's React components.
- Keep user-created animation state and import/export behavior compatible with the existing store.
- Preserve keyboard navigation, reduced-motion behavior, and the current PWA asset paths.
- Avoid editing the `legacy/` implementation unless the issue specifically concerns it.

## Tests and build

Run the relevant checks before opening a pull request:

```bash
npm test -- --run
npm run build
npm run preview
```

The test suite uses Vitest. There is no separate lint script in the current package configuration.

## Contribution workflow

1. Search the open issues and pull requests before starting work.
2. For an existing issue, comment with the approach you plan to take and wait for maintainer direction when the scope is unclear.
3. Keep one issue and one focused change per pull request. Use `Closes #<issue-number>` in the pull request description when the change resolves the issue.
4. Add regression coverage for behavior changes and update the README or in-app documentation when usage changes.
5. Use a clear Conventional Commit subject and sign off your commit with `git commit -s`.
6. Complete the pull request template and explain the behavior changed and the checks you ran.

Do not include credentials, private user data, or unredacted local files in issues or pull requests.

## GitHub Actions and deployment

The existing GitHub Pages workflow is manual-only. It does not run on pushes or pull requests. To validate and deploy, open **Actions → Build and deploy to GitHub Pages → Run workflow**, select the `main` branch, and start the run. The workflow runs the tests and production build before publishing `dist/`.

For a local deployment preview, run `npm run build` followed by `npm run preview`.

## Community policies

- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md)
- [Support](SUPPORT.md)
- [License](LICENSE)
