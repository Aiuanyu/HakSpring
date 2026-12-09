/**
 * 依目前網址網域／埠號替網頁標題（document.title）加上環境識別前綴：
 * - 正式站 hakspring.pages.dev：毋使前綴
 * - 其他 Cloudflare 前綴測試網域（*.hakspring.pages.dev）：`[前綴] …`
 * - hakspring.localhost（主線 Caddy 網域）或無 port 個 localhost／127.0.0.1：`[localhost] …`
 * - 其他 *.localhost Caddy 網域（如 guarden.localhost）：`[網域] …`
 * - localhost／127.0.0.1 帶 port（如 localhost:8096）：`[port] …`
 */
(function (root) {
  'use strict';

  const PROD_HOST = 'hakspring.pages.dev';
  const CF_PREVIEW_SUFFIX = '.hakspring.pages.dev';
  const MAIN_CADDY_HOST = 'hakspring.localhost';
  const LOCALHOST_SUFFIX = '.localhost';

  /**
   * 依 location 物件回傳標題前綴（含尾端一格半形空格），毋使前綴時回傳空字串。
   * @param {{ hostname?: string, port?: string } | Location} [loc]
   * @returns {string}
   */
  function getEnvTitlePrefix(loc) {
    const target = loc || (typeof window !== 'undefined' ? window.location : null);
    if (!target || !target.hostname) return '';

    const host = String(target.hostname).toLowerCase();
    const port = target.port ? String(target.port) : '';

    if (host === PROD_HOST) {
      return '';
    }

    if (host.endsWith(CF_PREVIEW_SUFFIX)) {
      const prefix = host.slice(0, -CF_PREVIEW_SUFFIX.length);
      return prefix ? `[${prefix}] ` : '';
    }

    if (host === 'localhost' || host === '127.0.0.1') {
      return port ? `[${port}] ` : '[localhost] ';
    }

    if (host === MAIN_CADDY_HOST) {
      return '[localhost] ';
    }

    if (host.endsWith(LOCALHOST_SUFFIX)) {
      const sub = host.slice(0, -LOCALHOST_SUFFIX.length);
      return sub ? `[${sub}] ` : '[localhost] ';
    }

    return '';
  }

  /**
   * 替傳入標題加上環境前綴（已帶該前綴時毋重複加上）。
   * @param {string} rawTitle
   * @param {{ hostname?: string, port?: string } | Location} [loc]
   * @returns {string}
   */
  function formatEnvTitle(rawTitle, loc) {
    const title = rawTitle == null ? '' : String(rawTitle);
    const prefix = getEnvTitlePrefix(loc);
    if (!prefix || title.startsWith(prefix)) {
      return title;
    }
    return prefix + title;
  }

  /**
   * 計算並直接寫入 document.title（未傳參數時取目前 document.title）。
   * @param {string} [rawTitle]
   * @returns {string}
   */
  function applyEnvTitle(rawTitle) {
    if (typeof document === 'undefined') {
      return formatEnvTitle(rawTitle);
    }
    const base = rawTitle !== undefined ? rawTitle : document.title;
    const next = formatEnvTitle(base);
    if (document.title !== next) {
      document.title = next;
    }
    return next;
  }

  if (root && typeof root === 'object') {
    root.getEnvTitlePrefix = getEnvTitlePrefix;
    root.formatEnvTitle = formatEnvTitle;
    root.applyEnvTitle = applyEnvTitle;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      getEnvTitlePrefix,
      formatEnvTitle,
      applyEnvTitle,
    };
  }

  // 在 <head> 同步載入時立即替靜態 <title> 加上前綴，避免分頁標題閃動
  if (typeof document !== 'undefined' && document.title) {
    applyEnvTitle(document.title);
  }
})(typeof window !== 'undefined' ? window : globalThis);
