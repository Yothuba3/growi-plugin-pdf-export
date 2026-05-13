import { mountPdfExportButton, unmountPdfExportButton } from './src/pdf-export';

const PLUGIN_NAME = 'growi-plugin-pdf-export';

declare global {
  interface Window {
    pluginActivators?: Record<
      string,
      { activate: () => void; deactivate: () => void }
    >;
    growiFacade?: unknown;
  }
}

const activate = (): void => {
  try {
    mountPdfExportButton();
  } catch (err) {
    console.error(`[${PLUGIN_NAME}] activate failed:`, err);
  }
};

const deactivate = (): void => {
  try {
    unmountPdfExportButton();
  } catch (err) {
    console.error(`[${PLUGIN_NAME}] deactivate failed:`, err);
  }
};

if (window.pluginActivators == null) {
  window.pluginActivators = {};
}
window.pluginActivators[PLUGIN_NAME] = { activate, deactivate };
