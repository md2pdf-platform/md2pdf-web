import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Preview from '../components/Preview/Preview';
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
 * Renders a fixture through the real Preview component and waits for the
 * pipeline to settle.
 *
 * jsdom has no `Worker`, so Preview takes its main-thread fallback —
 * `renderMarkdown` resolves only after every mermaid diagram has been
 * rendered and inlined, so a non-empty body means full settlement.
 *
 * @param source markdown source.
 * @returns the inner HTML of the .markdown-body element.
 */
async function renderFixture(source: string): Promise<string> {
  const { container, unmount } = render(<Preview source={source} />);
  const body = container.querySelector('.markdown-body');
  if (!body) throw new Error('preview root not rendered');

  await waitFor(() => expect(body.innerHTML).not.toBe(''), {
    timeout: 120000,
    interval: 100,
  });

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
