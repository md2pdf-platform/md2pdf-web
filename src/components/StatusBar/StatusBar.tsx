import { useDeferredValue, useMemo } from 'react';
import { useApp } from '../../state/context';
import type { CursorPosition } from '../Editor/Editor';
import styles from './StatusBar.module.scss';

interface StatusBarProps {
  cursor: CursorPosition;
}

const WORD_PATTERN = /\S+/g;

/**
 * Bottom status bar: word/character/line counts and cursor position.
 */
export default function StatusBar({ cursor }: StatusBarProps) {
  const { text } = useApp();
  // Stats lag a few renders behind typing: the O(n) scans stay off the
  // keystroke path on very large documents.
  const deferredText = useDeferredValue(text);

  const stats = useMemo(() => {
    const words = deferredText.match(WORD_PATTERN)?.length ?? 0;
    return {
      words,
      chars: deferredText.length,
      lines: deferredText === '' ? 0 : deferredText.split('\n').length,
    };
  }, [deferredText]);

  return (
    <footer className={`${styles.statusbar} no-print`}>
      <span>{stats.words} words</span>
      <span className={styles.chars}>{stats.chars} chars</span>
      <span>{stats.lines} lines</span>
      <span className={styles.spacer} />
      <span>
        Ln {cursor.line}, Col {cursor.column}
      </span>
    </footer>
  );
}
