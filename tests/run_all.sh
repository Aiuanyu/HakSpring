#!/usr/bin/env bash
# 一次跑 tests/ 底背所有自動測試（*_test.js、*_test.py、romaine_p0_eval.js）。
# tests/manual/ 係手動測試，毋會跑。
# 用法：bash tests/run_all.sh（愛在 repo 根目錄執行）
# 新加測試毋使改這隻檔案：照 *_test.js／*_test.py 命名就會自動跑著。
set -u
cd "$(dirname "$0")/.."

pass=0
failed=()

run() {
  local label="$1"; shift
  local log
  if log=$("$@" 2>&1); then
    pass=$((pass + 1))
    echo "✅ $label"
  else
    failed+=("$label")
    echo "❌ $label"
    echo "$log" | tail -n 40 | sed 's/^/    /'
  fi
}

shopt -s nullglob
for f in tests/*_test.js tests/romaine_p0_eval.js; do
  run "$f" node "$f"
done
for f in tests/*_test.py; do
  run "$f" python3 "$f"
done

echo
echo "通過 $pass 隻，失敗 ${#failed[@]} 隻"
if [ ${#failed[@]} -gt 0 ]; then
  printf '  - %s\n' "${failed[@]}"
  exit 1
fi
