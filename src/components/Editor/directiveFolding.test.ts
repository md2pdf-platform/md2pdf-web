import { EditorState } from '@codemirror/state';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { ensureSyntaxTree } from '@codemirror/language';
import { describe, expect, it } from 'vitest';
import { directiveFoldRange } from './directiveFolding';

/**
 * Builds an editor state with the markdown parser so the fold service's
 * opaque-block check sees a real syntax tree.
 *
 * @param doc document text.
 * @returns editor state with the tree parsed through the end.
 */
function stateFor(doc: string): EditorState {
  const state = EditorState.create({
    doc,
    extensions: [markdown({ base: markdownLanguage })],
  });
  ensureSyntaxTree(state, state.doc.length);
  return state;
}

/**
 * Runs the fold service against the line containing `needle`.
 *
 * @param doc document text.
 * @param needle substring locating the target line.
 * @returns the fold range or null.
 */
function foldAt(doc: string, needle: string) {
  const state = stateFor(doc);
  const offset = doc.indexOf(needle);
  const line = state.doc.lineAt(offset);
  return directiveFoldRange(state, line.from);
}

describe('directiveFoldRange', () => {
  it('folds a simple container directive', () => {
    const doc = ':::note\nhello\nworld\n:::';
    const range = foldAt(doc, ':::note');
    expect(range).toEqual({ from: 7, to: 20 });
  });

  it('folds nested containers down to the outermost closer', () => {
    const doc = ':::a\n::::b\ntext\n::::\nmore\n:::';
    const range = foldAt(doc, ':::a');
    expect(range).toEqual({ from: 4, to: 26 });
  });

  it('does not fold an unclosed directive', () => {
    expect(foldAt(':::note\ncontent only', ':::note')).toBeNull();
  });

  it('does not fold a two-colon leaf directive', () => {
    expect(foldAt('::name[label]\ntext', '::name')).toBeNull();
  });

  it('ignores directive markers inside fenced code', () => {
    const doc = ':::note\n```text\n:::\n```\nbody\n:::';
    const range = foldAt(doc, ':::note');
    // The `:::` inside the fence must not close the directive early.
    expect(range).toEqual({ from: 7, to: 29 });
  });

  it('does not fold an opener inside a fenced code block', () => {
    const doc = '```md\n:::note\ncontent\n:::\n```';
    expect(foldAt(doc, ':::note')).toBeNull();
  });

  it('does not fold when a shorter closer precedes the real one', () => {
    // `:::` cannot close a `::::` opener; the directive stays open until
    // a closer with at least four colons arrives.
    const doc = '::::deep\n:::\nstill open\n::::';
    const range = foldAt(doc, '::::deep');
    expect(range).toEqual({ from: 8, to: 24 });
  });

  it('returns null for ordinary lines', () => {
    expect(foldAt('plain text\nmore text', 'plain')).toBeNull();
  });
});
