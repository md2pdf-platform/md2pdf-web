import { normalizeMarkdownSource, renderMarkdown } from '@overklassniy/md2pdf-core';

/**
 * Request posted by `Preview` to render a markdown document.
 */
export interface PreviewRequest {
  /** Monotonic id; the main thread drops responses that are not latest. */
  id: number;
  /** Raw markdown source as typed in the editor. */
  source: string;
}

/**
 * Response posted back with the serialized `.markdown-body` inner HTML.
 */
export interface PreviewResponse {
  /** Echo of the request id. */
  id: number;
  /** Rendered HTML string, ready for `innerHTML` assignment. */
  html: string;
}

/** Minimal view of the worker global scope (avoids webworker lib types). */
interface WorkerScope {
  onmessage: ((event: MessageEvent<PreviewRequest>) => void) | null;
  postMessage(message: PreviewResponse): void;
}

const scope = self as unknown as WorkerScope;

/**
 * Serializes renders: the unified pipeline is synchronous CPU work up to
 * the mermaid await, so concurrent requests would interleave pointlessly.
 * A rejected render must not poison the queue — failures are logged and
 * the preview simply keeps its previous content.
 */
let queue: Promise<void> = Promise.resolve();

/**
 * Renders one request and posts the result.
 *
 * @param id request id to echo back.
 * @param source raw markdown source.
 */
async function renderOne(id: number, source: string): Promise<void> {
  try {
    const { html } = await renderMarkdown(normalizeMarkdownSource(source));
    scope.postMessage({ id, html });
  } catch (err) {
    console.error('Preview render failed', err);
  }
}

scope.onmessage = (event) => {
  const { id, source } = event.data;
  queue = queue.then(() => renderOne(id, source));
};
