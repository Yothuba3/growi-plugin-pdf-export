import html2pdf from 'html2pdf.js';

const BUTTON_ID = 'growi-plugin-pdf-export-button';
const STYLE_ID = 'growi-plugin-pdf-export-style';

// GROWI のページ本文を含む候補セレクタ。バージョン差異を吸収するため複数試行する。
const PAGE_CONTENT_SELECTORS = [
  '.main .revision-body',
  '.main .page-content',
  '.main .wiki',
  '#revision-body',
  '#page-content',
  '[data-testid="page-view"]',
  'main .wiki',
];

const findPageContent = (): HTMLElement | null => {
  for (const selector of PAGE_CONTENT_SELECTORS) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el != null) return el;
  }
  return null;
};

const buildFileName = (): string => {
  const title = document.title?.trim() || 'growi-page';
  const safe = title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120);
  const stamp = new Date().toISOString().slice(0, 10);
  return `${safe}_${stamp}.pdf`;
};

const setBusy = (button: HTMLButtonElement, busy: boolean): void => {
  button.disabled = busy;
  button.textContent = busy ? 'Exporting…' : 'Export PDF';
  button.style.opacity = busy ? '0.6' : '1';
  button.style.cursor = busy ? 'progress' : 'pointer';
};

const exportPdf = async (button: HTMLButtonElement): Promise<void> => {
  const target = findPageContent();
  if (target == null) {
    alert('[PDF Export] ページ本文が見つかりませんでした。');
    return;
  }

  setBusy(button, true);
  try {
    await html2pdf()
      .set({
        margin: [10, 10, 10, 10],
        filename: buildFileName(),
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      })
      .from(target)
      .save();
  } catch (err) {
    console.error('[growi-plugin-pdf-export] export failed:', err);
    alert('[PDF Export] エクスポートに失敗しました。コンソールを確認してください。');
  } finally {
    setBusy(button, false);
  }
};

const injectStyles = (): void => {
  if (document.getElementById(STYLE_ID) != null) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #${BUTTON_ID} {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 2147483600;
      padding: 10px 16px;
      border: none;
      border-radius: 999px;
      background: #3a6df0;
      color: #fff;
      font-size: 14px;
      font-weight: 600;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
      cursor: pointer;
      transition: transform 0.1s ease, box-shadow 0.1s ease;
    }
    #${BUTTON_ID}:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.22);
    }
    #${BUTTON_ID}:disabled {
      cursor: progress;
    }
  `;
  document.head.appendChild(style);
};

const createButton = (): HTMLButtonElement => {
  const button = document.createElement('button');
  button.id = BUTTON_ID;
  button.type = 'button';
  button.textContent = 'Export PDF';
  button.setAttribute('aria-label', 'Export the current page as PDF');
  button.addEventListener('click', () => {
    void exportPdf(button);
  });
  return button;
};

export const mountPdfExportButton = (): void => {
  if (document.getElementById(BUTTON_ID) != null) return;
  injectStyles();
  const button = createButton();
  document.body.appendChild(button);
};

export const unmountPdfExportButton = (): void => {
  document.getElementById(BUTTON_ID)?.remove();
  document.getElementById(STYLE_ID)?.remove();
};
