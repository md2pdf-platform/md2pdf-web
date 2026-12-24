# src/markdown/

Markdown rendering glue for the preview: the Web Worker entry point and
golden output tests. The unified (remark/rehype) pipeline itself lives in
`@overklassniy/md2pdf-core`.

## Contents

- `preview.worker.ts` – worker entry: receives `{ id, source }` requests,
  runs `renderMarkdown` (mermaid SVGs inlined) and posts back serialized
  HTML. Requests are serialized through a promise queue; a failed render
  is logged and skipped so it cannot poison later requests.
- `golden.test.tsx` – renders every `tests/fixtures/*.md` plus the in-code
  sample document through the real `Preview` component and compares
  `innerHTML` against `tests/fixtures/golden/*.html`. Regenerate goldens
  with `GOLDEN_UPDATE=1 pnpm test golden` after an intentional output
  change.

## Dependencies

`Preview` (`components/Preview`) posts to the worker via
`new Worker(new URL(...))`; when `Worker` is unavailable it falls back to
calling `renderMarkdown` on the main thread — the golden suite exercises
that fallback because jsdom has no `Worker`.

Note: these goldens record the `hast-util-to-html` serialization served
to `innerHTML`, while `md2pdf-core`'s own golden suite keeps the original
react-markdown recordings as the permanent parity baseline for
`renderMarkdown`.
