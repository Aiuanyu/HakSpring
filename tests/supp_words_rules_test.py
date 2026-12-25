# -*- coding: utf-8 -*-
"""build_supp_words：推音規則、判斷表防呆、已收个詞自動退場。"""
import collections
import os
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import build_supp_words as bw  # noqa: E402


def lexicon(**by_dialect):
    """四='大水 tai sùi、…' → {腔: {詞: [讀音 tuple]}}"""
    out = {d: collections.defaultdict(list) for d in bw.DIALECTS}
    for d, text in by_dialect.items():
        for entry in text.split('、'):
            w, *syllables = entry.split()
            out[d][w].append(tuple(syllables))
    return out


class InferTest(unittest.TestCase):
    def infer(self, words, d, w, **kw):
        return bw.Readings(words).infer(d, w, **kw)

    def test_aligned_inside_longer_word(self):
        words = lexicon(四='地理先生 ti lí xín sáng')
        self.assertEqual(self.infer(words, '四', '地理')[:2], (('ti', 'lí'), '對齊'))

    def test_reading_only_inside_longer_word_is_not_accepted(self):
        words = lexicon(安='牛仔褲 ngiù zû kû、牛車 ngiù chǎ、金仔 gǐm à、扇仔 shên à')
        self.assertEqual(self.infer(words, '安', '牛仔')[1], '孤證')

    def test_spelled_out(self):
        words = lexicon(四='身體 síin tì、體面 tì mien、經驗 gín ngiam、試驗 cii ngiam')
        self.assertEqual(self.infer(words, '四', '體驗')[:2], (('tì', 'ngiam'), '逐字'))

    def test_single_evidence_is_not_accepted(self):
        words = lexicon(四='身體 síin tì、經驗 gín ngiam')
        level = self.infer(words, '四', '體驗')[1]
        self.assertEqual(level, '孤證')
        self.assertNotIn(level, bw.ACCEPTED_LEVELS)

    def test_ambiguous_character_is_not_guessed(self):
        words = lexicon(四='學生 hog sáng、醫生 í sén、水牛 sùi ngiǔ、牛車 ngiǔ cá')
        self.assertEqual(self.infer(words, '四', '生牛')[:2], (None, '多音'))

    def test_other_dialect_only_picks_between_own_readings(self):
        # 「生」四縣兩讀；海陸个「花生」讀 sèn，對應四縣 sén。收个音愛係四縣自家个
        words = lexicon(四='先生 xín sáng、醫生 í sáng、人生 ngǐn sén、衛生 vi sén、花園 fá iěn、開花 kói fá',
                        海='先生 sìn sàng、醫生 rhì sàng、人生 ngin sèn、衛生 vui sèn、花生 fà sèn',
                        平='先生 xien sang、醫生 rhi sang、人生 ngin sen、衛生 vi sen、花生 fa sen')
        self.assertEqual(self.infer(words, '四', '花生')[:2], (('fá', 'sén'), '跨腔'))
        # 淨一腔做證毋算
        del words['平']['花生']
        self.assertEqual(self.infer(words, '四', '花生')[:2], (None, '多音'))

    def test_segmented_word_keeps_its_reading(self):
        words = lexicon(四='棉被 miěn pí、棉花 miěn fá、床單 cǒng dán、單車 dán cá')
        self.assertEqual(self.infer(words, '四', '棉被單', seg=('棉被', '單'))[:2], (('miěn', 'pí', 'dán'), '逐字'))

    def test_word_with_two_readings_is_not_guessed(self):
        words = lexicon(四='棉被 miěn pí、棉被 miěn pi、床單 cǒng dán、單車 dán cá')
        self.assertEqual(self.infer(words, '四', '棉被單', seg=('棉被', '單'))[:2], (None, '多音'))


class ClashTest(unittest.TestCase):
    def test_suffix_needs_evidence_as_suffix(self):
        # 大埔詞典淨有「仔細」「牛仔褲」，毋好拿來標「狗仔」
        words = lexicon(大='仔細 zîi sè、牛仔褲 ngiǔ zîi kù、狗 giêu、狗肉 giêu ngiûg')
        r = bw.Readings(words)
        self.assertEqual(r.infer_all('狗仔', ['大'])['大'][1:], ('異讀', '仔'))
        words = lexicon(四='狗肉 gèu ngiùg、瘦狗 ceu gèu、貓仔 meu è、凳仔 den è')
        self.assertEqual(bw.Readings(words).infer_all('狗仔', ['四'])['四'][0], ('gèu', 'è'))

    def test_only_known_reading_belongs_to_another_use(self):
        # 析：別腔「瓦析」sag、「分析」sid 分開；詔安淨收「分析」「解析」，毋好拿 síd 標「瓦析」
        others = '分析 fun sid、解析 gie sid、瓦析 nga sag、瓦窯 nga ieu、瓦片 nga pien'
        words = lexicon(安='分析 fǔn síd、解析 gêe síd、瓦窯 nguâ rhièo、瓦片 nguâ piên', 四=others, 海=others)
        r = bw.Readings(words)
        self.assertEqual(r.infer(d='安', w='瓦析')[:2], (('nguâ', 'síd'), '逐字'))
        self.assertEqual(r.infer_all('瓦析', ['安'])['安'][1:], ('異讀', '析'))

    def test_word_in_own_dictionary_is_trusted(self):
        others = '禮拜 li bai、禮數 li su、失禮 sid li、禮拜一 li bai id'
        words = lexicon(安='禮拜 lê bâi、禮數 lî sû、失禮 shíd lî、一月 rhíd ngièd、一日 rhíd ngíd', 四=others, 海=others)
        r = bw.Readings(words)
        self.assertEqual(r.infer_all('禮拜一', ['安'], seg=('禮拜', '一'))['安'][0], ('lê', 'bâi', 'rhíd'))


class EmbeddedTest(unittest.TestCase):
    def check(self, word, runs, lexicon=(), lists=()):
        kept = {d: set() for d in bw.DIALECTS}
        kept['四'].add(word)
        return bw.embedded(kept, [('四', i, [r]) for i, r in enumerate(runs)], list(lists), {word, *lexicon})

    def test_always_inside_a_longer_word(self):
        self.assertEqual(self.check('毛蟲', [['虐', '毛蟲', '廿廿趖']], ['虐毛蟲']), {('四', '毛蟲'): '虐毛蟲'})

    def test_same_neighbour_most_of_the_time(self):
        runs = [['好食', '个', '鹹', '酸甜'], ['買', '鹹', '酸甜'], ['鹹', '酸甜']]
        self.assertEqual(self.check('酸甜', runs), {('四', '酸甜'): '鹹酸甜'})

    def test_free_use_is_fine(self):
        self.assertFalse(self.check('毛蟲', [['虐', '毛蟲'], ['一', '尾', '毛蟲']], ['虐毛蟲']))
        self.assertFalse(self.check('毛蟲', [['虐', '毛蟲']], ['虐毛蟲'], [('四', 9, '毛蟲')]))


class OutputTest(unittest.TestCase):
    def test_dabu_has_no_suffix_reading(self):
        words = [r['客家語'] for r in bw.csv_rows(os.path.join(bw.SUPP_DIR, '補詞-大.csv'))]
        self.assertTrue(words)
        self.assertEqual([w for w in words if w.endswith('仔')], [])


class MandarinTest(unittest.TestCase):
    def test_translation_lines_are_not_examples(self):
        for text in ('腐爛的', '大家選他擔任隊長', '這間房子聽說有鬧鬼沒人敢住'):
            self.assertTrue(bw.is_mandarin(text), text)
        for text in ('蓮子心个味緒的苦', '這兜人沒沒術術', '食飽正來去'):
            self.assertFalse(bw.is_mandarin(text), text)


class CollectTest(unittest.TestCase):
    SENTENCES = [('四', ('115四初', '1-1'), [['韻', '味', '當', '好']]), ('海', ('教典海', 'gip-1'), [['韻', '味']])]

    def test_known_word_retires_per_dialect(self):
        known = {d: set() for d in bw.DIALECTS}
        known['四'].add('韻味')
        found, _ = bw.collect({'韻味'}, known, self.SENTENCES, [])
        self.assertEqual(dict(found['韻味']), {'海': [('教典海', 'gip-1')]})

    def test_must_follow_token_boundary(self):
        known = {d: set() for d in bw.DIALECTS}
        found, _ = bw.collect({'會議'}, known, [('四', ('115四初', '1-2'), [['學會', '議論']])], [])
        self.assertFalse(found)


class JudgedTest(unittest.TestCase):
    def load(self, judged, excluded='詞,腔,理由\n'):
        with tempfile.TemporaryDirectory() as tmp:
            old = bw.JUDGED, bw.EXCLUDED
            bw.JUDGED, bw.EXCLUDED = os.path.join(tmp, 'a.csv'), os.path.join(tmp, 'b.csv')
            try:
                for path, text in ((bw.JUDGED, judged), (bw.EXCLUDED, excluded)):
                    with open(path, 'w', encoding='utf-8-sig') as f:
                        f.write(text)
                return bw.load_judged()
            finally:
                bw.JUDGED, bw.EXCLUDED = old

    def test_reads_both_lists(self):
        judged, excluded = self.load('詞,判斷,理由\n韻味,收,\n個月,不收,碎片\n', '詞,腔,理由\n韻味,安,音毋著\n')
        self.assertEqual(judged, {'韻味': '收', '個月': '不收'})
        self.assertEqual(excluded, {('安', '韻味')})

    def test_bad_rows_blocked(self):
        for judged, excluded in (('詞,判斷,理由\n韻味,好,\n', '詞,腔,理由\n'),
                                 ('詞,判斷,理由\n韻味,收,\n韻味,不收,\n', '詞,腔,理由\n'),
                                 ('詞,判斷,理由\n', '詞,腔,理由\n韻味,北,\n')):
            with self.assertRaises(ValueError):
                self.load(judged, excluded)


if __name__ == '__main__':
    unittest.main()
