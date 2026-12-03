-- 補齊翠友碼識別欄位：讓匿名提交者在站長後台仍可顯示對應翠友碼與稱呼
ALTER TABLE romaine_feedback ADD COLUMN code_hash TEXT DEFAULT '';
ALTER TABLE romaine_submitters ADD COLUMN code_display TEXT DEFAULT '';
