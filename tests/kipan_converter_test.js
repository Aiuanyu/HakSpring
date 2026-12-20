// tests/kipan_converter_test.js
// 測試客源翠企盤打字並列格式轉換器（Kipan Converter）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { initWasm, convertKipanText, convertPunctToRomance, convertPunctToHan } = require('../js/kipan-converter.js');

test.before(async () => {
  const wasmBytes = fs.readFileSync(path.join(__dirname, '../wasm/two_line_wasm.wasm'));
  await initWasm(wasmBytes);
});

test('平哥標準範例：漢字在頂高，頓號「、」轉「,」，保留羅馬字 hyphen、有縫、無縫', () => {
  const input =
    "𠊎 (Ngǎi) 無 (mǒ) 幾愛 (gì oi) 客委會 (Hàg-Ví-Fi) 認 (ngin) 證辭彙 (ziin cǐifi)裡肚 (dídù)有兜仔 (iúdéu'è)个 (ge)例 (li) 句 (gi)會 (voi)講 (gòng)體 (tì) 罰 (fad)、權 (kiǎn) 威 (ví)教育 (gau'iùg)个 (ge)感覺 (gàmgòg)";

  const res = convertKipanText(input);

  assert.equal(res.detectedOrder, 'han-top', '應自動偵測諸夏字在頂高');
  assert.equal(
    res.topText,
    '𠊎無幾愛客委會認證辭彙裡肚有兜仔个例句會講體罰、權威教育个感覺',
    '頂層諸夏字行應自動去除雜亂空格',
  );
  assert.equal(
    res.bottomText,
    "Ngǎi mǒ gì oi Hàg-Ví-Fi ngin ziin cǐifi dídù iúdéu'è ge li gi voi gòng tì fad, kiǎn ví gau'iùg ge gàmgòg",
    '底層羅馬字行頓號應轉換為逗號「, 」，並保留 hyphen、內部空格與連寫',
  );
});

test('手動切換頂層順序：forceOrder: rom-top 真實對調諸夏字與羅馬字行', () => {
  const input =
    '𠊎 (Ngǎi) 無 (mǒ) 幾愛 (gì oi) 客委會 (Hàg-Ví-Fi)';

  const resRomTop = convertKipanText(input, { forceOrder: 'rom-top' });
  assert.equal(resRomTop.detectedOrder, 'rom-top');
  assert.equal(
    resRomTop.topText,
    'Ngǎi mǒ gì oi Hàg-Ví-Fi',
    '頂層必須為真正的羅馬字行',
  );
  assert.equal(
    resRomTop.bottomText,
    '𠊎無幾愛客委會',
    '底層必須為真正的諸夏字行',
  );

  const resHanTop = convertKipanText(input, { forceOrder: 'han-top' });
  assert.equal(resHanTop.detectedOrder, 'han-top');
  assert.equal(resHanTop.topText, '𠊎無幾愛客委會');
  assert.equal(resHanTop.bottomText, 'Ngǎi mǒ gì oi Hàg-Ví-Fi');
});

test('各種標點與括號雙向轉換：中文全形 ⟷ 羅馬字半形', () => {
  // 1. 中文全形轉羅馬字半形：頓號、逗號、句號、問驚號、引號、各類括號（圆括號、方括號、花括號）
  const hanPunct = '「食飽、無，恁好。敢係？當好！」（四縣）【美濃】｛註｝';
  assert.equal(
    convertPunctToRomance(hanPunct),
    '"食飽,無,恁好.敢係?當好!"(四縣)[美濃]{註}',
  );

  // 2. 羅馬字半形轉中文全形：逗號轉「，」、句號轉「。」、各類半形括號轉全形
  const romPunct = 'Ngǎi, ngi. he? ho! (Sixian) [Meinung] {Note}';
  assert.equal(
    convertPunctToHan(romPunct),
    'Ngǎi， ngi。 he？ ho！ （Sixian） ［Meinung］ ｛Note｝',
  );

  // 3. 完整雙向語句轉換驗證（含括號）
  // 3a. 漢字帶多種標點與說明性括號輸入
  const inputWithPunct = '試驗 (Cii-ngiàm)：好 (hò)！【認證】 (Ngin-ziin)……';
  const res1 = convertKipanText(inputWithPunct);
  assert.equal(res1.topText, '試驗：好！【認證】……');
  assert.equal(res1.bottomText, 'Cii-ngiàm: hò! [Ngin-ziin]...');
});

test('擴充全形標點與符號雙向轉換：波浪號、破折號、中點、斜線、書名號等', () => {
  assert.equal(
    convertPunctToRomance('—～〜·‧・‥⋯⋯⋯／＼＋＝＜＞＆％＃＠＊＿｜｀＄＾'),
    '-~~.........../\\+=<>&%#@*_|`$^',
  );
  assert.equal(
    convertPunctToRomance('《客話》〈四縣〉〔註〕〖補〗〝引〞．﹗﹖﹔﹕︰'),
    '"客話"\'四縣\'[註][補]"引".!?;::',
  );
  assert.equal(
    convertPunctToHan('~/\\+=&%#@*_|$^'),
    '～／＼＋＝＆％＃＠＊＿｜＄＾',
  );

  const input = '《客話 (Hakfa)》 ～ 〈四縣 (Sixian)〉 — 試驗 (Cii-ngiàm)／對照 (Dui-zàu)·註 (Zi)';
  const res = convertKipanText(input);
  assert.equal(res.topText, '《客話》～〈四縣〉—試驗／對照·註');
  assert.equal(res.bottomText, '"Hakfa"~\'Sixian\'-Cii-ngiàm/Dui-zàu. Zi');
});

test('反向案例：第一字為羅馬字時，自動判定羅馬字在頂高，且標點雙向轉換', () => {
  const input =
    'Ngǎi (𠊎) mǒ (無) gì oi (幾愛) Hàg-Ví-Fi (客委會)！';

  const res = convertKipanText(input);
  assert.equal(res.detectedOrder, 'rom-top', '應自動偵測羅馬字在頂高');
  assert.equal(res.topText, 'Ngǎi mǒ gì oi Hàg-Ví-Fi!', '頂層羅馬字標點應為半形「!」');
  assert.equal(res.bottomText, '𠊎無幾愛客委會！', '底層諸夏字標點應為全形「！」');
});

test('相容性：全形括號（...）、方括號 [...]、花括號 {...} 亦能正確轉換', () => {
  const input = '客源翠（Hàg-Ngiǎn-Cui） 企盤（Kì-Pǎn） [Sixian] {Note}';
  const res = convertKipanText(input);

  assert.equal(res.topText, '客源翠企盤');
  assert.equal(res.bottomText, 'Hàg-Ngiǎn-Cui Kì-Pǎn Sixian Note');
});

test('相容性：方括號雙書寫標註與單換行驗證', () => {
  const input = '無成功 [mǒ sǐin\'gúng] 無反應 [mǒ fàn\'in]';
  const res = convertKipanText(input);

  assert.equal(res.topText, '無成功無反應');
  assert.equal(res.bottomText, 'mǒ sǐin\'gúng mǒ fàn\'in');
  assert.equal(res.combinedText, '無成功無反應\nmǒ sǐin\'gúng mǒ fàn\'in', '雙行之間僅換一行');
});

test('相容性：非企盤候選詞的中立英數（如 v0.0.5）兩行並列保留', () => {
  const input =
    '這幾下日 (ià giá ngìd) 做到恁仔 (zo do àn\'é)，有想愛 (iú xiòng\'oi) 推到 (túi do) v0.0.5 吔 (ě)';
  const res = convertKipanText(input);

  assert.equal(
    res.topText,
    '這幾下日做到恁仔，有想愛推到 v0.0.5 吔',
    '頂層諸夏字行應保留 v0.0.5',
  );
  assert.equal(
    res.bottomText,
    'ià giá ngìd zo do àn\'é, iú xiòng\'oi túi do v0.0.5 ě',
    '底層羅馬字行也應保留 v0.0.5',
  );
});

test('多段落處理：換行符保持段落對稱且標點雙向對應', () => {
  const input = `𠊎 (Ngǎi) 識 (sii) 講 (gòng) 客 (Hàg)。\n汝 (Ngi) 呢 (nē)？`;
  const res = convertKipanText(input);

  const expectedTop = `𠊎識講客。\n汝呢？`;
  const expectedBottom = `Ngǎi sii gòng Hàg.\nNgi nē?`;

  assert.equal(res.topText, expectedTop, '諸夏字行使用全形中文標點「。」與「？」');
  assert.equal(res.bottomText, expectedBottom, '羅馬字行使用半形西洋標點「.」與「?」');
});

test('邊界防禦：空字串或純文字不拋錯', () => {
  assert.equal(convertKipanText('').topText, '');
  assert.equal(convertKipanText(null).topText, '');

  const plain = '純文字無括號';
  const resPlain = convertKipanText(plain);
  assert.equal(resPlain.topText, plain);
  assert.equal(resPlain.bottomText, plain);
});

test('多行轉換（含 \\r、\\u2028）與 email 小老鼠保留半形', () => {
  const inputLf =
    "Ngaigǎi [𠊎个] sǐnsiòng [信箱] hě [係] aiuanyu777@gmail.com,\n" +
    "m [毋]dì [知] sìnsàng [先生] gám [敢] zǒded [做得] gǐ [寄] sǐn'er [信仔] ,\n" +
    "ngai [𠊎] dǒ shi [到時] zǒded [做得] rhàuciáng [邀請] ngi [你] zedchǐ [測試] zhónvōn [轉換] háugó [效果] ~";

  const expectedTop =
    "Ngaigǎi sǐnsiòng hě aiuanyu777@gmail.com,\n" +
    "m dì sìnsàng gám zǒded gǐ sǐn'er,\n" +
    "ngai dǒ shi zǒded rhàuciáng ngi zedchǐ zhónvōn háugó~";
  const expectedBottom =
    "𠊎个信箱係 aiuanyu777@gmail.com，\n" +
    "毋知先生敢做得寄信仔，\n" +
    "𠊎到時做得邀請你測試轉換效果～";

  for (const sep of ['\n', '\r\n', '\r', '\u2028', '\u2029']) {
    const res = convertKipanText(inputLf.replace(/\n/g, sep));
    assert.equal(res.topText, expectedTop);
    assert.equal(res.bottomText, expectedBottom);
    assert.equal(res.combinedText, `${expectedTop}\n\n${expectedBottom}`);
  }
});

test('雙連字號 --：兩行前後皆不留水平空白，並保護 --- 與處理無括號純文字行', () => {
  // 1. 上游臺語 rom-top 範例
  const taigi =
    'Guá (我) ū (有) khuànn (看) liáu (了), li̍k-sú (歷史) kèr-tîng (過程) lóng (攏) bat (捌) tha̍k (讀) --kèr (--過)';
  const resTaigi = convertKipanText(taigi, { autoSpaceRomance: true });
  assert.equal(resTaigi.detectedOrder, 'rom-top');
  assert.equal(
    resTaigi.topText,
    'Guá ū khuànn liáu, li̍k-sú kèr-tîng lóng bat tha̍k--kèr',
  );
  assert.equal(resTaigi.bottomText, '我有看了，歷史過程攏捌讀--過');

  // 2. han-top 輕聲標記
  const hanTop = convertKipanText('讀 (tha̍k) 過 (--kèr)', { autoSpaceRomance: true });
  assert.equal(hanTop.detectedOrder, 'han-top');
  assert.equal(hanTop.topText, '讀過');
  assert.equal(hanTop.bottomText, 'tha̍k--kèr');

  // 3. 連續與多處輕聲
  const multi = convertKipanText(
    'Guá (我) tha̍k (讀) --kèr (--過) --ah (--矣), kóng (講) --tshut-lâi (--出來)',
    { autoSpaceRomance: true },
  );
  assert.equal(multi.topText, 'Guá tha̍k--kèr--ah, kóng--tshut-lâi');
  assert.equal(multi.bottomText, '我讀--過--矣，講--出來');

  // 4. 原本就無空格與單一詞內帶空格
  const tight = convertKipanText('讀過 (tha̍k--kèr)', { autoSpaceRomance: true });
  assert.equal(tight.topText, '讀過');
  assert.equal(tight.bottomText, 'tha̍k--kèr');

  const spacedInside = convertKipanText('讀過 (tha̍k --kèr)', { autoSpaceRomance: true });
  assert.equal(spacedInside.topText, '讀過');
  assert.equal(spacedInside.bottomText, 'tha̍k--kèr');

  const spacedRomTop = convertKipanText('tha̍k --kèr (讀--過)', { autoSpaceRomance: true });
  assert.equal(spacedRomTop.topText, 'tha̍k--kèr');
  assert.equal(spacedRomTop.bottomText, '讀--過');

  // 5. 句首、獨立與引號後之 --
  const leading = convertKipanText('--kèr (--過) tha̍k (讀)', { autoSpaceRomance: true });
  assert.equal(leading.topText, '--kèr tha̍k');
  assert.equal(leading.bottomText, '--過讀');

  const solo = convertKipanText('過 (--kèr)', { autoSpaceRomance: true });
  assert.equal(solo.topText, '過');
  assert.equal(solo.bottomText, '--kèr');

  const standalone = convertKipanText('讀 (tha̍k) -- (--) 過 (kèr)', { autoSpaceRomance: true });
  assert.equal(standalone.topText, '讀--過');
  assert.equal(standalone.bottomText, 'tha̍k--kèr');

  const bare = convertKipanText('-- (--)', { autoSpaceRomance: true });
  assert.equal(bare.topText, '--');
  assert.equal(bare.bottomText, '--');

  const quoted = convertKipanText('「讀 (tha̍k)」過 (--kèr)', { autoSpaceRomance: true });
  assert.equal(quoted.topText, '「讀」過');
  assert.equal(quoted.bottomText, '"tha̍k"--kèr');

  // 6. 中文破折號 —— 轉 -- 與雙向對齊
  const dash = convertKipanText('好 (hò) —— 壞 (fài)', { autoSpaceRomance: true });
  assert.equal(dash.topText, '好——壞');
  assert.equal(dash.bottomText, 'hò--fài');

  const dashNote = convertKipanText('好 (hò)（註） —— 壞 (fài)', { autoSpaceRomance: true });
  assert.equal(dashNote.topText, '好（註）——壞');
  assert.equal(dashNote.bottomText, 'hò (註)--fài');

  const dashRomTop = convertKipanText('hò (好) —— fài (壞)', { autoSpaceRomance: true });
  assert.equal(dashRomTop.detectedOrder, 'rom-top');
  assert.equal(dashRomTop.topText, 'hò--fài');
  assert.equal(dashRomTop.bottomText, '好——壞');

  const neutralHan = convertKipanText('v0.0.5 --kèr (--過)', { autoSpaceRomance: true });
  assert.equal(neutralHan.topText, 'v0.0.5--kèr');
  assert.equal(neutralHan.bottomText, 'v0.0.5--過');

  // 7. 諸夏字行與羅馬字行中性 -- 前後皆不留空格，並避免兩側皆帶 -- 產出 ----
  const hanNeutralSpaced = convertKipanText('了解 (liáu-kái) -- 矣 (ah)', { autoSpaceRomance: true });
  assert.equal(hanNeutralSpaced.detectedOrder, 'han-top');
  assert.equal(hanNeutralSpaced.topText, '了解--矣');
  assert.equal(hanNeutralSpaced.bottomText, 'liáu-kái--ah');

  const hanNeutralAttached = convertKipanText('了解 (liáu-kái) --矣 (ah)', { autoSpaceRomance: true });
  assert.equal(hanNeutralAttached.topText, '了解--矣');
  assert.equal(hanNeutralAttached.bottomText, 'liáu-kái--ah');

  const hanBothMarked = convertKipanText('了解 (liáu-kái) --矣 (--ah)', { autoSpaceRomance: true });
  assert.equal(hanBothMarked.topText, '了解--矣');
  assert.equal(hanBothMarked.bottomText, 'liáu-kái--ah');

  const romStandalone = convertKipanText('tha̍k (讀) -- (--) kèr (過)', { autoSpaceRomance: true });
  assert.equal(romStandalone.detectedOrder, 'rom-top');
  assert.equal(romStandalone.topText, 'tha̍k--kèr');
  assert.equal(romStandalone.bottomText, '讀--過');

  const romAttached = convertKipanText('tha̍k (讀) --kèr (--過)', { autoSpaceRomance: true });
  assert.equal(romAttached.detectedOrder, 'rom-top');
  assert.equal(romAttached.topText, 'tha̍k--kèr');
  assert.equal(romAttached.bottomText, '讀--過');

  const romBothMarked = convertKipanText('liáu-kái (了解) -- ah (--矣)', { autoSpaceRomance: true });
  assert.equal(romBothMarked.detectedOrder, 'rom-top');
  assert.equal(romBothMarked.topText, 'liáu-kái--ah');
  assert.equal(romBothMarked.bottomText, '了解--矣');

  // 8. 無括號純文字行亦套用精確 -- 前後去空白
  const plainTaigi = convertKipanText(
    'Guá ū khuànn liáu, li̍k-sú kèr-tîng lóng bat tha̍k --kèr',
    { autoSpaceRomance: true },
  );
  assert.equal(
    plainTaigi.topText,
    'Guá ū khuànn liáu, li̍k-sú kèr-tîng lóng bat tha̍k--kèr',
  );
  assert.equal(
    plainTaigi.bottomText,
    'Guá ū khuànn liáu, li̍k-sú kèr-tîng lóng bat tha̍k--kèr',
  );

  const plainWs = convertKipanText('了解\u3000--\t矣\u00A0-- 過', { autoSpaceRomance: true });
  assert.equal(plainWs.topText, '了解--矣--過');
  assert.equal(plainWs.bottomText, '了解--矣--過');

  // 9. 三連字號 --- 與單連字號 - 前後空白保留不動
  const plainTriple = convertKipanText('a --- b - c', { autoSpaceRomance: true });
  assert.equal(plainTriple.topText, 'a --- b - c');
  assert.equal(plainTriple.bottomText, 'a --- b - c');

  const hanTriple = convertKipanText('讀 (tha̍k) --- 過 (kèr)', { autoSpaceRomance: true });
  assert.equal(hanTriple.topText, '讀 --- 過');
  assert.equal(hanTriple.bottomText, 'tha̍k --- kèr');

  const romTriple = convertKipanText('tha̍k (讀) --- kèr (過)', { autoSpaceRomance: true });
  assert.equal(romTriple.detectedOrder, 'rom-top');
  assert.equal(romTriple.topText, 'tha̍k --- kèr');
  assert.equal(romTriple.bottomText, '讀 --- 過');
});

test('阿拉伯數字詞條：與諸夏字相鄰補空格，數字自身相連不補空格且羅馬字以 - 連接', () => {
  // 1. 諸夏字夾單一數字（方括號、圓括號、花括號、ruby、rom-top）
  for (const input of [
    '第 [tì] 1 [ìd] 個 [ge]',
    '第 (tì) 1 (ìd) 個 (ge)',
    '第 {tì} 1 {ìd} 個 {ge}',
    '<ruby>第<rt>tì</rt></ruby><ruby>1<rt>ìd</rt></ruby><ruby>個<rt>ge</rt></ruby>',
  ]) {
    const res = convertKipanText(input);
    assert.equal(res.detectedOrder, 'han-top', input);
    assert.equal(res.topText, '第 1 個', input);
    assert.equal(res.bottomText, 'tì ìd ge', input);
  }

  const romSingle = convertKipanText('tì [第] ìd [1] ge [個]');
  assert.equal(romSingle.detectedOrder, 'rom-top');
  assert.equal(romSingle.topText, 'tì ìd ge');
  assert.equal(romSingle.bottomText, '第 1 個');

  // 2. 相連數字（諸夏字行黏合、羅馬字行以 - 連接，含純數字 rom-top）
  for (const input of [
    '1 [ìd] 8 [bàd] 5 [ǹg] 9 [giù]',
    '1 (ìd) 8 (bàd) 5 (ǹg) 9 (giù)',
  ]) {
    const res = convertKipanText(input);
    assert.equal(res.detectedOrder, 'han-top', input);
    assert.equal(res.topText, '1859', input);
    assert.equal(res.bottomText, 'ìd-bàd-ǹg-giù', input);
  }

  const romDigits = convertKipanText('ìd [1] bàd [8] ǹg [5] giù [9]');
  assert.equal(romDigits.detectedOrder, 'rom-top');
  assert.equal(romDigits.topText, 'ìd-bàd-ǹg-giù');
  assert.equal(romDigits.bottomText, '1859');

  const threeDigits = convertKipanText('1 [ìd] 2 [ngi] 3 [sám]');
  assert.equal(threeDigits.topText, '123');
  assert.equal(threeDigits.bottomText, 'ìd-ngi-sám');

  // 3. 諸夏字夾連續數字（雙向）
  const hanWrap = convertKipanText('第 [tì] 1 [ìd] 2 [ngi] 3 [sám] 個 [ge]');
  assert.equal(hanWrap.topText, '第 123 個');
  assert.equal(hanWrap.bottomText, 'tì ìd-ngi-sám ge');

  const romWrap = convertKipanText('tì [第] ìd [1] bàd [8] ǹg [5] giù [9] ge [個]');
  assert.equal(romWrap.detectedOrder, 'rom-top');
  assert.equal(romWrap.topText, 'tì ìd-bàd-ǹg-giù ge');
  assert.equal(romWrap.bottomText, '第 1859 個');

  // 4. 數字與標點／引號相鄰（不補空格、不連 -）
  const comma = convertKipanText('1 [ìd]，2 [ngi]，3 [sám]');
  assert.equal(comma.topText, '1，2，3');
  assert.equal(comma.bottomText, 'ìd, ngi, sám');

  const dunhao = convertKipanText('1 [ìd] 、 2 [ngi]');
  assert.equal(dunhao.topText, '1、2');
  assert.equal(dunhao.bottomText, 'ìd, ngi');

  const quotedMid = convertKipanText('第 [tì]「1 [ìd]」個 [ge]');
  assert.equal(quotedMid.topText, '第「1」個');
  assert.equal(quotedMid.bottomText, 'tì "ìd" ge');

  const quotedAdj = convertKipanText('「1 [ìd]」2 [ngi]');
  assert.equal(quotedAdj.topText, '「1」2');
  assert.equal(quotedAdj.bottomText, '"ìd" ngi');

  const openQuoteAdj = convertKipanText('1 [ìd]「2 [ngi]」');
  assert.equal(openQuoteAdj.topText, '1「2」');
  assert.equal(openQuoteAdj.bottomText, 'ìd "ngi"');

  const tilde = convertKipanText('1 [ìd] ～ 2 [ngi]');
  assert.equal(tilde.topText, '1～2');
  assert.equal(tilde.bottomText, 'ìd~ngi');

  const slash = convertKipanText('1 [ìd] / 2 [ngi]');
  assert.equal(slash.topText, '1／2');
  assert.equal(slash.bottomText, 'ìd/ngi');

  // 5. 多位數與年月日組合
  const multiAdj = convertKipanText('12 [siib-ngi] 3 [sám]');
  assert.equal(multiAdj.topText, '123');
  assert.equal(multiAdj.bottomText, 'siib-ngi-sám');

  const yearOnly = convertKipanText('2026 [ngi-lǎng-ngi-liùg]');
  assert.equal(yearOnly.topText, '2026');
  assert.equal(yearOnly.bottomText, 'ngi-lǎng-ngi-liùg');

  const yearMonth = convertKipanText('2026 [ngi-lǎng-ngi-liùg] 年 [ngiǎn] 12 [siib-ngi] 月 [ngièd]');
  assert.equal(yearMonth.topText, '2026 年 12 月');
  assert.equal(yearMonth.bottomText, 'ngi-lǎng-ngi-liùg ngiǎn siib-ngi ngièd');

  // 6. 中立前綴、括號註解與 -- 混用
  const py = convertKipanText('Python 1 [ìd] 個 [ge]');
  assert.equal(py.topText, 'Python 1 個');
  assert.equal(py.bottomText, 'Python ìd ge');

  const iphoneAnn = convertKipanText('iPhone 16 [siib-liùg] 好 [hò]');
  assert.equal(iphoneAnn.topText, 'iPhone 16 好');
  assert.equal(iphoneAnn.bottomText, 'iPhone siib-liùg hò');

  const noteBetween = convertKipanText('1 [ìd] (註) 2 [ngi]');
  assert.equal(noteBetween.topText, '1（註）2');
  assert.equal(noteBetween.bottomText, 'ìd (註) ngi');

  const doubleHyphen = convertKipanText('1 [ìd] -- 2 [ngi]');
  assert.equal(doubleHyphen.topText, '1--2');
  assert.equal(doubleHyphen.bottomText, 'ìd--ngi');

  // 7. 陰性對照：諸夏字數字、未標註中立數字、日期時間、無調符多音節 rom-top
  const hanNum = convertKipanText('一 [ìd] 八 [bàd]');
  assert.equal(hanNum.topText, '一八');
  assert.equal(hanNum.bottomText, 'ìd bàd');

  const neutralNums = convertKipanText('第 [tì] 1 2 個 [ge]');
  assert.equal(neutralNums.topText, '第 1 2 個');
  assert.equal(neutralNums.bottomText, 'tì 1 2 ge');

  const dateTime = convertKipanText('2026-12-20 好 [hò] 12:30 食 [siid]');
  assert.equal(dateTime.topText, '2026-12-20 好 12:30 食');
  assert.equal(dateTime.bottomText, '2026-12-20 hò 12:30 siid');

  const tonelessRomMulti = convertKipanText('siib ngi [12]');
  assert.equal(tonelessRomMulti.detectedOrder, 'rom-top');
  assert.equal(tonelessRomMulti.topText, 'siib ngi');
  assert.equal(tonelessRomMulti.bottomText, '12');

  // 8. 帶前綴 rom-top 與多行混合順序保護
  const prefixedRom = convertKipanText('試驗：ìd [1] bàd [8]');
  assert.equal(prefixedRom.detectedOrder, 'rom-top');
  assert.equal(prefixedRom.topText, '試驗: ìd-bàd');
  assert.equal(prefixedRom.bottomText, '試驗：18');

  const multiline = convertKipanText('Ngǎi (𠊎)。\n1 [ìd] 8 [bàd] 5 [ǹg] 9 [giù]');
  assert.deepEqual(multiline.topLines, ['Ngǎi.', '1859']);
  assert.deepEqual(multiline.bottomLines, ['𠊎。', 'ìd-bàd-ǹg-giù']);
});

test('附著單連字號與 rom-top 句中／句首 emoji（含複合 emoji）無空白前綴', () => {
  // 1. 附著單連字號（-word 與 word-，雙向與 ()/[] 括號）
  for (const input of [
    "Fàblí (法理) -Gian'guèd (建國) -Pai (派) me (乜) iú (有) Hàgngǐn (客人) 😀",
    "Fàblí [法理] -Gian'guèd [建國] -Pai [派] me [乜] iú [有] Hàgngǐn [客人] 😀",
    "Fàblí (法理)-Gian'guèd (建國)-Pai (派) me (乜) iú (有) Hàgngǐn (客人) 😀",
    "Fàblí- (法理) Gian'guèd- (建國) Pai (派) me (乜) iú (有) Hàgngǐn (客人) 😀",
  ]) {
    const res = convertKipanText(input);
    assert.equal(res.detectedOrder, 'rom-top', input);
    assert.equal(res.topText, "Fàblí-Gian'guèd-Pai me iú Hàgngǐn 😀", input);
    assert.equal(res.bottomText, '法理建國派乜有客人 😀', input);
  }

  for (const input of [
    "法理 (Fàblí) 建國 (-Gian'guèd) 派 (-Pai) 乜 (me) 有 (iú) 客人 (Hàgngǐn) 😀",
    "法理 (Fàblí-) 建國 (Gian'guèd-) 派 (Pai) 乜 (me) 有 (iú) 客人 (Hàgngǐn) 😀",
  ]) {
    const res = convertKipanText(input);
    assert.equal(res.detectedOrder, 'han-top', input);
    assert.equal(res.topText, '法理建國派乜有客人 😀', input);
    assert.equal(res.bottomText, "Fàblí-Gian'guèd-Pai me iú Hàgngǐn 😀", input);
  }

  // 2. 陰性對照：獨立 -、--- 與輕聲 --kèr 維持原行為
  const standaloneDash = convertKipanText("Fàblí (法理) - Gian'guèd (建國)");
  assert.equal(standaloneDash.topText, "Fàblí - Gian'guèd");
  assert.equal(standaloneDash.bottomText, '法理 - 建國');

  const standaloneAnn = convertKipanText("Fàblí (法理) - (—) Gian'guèd (建國)");
  assert.equal(standaloneAnn.topText, "Fàblí - Gian'guèd");
  assert.equal(standaloneAnn.bottomText, '法理—建國');

  const tripleDash = convertKipanText('tha̍k (讀) --- kèr (過)');
  assert.equal(tripleDash.topText, 'tha̍k --- kèr');
  assert.equal(tripleDash.bottomText, '讀 --- 過');

  const neutralTone = convertKipanText('tha̍k (讀) --kèr (--過)', { autoSpaceRomance: true });
  assert.equal(neutralTone.topText, 'tha̍k--kèr');
  assert.equal(neutralTone.bottomText, '讀--過');

  // 3. rom-top 句中／句首 emoji（無尾空白、接標點、複合 emoji）兩行完整保留且標點正確轉換
  const noSpaceMid = convertKipanText(
    "Fàblí-Gian'guèd-Pai (法理建國派) me (乜) iú (有) Hàgngǐn (客人)😀hò (好)",
  );
  assert.equal(noSpaceMid.topText, "Fàblí-Gian'guèd-Pai me iú Hàgngǐn 😀 hò");
  assert.equal(noSpaceMid.bottomText, '法理建國派乜有客人 😀 好');

  const emojiFullComma = convertKipanText(
    "Fàblí-Gian'guèd-Pai (法理建國派) me (乜) iú (有) Hàgngǐn (客人) 😀，hò (好)",
  );
  assert.equal(emojiFullComma.topText, "Fàblí-Gian'guèd-Pai me iú Hàgngǐn 😀, hò");
  assert.equal(emojiFullComma.bottomText, '法理建國派乜有客人 😀，好');

  for (const [input, expTop, expBottom] of [
    ['Hàgngǐn (客人) 😀,hò (好)', 'Hàgngǐn 😀, hò', '客人 😀，好'],
    ['Hàgngǐn (客人) 😀。hò (好)', 'Hàgngǐn 😀. hò', '客人 😀。好'],
    ['Hàgngǐn (客人) 😀！hò (好)', 'Hàgngǐn 😀! hò', '客人 😀！好'],
    ['😀hò (好)', '😀 hò', '😀 好'],
    ["Hàgngǐn (客人) 😀，-Gian'guèd (建國)", "Hàgngǐn 😀, -Gian'guèd", '客人 😀，建國'],
    ['me (乜) 👍🏽hò (好)', 'me 👍🏽 hò', '乜 👍🏽 好'],
    ['me (乜) ❤️hò (好)', 'me ❤️ hò', '乜 ❤️ 好'],
    ['me (乜) 🇹🇼hò (好)', 'me 🇹🇼 hò', '乜 🇹🇼 好'],
    ['me (乜) 👨‍👩‍👧‍👦，hò (好)', 'me 👨‍👩‍👧‍👦, hò', '乜 👨‍👩‍👧‍👦，好'],
  ]) {
    const res = convertKipanText(input);
    assert.equal(res.detectedOrder, 'rom-top', input);
    assert.equal(res.topText, expTop, input);
    assert.equal(res.bottomText, expBottom, input);
  }

  // 4. 英數中立詞（5G、3C、v0.0.5）不誤切
  const asciiTok = convertKipanText('5G hò (好) 3C hò (好) v0.0.5 hò (好)');
  assert.equal(asciiTok.detectedOrder, 'rom-top');
  assert.equal(asciiTok.topText, '5G hò 3C hò v0.0.5 hò');
  assert.equal(asciiTok.bottomText, '5G 好 3C 好 v0.0.5 好');
});
