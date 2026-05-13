import html2pdf from 'html2pdf.js';

const LOG = '[growi-plugin-pdf-export]';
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
  'main',
];

let bodyObserver: MutationObserver | null = null;
let active = false;

const findPageContent = (): HTMLElement | null => {
  for (const selector of PAGE_CONTENT_SELECTORS) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el != null) return el;
  }
  return null;
};

// 対象要素から親方向にたどって、最初に出てくる不透明な背景色を返す。
// 見つからなければ <body> の背景色、それも無ければ白を返す。
const resolveEffectiveBackground = (el: HTMLElement): string => {
  const isTransparent = (c: string): boolean =>
    c === '' || c === 'transparent' || c === 'rgba(0, 0, 0, 0)';

  let cur: HTMLElement | null = el;
  while (cur != null) {
    const bg = getComputedStyle(cur).backgroundColor;
    if (!isTransparent(bg)) return bg;
    cur = cur.parentElement;
  }
  const bodyBg = getComputedStyle(document.body).backgroundColor;
  return isTransparent(bodyBg) ? '#ffffff' : bodyBg;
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

const CLONE_MARKER_ATTR = 'data-growi-plugin-pdf-export-target';

const exportPdf = async (button: HTMLButtonElement): Promise<void> => {
  const target = findPageContent();
  if (target == null) {
    console.warn(`${LOG} page content not found. tried:`, PAGE_CONTENT_SELECTORS);
    alert('[PDF Export] ページ本文が見つかりませんでした。');
    return;
  }
  const backgroundColor = resolveEffectiveBackground(target);
  // 親方向で最初に見つかった text 色を継承用に取得 (ダークテーマ時の文字色)
  const color = getComputedStyle(target).color || getComputedStyle(document.body).color;
  // console.warn なので Default filter でも確実に出る
  console.warn(`${LOG} v2 exporting target:`, target, 'bg:', backgroundColor, 'fg:', color);

  // onclone 内で確実に対象要素を特定するためのマーカー
  target.setAttribute(CLONE_MARKER_ATTR, '1');

  setBusy(button, true);
  try {
    await html2pdf()
      .set({
        // 余白は html2canvas 側 (clone への padding) で確保するため jsPDF 側は 0
        margin: 0,
        filename: buildFileName(),
        // 単色塗り潰しに強い PNG を使用
        image: { type: 'png', quality: 1 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor,
          // クローンされた DOM 側で背景色・文字色・padding を強制適用
          // → PDF 全体が GROWI のテーマと同じ見た目になる
          onclone: (clonedDoc: Document) => {
            console.warn(`${LOG} onclone fired. applying bg=${backgroundColor} fg=${color}`);
            const root = clonedDoc.documentElement;
            const body = clonedDoc.body;
            if (root != null) {
              root.style.background = backgroundColor;
              root.style.color = color;
            }
            if (body != null) {
              body.style.background = backgroundColor;
              body.style.color = color;
            }
            const clonedTarget = clonedDoc.querySelector<HTMLElement>(
              `[${CLONE_MARKER_ATTR}]`,
            );
            if (clonedTarget != null) {
              clonedTarget.style.background = backgroundColor;
              clonedTarget.style.color = color;
              clonedTarget.style.padding = '24px';
              clonedTarget.style.boxSizing = 'border-box';
              console.warn(`${LOG} cloned target styled`, clonedTarget);
            } else {
              console.warn(`${LOG} cloned target NOT found in clonedDoc`);
            }
          },
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      })
      .from(target)
      .save();
  } catch (err) {
    console.error(`${LOG} export failed:`, err);
    alert('[PDF Export] エクスポートに失敗しました。コンソールを確認してください。');
  } finally {
    target.removeAttribute(CLONE_MARKER_ATTR);
    setBusy(button, false);
  }
};

const injectStyles = (): void => {
  if (document.getElementById(STYLE_ID) != null) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #${BUTTON_ID} {
      position: fixed !important;
      right: 20px !important;
      bottom: 20px !important;
      z-index: 2147483647 !important;
      padding: 10px 16px !important;
      border: none !important;
      border-radius: 999px !important;
      background: #3a6df0 !important;
      color: #fff !important;
      font-size: 14px !important;
      font-weight: 600 !important;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18) !important;
      cursor: pointer !important;
      display: inline-block !important;
      visibility: visible !important;
      opacity: 1 !important;
      pointer-events: auto !important;
      transition: transform 0.1s ease, box-shadow 0.1s ease;
    }
    #${BUTTON_ID}:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.22) !important;
    }
    #${BUTTON_ID}:disabled {
      cursor: progress !important;
    }
  `;
  (document.head ?? document.documentElement).appendChild(style);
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

const ensureButton = (): void => {
  if (!active) return;
  if (document.getElementById(BUTTON_ID) != null) return;
  if (document.body == null) return;
  injectStyles();
  document.body.appendChild(createButton());
  console.info(`${LOG} button mounted`);
};

const startBodyObserver = (): void => {
  if (bodyObserver != null) return;
  if (document.body == null) return;
  // GROWI は SPA で再描画が走るためボタンが取り除かれる可能性がある。
  // body の子要素変化を監視し、消えていたら再装着する。
  bodyObserver = new MutationObserver(() => {
    ensureButton();
  });
  bodyObserver.observe(document.body, { childList: true });
};

const waitForBody = (cb: () => void): void => {
  if (document.body != null) {
    cb();
    return;
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', cb, { once: true });
    return;
  }
  // body がまだ無いがロード中でもない、レアケース
  const id = window.setInterval(() => {
    if (document.body != null) {
      window.clearInterval(id);
      cb();
    }
  }, 50);
};

export const mountPdfExportButton = (): void => {
  active = true;
  console.info(`${LOG} activate (readyState=${document.readyState})`);
  waitForBody(() => {
    ensureButton();
    startBodyObserver();
  });
};

export const unmountPdfExportButton = (): void => {
  active = false;
  bodyObserver?.disconnect();
  bodyObserver = null;
  document.getElementById(BUTTON_ID)?.remove();
  document.getElementById(STYLE_ID)?.remove();
  console.info(`${LOG} deactivate`);
};
