# src/components/Preview/

Right-pane rendered document.

## Contents

- `PreviewArea.tsx` – scrollable wrapper; lazy-loads `Preview` behind `Suspense` and an `ErrorBoundary`.
- `Preview.tsx` – the react-markdown renderer; imports the plugin pipeline and all preview CSS (github-markdown, alert, highlight.js, KaTeX, local overrides).
- `MermaidBlock.tsx` – ` ```mermaid ` fences rendered to SVG via the shared `renderMermaidSvg` from `@overklassniy/md2pdf-core`; errors are contained per block.
- `ErrorBoundary.tsx` – contains render failures so a broken document cannot crash the editor.
- `Loading.tsx` – suspense placeholder.
- `PreviewArea.module.scss`, `Loading.module.scss` – scoped styles.

## Dependencies

`@overklassniy/md2pdf-core` (plugin pipeline, page settings, meta helpers)
and `markdown/components.tsx` define the whole rendering contract. The
element with class `.preview` inside the wrapper is what the export code
(`export/print.ts`, `export/exportFile.ts`) reads.
