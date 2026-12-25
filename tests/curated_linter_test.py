# -*- coding: utf-8 -*-
"""build_curated.verify_against_ground_truth：假音、抄錯調號愛攔得著，真音、特例愛放行。"""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import build_curated as bc  # noqa: E402


def row(lect, word, disp, query, note=''):
    return {'腔': lect, '字': word, '客語標音_顯示': disp, '客語標音_查詢': query, '判斷說明': note}


class LinterTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gt = bc.build_ground_truth_char_readings()

    def check(self, r):
        bc.verify_against_ground_truth([r], self.gt)

    def test_fake_syllable_blocked(self):
        # 「介」南四縣教典係 giai，無 gia；「面」無 mian
        with self.assertRaises(ValueError):
            self.check(row('南', '介面', 'giai mian', 'giai55 mian55'))

    def test_wrong_tone_blocked(self):
        # 「儲」四縣係 cu11（陽平），抄成 cu31（陰上）
        with self.assertRaises(ValueError):
            self.check(row('四', '儲存', 'cù cǔn', 'cu31 cun11'))

    def test_real_reading_passes(self):
        self.check(row('四', '介面', 'gie mien', 'gie55 mien55'))

    def test_exemption_passes(self):
        self.check(row('南', '介面', 'giai mian', 'giai55 mian55', '【特例免檢】合音'))


class PendingTest(unittest.TestCase):
    """推音待審.csv：摎人工加詞分開，轉正時毋好兩邊都留。"""

    def load(self, rows, curated=()):
        original = bc.load_rows
        bc.load_rows = lambda filename: rows
        try:
            return bc.load_pending(list(curated))
        finally:
            bc.load_rows = original

    def pending(self, word='介面', basis='介（介紹）＋面（面前）'):
        r = row('四', word, 'gie mien', 'gie55 mien55')
        r['依據'] = basis
        return r

    def test_pending_passes(self):
        self.assertEqual(len(self.load([self.pending()])), 1)

    def test_reviewed_word_left_in_pending_blocked(self):
        with self.assertRaises(ValueError):
            self.load([self.pending()], [row('四', '介面', 'gie mien', 'gie55 mien55')])

    def test_single_character_blocked(self):
        with self.assertRaises(ValueError):
            self.load([self.pending(word='介')])

    def test_missing_basis_blocked(self):
        with self.assertRaises(ValueError):
            self.load([self.pending(basis='')])

    def test_supplement_priority_ignores_pending(self):
        # 補字典个「人工優先過擬音」淨看 load_curated()，待審个字毋算人工
        self.assertFalse({r['字'] for r in bc.load_curated()} & {r['字'] for r in bc.load_rows('推音待審.csv')})


if __name__ == '__main__':
    unittest.main()
