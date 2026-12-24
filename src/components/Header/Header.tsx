import { useEffect, useState } from 'react';
import UploadButton from './UploadButton';
import ExportMenu from './ExportMenu';
import SettingsPanel from './SettingsPanel';
import Toast from './Toast';
import { useApp } from '../../state/context';
import { printDocument } from '../../export/print';
import { isPrintSupported, needsPrintHint } from '../../export/printSupport';
import { exportHtml, exportMarkdown } from '../../export/exportFile';
import styles from './Header.module.scss';

interface HeaderProps {
  /** Resolves the live .markdown-body element for export actions. */
  getPreviewEl: () => HTMLElement | null;
}

const BUTTONS_SCRIPT_SRC = 'https://buttons.github.io/buttons.js';

/**
 * Loads the official GitHub buttons script once per page.
 *
 * Injected after mount rather than from index.html so the scan for
 * `a.github-button` anchors always runs after React has rendered the
 * anchor — the script replaces it with the styled button in place.
 * When the script cannot load (offline, CSP), the plain link remains.
 */
function ensureGitHubButtonScript(): void {
  if (document.querySelector(`script[src="${BUTTONS_SCRIPT_SRC}"]`)) return;
  const script = document.createElement('script');
  script.async = true;
  script.defer = true;
  script.src = BUTTONS_SCRIPT_SRC;
  document.head.appendChild(script);
}

/**
 * Application header: branding, file loading, export actions, page setup
 * and document reset.
 *
 * @param props.getPreviewEl returns the rendered preview element.
 */
export default function Header({ getPreviewEl }: HeaderProps) {
  const {
    text,
    setText,
    settings,
    setSettings,
    scrollSync,
    setScrollSync,
    resetDocument,
  } = useApp();

  const [toast, setToast] = useState<string | null>(null);

  useEffect(ensureGitHubButtonScript, []);

  const onPrint = () => {
    const previewEl = getPreviewEl();
    if (!previewEl) return;
    if (!isPrintSupported()) {
      exportHtml(previewEl, text).catch((err) =>
        console.error('HTML export failed', err),
      );
      setToast(
        'Printing is not available in this browser — the document was downloaded as HTML. Open the file to print it.',
      );
      return;
    }
    if (needsPrintHint()) {
      setToast(
        'If no print dialog appears, use Share > Print from the browser menu.',
      );
    }
    printDocument({ source: text, previewEl, settings }).catch((err) => {
      console.error('Print failed', err);
      window.print();
    });
  };

  const onExportHtml = () => {
    const previewEl = getPreviewEl();
    if (previewEl) {
      exportHtml(previewEl, text).catch((err) =>
        console.error('HTML export failed', err),
      );
    }
  };

  const onReset = () => {
    if (window.confirm('Reset the document to the sample?')) {
      resetDocument();
    }
  };

  return (
    <header className={`${styles.header} no-print`}>
      <p className={styles.project}>md2pdf</p>
      {/* Official GitHub star button: buttons.js replaces this anchor with
          the styled widget on load; without it the plain link remains. */}
      <a
        className="github-button"
        href="https://github.com/md2pdf-platform/md2pdf-web"
        data-color-scheme="no-preference: light; light: light; dark: dark;"
        data-size="large"
        data-show-count="true"
        aria-label="Star md2pdf-platform/md2pdf-web on GitHub"
      >
        Star
      </a>

      <div className={styles.menu}>
        <UploadButton onFile={setText} />

        <label className={styles.check} title="Sync editor and preview scroll">
          <input
            type="checkbox"
            checked={scrollSync}
            onChange={(e) => setScrollSync(e.target.checked)}
          />
          <span>Sync scroll</span>
        </label>

        <button type="button" className={styles.button} onClick={onReset}>
          Reset
        </button>

        <SettingsPanel settings={settings} onChange={setSettings} />
        <ExportMenu
          onPrint={onPrint}
          onExportMd={() => exportMarkdown(text)}
          onExportHtml={onExportHtml}
        />
      </div>
      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </header>
  );
}
