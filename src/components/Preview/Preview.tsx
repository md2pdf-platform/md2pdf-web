import { forwardRef, memo, useEffect, useRef } from 'react';
import {
  normalizeMarkdownSource,
  renderMarkdown,
} from '@overklassniy/md2pdf-core';
import type { PreviewResponse } from '../../markdown/preview.worker';
import 'github-markdown-css/github-markdown-light.css';
import 'remark-github-blockquote-alert/alert.css';
import 'highlight.js/styles/github.css';
import 'katex/dist/katex.min.css';
import '../../styles/markdown.scss';

interface PreviewProps {
  source: string;
}

/** Trailing debounce so a burst of keystrokes yields one render. */
const DEBOUNCE_MS = 150;

/**
 * Module-level render plumbing shared by the (single) preview instance.
 *
 * The worker is a lazy singleton: it survives Preview remounts and keeps
 * the ~2 MB mermaid chunk inside the worker's own module graph. When
 * `Worker` is unavailable (jsdom tests, very old browsers) or the worker
 * fails to start, `workerDead` flips and renders fall back to
 * `renderMarkdown` on the main thread — same output, just blocking.
 */
let worker: Worker | null = null;
let workerDead = false;
let renderTarget: HTMLElement | null = null;
let latestRequestId = 0;
let lastSource = '';

/**
 * Returns the shared render worker, creating it on first use.
 *
 * @returns the worker, or null when workers are unavailable/failed.
 */
function getWorker(): Worker | null {
  if (workerDead || typeof Worker === 'undefined') return null;
  if (!worker) {
    try {
      worker = new Worker(
        new URL('../../markdown/preview.worker.ts', import.meta.url),
        { type: 'module' },
      );
    } catch {
      // CSP worker-src or similar policy blocks construction outright.
      workerDead = true;
      return null;
    }
    worker.onmessage = (event: MessageEvent<PreviewResponse>) => {
      const { id, html } = event.data;
      if (id === latestRequestId && renderTarget) {
        renderTarget.innerHTML = html;
      }
    };
    worker.onerror = () => {
      workerDead = true;
      worker?.terminate();
      worker = null;
      // The in-flight request died with the worker — re-issue it through
      // the main-thread fallback so the preview does not stay stale.
      if (lastSource) requestRender(lastSource);
    };
  }
  return worker;
}

/**
 * Requests a render of `source` and applies the result to `renderTarget`.
 *
 * @param source markdown source to render.
 */
function requestRender(source: string): void {
  lastSource = source;
  const id = ++latestRequestId;
  const w = getWorker();
  if (w) {
    w.postMessage({ id, source });
    return;
  }
  renderMarkdown(normalizeMarkdownSource(source))
    .then(({ html }) => {
      if (id === latestRequestId && renderTarget) {
        renderTarget.innerHTML = html;
      }
    })
    .catch((err) => console.error('Preview render failed', err));
}

/**
 * Rendered document pane.
 *
 * The markdown pipeline runs off the main thread: `requestRender` posts
 * the source to a Web Worker that calls the shared `renderMarkdown`
 * pipeline and returns serialized HTML, which is injected imperatively —
 * React never reconcate the preview subtree, so keystrokes no longer pay
 * a full remark/rehype/KaTeX/highlight pass synchronously.
 *
 * Kept behind a lazy boundary (see PreviewArea) so the pipeline chunk
 * stays out of the initial bundle.
 *
 * @param props.source markdown text to render.
 */
const Preview = memo(
  forwardRef<HTMLDivElement, PreviewProps>(({ source }, ref) => {
    const innerRef = useRef<HTMLDivElement>(null);

    // Merge the forwarded ref with the element the effect writes into.
    const setRefs = (el: HTMLDivElement | null) => {
      innerRef.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    };

    useEffect(() => {
      const el = innerRef.current;
      if (!el) return;
      renderTarget = el;

      const timer = window.setTimeout(
        () => requestRender(source),
        DEBOUNCE_MS,
      );
      return () => {
        window.clearTimeout(timer);
        if (renderTarget === el) renderTarget = null;
      };
    }, [source]);

    return <div ref={setRefs} className="preview markdown-body" dir="auto" />;
  }),
);

Preview.displayName = 'Preview';

export default Preview;
