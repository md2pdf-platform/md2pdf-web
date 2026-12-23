import { useEffect, useRef, useState } from 'react';

/**
 * mermaid configuration shared with `@overklassniy/md2pdf-core`. Keep in sync
 * with `MERMAID_CONFIG` there until the core dependency provides it.
 */
const MERMAID_CONFIG = {
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'default',
  deterministic: true,
} as const;

/**
 * Stable diagram id derived from the source. mermaid embeds the render id in
 * the root `id` attribute of the SVG, so a content hash keeps ids deterministic
 * across renders and machines (required for golden output parity).
 *
 * @param code mermaid diagram source.
 * @returns svg element id safe for repeated use.
 */
function diagramId(code: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `md2pdf-mermaid-${(hash >>> 0).toString(36)}`;
}

/**
 * Single-line error text: mermaid v13 `MermaidError` carries a multi-line code
 * frame in `message` and a summary in `shortMessage`.
 *
 * @param err unknown thrown value.
 * @returns displayable error message.
 */
function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    const short = (err as { shortMessage?: unknown }).shortMessage;
    return typeof short === 'string' && short ? short : err.message;
  }
  return String(err);
}

interface MermaidBlockProps {
  code: string;
}

/**
 * Renders a ```mermaid fenced block as an inline SVG diagram.
 *
 * mermaid (~500 KB) is imported on demand so documents without diagrams do
 * not pay the bundle cost. Render errors are contained to the block — the
 * source is shown with the parser message instead of crashing the preview.
 *
 * @param props.code mermaid diagram source.
 */
export default function MermaidBlock({ code }: MermaidBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const render = async () => {
      try {
        const mermaid = (await import('mermaid')).default;
        mermaid.initialize(MERMAID_CONFIG);
        const { svg } = await mermaid.render(diagramId(code), code);
        if (!cancelled && containerRef.current) {
          containerRef.current.innerHTML = svg;
        }
      } catch (err) {
        if (!cancelled) {
          setError(errorMessage(err));
        }
      }
    };

    render();
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (error) {
    return (
      <div className="mermaid mermaid--error">
        <pre>
          <code>{code}</code>
        </pre>
        <p className="mermaid--error-message">{error}</p>
      </div>
    );
  }

  return <div ref={containerRef} className="mermaid" />;
}
