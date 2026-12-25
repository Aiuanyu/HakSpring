# -*- coding: utf-8 -*-
"""
客源翠補詞：對例句收集「例句有用、各詞庫都無收」个詞 → data/supp/補詞-{腔}.csv／.json。

同 build_supp_dict.py（補字典）係兩件事：補字典補**單字音**，這補**詞**。說明看 data/supp/README.md〈補詞〉。

用法：
  python3 scripts/build_supp_words.py                         # 照判斷表重做（process_all_data.py 最尾會呼叫）
  python3 scripts/build_supp_words.py --list-new 候選.csv      # 另外列出還無判過个候選（毋入正式資料）
  python3 scripts/build_supp_words.py --list-embedded 重判.csv  # 列出例句全部在較長个詞肚、還無重判過个詞
  python3 scripts/build_supp_words.py --eval                  # 拿詞典本來就有音个詞，驗推音準無

步驟：
  1. 例句現場重斷（scripts/segment_example_sentences.js，寫去暫存目錄）。該隻程式毋讀補詞，
     所以補詞毋會影響自家下一擺收麼个（無循環）。教典「A、B、C」式例句斷詞毋收，另外對例句欄直接拆。
  2. 詞个頭尾愛合斷詞界線正算有出現；該腔任一詞庫已經有收个詞，自動退場。
  3. 淨收 data/supp/補詞-判斷.csv 寫「收」个詞；data/supp/補詞-排除.csv（人工）最大，寫著就毋收。
  4. 讀音各腔分開推，毋抄別腔个音。推毋定就該腔毋收。
"""
import argparse
import collections
import csv
import glob
import io
import json
import math
import os
import random
import re
import subprocess
import sys
import tempfile
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import build_supp_dict as supp  # noqa: E402
from process_all_data import (UNIFIED_SCHEMA_HEADERS, comprehensive_clean_spacing,  # noqa: E402
                              convert_diacritic_to_numeric, expand_reverse_map)

HAN = supp.HAN
DIALECTS = ['四', '南', '海', '大', '平', '安']
CATEGORY = '例句補詞'
DEFINITION = '（教典、認證未收；愛灣語客源翠程式對例句收集，音係照詞典推个，無釋義，歡迎審查）'
SUPP_DIR = os.path.join(ROOT, 'data', 'supp')
JUDGED = os.path.join(SUPP_DIR, '補詞-判斷.csv')
EXCLUDED = os.path.join(SUPP_DIR, '補詞-排除.csv')
MAX_LEN = 5
MAX_REFS = 3
# 多音字：一隻音佔 DOMINANT_SHARE 以上、又有 DOMINANT_MIN 隻詞以上做證，正當做主要个音（準確率看 README）
DOMINANT_SHARE = 0.97
DOMINANT_MIN = 30
# 跨腔揀音：最少愛幾多隻別腔講共樣（淨一腔个時節，遮忒重推淨九成著）
MIN_WITNESSES = 2
# 收得个推音層級，由穩到較無穩
LEVELS = ['對齊', '逐字', '跨腔', '主音', '孤證']
ACCEPTED_LEVELS = LEVELS[:4]

nfc = lambda s: unicodedata.normalize('NFC', s)  # noqa: E731
han_only = lambda s: ''.join(HAN.findall(s))  # noqa: E731


def rows_of(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return list(csv.DictReader(io.StringIO(json.load(f)['content'])))


def csv_rows(path):
    if not os.path.exists(path):
        return []
    with open(path, encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


# ---- 現有詞庫 ----

def slash_pairs(word, phonetic):
    """「甲／乙」「ka/it」這種並列寫法拆開；數目對毋著就逐隻詞都配全部个音。"""
    ws = re.split('[／/、]', word)
    ps = re.split('[／/]', phonetic)
    return list(zip(ws, ps)) if len(ws) == len(ps) else [(w, phonetic) for w in ws]


def load_official():
    """教典、認證 → known[腔]＝收過个詞；readings[腔][詞]＝[讀音 tuple]（主腔音，毋收卓蘭、桃園、美濃）。"""
    known = {d: set() for d in DIALECTS}
    readings = {d: collections.defaultdict(list) for d in DIALECTS}
    punct = re.compile('[，。！？；：「」『』…,.!?;]')
    for o in supp.load_records():
        d = supp.target_dialect(o['sourceName'], o['label'])
        if not d:
            continue
        for w, p in slash_pairs(punct.sub('', o['word']), punct.sub('', o['phonetic'])):
            for w2, p2 in supp.expand_parens(w, p):
                if han_only(w2):
                    known[d].add(han_only(w2))
                if o['label'] in ('卓', '桃', '卓桃', '美'):
                    continue
                for r in supp.split_readings(p2):
                    pairs = supp.align(w2, r)
                    if not pairs:
                        continue
                    key = ''.join(c for c, _ in pairs)
                    val = tuple(nfc(s).lower() for _, s in pairs)
                    if val not in readings[d][key]:
                        readings[d][key].append(val)
    return known, readings


def headwords(cell):
    """詞目欄 → (本詞摎括號裡个並列寫法, 【】裡个次方言寫法)。"""
    def forms(text):
        inner = re.findall('[（(]([^（）()]*)[）)]', text)
        return [han_only(w) for part in [re.sub('[（(][^（）()]*[）)]', '', text), *inner] for w in re.split('[／/、]', part)]
    regional = [w for part in re.findall('【([^】]*)】', cell) for w in forms(part)]
    return forms(re.sub('【[^】]*】', '', cell)), regional


def add_other_sources(known):
    """詞目欄照字面收過个詞（音欄淨有「特」這種註記个，load_official 對毋著音會漏忒），
    加上補字典、愛灣語加詞（人工＋推音待審）、外來語、南四縣附表。"""
    for d in DIALECTS:
        paths = [f'data/gip/20261020-{d}.json'] + [os.path.relpath(p, ROOT) for p in glob.glob(
            os.path.join(ROOT, 'data', 'cert', f'115{d}*.json'))]
        for r in (r for p in paths for r in rows_of(p)):
            own, regional = headwords(r['客家語'])
            known[d].update(own)
            known['南' if d == '四' else d].update(regional)
        rels = [f'data/supp/補字典-{d}.json', f'data/curated/加詞-{d}.json', f'data/loanwords/外來語-{d}.json']
        for rel in rels:
            if not os.path.exists(os.path.join(ROOT, rel)):
                continue
            for r in rows_of(rel):
                for w, p in slash_pairs(r['客家語'], r['客語標音_顯示']):
                    for w2, _ in supp.expand_parens(w, p):
                        known[d].add(han_only(w2))
    for r in csv_rows(os.path.join(ROOT, 'data', 'sub-dialects-fill', '南四縣.csv')):
        for w2, _ in supp.expand_parens(r['詞目'], r['讀音']):
            known['南'].add(han_only(w2))
    for d in DIALECTS:
        # 台／臺係共一隻詞：詞庫用「臺」，例句寫「台」个毋使再收
        known[d] |= {w.replace('臺', '台') for w in known[d] if '臺' in w}


# ---- 例句 ----

# 教典个例句欄有兜華語翻譯行無包括號，毋好當客話例句：有華語正有个字、又無半隻客話常用字，就係華語
MANDARIN = re.compile('[的他她們嗎您很沒吃是]')
HAKFA = re.compile('[𠊎佢毋个係仔吔哩咧麼摎恁乜斯兜無]')


def is_mandarin(text):
    return bool(MANDARIN.search(text)) and not HAKFA.search(text)


def load_examples():
    """例句 → [(腔, 出處鍵, 斷詞段 [[詞…]…])]、詞表 [(腔, 出處鍵, 詞)]、refs[出處鍵]＝出處文字、trans[出處鍵]＝翻譯。"""
    refs, trans, lists = {}, {}, []
    files = [(os.path.basename(p)[:-5], p) for p in sorted(glob.glob(os.path.join(ROOT, 'data', 'cert', '115*.json')))]
    files += [(f'教典{d}', os.path.join(ROOT, 'data', 'gip', f'20261020-{d}.json')) for d in DIALECTS]
    for src, path in files:
        gip = src.startswith('教典')
        for r in rows_of(os.path.relpath(path, ROOT)):
            key = (src, r['編號'])
            head = re.sub(r'[【（(].*', '', r['客家語']).strip() or r['客家語']
            refs[key] = f'教典「{head}」' if gip else f'{src[4:]}級 {r["編號"]}「{head}」'
            trans[key] = r['翻譯'] or ''
            if not gip:
                continue
            for line in re.split(r'<br\s*/?>|\n', r['例句'] or ''):
                main = re.sub(r'（[^（）]*）|\([^()]*\)', '', line).replace('"', '').strip()
                if not main or re.search('[。！？!?，；]', main) or is_mandarin(main):
                    continue
                for item in main.split('、'):
                    if han_only(item.strip()) == item.strip() and item.strip():
                        lists.append((src[2], key, item.strip()))
    with tempfile.TemporaryDirectory() as tmp:
        report = os.path.join(tmp, 'report.md')
        subprocess.run(['node', os.path.join(ROOT, 'scripts', 'segment_example_sentences.js'),
                        '--out', tmp, '--report', report], check=True, capture_output=True)
        with open(os.path.join(tmp, 'report.samples.json'), encoding='utf-8') as f:
            samples = json.load(f)
    sentences = []
    for s in samples:
        runs = [[]]
        for t in s['t']:
            t = t.lstrip('?')
            if t and han_only(t) == t:
                runs[-1].append(t)
            else:
                runs.append([])
        if s['src'].startswith('教典'):
            # 歸句係華語就全部毋用；無包好个括號裡肚係華語，淨毋用該幾節
            if is_mandarin(''.join(t for r in runs for t in r)):
                continue
            runs = [r for r in runs if not is_mandarin(''.join(r))]
        d = s['src'][2] if s['src'].startswith('教典') else s['src'][3]
        sentences.append((d, (s['src'], s['id']), [r for r in runs if r]))
    return sentences, lists, refs, trans


def spans(sentences, max_len):
    """逐句照斷詞界線列出 2～max_len 字个字串：(腔, 出處鍵, 字串, 斷詞, 前一隻字, 後一隻字)。"""
    for d, key, runs in sentences:
        for run in runs:
            for i in range(len(run)):
                acc = ''
                for j in range(i, len(run)):
                    acc += run[j]
                    if len(acc) > max_len:
                        break
                    if len(acc) >= 2:
                        yield d, key, acc, tuple(run[i:j + 1])


# ---- 推音 ----

class Readings:
    """照該腔教典、認證个詞音推一隻詞个音。infer() 回傳 (讀音 tuple, 層級, 依據) 抑係 (None, 原因, 細項)。"""

    def __init__(self, words):
        self.words = words
        self.chars = {d: collections.defaultdict(lambda: collections.defaultdict(set)) for d in DIALECTS}
        self.inside = {d: collections.defaultdict(set) for d in DIALECTS}
        for d in DIALECTS:
            for w, rs in words[d].items():
                for r in rs:
                    for i, c in enumerate(w):
                        self.chars[d][c][r[i]].add(w)
                    for n in range(2, min(len(w), MAX_LEN + 1)):
                        for i in range(len(w) - n + 1):
                            self.inside[d][w[i:i + n]].add((r[i:i + n], w))
        # 腔 e 讀 re 个字 c，在腔 d 同一隻詞讀麼个：揀多音字个音用
        self.across = collections.defaultdict(lambda: collections.defaultdict(set))
        for d in DIALECTS:
            for e in DIALECTS:
                if d == e:
                    continue
                for w, rs in words[d].items():
                    if len(w) < 2 or len(rs) != 1 or len(words[e].get(w, ())) != 1:
                        continue
                    for i, c in enumerate(w):
                        self.across[(d, e, c, words[e][w][0][i])][rs[0][i]].add(w)

    def _sample(self, ws):
        """揀一隻詞做依據：愛多字詞、較多腔有收个、較短个。"""
        return min(ws, key=lambda w: (len(w) == 1, -sum(w in self.words[d] for d in DIALECTS), len(w), w))

    def infer(self, d, w, seg=None, others=None, hide=None, cross=True):
        """seg＝斷詞結果，裡肚有兩字以上个詞就直接用該詞个音；others＝{別腔: 推好个音}；hide＝評估時愛遮忒个詞。"""
        if hide is None:
            found = self.inside[d].get(w)
            if found:
                rs = {r for r, _ in found}
                if len(rs) == 1:
                    r, hosts = rs.pop(), {h for _, h in found}
                    return r, '孤證' if self._odd(d, w, r, hosts) else '對齊', [('對齊', self._sample(hosts))]
        if seg and len(seg) > 1 and any(len(p) > 1 for p in seg):
            out, level, why = [], '逐字', []
            for p in seg:
                rs = (self.words[d].get(p) or []) if len(p) > 1 else []
                if len(rs) > 1:
                    return None, '多音', p
                if rs:
                    out += rs[0]
                    why.append((p, ''))
                    continue
                r, lv, y = self.infer(d, p, hide=hide)
                if r is None:
                    return r, lv, y
                out += r
                why += [(p, y[0][1])] if lv == '對齊' else y
                level = max(level, lv, key=LEVELS.index)
            return tuple(out), level, why
        out, level, why = [], '逐字', []
        for i, c in enumerate(w):
            table = {r: self._visible(ws, w, hide) for r, ws in self.chars[d].get(c, {}).items()}
            table = {r: ws for r, ws in table.items() if ws}
            if not table:
                return None, '無音', c
            total = sum(len(ws) for ws in table.values())
            best = max(table, key=lambda r: (len(table[r]), r))
            ranked = '／'.join(sorted(table, key=lambda r: (-len(table[r]), r)))
            step = '逐字'
            if len(table) == 1:
                if len(table[best]) == 1:
                    step = '孤證'
            else:
                votes = self._votes(d, w, i, c, others, hide) if cross else set()
                if len(votes) > 1:
                    return None, '多音', f'{c}：{ranked}'
                if votes and next(iter(votes)) in table:
                    best, step = next(iter(votes)), '跨腔'
                elif len(table[best]) / total >= DOMINANT_SHARE and total >= DOMINANT_MIN:
                    step = '主音'
                else:
                    return None, '多音', f'{c}：{ranked}'
            out.append(best)
            why.append((c, self._sample(table[best])))
            level = max(level, step, key=LEVELS.index)
        return tuple(out), level, why

    def _odd(self, d, w, r, hosts):
        """該字平常毋係讀這隻音，淨這兜長詞恁樣讀（牛仔褲个「仔」、早點仔个「點」），毋敢拆出來用。"""
        return any(len(self.chars[d][c]) > 1 and self.chars[d][c][x] <= hosts for c, x in zip(w, r))

    def clash(self, d, w, r, others, hide=None):
        """揣著怪个字就回傳該字，無就回傳空字串。others＝{別腔: 該詞个音}。

        有兜字別腔分兩種讀法（析：分析、瓦析；仔：仔細、狗仔），該腔詞典堵堵淨收著其中一種，
        看起來就像「淨有一隻音」，硬套落另一種用法就會毋著。別腔恁樣讀个時節，該腔對應个詞毋係這隻音，就係怪。
        """
        if w[-1] == '仔' and len(w) > 1:
            # 詞尾「仔」愛該腔本成就有用正算（大埔詞典淨有「仔細」「牛仔褲」，無詞尾用法）
            if not any(len(x) > 1 and x[-1] == '仔' for x in self._visible(self.chars[d]['仔'].get(r[-1], set()), w, hide)):
                return '仔'
        for i, c in enumerate(w):
            if hide is None and self._covered(d, w, r, i):
                continue
            good = bad = 0
            for e, other in others.items():
                if e == d:
                    continue
                same, rest = collections.Counter(), 0
                for q in self.chars[e].get(c, ()):
                    for k, ws in self.across.get((d, e, c, q), {}).items():
                        n = len(self._visible(ws, w, hide))
                        if q == other[i]:
                            same[k] += n
                        else:
                            rest += n
                total = sum(same.values())
                if total:
                    good, bad = (good + 1, bad) if same[r[i]] * 2 >= total else (good, bad + 1)
                elif rest:
                    bad += 1
            if bad > good:
                return c
        return ''

    def _covered(self, d, w, r, i):
        """第 i 字係毋係在一隻該腔詞典收過、讀音共樣个詞肚（禮拜一个「禮」）。"""
        return any(r[a:z] in self.words[d].get(w[a:z], ()) for a in range(i + 1) for z in range(max(i + 1, a + 2), len(w) + 1))

    @staticmethod
    def _visible(ws, w, hide):
        if hide is None:
            return ws
        return {x for x in ws if x != w and not any(w[i:i + 2] in x for i in range(len(w) - 1))}

    def _votes(self, d, w, i, c, others, hide):
        votes, seen = set(), 0
        for e in DIALECTS:
            if e == d:
                continue
            if len(self.words[e].get(w, ())) == 1:
                r = self.words[e][w][0]
            elif others and e in others:
                r = others[e]
            else:
                continue
            table = {k: len(self._visible(ws, w, hide)) for k, ws in self.across.get((d, e, c, r[i]), {}).items()}
            total = sum(table.values())
            if total >= 2:
                k = max(table, key=lambda x: (table[x], x))
                votes.add(k if table[k] / total >= 0.9 else '?')
                seen += 1
        return votes if seen >= MIN_WITNESSES else set()

    def infer_all(self, w, dialects, seg=None):
        """幾腔共下推：先逐腔推，再拿推得穩个腔幫多音个腔揀音。"""
        res = {d: self.infer(d, w, seg) for d in dialects}
        sure = {d: v[0] for d, v in res.items() if v[0] and v[1] in ('對齊', '逐字')}
        for d, v in list(res.items()):
            if sure and (v[0] is None or v[1] in ('主音', '孤證')):
                again = self.infer(d, w, others=sure)
                if again[0] and again[1] in ACCEPTED_LEVELS:
                    res[d] = again
        read = {e: self.words[e][w][0] for e in DIALECTS if len(self.words[e].get(w, ())) == 1}
        read.update({d: v[0] for d, v in res.items() if v[0] and v[1] in ACCEPTED_LEVELS})
        for d, v in list(res.items()):
            if v[0] and v[1] in ACCEPTED_LEVELS:
                c = self.clash(d, w, v[0], read)
                if c:
                    res[d] = None, '異讀', c
        return res


def as_stored(syllable):
    """詞庫个 ḿ 係寫 m＋附加調符，毋係組合好个一隻字；輸出跟等，正查得著。"""
    return syllable.replace('\u1e3f', 'm\u0301')


def describe(level, why):
    if level == '對齊':
        return f'音對齊「{why[0][1]}」'
    parts = '＋'.join(c if not s or s == c else f'{c}（{s}）' for c, s in why)
    tail = {'跨腔': '；有多音字，參照別腔同詞揀音', '主音': '；有多音字，用最常見个音'}.get(level, '')
    return f'音逐字推：{parts}{tail}'


# ---- 主程式 ----

def load_judged():
    """補詞-判斷.csv → {詞: 收／不收}；補詞-排除.csv → {(腔抑係空, 詞)}。"""
    judged = {}
    for i, r in enumerate(csv_rows(JUDGED), start=2):
        if r['判斷'] not in ('收', '不收'):
            raise ValueError(f'補詞-判斷.csv 第 {i} 列「{r["詞"]}」判斷愛寫「收」抑係「不收」')
        if r['詞'] in judged:
            raise ValueError(f'補詞-判斷.csv 第 {i} 列「{r["詞"]}」重複')
        judged[r['詞']] = r['判斷']
    excluded = set()
    for i, r in enumerate(csv_rows(EXCLUDED), start=2):
        if r['腔'] and r['腔'] not in DIALECTS:
            raise ValueError(f'補詞-排除.csv 第 {i} 列腔「{r["腔"]}」毋在 {DIALECTS}（六腔都毋收就留空）')
        excluded.add((r['腔'], r['詞']))
    return judged, excluded


def collect(wanted, known, sentences, lists):
    """wanted 裡肚个詞 → {詞: {腔: [出處鍵…]}}、{詞: 最常見个斷法}；該腔已收个毋算。"""
    found = collections.defaultdict(lambda: collections.defaultdict(list))
    segs = collections.defaultdict(collections.Counter)
    for d, key, w, seg in spans(sentences, MAX_LEN):
        if w in wanted and w not in known[d]:
            if key not in found[w][d]:
                found[w][d].append(key)
            segs[w][seg] += 1
    for d, key, w in lists:
        if w in wanted and w not in known[d] and key not in found[w][d]:
            found[w][d].append(key)
    # 共樣多就揀寫法較前个，結果正會固定
    return found, {w: min(c, key=lambda s: (-c[s], s)) for w, c in segs.items()}


def embedded(kept, sentences, lists, lexicon):
    """該腔个例句全部落在較長个詞抑係固定講法肚个詞 → {(腔, 詞): 長个寫法}。

    kept＝{腔: {詞}}，lexicon＝各腔詞庫摎「收」个詞。兩種情形：
      1. 逐條例句都有 lexicon 裡肚較長个詞包等（毛蟲：虐毛蟲）。
      2. 有兩句以上，八成以上緊接等共樣个字（酸甜：鹹酸甜），長詞無收著也看得出。
    這淨係提醒人重判：「新正」後背常常接「年」，本身還係詞。
    """
    seen, longer = collections.defaultdict(list), collections.defaultdict(list)
    for d, key, runs in sentences:
        for run in runs:
            text, cuts = ''.join(run), [0]
            for t in run:
                cuts.append(cuts[-1] + len(t))
            for i in cuts:
                for j in cuts:
                    if 2 <= j - i <= MAX_LEN and text[i:j] in kept[d]:
                        seen[(d, text[i:j])].append((text, i, j))
    alone = {(d, w) for d, _, w in lists}
    for (d, w), uses in seen.items():
        if (d, w) in alone:
            continue
        hosts = [[text[a:z] for a in range(max(0, i - 6), i + 1) for z in range(j, min(len(text), j + 6) + 1)
                  if z - a > j - i and text[a:z] in lexicon] for text, i, j in uses]
        if all(hosts):
            longer[(d, w)] = hosts[0][0]
            continue
        if len({text for text, _, _ in uses}) < 2:
            continue
        for near in (lambda t, i, j: t[i - 1:i] + w if i else '', lambda t, i, j: w + t[j] if j < len(t) else ''):
            most, n = collections.Counter(near(*u) for u in uses).most_common(1)[0]
            if most and n / len(uses) >= 0.8:
                longer[(d, w)] = most
    return dict(longer)


def numeric_converter():
    with open(os.path.join(ROOT, 'reverse_tone_mapping.json'), encoding='utf-8') as f:
        reverse = json.load(f)
    with open(os.path.join(ROOT, 'tone_mapping.json'), encoding='utf-8') as f:
        priority = json.load(f).get('vowel_priority', [])
    vowel_map = reverse['vowel_map']
    maps = expand_reverse_map(reverse['dialect_reverse_map'], vowel_map)
    gip = {(d, ch, nfc(syl)): num for (d, ch, syl), num in supp.load_gip_numeric().items()}

    def convert(d, ch, syl):
        num = gip.get((d, ch, syl)) or comprehensive_clean_spacing(
            convert_diacritic_to_numeric(syl, maps[supp.REVERSE_KEY[d]], vowel_map, priority))
        if not re.fullmatch(r'[a-z]+\d+', num):
            raise ValueError(f'{d}「{ch}」{syl} 轉毋出數字調：{num}')
        return num
    return convert


def write_output(d, items):
    buf = io.StringIO(newline='')
    writer = csv.DictWriter(buf, fieldnames=UNIFIED_SCHEMA_HEADERS, lineterminator='\n')
    writer.writeheader()
    writer.writerows(items)
    base = os.path.join(SUPP_DIR, f'補詞-{d}')
    with open(base + '.csv', 'w', encoding='utf-8-sig', newline='') as f:
        f.write(buf.getvalue())
    with open(base + '.json', 'w', encoding='utf-8') as f:
        json.dump({'name': f'補詞{d}', 'content': buf.getvalue()}, f, ensure_ascii=False, indent=2)


def build(list_new=None, list_embedded=None):
    print('--- 補詞（例句有用、詞庫無收个詞） ---')
    known, words = load_official()
    add_other_sources(known)
    readings = Readings(words)
    judged, excluded = load_judged()
    sentences, lists, refs, trans = load_examples()
    wanted = {w for w, j in judged.items() if j == '收' and ('', w) not in excluded}
    found, segs = collect(wanted, known, sentences, lists)
    to_numeric = numeric_converter()
    items = {d: [] for d in DIALECTS}
    skipped = collections.Counter()
    for w in sorted(found, key=lambda w: (-sum(len(v) for v in found[w].values()), w)):
        dialects = [d for d in DIALECTS if found[w].get(d)]
        for d, (r, level, why) in readings.infer_all(w, dialects, segs.get(w)).items():
            if (d, w) in excluded:
                continue
            if r is None or level not in ACCEPTED_LEVELS:
                skipped[(d, level)] += 1
                continue
            keys = found[w][d]
            note = f'{describe(level, why)}；例句 {len(keys)} 條：' + '、'.join(refs[k] for k in keys[:MAX_REFS])
            item = {h: '' for h in UNIFIED_SCHEMA_HEADERS}
            item.update({
                '編號': f'suppw-{len(items[d]) + 1}',
                '客家語': w,
                '客語標音_顯示': ' '.join(as_stored(x) for x in r),
                '客語標音_查詢': ' '.join(to_numeric(d, c, s) for c, s in zip(w, r)),
                '華語詞義': DEFINITION,
                '備註': note,
                '分類': CATEGORY,
                'sourceName': f'補詞{d}',
                'sourceType': 'supp',
            })
            items[d].append(item)
    for d in DIALECTS:
        write_output(d, items[d])
        left = '、'.join(f'{lv} {n}' for (x, lv), n in sorted(skipped.items()) if x == d)
        print(f'  補詞{d}：{len(items[d])} 筆' + (f'（例句有用，音推毋定無收：{left}）' if left else ''))
    # 例句全部在長詞肚、又還無人重判過个（判斷表「收」个理由空空），列出來分人看
    reviewed = {r['詞'] for r in csv_rows(JUDGED) if r['理由']}
    lexicon = set().union(*known.values()) | wanted
    kept = {d: {x['客家語'] for x in items[d]} for d in DIALECTS}
    doubt = {k: v for k, v in embedded(kept, sentences, lists, lexicon).items() if k[1] not in reviewed}
    if doubt:
        print(f'  ⚠️ {len(doubt)} 筆个例句全部在較長个詞肚，還無重判過（--list-embedded 做得列出來）')
    if list_embedded:
        with open(list_embedded, 'w', encoding='utf-8-sig', newline='') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(['腔', '詞', '長个寫法', '別腔詞典有收'])
            writer.writerows([d, w, v, ''.join(e for e in DIALECTS if w in known[e])] for (d, w), v in sorted(doubt.items()))
    if list_new:
        write_candidates(list_new, known, judged, excluded, sentences, lists, refs, trans)


NUMBERS = '一二三四五六七八九十百千萬億兩幾零〇半廿'
WEAK = set('个的仔吔哩啊咧喔哦呢無毋有在佢你𠊎我他她係是就也都去來著等了又還會愛要這該分同摎和與對從恁當盡較過正好不得兜吂乜斯嗄緊吾若厥人到做講看食幾隻個條即仰哪忒𫣆攏共逐每些真蓋已時後前肚項背頂下上想知') | set(NUMBERS)


def write_candidates(path, known, judged, excluded, sentences, lists, refs, trans):
    """還無判過个候選：別腔詞庫有收、教典例句單獨列一項、翻譯裡肚共樣有這串字、抑係重複出現又黏等。"""
    chars, grams, total = collections.Counter(), collections.Counter(), 0
    seen = set()
    for _, key, runs in sentences:
        for run in runs:
            text = ''.join(run)
            if (text, trans.get(key)) in seen:
                continue
            seen.add((text, trans.get(key)))
            total += len(text)
            chars.update(text)
            grams.update(text[i:i + n] for n in (2, 3, 4) for i in range(len(text) - n + 1))

    def cohesion(w):
        """頭尾隨便一刀切開，最弱該刀个 PMI。"""
        part = lambda s: chars[s] if len(s) == 1 else grams[s]  # noqa: E731
        return min(math.log2(grams[w] * total / part(w[:i]) / part(w[i:])) for i in range(1, len(w))) if grams[w] else 0

    cand = collections.defaultdict(lambda: {'keys': [], 'same': set(), 'list': False, 'dialects': set()})
    for d, key, w, seg in spans(sentences, 4):
        if w in known[d] or w in judged or ('', w) in excluded:
            continue
        c = cand[w]
        # 詞庫都無收个詞，斷詞結果多半係一串單字，抑係斷詞程式照翻譯黏等个一隻
        c['loose'] = c.get('loose') or len(seg) == 1 or all(len(p) == 1 for p in seg)
        c['dialects'].add(d)
        c['same'].add(han_only(trans.get(key, ''))[:40] or key)
        if len(c['keys']) < 3:
            c['keys'].append(key)
        if w in trans.get(key, ''):
            c['tr'] = True
    for d, key, w in lists:
        if 2 <= len(w) <= MAX_LEN and w not in known[d] and w not in judged and ('', w) not in excluded:
            cand[w]['list'] = True
            cand[w]['dialects'].add(d)
            cand[w]['keys'].append(key)
    out = []
    for w, c in cand.items():
        clue = []
        if any(w in known[d] for d in DIALECTS):
            clue.append('別腔有收')
        if c['list']:
            clue.append('教典單獨列')
        clean = c.get('loose') and w[0] not in WEAK and w[-1] not in WEAK
        if c.get('tr') and clean:
            clue.append('翻譯共樣')
        if clean and len(c['same']) >= 2 and cohesion(w) >= 5:
            clue.append('重複出現')
        if clue:
            out.append([w, '、'.join(clue), len(c['same']), ''.join(d for d in DIALECTS if d in c['dialects']),
                        '、'.join(refs[k] for k in c['keys'][:3])])
    out.sort(key=lambda r: (-len(r[1].split('、')), -r[2], r[0]))
    with open(path, 'w', encoding='utf-8-sig', newline='') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(['詞', '線索', '例句數', '腔', '出處'])
        writer.writerows(out)
    print(f'  還無判過个候選 {len(out)} 隻 → {path}')


def evaluate(sample=2500, seed=1):
    """遮忒該詞摎同組詞，照規則重推，摎詞典个音比。"""
    _, words = load_official()
    readings = Readings(words)
    rng = random.Random(seed)
    print('| 腔 | ' + ' | '.join(LEVELS[1:]) + ' |\n|---|' + '---|' * 4)
    for d in DIALECTS:
        pool = sorted(w for w in words[d] if 2 <= len(w) <= 4)
        ok, n = collections.Counter(), collections.Counter()
        for w in rng.sample(pool, sample):
            # 主音：別腔乜無這隻詞正會用著，所以遮忒跨腔來驗，正有夠多樣本
            for cross in (True, False):
                r, level, _ = readings.infer(d, w, hide=True, cross=cross)
                if r and readings.clash(d, w, r, {e: words[e][w][0] for e in DIALECTS if len(words[e].get(w, ())) == 1}, True):
                    continue
                if r and (level == '主音') != cross:
                    n[level] += 1
                    ok[level] += r in words[d][w]
        print(f'| {d} | ' + ' | '.join(f'{ok[v] / n[v]:.1%}（{n[v]}）' if n[v] else '－' for v in LEVELS[1:]) + ' |')
    ok = n = 0
    for d in DIALECTS:
        for w in rng.sample(sorted(words[d]), sample):
            pairs = readings.inside[d].get(w, ())
            found = {r for r, _ in pairs}
            if len(w) >= 2 and len(found) == 1:
                r = found.pop()
                if not readings._odd(d, w, r, {h for _, h in pairs} | {w}):
                    n += 1
                    ok += r in words[d][w]
    print(f'對齊：{ok / n:.1%}（{n}）')


def main():
    build()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--list-new', metavar='CSV', help='列出還無判過个候選')
    parser.add_argument('--list-embedded', metavar='CSV', help='列出例句全部在較長个詞肚、還無重判過个詞')
    parser.add_argument('--eval', action='store_true', help='驗推音準確率')
    args = parser.parse_args()
    if args.eval:
        evaluate()
    else:
        build(args.list_new, args.list_embedded)
