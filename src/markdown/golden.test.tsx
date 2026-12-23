import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Markdown from 'react-markdown';
import {
  remarkPlugins,
  rehypePlugins,
  remarkRehypeOptions,
} from '@overklassniy/md2pdf-core';
import { markdownComponents, markdownUrlTransform } from './components';
import { SAMPLE_DOCUMENT } from '../sample';

const FIXTURES_DIR = join(process.cwd(), 'tests', 'fixtures');
const GOLDEN_DIR = join(FIXTURES_DIR, 'golden');
const UPDATE = process.env.GOLDEN_UPDATE === '1';

interface Fixture {
  name: string;
  source: string;
}

/**
 * Loads every markdown fixture: *.md files on disk plus the in-code sample
 * document that ships as the app default.
 *
 * @returns fixture list sorted by name for stable test order.
 */
function loadFixtures(): Fixture[] {
  const files = readdirSync(FIXTURES_DIR)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => ({
      name: f.replace(/\.md$/, ''),
      source: readFileSync(join(FIXTURES_DIR, f), 'utf8'),
    }));
  return [...files, { name: 'sample', source: SAMPLE_DOCUMENT }];
}

/**
 * Renders a fixture through the exact Preview path and waits until every
 * mermaid block has settled (svg injected or error fallback rendered).
 *
 * @param source markdown source.
 * @returns the inner HTML of the .markdown-body element.
 */
async function renderFixture(source: string): Promise<string> {
  const { container, unmount } = render(
    <div className="preview markdown-body">
      <Markdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        remarkRehypeOptions={remarkRehypeOptions}
        components={markdownComponents}
        urlTransform={markdownUrlTransform}
      >
        {source}
      </Markdown>
    </div>,
  );

  const body = container.querySelector('.markdown-body');
  if (!body) throw new Error('preview root not rendered');

  // Only the wrapper divs count: mermaid's rendered <svg> root also carries
  // class="mermaid", and its className is an SVGAnimatedString.
  await waitFor(
    () => {
      const pending = [...body.querySelectorAll('div.mermaid')].filter(
        (el) =>
          !el.querySelector('svg') &&
          !el.classList.contains('mermaid--error'),
      );
      expect(pending).toHaveLength(0);
    },
    { timeout: 90000, interval: 100 },
  );

  const html = body.innerHTML;
  unmount();
  return html;
}

describe('golden output', () => {
  if (UPDATE) mkdirSync(GOLDEN_DIR, { recursive: true });

  for (const fixture of loadFixtures()) {
    // Mermaid-heavy fixtures render dozens of diagrams through the real
    // library, far beyond the default 5s test timeout.
    it(
      `matches golden for ${fixture.name}`,
      async () => {
        const html = await renderFixture(fixture.source);
        const goldenPath = join(GOLDEN_DIR, `${fixture.name}.html`);

        if (UPDATE) {
          writeFileSync(goldenPath, html);
          return;
        }

        const golden = readFileSync(goldenPath, 'utf8');
        expect(html).toBe(golden);
      },
      120000,
    );
  }
});
