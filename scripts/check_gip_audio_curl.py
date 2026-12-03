#!/usr/bin/env python3
"""
檢查教典詞目音檔有無（curl 版，照 check_cert_audio_curl.py 个做法）。

為麼个愛做：
    教典 JSON 个「詞目音檔名」毋一定載得著（例：`50-1-1-1-l.mp3`、`2213-1-1-1-l.mp3` 係 404），
    遊戲愛照實際有無音檔來決定出毋出聽力題、擺毋擺喇叭，毋好單看欄位有無值。

結果三種：found(200) / not_found(404) / ERROR(其他)。ERROR 毋當做無音檔，大聲報出來，
而且 ERROR 个毋寫進缺漏名單（寧可留喇叭，毋好亂收）。

教典例句：教典資料（CSV／JSON）無例句音檔欄位，官網詞條頁也淨有詞目音檔，所以這支腳本淨查詞目。

產出：
    data/gip/gip_audio_check_results.json  每腔 { found, not_found, error, missing: [編號…], errors: [編號…] }
    js/game/gip-audio-missing.js            遊戲用：window.GIP_AUDIO_MISSING = { 教典四: [編號…], … }

用法：
    python3 scripts/check_gip_audio_curl.py          # 六腔全部
    python3 scripts/check_gip_audio_curl.py 四 海    # 指定腔
    python3 scripts/check_gip_audio_curl.py --errors # 淨重查上擺 ERROR 个編號，其他結果照留
"""

import csv
import io
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BASE = "https://hakkadict.moe.edu.tw/static/audio/"
ROOT = Path(__file__).parent.parent
GIP_DIR = ROOT / "data" / "gip"
OUT_JSON = GIP_DIR / "gip_audio_check_results.json"
OUT_JS = ROOT / "js" / "game" / "gip-audio-missing.js"
MAX_WORKERS = 4
DIALECTS = ["四", "南", "海", "大", "平", "安"]
ERRORS_ONLY = False


def audio_url(name):
    # 照 main.js constructWordAudioUrl：去掉頭尾空白（含全形空白），無 .mp3 就補
    # 有兩個檔名用全形空白隔開个，照 main.js 取第一個
    parts = name.replace("　", " ").split()
    if not parts:
        return None
    name = parts[0]
    return BASE + (name if name.endswith(".mp3") else name + ".mp3")


def head(url):
    try:
        out = subprocess.run(
            ["curl", "-s", "-o", "/dev/null", "-I", "-w", "%{http_code}", "--max-time", "20", "--retry", "2", url],
            capture_output=True, text=True, timeout=60,
        ).stdout.strip()
    except Exception as e:  # noqa: BLE001
        return "ERROR:" + str(e)
    if out == "200":
        return "found"
    if out == "404":
        return "not_found"
    return "ERROR:" + out


def latest_json(d):
    files = sorted(GIP_DIR.glob(f"*-{d}.json"))
    return files[-1] if files else None


def main():
    global ERRORS_ONLY
    ERRORS_ONLY = "--errors" in sys.argv
    wanted = [d for d in sys.argv[1:] if d in DIALECTS] or DIALECTS
    results = json.loads(OUT_JSON.read_text()) if OUT_JSON.exists() else {}
    for d in wanted:
        path = latest_json(d)
        if not path:
            print(f"✗ 找毋著 {d} 腔 JSON")
            continue
        data = json.loads(path.read_text())
        rows = list(csv.DictReader(io.StringIO(data["content"])))
        items = [(r["編號"], audio_url(r.get("詞目音檔名", ""))) for r in rows]
        items = [(no, u) for no, u in items if u]
        prev = results.get(data["name"])
        if ERRORS_ONLY:
            if not prev or not prev.get("errors"):
                continue
            redo = set(prev["errors"])
            items = [(no, u) for no, u in items if no in redo]
        urls = sorted({u for _, u in items})
        print(f"{d}：{len(rows)} 詞，有音檔名 {len(items)}，查 {len(urls)} 個網址…", flush=True)
        status = {}
        with ThreadPoolExecutor(MAX_WORKERS) as ex:
            for i, (u, s) in enumerate(zip(urls, ex.map(head, urls))):
                status[u] = s
                if (i + 1) % 1000 == 0:
                    print(f"  {d} {i + 1}/{len(urls)}", flush=True)
        missing = [no for no, u in items if status[u] == "not_found"]
        errors = [no for no, u in items if status[u].startswith("ERROR")]
        found = sum(1 for _, u in items if status[u] == "found")
        if ERRORS_ONLY:  # 併入上擺个結果
            missing = sorted(set(prev["missing"]) | set(missing), key=lambda x: int(x.split("-")[-1]))
            found = prev["found"] + found
        results[data["name"]] = {
            "source": path.name, "found": found, "not_found": len(missing), "error": len(errors),
            "missing": missing, "errors": errors,
        }
        print(f"  {d}：found {found}、not_found {len(missing)}、ERROR {len(errors)}", flush=True)
        if errors:
            print(f"  ⚠ {d} 有 {len(errors)} 筆 ERROR（毋當做無音檔），請重跑：{errors[:10]}", flush=True)

    OUT_JSON.write_text(json.dumps(results, ensure_ascii=False, indent=1) + "\n")
    js_map = {k: v["missing"] for k, v in sorted(results.items())}
    OUT_JS.write_text(
        "// 自動產生，毋好手改：python3 scripts/check_gip_audio_curl.py\n"
        "// 教典詞目音檔實測 404 个編號（照腔）。遊戲靠這份決定：無詞音檔就毋出聽力題、毋擺喇叭。\n"
        "// 查毋著（ERROR）个毋列入，寧可留喇叭。\n"
        "window.GIP_AUDIO_MISSING = " + json.dumps(js_map, ensure_ascii=False) + ";\n"
    )
    print(f"寫好 {OUT_JSON.relative_to(ROOT)}、{OUT_JS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
