import { useEffect, useRef, useState } from 'react';
import { renderMermaidSvg } from '@overklassniy/md2pdf-core';

interface MermaidBlockProps {
  code: string;
}

/**
 * Renders a ```mermaid fenced block as an inline SVG diagram.
 *
 * The shared core renderer lazy-loads mermaid (~2 MB) on first use, so
 * documents without diagrams never pay the cost. Render errors are
 * contained to the block — the source is shown with the parser message
 * instead of crashing the preview.
 *
 * @param props.code mermaid diagram source.
 */
export default function MermaidBlock({ code }: MermaidBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    renderMermaidSvg(code).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        if (containerRef.current) {
          containerRef.current.innerHTML = result.svg;
        }
      } else {
        setError(result.error);
      }
    });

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
