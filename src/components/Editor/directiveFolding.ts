import { foldService, ensureSyntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';

type SyntaxTree = NonNullable<ReturnType<typeof ensureSyntaxTree>>;
type SyntaxNode = ReturnType<SyntaxTree['resolveInner']>;

/**
 * Container directive opener: three or more colons followed by optional
 * whitespace and content (`:::note`, `:::: name`, ...). The name itself is
 * not validated — folding is a text-level heuristic, not a directive parse.
 */
const OPEN_RE = /^ {0,3}(:{3,})[ \t]*\S/;

/** Container directive closer: three or more colons and nothing else. */
const CLOSE_RE = /^ {0,3}(:{3,})[ \t]*$/;

/** Fenced code block marker: backtick or tilde run of three or more. */
const FENCE_RE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * Leaf blocks whose content is opaque to markdown structure — a `:::` line
 * inside one of them is literal text, never a directive marker.
 */
const OPAQUE_BLOCKS = new Set([
  'FencedCode',
  'CodeBlock',
  'HTMLBlock',
  'CommentBlock',
  'ProcessingInstructionBlock',
]);

/**
 * Reports whether the position sits inside a block the markdown parser
 * treats as opaque (fenced/indented code, HTML, comments).
 *
 * @param state editor state.
 * @param pos document position to test.
 * @returns true when an opaque block covers the position.
 */
function insideOpaqueBlock(state: EditorState, pos: number): boolean {
  const tree = ensureSyntaxTree(state, pos);
  if (!tree) return false;
  for (
    let node: SyntaxNode | null = tree.resolveInner(pos, 1);
    node;
    node = node.parent
  ) {
    if (OPAQUE_BLOCKS.has(node.name)) return true;
  }
  return false;
}

/**
 * Finds the fold range for a `:::name ... :::` container directive.
 *
 * Algorithm:
 *   1. The line at `start` must look like a container opener (3+ colons
 *      plus content) and must not sit inside an opaque block.
 *   2. Subsequent lines are scanned while tracking fenced code blocks —
 *      directive markers inside fences are literal text and skipped.
 *   3. Opener lines push their colon count on a stack; closer lines close
 *      down to the innermost opener they can close. Per remark-directive
 *      rules a closer needs at least as many colons as its opener, and
 *      nested containers use more colons than their parent.
 *   4. The range ends at the closer that empties the stack; unclosed or
 *      malformed containers yield no fold.
 *
 * @param state editor state.
 * @param start start of the line being tested for foldability.
 * @returns fold range hiding the directive body, or null.
 */
export function directiveFoldRange(
  state: EditorState,
  start: number,
): { from: number; to: number } | null {
  const first = state.doc.lineAt(start);
  const open = OPEN_RE.exec(first.text);
  if (!open || insideOpaqueBlock(state, start)) return null;

  const stack = [open[1].length];
  let fenceChar = '';
  let fenceLen = 0;

  for (let n = first.number + 1; n <= state.doc.lines; n++) {
    const line = state.doc.line(n);
    const text = line.text;

    if (fenceLen > 0) {
      if (new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}[ \\t]*$`).test(text)) {
        fenceLen = 0;
      }
      continue;
    }

    const fence = FENCE_RE.exec(text);
    if (fence) {
      fenceChar = fence[1][0];
      fenceLen = fence[1].length;
      continue;
    }

    const close = CLOSE_RE.exec(text);
    if (close) {
      const colons = close[1].length;
      // A closer can shut the innermost opener with count <= colons;
      // openers nested deeper are implicitly closed together with it.
      let idx = stack.length - 1;
      while (idx >= 0 && stack[idx] > colons) idx--;
      if (idx < 0) continue;
      stack.length = idx;
      if (stack.length === 0) return { from: first.to, to: line.from };
      continue;
    }

    const nested = OPEN_RE.exec(text);
    if (nested) stack.push(nested[1].length);
  }

  return null;
}

/**
 * CodeMirror fold service that makes `:::name ... :::` container directive
 * blocks foldable in the editor. Registered next to `markdown()` so the
 * built-in heading-section and block folding keep handling every other
 * line — `foldable()` consults services in order and falls back to syntax
 * nodes when all services return null.
 */
export const directiveFolding = foldService.of(directiveFoldRange);
