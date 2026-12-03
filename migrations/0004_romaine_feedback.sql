-- Romaine 全自動工作台三層使用者回饋與防濫用資料表
-- 套用：npx wrangler d1 migrations apply hakspring-sync --remote
CREATE TABLE IF NOT EXISTS romaine_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tier INTEGER NOT NULL DEFAULT 2,      -- 0: 一鍵這句怪怪 | 1: 點字選音／改音 | 2: 工作台完整審校
  dialect TEXT NOT NULL,                -- 'xiien' | 'namxiian' | 'hoiliug' | 'taibu' | 'ngiaupin' | 'zhioon'
  source_ref TEXT DEFAULT '',           -- JSON：cert_ref（sourceType, dialect, level, id, word）
  han TEXT NOT NULL,                    -- 原文漢字句（含控制符）
  syllable_idx INTEGER DEFAULT NULL,    -- 第 1 層專用：問題音節索引（0-based）
  syllable_han TEXT DEFAULT '',         -- 第 1 層專用：該音節對應漢字
  orig_syllable_hpp TEXT DEFAULT '',    -- 第 1 層專用：原音節 HPP
  orig_hpp TEXT DEFAULT '',             -- 系統原先輸出的整句 HPP
  proposed_hpp TEXT NOT NULL DEFAULT '',-- 第 1 層為建議音節 HPP；第 2 層為修改後整句 HPP；第 0 層為空字串
  tokens_json TEXT NOT NULL DEFAULT '[]',-- 第 2 層審校後的完整 tokens JSON
  note TEXT DEFAULT '',                 -- 使用者補充說明／商榷理由（上限 300 字）
  contact_name TEXT DEFAULT '',         -- 選填：稱呼
  contact_info TEXT DEFAULT '',         -- 選填：聯絡方式（Email／LINE 等）
  engine_ver TEXT DEFAULT '',           -- 引擎版本（例：romaine-auto.js?v=1.0.25）
  data_ver TEXT DEFAULT '',             -- 資料版本（data/data_version.json）
  submitter_id TEXT DEFAULT '',         -- 瀏覽器端隨機識別碼（經雜湊或 UUID）
  ip_hash TEXT NOT NULL,                -- CF-Connecting-IP 固定加鹽 SHA-256
  status TEXT DEFAULT 'pending',        -- 'pending' | 'accepted' | 'rejected' | 'resolved' | 'archived'
  created_at INTEGER NOT NULL           -- Unix timestamp (ms)
);

CREATE INDEX IF NOT EXISTS idx_romaine_feedback_status ON romaine_feedback(status);
CREATE INDEX IF NOT EXISTS idx_romaine_feedback_created ON romaine_feedback(created_at);
CREATE INDEX IF NOT EXISTS idx_romaine_feedback_ip_time ON romaine_feedback(ip_hash, created_at);
CREATE INDEX IF NOT EXISTS idx_romaine_feedback_tier_status ON romaine_feedback(tier, status, created_at);
CREATE INDEX IF NOT EXISTS idx_romaine_feedback_submitter ON romaine_feedback(submitter_id, created_at);

-- 提交者狀態與提案碼管理表（支援 normal / trusted / blocked 與採納／駁回計數）
CREATE TABLE IF NOT EXISTS romaine_submitters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key_hash TEXT NOT NULL UNIQUE,        -- ip_hash、submitter_id 雜湊、或提案碼雜湊
  key_type TEXT NOT NULL,               -- 'ip' | 'submitter' | 'code'
  status TEXT NOT NULL DEFAULT 'normal',-- 'normal' | 'trusted' | 'blocked'
  accepted_count INTEGER NOT NULL DEFAULT 0,
  rejected_count INTEGER NOT NULL DEFAULT 0,
  label TEXT DEFAULT '',                -- 備註／稱呼
  updated_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_romaine_submitters_status ON romaine_submitters(status);
