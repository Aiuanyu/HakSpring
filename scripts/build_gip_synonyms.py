#!/usr/bin/env python3
"""
教典「相似詞」側檔：主表辭書式卡片个同義詞行用。

網站个教典資料（data/gip/*.json）無收「相似詞」欄，這支程式從官方原始 CSV
（data/gip/YYYYMMDD-腔.csv，相似詞以全形空白 U+3000 分隔）抽出來，
一腔一隻檔，輸出 data/gip/synonyms/腔.json（卡片模式淨抓目前个腔）：

    { "version": "YYYYMMDD", "words": { "詞目": ["相似詞1", ...] } }

同一詞目多筆（同形異義）就合併、去重。卡片模式（js/dict-cards.js）用到正抓。

用法：python3 scripts/build_gip_synonyms.py
"""
import csv
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GIP_DIR = os.path.join(ROOT, 'data', 'gip')
OUT_DIR = os.path.join(GIP_DIR, 'synonyms')


def split_words(raw):
    if not raw:
        return []
    parts = re.split(r'[\u3000\s、,，;；]+', raw.strip())
    return [p for p in (x.strip() for x in parts) if p]


def main():
    latest = {}
    for path in glob.glob(os.path.join(GIP_DIR, '*.csv')):
        m = re.match(r'(\d{8})-(.+)\.csv$', os.path.basename(path))
        if not m:
            continue
        date, dialect = m.group(1), m.group(2)
        if dialect not in latest or date > latest[dialect][0]:
            latest[dialect] = (date, path)

    os.makedirs(OUT_DIR, exist_ok=True)
    for dialect, (date, path) in sorted(latest.items()):
        table = {}
        with open(path, encoding='utf-8-sig', newline='') as f:
            for row in csv.DictReader(f):
                word = (row.get('詞目') or '').strip()
                syns = [s for s in split_words(row.get('相似詞')) if s != word]
                if not word or not syns:
                    continue
                bucket = table.setdefault(word, [])
                for s in syns:
                    if s not in bucket:
                        bucket.append(s)
        out = os.path.join(OUT_DIR, f'{dialect}.json')
        with open(out, 'w', encoding='utf-8') as f:
            json.dump({'version': date, 'words': table}, f, ensure_ascii=False, separators=(',', ':'))
        print(f'{dialect}：{len(table)} 隻詞目有相似詞（{os.path.basename(path)} → {os.path.getsize(out) // 1024} KB）')


if __name__ == '__main__':
    main()
