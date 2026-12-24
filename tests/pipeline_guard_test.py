"""tests/pipeline_guard_test.py：process_all_data.py 个健檢修正（2026-12-22）。

1. 成音節鼻音（m̌、ńg、ňg、ǹg）查詢欄愛轉做數字調，毋好殘留調符或丟字母。
2. 標頭毋著个認證 CSV 愛回 None（毋好回 [] 共原本个 .json 蓋做空个）。
3. build_subdialect_fill.write_rows 收著空 list 毋好 IndexError。
"""
import json
import os
import sys
import tempfile
import unittest

ROOT = os.path.join(os.path.dirname(__file__), "..")
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import process_all_data as p  # noqa: E402
import build_subdialect_fill as b  # noqa: E402

with open(os.path.join(ROOT, "reverse_tone_mapping.json"), encoding="utf-8") as f:
    REV = json.load(f)
with open(os.path.join(ROOT, "tone_mapping.json"), encoding="utf-8") as f:
    VP = json.load(f).get("vowel_priority", [])
VM = REV["vowel_map"]
SI = p.expand_reverse_map(REV["dialect_reverse_map"], VM)["si"]


def conv(text):
    return p.convert_diacritic_to_numeric(text, SI, VM, VP)


class SyllabicNasalTest(unittest.TestCase):
    def test_nasals(self):
        self.assertEqual(conv("m̌ cii iěn"), "m11 cii55 ien11")
        self.assertEqual(conv("ňg"), "ng11")
        self.assertEqual(conv("ǹg"), "ng31")  # 尾係 ng，毋係入聲
        self.assertEqual(conv("\u0144g"), "ng24")  # 預組 ń
        self.assertEqual(conv("n\u0301g"), "ng24")  # 拆開 ń

    def test_ordinary_unchanged(self):
        self.assertEqual(conv("hàg ngiěn"), "hag2 ngien11")
        self.assertEqual(conv("pag fa sii"), "pag5 fa55 sii55")

    def test_query_is_ascii(self):
        for t in ["m̌", "ḿ", "m̀", "ňg", "ńg", "ǹg", "n̂g"]:
            self.assertTrue(conv(t).isascii(), f"{t} → {conv(t)}")


class EmptyGuardTest(unittest.TestCase):
    def test_bad_header_returns_none(self):
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "115四基.csv")
            with open(path, "w", encoding="utf-8") as f:
                f.write("編號,毋著个標頭\n1-1,甲\n")
            self.assertIsNone(p.parse_cert_csv(path, {}, VM, VP))
            empty = os.path.join(d, "115四初.csv")
            open(empty, "w").close()
            self.assertIsNone(p.parse_cert_csv(empty, {}, VM, VP))

    def test_write_rows_empty(self):
        with tempfile.TemporaryDirectory() as d:
            base = os.path.join(d, "待審")
            b.write_rows(base, [], {"note": "x"})
            with open(base + ".json", encoding="utf-8") as f:
                self.assertEqual(json.load(f)["entries"], [])


if __name__ == "__main__":
    unittest.main()
