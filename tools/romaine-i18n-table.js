#!/usr/bin/env node
// 蘿蔓生菜 UI 字串對照表守護與檢查工具（保護 MD 追蹤修訂版本）：
//   - 預設／--check：唯讀檢查 docs/romaine-i18n.md 與 js/romaine-i18n.js 同步狀態（不改動任何檔案）
//   - --append-missing：僅於對應分類表格末尾補入 js/romaine-i18n.js 新增、MD 尚未收錄的 key（不動既有列）
//   - --sync-clean-from-js：僅針對 MD 內「無追蹤修訂標記（~~/++/%%）且無額外修訂欄」的列，將 JS 最新譯文寫回 MD
// 嚴禁整份覆寫 docs/romaine-i18n.md，以永久保留使用者的追蹤修訂與多輪審閱欄位。
'use strict';

const fs = require('fs');
const path = require('path');
const I18N = require('../js/romaine-i18n.js');

const OUT = path.join(__dirname, '..', 'docs', 'romaine-i18n.md');

function escCell(val) {
  if (!val) return '—';
  return String(val)
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, '<br>');
}

function unescCell(cell) {
  return String(cell || '')
    .trim()
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\\\|/g, '|');
}

// 解析單列 Markdown 表格（保留跳脫的 \|）
function splitMdRow(line) {
  const s = line.trim();
  if (!s.startsWith('|') || !s.endsWith('|')) return null;
  const inner = s.slice(1, -1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '\\' && inner[i + 1] === '|') {
      cur += '\\|';
      i++;
    } else if (inner[i] === '|') {
      cells.push(cur);
      cur = '';
    } else {
      cur += inner[i];
    }
  }
  cells.push(cur);
  return cells;
}

// 偵測儲存格是否含有追蹤修訂或註解標記（排除教學字面範例 %%註解%%）
function hasTrackMarkers(rawCell) {
  const s = String(rawCell || '').replace(/%%註解%%/g, '');
  return /~~[\s\S]*?~~|\+\+[\s\S]*?\+\+|%%[\s\S]*?%%/.test(s);
}

// 將含追蹤修訂（~~舊~~ ++新++ %%註解%%）的儲存格還原為定稿純文字（保留字面範例 %%註解%%）
function resolveTrackedText(rawCell) {
  let s = unescCell(rawCell);
  s = s.replace(/%%註解%%/g, '\u0000LIT_COMMENT\u0000');
  s = s.replace(/%%[\s\S]*?%%/g, '');
  s = s.replace(/~~[\s\S]*?~~/g, '');
  s = s.replace(/\+\+([\s\S]*?)\+\+/g, '$1');
  s = s.replace(/\u0000LIT_COMMENT\u0000/g, '%%註解%%');
  return s.trim();
}

function parseMdTables(mdText) {
  const lines = mdText.split(/\r?\n/);
  const rowsByKey = new Map();
  const groupLastLine = new Map(); // group label -> last table line index
  const groupColCount = new Map(); // group label -> column count
  let currentGroup = '';
  let inTable = false;
  let colCount = 5;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h2 = line.match(/^##\s+(.+?)\s*$/);
    if (h2) {
      currentGroup = h2[1];
      inTable = false;
      continue;
    }
    const cells = splitMdRow(line);
    if (!cells) {
      inTable = false;
      continue;
    }
    // 跳過分隔列 |---|---|...
    if (cells.every((c) => /^\s*:?-{3,}:?\s*$/.test(c))) {
      inTable = true;
      colCount = cells.length;
      if (currentGroup) groupColCount.set(currentGroup, colCount);
      continue;
    }
    // 表頭列
    if (!inTable && cells[0].trim() === 'Key') {
      colCount = cells.length;
      if (currentGroup) groupColCount.set(currentGroup, colCount);
      continue;
    }
    if (inTable) {
      if (currentGroup) groupLastLine.set(currentGroup, i);
      const keyMatch = cells[0].trim().match(/^`([^`]+)`$/);
      if (!keyMatch) continue;
      const key = keyMatch[1];
      const baseCellRaw = cells[1] || '';
      const extraColsRaw = cells.slice(5).map((c) => c.trim());
      const hasExtraEdit = extraColsRaw.some((c) => c !== '' && c !== '—');
      // 優先取最右邊非空的修訂欄；否則取第 2 欄（客話（四縣））
      let effectiveRaw = baseCellRaw;
      for (let j = extraColsRaw.length - 1; j >= 0; j--) {
        if (extraColsRaw[j] !== '' && extraColsRaw[j] !== '—') {
          effectiveRaw = extraColsRaw[j];
          break;
        }
      }
      const isTracked = hasTrackMarkers(baseCellRaw) || extraColsRaw.some(hasTrackMarkers) || hasExtraEdit;
      rowsByKey.set(key, {
        lineIdx: i,
        key,
        cells,
        baseCellRaw,
        effectiveText: resolveTrackedText(effectiveRaw),
        isTracked,
      });
    }
  }
  return { lines, rowsByKey, groupLastLine, groupColCount };
}

function main() {
  if (!fs.existsSync(OUT)) {
    console.error('找不到 ' + OUT);
    process.exit(1);
  }
  const doAppend = process.argv.includes('--append-missing');
  const doSyncClean = process.argv.includes('--sync-clean-from-js');

  let mdText = fs.readFileSync(OUT, 'utf8');
  let parsed = parseMdTables(mdText);

  const missingInMd = [];
  const mdTrackedDiffs = [];
  const jsCleanUpdates = [];

  for (const [k, item] of Object.entries(I18N.STRINGS)) {
    const row = parsed.rowsByKey.get(k);
    if (!row) {
      missingInMd.push(k);
      continue;
    }
    if (row.effectiveText !== item.hak) {
      if (row.isTracked) mdTrackedDiffs.push({ key: k, md: row.effectiveText, js: item.hak });
      else jsCleanUpdates.push({ key: k, row, md: row.effectiveText, js: item.hak });
    }
  }

  let modified = false;

  if (doSyncClean && jsCleanUpdates.length > 0) {
    for (const u of jsCleanUpdates) {
      const cells = u.row.cells.slice();
      cells[1] = ' ' + escCell(u.js) + ' ';
      parsed.lines[u.row.lineIdx] = '|' + cells.join('|') + '|';
    }
    mdText = parsed.lines.join('\n');
    fs.writeFileSync(OUT, mdText, 'utf8');
    parsed = parseMdTables(mdText);
    modified = true;
    console.log('已將 ' + jsCleanUpdates.length + ' 筆「JS 有修訂且 MD 無追蹤修訂」的列同步回 MD（含追蹤標記列已完整保留）。');
  }

  if (doAppend && missingInMd.length > 0) {
    const groupByPrefix = new Map(I18N.GROUPS.map((g) => [g.id, g.label]));
    const insertsByLine = new Map();
    for (const k of missingInMd) {
      const prefix = k.split('.')[0];
      const gLabel = groupByPrefix.get(prefix);
      const targetLine = gLabel ? parsed.groupLastLine.get(gLabel) : undefined;
      const cols = (gLabel ? parsed.groupColCount.get(gLabel) : 5) || 5;
      const item = I18N.STRINGS[k];
      const rowCells = [
        '`' + k + '`',
        escCell(item.hak),
        escCell(item.zh),
        escCell(item.places),
        escCell(item.note),
      ];
      while (rowCells.length < cols) rowCells.push('—');
      const newLine = '| ' + rowCells.join(' | ') + ' |';
      const anchor = targetLine !== undefined ? targetLine : parsed.lines.length - 1;
      if (!insertsByLine.has(anchor)) insertsByLine.set(anchor, []);
      insertsByLine.get(anchor).push(newLine);
    }
    const outLines = [];
    for (let i = 0; i < parsed.lines.length; i++) {
      outLines.push(parsed.lines[i]);
      if (insertsByLine.has(i)) {
        for (const nl of insertsByLine.get(i)) outLines.push(nl);
      }
    }
    mdText = outLines.join('\n');
    fs.writeFileSync(OUT, mdText, 'utf8');
    modified = true;
    console.log('已於對應分類末尾補入 ' + missingInMd.length + ' 筆新增 Key（未動既有列）。');
  }

  if (modified) {
    // 重新計算剩餘差異
    parsed = parseMdTables(fs.readFileSync(OUT, 'utf8'));
    missingInMd.length = 0;
    mdTrackedDiffs.length = 0;
    jsCleanUpdates.length = 0;
    for (const [k, item] of Object.entries(I18N.STRINGS)) {
      const row = parsed.rowsByKey.get(k);
      if (!row) missingInMd.push(k);
      else if (row.effectiveText !== item.hak) {
        if (row.isTracked) mdTrackedDiffs.push({ key: k, md: row.effectiveText, js: item.hak });
        else jsCleanUpdates.push({ key: k, md: row.effectiveText, js: item.hak });
      }
    }
  }

  if (!missingInMd.length && !mdTrackedDiffs.length && !jsCleanUpdates.length) {
    console.log('docs/romaine-i18n.md 與 js/romaine-i18n.js 完全同步（' + Object.keys(I18N.STRINGS).length + ' 筆）。');
    return;
  }

  if (missingInMd.length) {
    console.log('⚠️ JS 新增但 MD 尚未收錄（' + missingInMd.length + ' 筆，可跑 --append-missing 補入）：' + missingInMd.join(', '));
  }
  if (mdTrackedDiffs.length) {
    console.log('📝 MD 有追蹤修訂／新欄尚未同步進 JS（' + mdTrackedDiffs.length + ' 筆，請由 AI 依修訂更新 js/romaine-i18n.js）：');
    for (const d of mdTrackedDiffs) console.log('   - ' + d.key + '：MD=「' + d.md + '」 vs JS=「' + d.js + '」');
  }
  if (jsCleanUpdates.length) {
    console.log('🔄 JS 有修訂且 MD 無追蹤修訂（' + jsCleanUpdates.length + ' 筆，可跑 --sync-clean-from-js 安全寫回 MD）：');
    for (const d of jsCleanUpdates) console.log('   - ' + d.key + '：MD=「' + d.md + '」 vs JS=「' + d.js + '」');
  }
  process.exit(1);
}

main();
