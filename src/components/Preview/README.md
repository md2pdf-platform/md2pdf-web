# src/components/Preview/

Right-pane rendered document.

## Contents

- `PreviewArea.tsx` – scrollable wrapper; lazy-loads `Preview` behind `Suspense` and an `ErrorBoundary`.
- `Preview.tsx` – renders `.preview.markdown-body` and injects pipeline output imperatively. Sends the source to `markdown/preview.worker.ts` (debounced 150 ms, latest request wins); falls back to main-thread `renderMarkdown` when `Worker` is unavailable or fails.
- `ErrorBoundary.tsx` – contains render failures so a broken document cannot crash the editor.
- `Loading.tsx` – suspense placeholder.
- `PreviewArea.module.scss`, `Loading.module.scss` – scoped styles.

## Dependencies

`@overklassniy/md2pdf-core` (`renderMarkdown`, `normalizeMarkdownSource`)
defines the rendering contract; the worker module lives in `src/markdown/`.
The element with class `.preview` inside the wrapper is what the export
code (`export/print.ts`, `export/exportFile.ts`) and scroll sync read.
