# src/markdown/

React-side markdown glue: element overrides and golden output tests. The
unified (remark/rehype) pipeline itself lives in
`@overklassniy/md2pdf-core`.

## Contents

- `components.tsx` – react-markdown element overrides; intercepts ` ```mermaid ` blocks at the `pre` level via `MermaidBlock`. Re-exports `markdownUrlTransform` from the core package, which allowlists `data:image/` URIs for `img.src` so pasted/dropped base64 images render while other unsafe URLs stay sanitized.
- `golden.test.tsx` – renders every `tests/fixtures/*.md` plus the in-code sample document through the exact Preview composition and compares `innerHTML` against `tests/fixtures/golden/*.html`. Regenerate goldens with `GOLDEN_UPDATE=1 pnpm test golden` after an intentional output change.

## Dependencies

The pipeline arrays (`remarkPlugins`, `rehypePlugins`,
`remarkRehypeOptions`) come from `@overklassniy/md2pdf-core`; the preview
(`components/Preview`) is the only consumer.
