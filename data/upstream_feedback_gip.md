# 教育部臺灣客語辭典原始資料勘誤與反饋建議表

> 本文件由客源翠（HakSpring）資料前置清洗管線於處理教育部教典原始 CSV 時自動彙整產出。
> 目的在於提供官方編審小組作為後續更新辭典資料庫之具體勘誤依據。

- 總計檢核並修正筆數：**349 筆**

## 一、問題分類統計

| 腔別 | 筆數 |
| :--- | :---: |
| 四縣腔 | 17 |
| 南四縣腔 | 45 |
| 海陸腔 | 10 |
| 大埔腔 | 93 |
| 饒平腔 | 56 |
| 詔安腔 | 128 |

| 勘誤類型 | 筆數 |
| :--- | :---: |
| 標點缺漏 | 301 |
| 序號標籤殘留 | 16 |
| 音節調號分離 | 15 |
| 少音節 | 12 |
| 讀音欄混入合音說明 | 2 |
| 缺聲調數字 | 2 |
| 符號混用 | 1 |

## 二、勘誤條目清單

| 腔別 | 編號 | 詞目 | 教典原始標音 | 客源翠修正標音 | 問題類型 | 勘誤建議說明 |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- |
| 大 | gip-3095 | 排列 | `pai113 lied54 俗音2.bai113 lied54` | `pai113 lied54 俗音bai113 lied54` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 大 | gip-4234 | 應話 | `en 53 fa53 ` | `en53 fa53 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 大 | gip-4396 | 豬公 | `zhu33 gung 33 ` | `zhu33 gung33 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 大 | gip-4444 | 學會 | `hog54 fui 53 ` | `hog54 fui53 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 大 | gip-4742 | 證照 | `zhin 53 zheu53 ` | `zhin53 zheu53 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 大 | gip-5213 | 畀 | `bi113 合音bun33 gi113 為「分佢」之合音` | `bi113` | 讀音欄混入合音說明 | 教典原始音讀欄混入「合音bun33 gi113 為「分佢」之合音」等詞源說明文字，導致 Romaine auto 無法正確解析出單音節讀音 bǐ。 |
| 大 | gip-8060 | 講天缺 | `gong31 tien33 kied 21 ` | `gong31 tien33 kied21 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 大 | gip-10295 | 六月牛眼－－白咈（核） | `liug21 ngied54 ngiu113 ngien31－－pag54 fud54 ` | `liug21 ngied54 ngiu113 ngien31－－pag54 fud54 (fud54) ` | 少音節 | 歇後語「白核」與「白咈」同音（教典釋義明載），詞目括號內个諧音字「核」音讀漏標；補上摎「咈」共樣个音（核个教典讀音六腔都係 fud）。 |
| 大 | gip-10382 | 老虎也會啄目睡－－難免 | `lo53 fu31 rha33 voi53 dug21 mug21 shoi53 nan113 mien33 ` | `lo53 fu31 rha33 voi53 dug21 mug21 shoi53－－nan113 mien33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-10556 | 麻布做衫－－看現現 | `ma113 bu53 zo53 sam33 kon53 hien53 hien53 ` | `ma113 bu53 zo53 sam33－－kon53 hien53 hien53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-11514 | 人老三件歪，行路頭犁犁；打屁打出屎，屙尿淋溼鞋 | `ngin113 lo31 sam33 kien53 vai33 hang113 lu53 teu113 le113 le113 da31 pi53 da31 chud21 shi31 o33 ngiau53 lim113 shib21 he113 ` | `ngin113 lo31 sam33 kien53 vai33，hang113 lu53 teu113 le113 le113；da31 pi53 da31 chud21 shi31，o33 ngiau53 lim113 shib21 he113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-11553 | 牛眼核摒屎胐－－看各人个本等 | `ngiu113 ngien31 fud54 bin31 shi53 vud21 kon53 gog21 ngin113 gai33 bun31 den31 ` | `ngiu113 ngien31 fud54 bin31 shi53 vud21－－kon53 gog21 ngin113 gai33 bun31 den31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-12386 | 就近 | `ciu 53 kiun33 ` | `ciu53 kiun33 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 大 | gip-12523 | 三十暗晡个飯甑－－無閒 | `sam33 shib54 am53 bu33 gai33 pon53 zen53 mo113 han113 ` | `sam33 shib54 am53 bu33 gai33 pon53 zen53－－mo113 han113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-13324 | 水牛相打－－各打各 | `shui31 ngiu113 siong33 da31 gog21 da31 gog21 ` | `shui31 ngiu113 siong33 da31－－gog21 da31 gog21 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-14241 | 烏鴉無隔夜卵－－性急 | `vu33 a33 mo113 gag21 rha53 lon31 sin53 gib21 ` | `vu33 a33 mo113 gag21 rha53 lon31－－sin53 gib21 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15606 | 阿公毋做，做人个孫 | `a33 gung33 m113 zo53 zo53 ngin113 gai33 sun35 ` | `a33 gung33 m113 zo53，zo53 ngin113 gai33 sun35 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15613 | 矮牯看戲－－跈人笑 | `e31 gu31 kon53 hi53 ten113 ngin113 siau53 ` | `e31 gu31 kon53 hi53－－ten113 ngin113 siau53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15655 | 茶葉翻渣－－淡撇咧 | `ca113 rhab54 fan33 za33 tam33 ped21 le33 ` | `ca113 rhab54 fan33 za33－－tam33 ped21 le33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15682 | 草索䌈豆腐－－擐毋得 | `co31 sog21 tag21 teu53 fu53 kuan53 m113 ded21 ` | `co31 sog21 tag21 teu53 fu53－－kuan53 m113 ded21 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15683 | 醎草䌈豆腐－－擐毋得 | `ham113 co31 tag21 teu53 fu53 kuan53 m113 ded21 ` | `ham113 co31 tag21 teu53 fu53－－kuan53 m113 ded21 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15696 | 怙杖顛倒怙撐 | `gu53 chong31 dien33 do53 cang53 ` | `gu53 chong31 dien33 do53 gu53 cang53 ` | 少音節 | 詞目第二个「怙」音讀漏標（6 字只有 5 音節）；「怙杖」摎「怙撐」對舉，補上摎第一个「怙」共樣个 gu53（大埔「怙」教典讀音 gu53）。 |
| 大 | gip-15731 | 釘礱無㓾雞，三個人罅挨 | `den33 lung113 mo113 chi113 gie33 sam33 gai53 ngin113 la53 e33 ` | `den33 lung113 mo113 chi113 gie33，sam33 gai53 ngin113 la53 e33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15768 | 花缽種菜－－無緣 | `fa33 bad21 zhung53 coi53 mo113 rhen113 ` | `fa33 bad21 zhung53 coi53－－mo113 rhen113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15775 | 地豆剝殼──還有醫 | `ti53 teu53 bog21 kog21──han113 rhiu33 rhi33 ` | `ti53 teu53 bog21 kog21－－han113 rhiu33 rhi33 ` | 符號混用 | 歇後語分隔「──」（U+2500）緊貼聲調數字，管線無法切開音節，聲調數字毋會轉調符；改成其他歇後語通用个「－－」。 |
| 大 | gip-15783 | 火燒豬頭皮－－熟面 | `fo31 sheu33 zhu33 teu113 pi113 shug54 mien53 ` | `fo31 sheu33 zhu33 teu113 pi113－－shug54 mien53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15788 | 湖鰍搵泥沙－－緊搵緊大條 | `fu113 ciu33 vun53 ne113 sa33 gin31 vun53 gin31 tai53 tiau113 ` | `fu113 ciu33 vun53 ne113 sa33－－gin31 vun53 gin31 tai53 tiau113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15800 | 隔山打鑼－－聽毋著 | `gag21 san33 da31 lo113 ten33 m113 do31 ` | `gag21 san33 da31 lo113－－ten33 m113 do31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15804 | 敢拿獅頭，愛曉得弄 | `gam31 na33 sii33 teu113 oi53 hiau31 ded21 nung53 ` | `gam31 na33 sii33 teu113，oi53 hiau31 ded21 nung53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15834 | 狗吠火車－－枉然 | `gieu31 poi53 fo31 cha33 vong31 rhen113 ` | `gieu31 poi53 fo31 cha33－－vong31 rhen113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15851 | 官司好打，狗屎好食 | `guan33 sii33 ho31 da31 gieu31 shi31 ho31 shid54 ` | `guan33 sii33 ho31 da31，gieu31 shi31 ho31 shid54 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15854 | 棺樵肚伸手－－死愛錢 | `guan33 ciau113 du31 chun33 shiu31 si31 oi53 cien113 ` | `guan33 ciau113 du31 chun33 shiu31－－si31 oi53 cien113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15855 | 棺樵脣唸經－－吵死人 | `guan33 ciau113 shun113 ngiam53 gin33 cau113 si31 ngin113 ` | `guan33 ciau113 shun113 ngiam53 gin33－－cau113 si31 ngin113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15860 | 講一個影，生一個頸 | `gong31 rhid21 gai53 rhang31 sang33 rhid21 gai53 giang31 ` | `gong31 rhid21 gai53 rhang31，sang33 rhid21 gai53 giang31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15861 | 講著有好食，尾走都直 | `gong31 do31 rhiu33 ho31 shid54 mui33 zeu31 do33 chid54 ` | `gong31 do31 rhiu33 ho31 shid54，mui33 zeu31 do33 chid54 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15862 | 講斯一溜水，做事無半撇 | `gong31 sii33 rhid21 liu53 shui31 zo53 she53 mo113 ban53 pied54 ` | `gong31 sii33 rhid21 liu53 shui31，zo53 she53 mo113 ban53 pied54 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15912 | 學老覡公做齋－－丟丟滴滴 | `hog54 lo31 shang53 gung33 zo53 zai35 diu33 diu33 did21 did21 ` | `hog54 lo31 shang53 gung33 zo53 zai35－－diu33 diu33 did21 did21 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15931 | 一餐省一口，一年斯有一斗 | `rhid21 con33 sang31 rhid21 heu31 rhid21 ngien113 sii33 rhiu33 rhid21 deu31 ` | `rhid21 con33 sang31 rhid21 heu31，rhid21 ngien113 sii33 rhiu33 rhid21 deu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15932 | 一代姑、二代表，三代閒了了 | `rhid21 toi53 gu33 ngi53 toi53 biau31 sam33 toi53 han113 liau31 liau31 ` | `rhid21 toi53 gu33、ngi53 toi53 biau31，sam33 toi53 han113 liau31 liau31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15946 | 又驚又好，細人打紙炮 | `rhiu53 giang33 rhiu53 hau53 se53 ngin113 da31 zhi31 pau53 ` | `rhiu53 giang33 rhiu53 hau53，se53 ngin113 da31 zhi31 pau53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15947 | 用笊簍戽水－－無採工 | `rhung53 zau53 leu113 fu53 shui31 mo113 cai31 gung33 ` | `rhung53 zau53 leu113 fu53 shui31－－mo113 cai31 gung33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15970 | 缺嘴歕火－－漏風 | `kied21 zhoi53 pun113 fo31 leu53 fung33 ` | `kied21 zhoi53 pun113 fo31－－leu53 fung33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15982 | 吊菜開黃花－－反種 | `diau53 coi53 koi33 vong113 fa33 fan31 zhung31 ` | `diau53 coi53 koi33 vong113 fa33－－fan31 zhung31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-15990 | 開花竹－－短命 | `koi33 fa33 zhug21 don31 miang53 ` | `koi33 fa33 zhug21－－don31 miang53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16000 | 倈有毋當老公有，老公有毋當自家有 | `lai53 rhiu33 m113 dong53 lo31 gung33 rhiu33 lo31 gung33 rhiu33 m113 dong53 cii33 ga33 rhiu33 ` | `lai53 rhiu33 m113 dong53 lo31 gung33 rhiu33，lo31 gung33 rhiu33 m113 dong53 cii33 ga33 rhiu33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16001 | 倈打屁，消痰化氣；心臼打屁，屙膿滑痢 | `lai53 da31 pi53 siau33 tam113 fa53 ki53 sim33 kiu33 da31 pi53 o33 nung113 vad54 li53 ` | `lai53 da31 pi53，siau33 tam113 fa53 ki53；sim33 kiu33 da31 pi53，o33 nung113 vad54 li53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16032 | 六月老蟹－－無歌 | `liug21 ngied54 lo53 hai31 mo113 go33 ` | `liug21 ngied54 lo53 hai31－－mo113 go33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16033 | 六月个大菜－－假有心 | `liug21 ngied54 gai33 tai53 coi53 ga31 rhiu33 sim33 ` | `liug21 ngied54 gai33 tai53 coi53－－ga31 rhiu33 sim33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16038 | 老來學吹笛，學得來氣都絕 | `lo31 loi113 hog54 choi33 ted54 hog54 ded21 loi113 ki53 do33 cied54 ` | `lo31 loi113 hog54 choi33 ted54，hog54 ded21 loi113 ki53 do33 cied54 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16049 | 毋怕萬事難，斯驚怕麻煩 | `m113 pa53 van53 sii53 nan113 sii33 giang33 pa53 ma113 fan113 ` | `m113 pa53 van53 sii53 nan113，sii33 giang33 pa53 ma113 fan113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16050 | 毋聲斯毋聲，開聲打爛盎 | `m113 shang33 sii33 m113 shang33 koi33 shang33 da31 lan53 ang33 ` | `m113 shang33 sii33 m113 shang33，koi33 shang33 da31 lan53 ang33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16054 | 賣醢說醢香，賣瓜說瓜甜 | `mai53 gie113 shod21 gie113 hiong33 mai53 gua33 shod21 gua33 tiam113 ` | `mai53 gie113 shod21 gie113 hiong33，mai53 gua33 shod21 gua33 tiam113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16056 | 吂種豆先搭棚，吂降倈先安名 | `mang113 zhung53 teu53 sien33 dab21 pang113 mang113 giung53 lai53 sien33 on33 miang113 ` | `mang113 zhung53 teu53 sien33 dab21 pang113，mang113 giung53 lai53 sien33 on33 miang113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16059 | 貓躁飯甑－－縱成狗 | `ngiau53 cau53 pon53 zen53 ziung31 shin113 gieu31 ` | `ngiau53 cau53 pon53 zen53－－ziung31 shin113 gieu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16060 | 貓死吊樹頭，狗死放水流 | `ngiau53 si31 diau53 shu53 teu113 gieu31 si31 biong53 shui31 liu113 ` | `ngiau53 si31 diau53 shu53 teu113，gieu31 si31 biong53 shui31 liu113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16070 | 老蟹吊頸－－尋無頭䌈 | `lo53 hai31 diau53 giang31 cim113 mo113 teu113 tag21 ` | `lo53 hai31 diau53 giang31－－cim113 mo113 teu113 tag21 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16073 | 青瞑个看戲－－聽聲無見影 | `ciang33 miang33 gai33 kon53 hi53 ten33 shang33 mo113 gien53 rhang31 ` | `ciang33 miang33 gai33 kon53 hi53－－ten33 shang33 mo113 gien53 rhang31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16088 | 木匠擎枷－－自作自受 | `mug21 siong53 kia113 ga33 cii53 zog21 cii53 shiu53 ` | `mug21 siong53 kia113 ga33－－cii53 zog21 cii53 shiu53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16092 | 目珠花花，瓠看做菜瓜 | `mug21 zhu33 fa33 fa33 pu113 kon53 zo53 coi53 gua33 ` | `mug21 zhu33 fa33 fa33，pu113 kon53 zo53 coi53 gua33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16094 | 蚊腳－－無髀﹝比﹞ | `mun35 giog21－－mo113 bi31 ` | `mun35 giog21－－mo113 bi31 (bi31) ` | 少音節 | 詞目括號內个諧音字「比」音讀漏標；補上（比，大埔 bi31，認證 115 大初、教典攏係 bi31，摎「髀」同音）。 |
| 大 | gip-16099 | 草巴蛇歸畚箕，毋當一尾青竹絲 | `co31 ba33 sha113 gui33 bun53 gi33 m113 dong53 rhid21 mui33 ciang33 zhug21 si33 ` | `co31 ba33 sha113 gui33 bun53 gi33，m113 dong53 rhid21 mui33 ciang33 zhug21 si33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16101 | 南蛇鑽壁籬，毋死也脫層皮 | `nam113 sha113 zon33 biag21 li113 m113 si31 rha33 tod21 cen113 pi113 ` | `nam113 sha113 zon33 biag21 li113，m113 si31 rha33 tod21 cen113 pi113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16130 | 閻羅王嫁妹－－無人愛 | `rham113 lo113 vong113 ga53 moi53 mo113 ngin113 oi53 ` | `rham113 lo113 vong113 ga53 moi53－－mo113 ngin113 oi53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16139 | 日吂到，毋係天公毋報 | `ngid21 mang113 do53 m113 he53 tien33 gung33 m113 bo53 ` | `ngid21 mang113 do53，m113 he53 tien33 gung33 m113 bo53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16146 | 人愛人打落，火愛人點著 | `ngin113 oi53 ngin113 da31 log54 fo31 oi53 ngin113 diam31 chog54 ` | `ngin113 oi53 ngin113 da31 log54，fo31 oi53 ngin113 diam31 chog54 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16147 | 人怕老來窮，不怕寒露風 | `ngin113 pa53 lo31 loi113 kiung113 bud21 pa53 hon113 lu53 fung33 ` | `ngin113 pa53 lo31 loi113 kiung113，bud21 pa53 hon113 lu53 fung33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16157 | 牛吂桊鼻－－毋知厲害 | `ngiu113 mang113 kien53 pi53 m113 di33 li53 hoi53 ` | `ngiu113 mang113 kien53 pi53－－m113 di33 li53 hoi53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16182 | 棚頂項睡目－－高明 | `pang113 den31 hong33 shoi53 mug21 go33 min113 ` | `pang113 den31 hong33 shoi53 mug21－－go33 min113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16218 | 七月半个鴨－－毋知死 | `cid21 ngied54 ban53 gai33 ab21 m113 di33 si31 ` | `cid21 ngied54 ban53 gai33 ab21－－m113 di33 si31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16219 | 七後生，八後生，毋多知斯轉長山 | `cid21 heu53 sang33 bad21 heu53 sang33 m113 do33 di33 sii33 zhon31 chong113 san33 ` | `cid21 heu53 sang33，bad21 heu53 sang33，m113 do33 di33 sii33 zhon31 chong113 san33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16222 | 前世無修，倈準心臼 | `cien113 she53 mo113 siu33 lai53 zhun31 sim33 kiu33 ` | `cien113 she53 mo113 siu33，lai53 zhun31 sim33 kiu33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16240 | 三個鼻公笐－－閒管 | `sam33 gai53 pi53 gung33 gung113 han113 guan31 ` | `sam33 gai53 pi53 gung33 gung113－－han113 guan31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16241 | 三擇四擇，擇個爛瓠勺 | `sam33 tog54 si53 tog54 tog54 gai53 lan53 pu113 shog54 ` | `sam33 tog54 si53 tog54，tog54 gai53 lan53 pu113 shog54 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16242 | 三人同一心，濫泥變成金 | `sam33 ngin113 tung113 rhid21 sim33 lam53 ne113 bien53 shin113 gim33 ` | `sam33 ngin113 tung113 rhid21 sim33，lam53 ne113 bien53 shin113 gim33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16243 | 三年無洗身－－慢（㿸）恁多 | `sam33 ngien113 mo113 se31 shin33 man53 man53 an31 do33 ` | `sam33 ngien113 mo113 se31 shin33－－man53 man53 an31 do33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16244 | 三十暗晡打鑼鼓－－毋知匱人苦 | `sam33 shib54 am53 bu33 da31 lo113 gu31 m113 di33 kuai113 ngin113 ku31 ` | `sam33 shib54 am53 bu33 da31 lo113 gu31－－m113 di33 kuai113 ngin113 ku31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16245 | 三張紙畫一粒人頭－－面子拗蠻大 | `sam33 zhong33 zhi31 fa53 rhid21 liab54 ngin113 teu113 mien53 zii31 au33 man113 tai53 ` | `sam33 zhong33 zhi31 fa53 rhid21 liab54 ngin113 teu113－－mien53 zii31 au33 man113 tai53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16252 | 山中無老虎，猴哥升大王 | `san33 zhung33 mo113 lo53 fu31 heu113 go33 shin33 tai53 vong113 ` | `san33 zhung33 mo113 lo53 fu31，heu113 go33 shin33 tai53 vong113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16287 | 十二月个大菜－－傷心 | `shib54 ngi53 ngied54 gai33 tai53 coi53 shong33 sim33 ` | `shib54 ngi53 ngied54 gai33 tai53 coi53－－shong33 sim33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16288 | 十步留一步，免得師打師傅 | `shib54 pu53 liu113 rhid21 pu53 mien33 ded21 sii35 da31 sii33 fu53 ` | `shib54 pu53 liu113 rhid21 pu53，mien33 ded21 sii35 da31 sii33 fu53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16295 | 食生芋－－扡胲 | `shid54 sang33 vu53 rha31 goi33 ` | `shid54 sang33 vu53－－rha31 goi33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16296 | 食紅柿傍酒－－尋死 | `shid54 fung113 cii53 bong31 ziu31 cim113 si31 ` | `shid54 fung113 cii53 bong31 ziu31－－cim113 si31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16323 | 手疾好過家，腳疾好繡花 | `shiu31 cid54 ho31 go53 ga33 giog21 cid54 ho31 siu53 fa33 ` | `shiu31 cid54 ho31 go53 ga33，giog21 cid54 ho31 siu53 fa33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16324 | 樹頭生得在，毋驚樹尾做風搓 | `shu53 teu113 sang33 ded21 cai53 m113 giang33 shu53 mui33 zo53 fung33 cai33 ` | `shu53 teu113 sang33 ded21 cai53，m113 giang33 shu53 mui33 zo53 fung33 cai33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16341 | 大鑊吂滾，細鑊拋拋滾 | `tai53 vog54 mang113 gun31 se53 vog54 pau33 pau33 gun31 ` | `tai53 vog54 mang113 gun31，se53 vog54 pau33 pau33 gun31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16348 | 田螺取嘴飽，毋知屎胐生溜苔 | `tien113 lo113 ci31 zhoi53 bau31 m113 di33 shi53 vud21 sang33 liu33 toi113 ` | `tien113 lo113 ci31 zhoi53 bau31，m113 di33 shi53 vud21 sang33 liu33 toi113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16369 | 圍牆背綻个竹筍－－外甥 | `vui113 ciong113 boi53 can53 gai33 zhug21 sun31 nguai53 sen33 ` | `vui113 ciong113 boi53 can53 gai33 zhug21 sun31－－nguai53 sen33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16372 | 禾田肚个稗－－雜種 | `vo113 tien113 du31 gai33 pe53 cab54 zhung31 ` | `vo113 tien113 du31 gai33 pe53－－cab54 zhung31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16373 | 禾鷝學阿鵲屙屎－－胗肝都會洩出來 | `vo113 bid21 hog54 a33 siag21 o33 shi31 kin33 gon33 do33 voi53 sied54 chud21 loi113 ` | `vo113 bid21 hog54 a33 siag21 o33 shi31－－kin33 gon33 do33 voi53 sied54 chud21 loi113 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16414 | 左目掣財，右目掣食 | `zo31 mug21 ched21 cai113 rhiu53 mug21 ched21 shid54 ` | `zo31 mug21 ched21 cai113，rhiu53 mug21 ched21 shid54 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 大 | gip-16728 | 呵呵呷呷 | `特ho113 ho113 gab54 gab 54 ` | `特ho113 ho113 gab54 gab54 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 大 | gip-17461 | 寬寬 | `kuan33 kuan33 小稱變調讀kuan33 kuan 35` | `kuan33 kuan33 小稱變調讀kuan33 kuan35` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 大 | gip-17869 | 搣衰人 | `soi33 ngin113 ` | `med21 soi33 ngin113 ` | 少音節 | 音讀漏標「搣」（3 字只有 2 音節）；補上大埔「搣」个官方讀音 med21（認證 115 大中、教典）。 |
| 南 | gip-1199 | 平分 | `piang11 fun24 又讀2.piang11 bun24` | `piang11 fun24 又讀piang11 bun24` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 南 | gip-2733 | 哪有 | `nai55 iu24 俗音1.nai53 iu24` | `nai55 iu24 俗音nai53 iu24` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 南 | gip-3154 | 排列 | `pai11 lied5 俗音2.bai11 lied5` | `pai11 lied5 俗音bai11 lied5` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 南 | gip-3496 | 結花 | `giad2 fa24 又讀2.gied2 fa24 又讀2.gad2 fa24` | `giad2 fa24 又讀gied2 fa24 又讀gad2 fa24` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 南 | gip-4044 | 大頭确 | `特tai55 teu11 kog5 又俗音1.tai55 teu11 gog5` | `特tai55 teu11 kog5 又俗音tai55 teu11 gog5` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 南 | gip-6891 | 番豆掊殼－－還有醫 | `fan24 teu55 boi24 hog2 van11 iu24 i24 ` | `fan24 teu55 boi24 hog2－－van11 iu24 i24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-9306 | 有錢親阿哥，無錢死孤盲 | `iu24 qien11 qin24 a24 go24 mo11 qien11 xi31 go24 mo24 ` | `iu24 qien11 qin24 a24 go24，mo11 qien11 xi31 go24 mo24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-10437 | 六月牛眼－－白咈（核） | `liug2 ngiad5 ngiu11 ngian31－－pag5 fud5 ` | `liug2 ngiad5 ngiu11 ngian31－－pag5 fud5 (fud5) ` | 少音節 | 歇後語「白核」與「白咈」同音（教典釋義明載），詞目括號內个諧音字「核」音讀漏標；補上摎「咈」共樣个音（核个教典讀音六腔都係 fud）。 |
| 南 | gip-10525 | 老虎也會啄目睡－－難免 | `lo55 fu31 ia55 voi55 dug2 mug2 soi55 nan11 mien24 ` | `lo55 fu31 ia55 voi55 dug2 mug2 soi55－－nan11 mien24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-10702 | 麻布做衫－－看現現 | `ma11 bu55 zo55 sam24 kon55 hian55 hian55 ` | `ma11 bu55 zo55 sam24－－kon55 hian55 hian55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-11624 | 人平不語，水平不流 | `ngin11 pin11 bud2 ngi24 sui31 pin11 bud2 liu11 ` | `ngin11 pin11 bud2 ngi24，sui31 pin11 bud2 liu11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-11641 | 人老三件歪，行路頭犁犁；打屁打出屎，屙尿淋溼鞋 | `ngin11 lo31 sam24 kian55 vai24 hang11 lu55 teu11 lai11 lai11 da31 pi55 da31 cud2 sii31 o24 ngiau55 lim11 siib2 hai11 ` | `ngin11 lo31 sam24 kian55 vai24，hang11 lu55 teu11 lai11 lai11；da31 pi55 da31 cud2 sii31，o24 ngiau55 lim11 siib2 hai11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-11684 | 牛眼核摒屎胐－－看各人个本等 | `ngiu11 ngian31 fud5 bin31 sii55 fud2 kon55 gog2 ngin11 ge55 bun31 den31 ` | `ngiu11 ngian31 fud5 bin31 sii55 fud2－－kon55 gog2 ngin11 ge55 bun31 den31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-11940 | 棚頂高睡目－－高明 | `pang11 dang31 go24 soi55 mug2 go24 min11 ` | `pang11 dang31 go24 soi55 mug2－－go24 min11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-12666 | 三十暗晡个飯甑－－無閒 | `sam24 siib5 am55 bu24 ge55 fan55 zen55 mo11 han11 ` | `sam24 siib5 am55 bu24 ge55 fan55 zen55－－mo11 han11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-13518 | 水牛相打－－各打各 | `sui31 ngiu11 xiong24 da31 gog2 da31 gog2 ` | `sui31 ngiu11 xiong24 da31－－gog2 da31 gog2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-14436 | 烏鴉無隔夜卵－－性急 | `vu24 a24 mo11 gag2 ia55 lon31 xin55 gib2 ` | `vu24 a24 mo11 gag2 ia55 lon31－－xin55 gib2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-15831 | 伯公生鬚──老神 | `bag2 gung24 sang24 xi24 lo31 siin11 ` | `bag2 gung24 sang24 xi24－－lo31 siin11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-15885 | 茶葉翻渣－－淡核吔 | `ca11 iab5 fan24 za24 tam24 hed2 e24 ` | `ca11 iab5 fan24 za24－－tam24 hed2 e24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-15907 | 大新莊个番薯──自家說 | `tai55 xin24 zong24 ge55 fan24 su11 qid2 ga24 sod2 ` | `tai55 xin24 zong24 ge55 fan24 su11－－qid2 ga24 sod2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16042 | 東片出天弓會晴，西片出天弓會落雨 | `dung24 pien31 cud2 tien24 giung24 voi55 qiang11 xi24 pien31 cud2 tien24 giung24 voi55 log5 i31 ` | `dung24 pien31 cud2 tien24 giung24 voi55 qiang11，xi24 pien31 cud2 tien24 giung24 voi55 log5 i31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16080 | 狐狸莫話貓，話吔貓來牙牙叫 | `fu11 li11 mog5 va55 meu55 va55 e11 meu55 loi11 nga11 nga11 gieu55 ` | `fu11 li11 mog5 va55 meu55，va55 e11 meu55 loi11 nga11 nga11 gieu55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16083 | 湖鰍仔搵沙──緊搵緊大條 | `fu11 qiu24 e31 vun55 sa24 gin31 vun55 gin31 tai55 tiau11 ` | `fu11 qiu24 e31 vun55 sa24－－gin31 vun55 gin31 tai55 tiau11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16176 | 過時个月曆仔──無效吔 | `go55 sii11 ge55 ngiad5 lag5 e31 mo11 hau31 e11 ` | `go55 sii11 ge55 ngiad5 lag5 e31－－mo11 hau31 e11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16179 | 棺材項打紙炮仔──嚇死人 | `gon24 coi11 hong55 da31 zii31 pau55 e31 hag2 xi31 ngin11 ` | `gon24 coi11 hong55 da31 zii31 pau55 e31－－hag2 xi31 ngin11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16200 | 客來掃地，賊走閂門 | `kied2 loi11 so55 ti55 ced5 zeu31 con24 mun11 ` | `kied2 loi11 so55 ti55，ced5 zeu31 con24 mun11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16205 | 還生食四兩，當過死後祭豬羊 | `van11 sang24 siid5 xi55 liong24 dong55 go55 xi31 heu55 ji55 zu24 iong11 又讀han11 sang24 siid5 xi55 liong24 dong55 go55 xi31 heu55 ji55 zu24 iong11` | `van11 sang24 siid5 xi55 liong24，dong55 go55 xi31 heu55 ji55 zu24 iong11 又讀han11 sang24 siid5 xi55 liong24，dong55 go55 xi31 heu55 ji55 zu24 iong11` | 標點缺漏 | 詞目有「，」，本調、又讀兩組音讀卻都無對應逗號；依前 5 字、後 6 字補上（自動補丁產生器淨處理單一讀音，這筆有又讀，故手動補）。 |
| 南 | gip-16223 | 夜路行多吔，總會堵著鬼 | `ia55 lu55 hang11 do24 e11 zung31 voi55 du11 do31 gui31  ` | `ia55 lu55 hang11 do24 e11，zung31 voi55 du11 do31 gui31  ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16240 | 河壩跑馬－－壞蹄吔 | `ho11 ba55 pau24 ma24 fai55 tai11 le24 ` | `ho11 ba55 pau24 ma24－－fai55 tai11 le24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16267 | 一代親、二代表，三代閒了了 | `id2 toi55 qin24 ngi55 toi55 beu31 sam24 toi55 han11 liau31 liau31 ` | `id2 toi55 qin24、ngi55 toi55 beu31，sam24 toi55 han11 liau31 liau31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16329 | 冷湯冷飯好食，冷言冷語難聽 | `lang24 tong24 lang24 fan55 ho31 siid5 lang24 ngian11 lang24 ngi24 nan11 tang24 ` | `lang24 tong24 lang24 fan55 ho31 siid5，lang24 ngian11 lang24 ngi24 nan11 tang24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16354 | 老鼠仔舐貓鼻公──毋知死 | `no55 cu31 e31 se24 meu55 pi55 gung24 m11 di24 xi31 ` | `no55 cu31 e31 se24 meu55 pi55 gung24－－m11 di24 xi31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16399 | 無食肚飢，食飽懶尸 | `mo11 siid5 du31 gi24 siid5 bau31 lan24 sii24 ` | `mo11 siid5 du31 gi24，siid5 bau31 lan24 sii24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16400 | 毋曾六十六，毋好笑人大腳目 | `m11 qien11 liug2 siib5 liug2 m11 ho31 seu55 ngin11 tai55 giog2 mug2 ` | `m11 qien11 liug2 siib5 liug2，m11 ho31 seu55 ngin11 tai55 giog2 mug2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16416 | 目瞎仔看戲，聽聲不見影 | `mug2 had2 e31 kon55 hi55 tang24 sang24 bud2 gian55 iang31 ` | `mug2 had2 e31 kon55 hi55，tang24 sang24 bud2 gian55 iang31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16491 | 人靚毋當命靚，跛腳仔嫁先生 | `ngin11 jiang24 m11 dong55 miang55 jiang24 bai24 giog2 e31 ga55 xin24 sang24 ` | `ngin11 jiang24 m11 dong55 miang55 jiang24，bai24 giog2 e31 ga55 xin24 sang24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16492 | 人毋曾到，聲先到 | `ngin11 m11 qien11 do55 sang24 xien24 do55 ` | `ngin11 m11 qien11 do55，sang24 xien24 do55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16518 | 棚頂項睡目──高明 | `pang11 dang31 hong55 soi55 mug2 go24 min11 ` | `pang11 dang31 hong55 soi55 mug2－－go24 min11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16542 | 七坐、八爬、九生牙，十月蹀蹀 | `qid2 co24 bad2 pa11 giu31 sang24 nga11 siib5 ngiad5 dia11 dia55 ` | `qid2 co24、bad2 pa11、giu31 sang24 nga11，siib5 ngiad5 dia11 dia55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16593 | 三隻鼻公空－－閒管 | `sam24 zag2 pi55 gung24 kang24 han11 gon31 ` | `sam24 zag2 pi55 gung24 kang24－－han11 gon31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16620 | 小人報仇三日，君子報仇三年 | `seu31 ngin11 bo55 su11 sam24 ngid2 giun24 zii31 bo55 su11 sam24 ngian11 ` | `seu31 ngin11 bo55 su11 sam24 ngid2，giun24 zii31 bo55 su11 sam24 ngian11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16679 | 田螺取肚飽，毋知屎胐生溜苔 | `tien11 lo11 qi31 du31 bau31 m11 di24 sii55 fud2 sang24 liu24 toi11 ` | `tien11 lo11 qi31 du31 bau31，m11 di24 sii55 fud2 sang24 liu24 toi11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16742 | 朝朝三片薑，餓死賣藥郎 | `zeu24 zeu24 sam24 pien31 giong24 ngo55 xi31 mai55 iog5 long11 ` | `zeu24 zeu24 sam24 pien31 giong24，ngo55 xi31 mai55 iog5 long11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-16762 | 做無一調羹，愛食一碗公－－恁好空 | `zo55 mo11 id2 tiau11 gang24 oi55 siid5 id2 von31 gung24 an31 ho31 kang24 ` | `zo55 mo11 id2 tiau11 gang24，oi55 siid5 id2 von31 gung24－－an31 ho31 kang24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 南 | gip-17962 | 瓦析仔 | `nga31 sag2 ` | `nga31 sag2 e31 ` | 少音節 | 詞目尾「仔」音讀漏標（3 字只有 2 音節）；補上「仔」小稱 e31（教典四縣同詞目音讀 nga31 sag2 e31）。 |
| 平 | gip-302 | 垃圾 | `特la53 sab2 又俗音3.leb2 seb2` | `特la53 sab2 又俗音leb2 seb2` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 平 | gip-607 | 十字路口 | `shib5 sii24 lu24 ` | `shib5 sii24 lu24 kieu53 ` | 少音節 | 詞目尾「口」音讀漏標（4 字只有 3 音節）；補上饒平（新竹）「口」个音 kieu53（認證 115 平中「路口」lu24 kieu53）。 |
| 平 | gip-763 | 分數 | `fun11 su53 又讀1.fun11 sii53` | `fun11 su53 又讀fun11 sii53` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 平 | gip-2309 | 伯公 | `bag2 gung11 俗音1.bag2 gung55` | `bag2 gung11 俗音bag2 gung55` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 平 | gip-3192 | 排列 | `pe55 lied5 俗音2.be55 lied5` | `pe55 lied5 俗音be55 lied5` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 平 | gip-3404 | 幾下 | `gi53 ha24 合音1.gia24` | `gi53 ha24 合音gia24` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 平 | gip-4508 | 學員 | `hog5 vien 55 ` | `hog5 vien55 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 平 | gip-6867 | 棟梁 | `dung53 liong 55 ` | `dung53 liong55 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 平 | gip-10564 | 六月牛眼－－白咈（核） | `liug2 ngied5 ngiu55 ngan53－－pag5 fud5 ` | `liug2 ngied5 ngiu55 ngan53－－pag5 fud5 (fud5) ` | 少音節 | 歇後語「白核」與「白咈」同音（教典釋義明載），詞目括號內个諧音字「核」音讀漏標；補上摎「咈」共樣个音（核个教典讀音六腔都係 fud）。 |
| 平 | gip-10654 | 老虎也會啄目睡－－難免 | `lo53 fu53 rhia24 voi24 dug2 mug2 fe24 nan55 mien11 ` | `lo53 fu53 rhia24 voi24 dug2 mug2 fe24－－nan55 mien11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-11835 | 人老三件歪，行路頭犁犁；打屁打出屎，屙尿淋溼鞋 | `ngin55 lo53 sam11 kien24 vai11 hang55 lu24 teu55 le55 le55 da53 pi53 da53 chud2 shi53 o11 ngiau24 lim55 shib2 he55 ` | `ngin55 lo53 sam11 kien24 vai11，hang55 lu24 teu55 le55 le55；da53 pi53 da53 chud2 shi53，o11 ngiau24 lim55 shib2 he55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-12891 | 三十暗晡个飯甑－－無閒 | `sam11 shib5 am53 bu11 gai53 pon24 zen53 mo55 han55 ` | `sam11 shib5 am53 bu11 gai53 pon24 zen53－－mo55 han55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-13748 | 水牛相打－－各打各 | `fi53 ngiu55 siong11 da53 gog2 da53 gog2 ` | `fi53 ngiu55 siong11 da53－－gog2 da53 gog2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-14707 | 烏鴉無隔夜卵－－性急 | `vu11 a11 mo55 gag2 rhia24 lon53 sin53 gib2 ` | `vu11 a11 mo55 gag2 rhia24 lon53－－sin53 gib2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16113 | 阿嬤嫁孫女－－無主無意 | `a11 ma24 ga53 sun11 ng53 mo55 zhu53 mo55 rhi53 ` | `a11 ma24 ga53 sun11 ng53－－mo55 zhu53 mo55 rhi53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16115 | 鴨嫲多，懶生卵；心婦多，懶洗碗 | `ab2 ma55 do11 nan11 sang11 lon53 sim11 pe11 do11 nan11 se53 van53 ` | `ab2 ma55 do11，nan11 sang11 lon53；sim11 pe11 do11，nan11 se53 van53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16119 | 矮牯仔䀴戲－－跈人笑 | `e53 gu53 er53 ngiang53 hi53 ten55 ngin55 siau53 ` | `e53 gu53 er53 ngiang53 hi53－－ten55 ngin55 siau53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16165 | 出門䀴天色，入門䀴面色 | `chud2 mun55 ngiang53 tien11 sed2 ngib5 mun55 ngiang53 mien53 sed2 ` | `chud2 mun55 ngiang53 tien11 sed2，ngib5 mun55 ngiang53 mien53 sed2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16206 | 地豆掊殼－－還有醫 | `ti24 teu24 boi11 kog2 han55 rhiu11 rhi11 ` | `ti24 teu24 boi11 kog2－－han55 rhiu11 rhi11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16256 | 戲棚崠个皇帝－－威風毋久 | `hi53 pang55 dung53 gai53 fong55 di53 vui11 fung11 m55 giu53 ` | `hi53 pang55 dung53 gai53 fong55 di53－－vui11 fung11 m55 giu53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16265 | 溪壩跑馬－－壞蹄 | `kie11 ba53 pau11 ma11 fai24 te55 ` | `kie11 ba53 pau11 ma11－－fai24 te55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16297 | 茄開黃花－－反種 | `kio55 koi11 vong55 fa11 fan53 zhung53 ` | `kio55 koi11 vong55 fa11－－fan53 zhung53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16327 | 䀴戲愛知戲文大意，做人愛識人情義理 | `ngiang53 hi53 oi53 di11 hi53 vun55 tai24 rhi53 zo53 ngin55 oi53 shid2 ngin55 cin55 ngi24 li11 ` | `ngiang53 hi53 oi53 di11 hi53 vun55 tai24 rhi53，zo53 ngin55 oi53 shid2 ngin55 cin55 ngi24 li11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16330 | 倈仔打屁，消痰化氣；心婦打屁，屙膿滑痢 | `lai53 er53 da53 pi53 siau11 tam55 fa53 hi53 sim11 pe11 da53 pi53 o11 nung55 vad5 li24 ` | `lai53 er53 da53 pi53，siau11 tam55 fa53 hi53；sim11 pe11 da53 pi53，o11 nung55 vad5 li24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16342 | 兩公婆懸頸－－死對頭 | `liong53 gung11 po55 vien53 giang53 si53 dui53 teu55 ` | `liong53 gung11 po55 vien53 giang53－－si53 dui53 teu55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16345 | 老咧學吹笛，學咧會來鬚就白 | `lo53 le53 hog5 che11 ted5 hog5 le53 voi24 loi55 si11 ciu24 pag5 ` | `lo53 le53 hog5 che11 ted5，hog5 le53 voi24 loi55 si11 ciu24 pag5 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16350 | 麻布做衫－－䀴現現 | `ma55 bu53 zo53 sam11 ngiang53 hien24 hien24 ` | `ma55 bu53 zo53 sam11－－ngiang53 hien24 hien24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16352 | 吂種瓜豆先搭棚，吂降倈子先安名 | `mang11 zhung53 gua11 teu24 sien11 dab2 pang55 mang11 giung53 lai53 zii53 sien11 on11 miang55 ` | `mang11 zhung53 gua11 teu24 sien11 dab2 pang55，mang11 giung53 lai53 zii53 sien11 on11 miang55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16356 | 貓死懸樹頭，狗死放水漂 | `ngiau53 si53 vien53 shu24 teu55 gieu53 si53 biong53 fi53 piau11 ` | `ngiau53 si53 vien53 shu24 teu55，gieu53 si53 biong53 fi53 piau11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16363 | 老蟹懸頸－－尋無頭䌈 | `lo53 he53 vien53 giang53 cim55 mo55 teu55 tag2 ` | `lo53 he53 vien53 giang53－－cim55 mo55 teu55 tag2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16364 | 青瞑仔䀴戲－－聽聲無見影 | `ciang11 miang11 er53 ngiang53 hi53 ten11 shang11 mo55 gien53 rhiang53 ` | `ciang11 miang11 er53 ngiang53 hi53－－ten11 shang11 mo55 gien53 rhiang53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16367 | 目珠花花，瓠仔䀴做菜瓜 | `mug2 zhu11 fa11 fa11 pu55 er53 ngiang53 zo53 coi53 gua11 ` | `mug2 zhu11 fa11 fa11，pu55 er53 ngiang53 zo53 coi53 gua11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16373 | 泥伯公過溪－－自身難保 | `ni55 bag2 gung11 go53 kie11 cii24 shin11 nan55 bo53 ` | `ni55 bag2 gung11 go53 kie11－－cii24 shin11 nan55 bo53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16374 | 泥菩薩過溪－－自身難保 | `ni55 pu55 sad2 go53 kie11 cii24 shin11 nan55 bo53 ` | `ni55 pu55 sad2 go53 kie11－－cii24 shin11 nan55 bo53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16377 | 南蛇鑽壁籬，毋死乜脫層皮 | `nam55 sha55 zon53 biag2 li55 m55 si53 me11 tod2 cen55 pi55 ` | `nam55 sha55 zon53 biag2 li55，m55 si53 me11 tod2 cen55 pi55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16396 | 閻羅王嫁妹仔－－鬼愛 | `rhiam24 lo55 vong55 ga53 moi11 er53 gui53 oi53 ` | `rhiam24 lo55 vong55 ga53 moi11 er53－－gui53 oi53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16400 | 日子吂到，毋係天公毋報 | `ngid2 zii53 mang11 do53 m55 he24 tien11 gung11 m55 bo53 ` | `ngid2 zii53 mang11 do53，m55 he24 tien11 gung11 m55 bo53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16409 | 人求𠊎，三春風；𠊎求人，六月雪 | `ngin55 kiu55 ngai55 sam11 chun11 fung11 ngai55 kiu55 ngin55 liug2 ngied5 sied2 ` | `ngin55 kiu55 ngai55，sam11 chun11 fung11；ngai55 kiu55 ngin55，liug2 ngied5 sied2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16415 | 牛眼核摒屎窟－－䀴各人个本等 | `ngiu55 ngan53 fud5 bin53 shi55 vud2 ngiang53 gog2 ngin55 gai53 bun53 den53 ` | `ngiu55 ngan53 fud5 bin53 shi55 vud2－－ngiang53 gog2 ngin55 gai53 bun53 den53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16422 | 棚頂高睡－－高明 | `pang55 den53 go11 fe24 go11 min55 ` | `pang55 den53 go11 fe24－－go11 min55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16435 | 七後生，八後生，毋多知轉長山 | `cid2 heu24 sang11 bad2 heu24 sang11 m55 do11 di11 zhan53 cong55 san11 ` | `cid2 heu24 sang11，bad2 heu24 sang11，m55 do11 di11 zhan53 cong55 san11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16436 | 前世無修，倈仔準心婦 | `cien55 she53 mo55 siu11 lai53 er53 zhun53 sim11 pe11 ` | `cien55 she53 mo55 siu11，lai53 er53 zhun53 sim11 pe11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16444 | 三年無洗浴－－慢盡多 | `sam11 ngien55 mo55 se53 rhiug5 man24 cin24 do11 ` | `sam11 ngien55 mo55 se53 rhiug5－－man24 cin24 do11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16457 | 細心婦吂來，毋知大心婦好惜 | `se53 sim11 pe11 mang11 loi55 m55 di11 tai24 sim11 pe11 ho53 siag2 ` | `se53 sim11 pe11 mang11 loi55，m55 di11 tai24 sim11 pe11 ho53 siag2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16479 | 水鬼升城隍，心婦管家娘 | `fi53 gui53 shin11 shang55 fong55 sim11 pe11 guan53 ga11 ngiong55 ` | `fi53 gui53 shin11 shang55 fong55，sim11 pe11 guan53 ga11 ngiong55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16497 | 禾黃雨落，飯熟火著－－忒慢咧 | `vo55 vong55 vu53 log5 pon24 shug5 fo53 chog5 ted2 man24 le53 ` | `vo55 vong55 vu53 log5，pon24 shug5 fo53 chog5－－ted2 man24 le53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16499 | 會算毋會除，糶米換番薯 | `voi24 son53 m55 voi24 chu55 tiau53 mi53 van24 fan11 shu55 ` | `voi24 son53 m55 voi24 chu55，tiau53 mi53 van24 fan11 shu55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16502 | 黃蜂腰，鯽魚嘴，十人䀴著九人愛 | `vong55 pung11 rhiau11 zid2 ng55 zhe53 shib5 ngin55 ngiang53 do53 giu53 ngin55 oi53 ` | `vong55 pung11 rhiau11，zid2 ng55 zhe53，shib5 ngin55 ngiang53 do53 giu53 ngin55 oi53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16508 | 心婦唩家娘，屙膿滑痢 | `sim11 pe11 vo53 ga11 ngiong55 o11 nung55 vad5 li24 ` | `sim11 pe11 vo53 ga11 ngiong55，o11 nung55 vad5 li24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16515 | 朝朝早跆四垤薑，毋用街項尋藥方 | `zhau11 zhau11 zo53 tai55 si55 de11 giong11 m55 rhiung24 gie11 hong24 cim55 rhiog5 fong11 ` | `zhau11 zhau11 zo53 tai55 si55 de11 giong11，m55 rhiung24 gie11 hong24 cim55 rhiog5 fong11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16522 | 早跆三朝當一工，早跆三年當一冬 | `zo53 tai55 sam11 zhau11 dong53 rhid2 gung11 zo53 tai55 sam11 ngien55 dong53 rhid2 dung11 ` | `zo53 tai55 sam11 zhau11 dong53 rhid2 gung11，zo53 tai55 sam11 ngien55 dong53 rhid2 dung11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16524 | 捉貓子，䀴貓嫲 | `zug2 ngiau53 zii53 ngiang53 ngiau53 ma55 ` | `zug2 ngiau53 zii53，ngiang53 ngiau53 ma55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-16528 | 豬八戒嫁老妹－－毋使䀴 | `zhu11 bad2 gai53 ga53 lo53 moi53 m55 sii53 ngiang53 ` | `zhu11 bad2 gai53 ga53 lo53 moi53－－m55 sii53 ngiang53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 平 | gip-17100 | 講同 | `gong 53 tung55 ` | `gong53 tung55 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 平 | gip-17656 | 哽胲哽胲 | `gang 53 goi11 gang53 goi11 ` | `gang53 goi11 gang53 goi11 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 平 | gip-18429 | 信的的 | `特sin 53 dag5 dag5` | `特sin53 dag5 dag5` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 四 | gip-196 | 下手 | `ha55 su31 又讀2.ha24 su31` | `ha55 su31 又讀ha24 su31` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 四 | gip-2299 | 大量 | `tai55 liong55 又讀2.tai55 liong11` | `tai55 liong55 又讀tai55 liong11` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 四 | gip-3261 | 排列 | `pai11 lied5 俗音2.bai11 lied5` | `pai11 lied5 俗音bai11 lied5` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 四 | gip-5278 | 畀 | `bi53 合音bun24 gi11 為「分佢」之合音，53為新調值。` | `bi53` | 讀音欄混入合音說明 | 教典原始音讀欄混入「合音bun24 gi11 為「分佢」之合音，53為新調值。」等詞源說明文字，導致 Romaine auto 無法正確解析出單音節讀音 bì。 |
| 四 | gip-6992 | 番豆掊殼－－還有醫 | `fan24 teu55 boi24 hog2 han11 iu24 i55 ` | `fan24 teu55 boi24 hog2－－han11 iu24 i55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 四 | gip-10627 | 溜上溜下 | `liu55 song24 liu55 ha24 又讀2.liu24 song24 liu24 ha24` | `liu55 song24 liu55 ha24 又讀liu24 song24 liu24 ha24` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 四 | gip-10633 | 六月牛眼－－白咈（核） | `liug2 ngied5 ngiu11 ngien31－－pag5 fud5 ` | `liug2 ngied5 ngiu11 ngien31－－pag5 fud5 (fud5) ` | 少音節 | 歇後語「白核」與「白咈」同音（教典釋義明載），詞目括號內个諧音字「核」音讀漏標；補上摎「咈」共樣个音（核个教典讀音六腔都係 fud）。 |
| 四 | gip-10727 | 老虎也會啄目睡－－難免 | `lo55 fu31 ia55 voi55 dug2 mug2 soi55 nan11 mien24 ` | `lo55 fu31 ia55 voi55 dug2 mug2 soi55－－nan11 mien24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 四 | gip-10913 | 麻布做衫－－看現現 | `ma11 bu55 zo55 sam24 kon55 hien55 hien55 ` | `ma11 bu55 zo55 sam24－－kon55 hien55 hien55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 四 | gip-11910 | 人老三件歪，行路頭犁犁；打屁打出屎，屙尿淋溼鞋 | `ngin11 lo31 sam24 kien55 vai24 hang11 lu55 teu11 lai11 lai11 da31 pi55 da31 cud2 sii31 o24 ngiau55 lim11 siib2 hai11 ` | `ngin11 lo31 sam24 kien55 vai24，hang11 lu55 teu11 lai11 lai11；da31 pi55 da31 cud2 sii31，o24 ngiau55 lim11 siib2 hai11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 四 | gip-11954 | 牛眼核摒屎胐－－看各人个本等 | `ngiu11 ngien31 fud5 bin31 sii55 vud2 kon55 gog2 ngin11 ge55 bun31 den31 ` | `ngiu11 ngien31 fud5 bin31 sii55 vud2－－kon55 gog2 ngin11 ge55 bun31 den31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 四 | gip-12226 | 棚頂高睡目－－高明 | `pang11 dang31 go24 soi55 mug2 go24 min11 ` | `pang11 dang31 go24 soi55 mug2－－go24 min11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 四 | gip-12961 | 三十暗晡个飯甑－－無閒 | `sam24 siib5 am55 bu24 ge55 fan55 zen55 mo11 han11 ` | `sam24 siib5 am55 bu24 ge55 fan55 zen55－－mo11 han11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 四 | gip-13818 | 水牛相打－－各打各 | `sui31 ngiu11 xiong24 da31 gog2 da31 gog2 ` | `sui31 ngiu11 xiong24 da31－－gog2 da31 gog2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 四 | gip-14774 | 烏鴉無隔夜卵－－性急 | `vu24 a24 mo11 gag2 ia55 lon31 xin55 gib2 ` | `vu24 a24 mo11 gag2 ia55 lon31－－xin55 gib2 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 四 | gip-16515 | 秤梗 | `ciin guang31 ` | `ciin55 guang31 ` | 缺聲調數字 | 第一個音節漏標聲調數字；補上 55（教典南四縣同詞目 ciin55 guang31，教典四縣單字「秤」ciin55）。 |
| 四 | gip-17967 | 後生條仔 | `heu sang24 tiau11 e31 ` | `heu55 sang24 tiau11 e31 ` | 缺聲調數字 | 第一個音節漏標聲調數字；補上 55（認證 115 四高同詞目 heu55 sang24 tiau11 e31，教典南四縣亦同）。 |
| 安 | gip-2395 | 思想 | `su11 siong31 俗音3.su11 siong55` | `su11 siong31 俗音su11 siong55` | 序號標籤殘留 | 官方音讀標籤後殘留內部編號序號（如「又讀1.」「俗音2.」）。 |
| 安 | gip-7314 | 鋼筋 | `gong31 gun11 又讀 gong11 gun 11` | `gong31 gun11 又讀 gong11 gun11` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 安 | gip-8145 | 因由 | `rhin11 rhiu53 ` | `rhin11 rhiu53 ` | 少音節 | 兩个音節中央誤用全形空白（讀音分隔符號）隔開，變成兩組單音節讀音；改成一般空白，合成一組讀音。 |
| 安 | gip-9101 | 六月牛眼－－白咈（核） | `liu24 ngied43 ngiu53 ngien31－－pa55 fud43 ` | `liu24 ngied43 ngiu53 ngien31－－pa55 fud43 (fud43) ` | 少音節 | 歇後語「白核」與「白咈」同音（教典釋義明載），詞目括號內个諧音字「核」音讀漏標；補上摎「咈」共樣个音（核个教典讀音六腔都係 fud）。 |
| 安 | gip-9947 | 日求三餐，夜求一宿 | `ngid24 kiu53 sam11 con11 rhia55 kiu53 rhid24 siu24 ` | `ngid24 kiu53 sam11 con11，rhia55 kiu53 rhid24 siu24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13349 | 阿公毋做，做人个孫子 | `a11 gung11 m55 zoo31 zoo31 ngin53 e55 sun11 zu31 ` | `a11 gung11 m55 zoo31，zoo31 ngin53 e55 sun11 zu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13350 | 阿媽嫁孫女－－無主無意 | `a11 ma53 ga31 sun11 m31 mo53 zhi31 mo53 rhi31 ` | `a11 ma53 ga31 sun11 m31－－mo53 zhi31 mo53 rhi31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13361 | 矮牯䀴戲－－跈人笑 | `e31 gu31 ngiang31 hi31 ten53 ngin53 sioo31 ` | `e31 gu31 ngiang31 hi31－－ten53 ngin53 sioo31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13502 | 茶葉翻渣－－淡去 | `ca53 rhiab43 fan11 za11 tam11 kui31 ` | `ca53 rhiab43 fan11 za11－－tam11 kui31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13549 | 自家講，自家回 | `zi11 ga11 gong31 zi11 ga11 fue53 ` | `zi11 ga11 gong31，zi11 ga11 fue53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13582 | 草索䌈豆腐－－擐毋會核 | `coo31 soo24 ta24 teu55 fu55 kuan55 m11 bboi55 hed43 ` | `coo31 soo24 ta24 teu55 fu55－－kuan55 m11 bboi55 hed43 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13583 | 草猴弄雞公－－自家尋死路 | `coo31 heu53 nung55 ge11 gung11 zi11 ga11 cim53 si31 lu55 ` | `coo31 heu53 nung55 ge11 gung11－－zi11 ga11 cim53 si31 lu55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13723 | 燈盞無油火難光，魚塘無水魚難養 | `den11 zan31 mo53 rhiu53 foo31 nan53 gong11 m53 tong53 mo53 fi31 m53 nan53 rhiong31 ` | `den11 zan31 mo53 rhiu53 foo31 nan53 gong11，m53 tong53 mo53 fi31 m53 nan53 rhiong31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13724 | 等車時間長，攔車時間急 | `den31 cha11 shi53 geen11 chong53 lan53 cha11 shi53 geen11 gib24 ` | `den31 cha11 shi53 geen11 chong53，lan53 cha11 shi53 geen11 gib24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13748 | 跌罪君子，毋好跌罪小人 | `ded24 cui55 gun11 zu31 m55 hoo31 ded24 cui55 sioo31 ngin53 ` | `ded24 cui55 gun11 zu31，m55 hoo31 ded24 cui55 sioo31 ngin53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13754 | 刀切蕹菜－－雙頭空 | `doo11 cied24 bbung31 coi31 sung11 teu53 kung11 ` | `doo11 cied24 bbung31 coi31－－sung11 teu53 kung11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13760 | 多牛蹬無糞，多人難平分 | `doo11 ngiu53 dem55 mo53 bun31 doo11 ngin53 nan53 piang53 bun11 ` | `doo11 ngiu53 dem55 mo53 bun31，doo11 ngin53 nan53 piang53 bun11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13843 | 東虹晴，西虹雨 | `dung11 kiung55 cin53 se11 kiung55 bbu31 ` | `dung11 kiung55 cin53，se11 kiung55 bbu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13859 | 事係風，字係蹤 | `su55 he55 fung11 cu55 he55 zung11 ` | `su55 he55 fung11，cu55 he55 zung11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13860 | 事毋好講死，事毋好做絕 | `su55 m55 hoo31 gong31 si31 she55 m55 hoo31 zoo31 cied43 ` | `su55 m55 hoo31 gong31 si31，she55 m55 hoo31 zoo31 cied43 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13912 | 湖鰡搵泥沙－－越搵越大條 | `bbu53 liu11 bbun31 ni53 sa11 bbad43 bbun31 bbad43 tai55 teeu53 ` | `bbu53 liu11 bbun31 ni53 sa11－－bbad43 bbun31 bbad43 tai55 teeu53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13944 | 隔山打銅鑼－－聽毋會著 | `ga24 san11 da31 tung53 loo53 ten11 m11 bboi55 choo55 ` | `ga24 san11 da31 tung53 loo53－－ten11 m11 bboi55 choo55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13954 | 敢擎獅頭，愛會弄 | `gam31 kia53 sai11 teu53 oi31 bbue55 nung55 ` | `gam31 kia53 sai11 teu53，oi31 bbue55 nung55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-13961 | 膏多毋會黏，事多毋會甜 | `goo53 doo11 m11 bboi55 neem53 su55 doo11 m11 bboi55 teem53 ` | `goo53 doo11 m11 bboi55 neem53，su55 doo11 m11 bboi55 teem53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14037 | 狗吠火車－－多怪奇 | `geu31 pui55 foo31 cha11 doo11 guai31 ki53 ` | `geu31 pui55 foo31 cha11－－doo11 guai31 ki53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14041 | 今日有官今日做，韶日無官賣雜貨 | `gin11 ngid24 rhiu11 guan11 gin11 ngid24 zoo31 shioo53 ngid24 mo53 guan11 mi11 cab43 foo31 ` | `gin11 ngid24 rhiu11 guan11 gin11 ngid24 zoo31，shioo53 ngid24 mo53 guan11 mi11 cab43 foo31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14070 | 腳䌈石頭－－進退兩難 | `gioo24 ta24 sha55 teu53 zin31 toi31 liong31 nan53 ` | `gioo24 ta24 sha55 teu53－－zin31 toi31 liong31 nan53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14071 | 腳底打脈－－尋無症頭 | `gioo24 de31 da31 ma24 cim55 mo53 zhin31 teu53 ` | `gioo24 de31 da31 ma24－－cim55 mo53 zhin31 teu53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14072 | 腳蹬雙隻船，心肝亂紛紛 | `gioo24 dem55 sung11 zha24 fien53 sim11 gon11 lon55 fun11 fun11 ` | `gioo24 dem55 sung11 zha24 fien53，sim11 gon11 lon55 fun11 fun11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14084 | 過時个月曆－－無路用 | `goo31 shi53 e55 ngied43 led43 mo53 lu55 rhung55 ` | `goo31 shi53 e55 ngied43 led43－－mo53 lu55 rhung55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14105 | 官司會打，狗屎會食 | `guan11 su11 bbue55 da31 geu31 shi31 bbue55 shied43 ` | `guan11 su11 bbue55 da31，geu31 shi31 bbue55 shied43 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14107 | 棺樵底伸手－－死愛錢 | `guan11 cioo53 de31 chin11 shiu31 si31 oi31 cien53 ` | `guan11 cioo53 de31 chin11 shiu31－－si31 oi31 cien53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14152 | 公姐總係公姐，床頭罵床尾和 | `gung11 zia31 zhung31 he55 gung11 zia31 song53 teu53 ma31 song53 mui11 foo53 ` | `gung11 zia31 zhung31 he55 gung11 zia31，song53 teu53 ma31 song53 mui11 foo53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14169 | 客來無寒酸，客走鹹菜湯 | `ka24 loi53 mo53 hon53 son11 ka24 zeu31 heem53 coi31 tong11 ` | `ka24 loi53 mo53 hon53 son11，ka24 zeu31 heem53 coi31 tong11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14179 | 閒事歸大墩，正經無半撇 | `heen53 su55 gui11 tai55 dun11 zhin31 gen11 mo53 ban31 pied24 ` | `heen53 su55 gui11 tai55 dun11，zhin31 gen11 mo53 ban31 pied24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14193 | 在生食四兩，較贏死後食豬羊 | `cai55 sang11 shied43 si31 liong11 ka31 rhiang53 si31 heu55 shied43 zhi11 rhiong53 ` | `cai55 sang11 shied43 si31 liong11，ka31 rhiang53 si31 heu55 shied43 zhi11 rhiong53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14221 | 喊天天毋應，喊地地毋靈 | `heem31 teen11 teen11 m55 en31 heem31 ti55 ti55 m55 len53 ` | `heem31 teen11 teen11 m55 en31，heem31 ti55 ti55 m55 len53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14227 | 少年毋肯學，老來無安樂 | `shioo31 neen53 m55 ken31 hoo55 loo31 loi53 mo53 on11 loo55 ` | `shioo31 neen53 m55 ken31 hoo55，loo31 loi53 mo53 on11 loo55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14237 | 戲棚崠个皇帝－－威風無久 | `hi31 pang53 dung31 e55 fong53 di31 bbui11 fung11 mo53 giu31 ` | `hi31 pang53 dung31 e55 fong53 di31－－bbui11 fung11 mo53 giu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14241 | 知偷食，毋知捽嘴 | `di11 teu11 shied43 m11 di11 cud43 zhe31 ` | `di11 teu11 shied43，m11 di11 cud43 zhe31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14271 | 好嘛一句，䆀嘛一句 | `hoo31 ma11 rhid24 gui31 bbai11 ma11 rhid24 gui31 ` | `hoo31 ma11 rhid24 gui31，bbai11 ma11 rhid24 gui31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14272 | 好種毋傳，否種毋斷 | `hoo31 zhung31 m55 chen53 painn31 zhung31 m55 ton11 ` | `hoo31 zhung31 m55 chen53，painn31 zhung31 m55 ton11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14273 | 好事毋出門，否事傳千里 | `hoo31 su55 m55 chid24 mun53 painn31 su55 chen53 cien11 li31 ` | `hoo31 su55 m55 chid24 mun53，painn31 su55 chen53 cien11 li31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14279 | 學否三日，學好三年 | `hoo55 painn31 sam11 ngid24 hoo55 hoo31 sam11 neen53 ` | `hoo55 painn31 sam11 ngid24，hoo55 hoo31 sam11 neen53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14298 | 爺母想子長江水，子想爺母擔竿長 | `rhia53 bbu11 siong55 zu31 chong53 gong11 fi31 zu31 siong55 rhia53 bbu11 dam11 gon11 chong53 ` | `rhia53 bbu11 siong55 zu31 chong53 gong11 fi31，zu31 siong55 rhia53 bbu11 dam11 gon11 chong53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14312 | 這隻耳子入，遐隻耳子出 | `li24 zha24 ngi31 zu31 ngib43 ga24 zha24 ngi31 zu31 chid24 ` | `li24 zha24 ngi31 zu31 ngib43，ga24 zha24 ngi31 zu31 chid24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14313 | 一頓省一口，一年即有一斗 | `rhid24 dun31 sang31 rhid24 keu31 rhid24 neen53 cid43 rhiu11 rhid24 deu31 ` | `rhid24 dun31 sang31 rhid24 keu31，rhid24 neen53 cid43 rhiu11 rhid24 deu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14314 | 一代姑、兩代表，三代無了了 | `rhid24 toi55 gu11 liong31 toi55 bio31 sam11 toi55 mo53 leeu31 leeu31 ` | `rhid24 toi55 gu11、liong31 toi55 bio31，sam11 toi55 mo53 leeu31 leeu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14315 | 一支嘴兩緣皮，講好講䆀由在佢 | `rhid24 gi11 zhe31 liong31 rhen53 pi53 gong31 hoo31 gong31 bbai11 rhiu53 cai55 gui53 ` | `rhid24 gi11 zhe31 liong31 rhen53 pi53，gong31 hoo31 gong31 bbai11 rhiu53 cai55 gui53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14316 | 一暗夜想千條頭路，天一光，嘛係賣豆腐 | `rhid24 am31 rhia55 siong55 cien11 teeu53 teu53 lu55 teen11 rhid24 gong11 ma11 he55 mi11 teu55 fu55 ` | `rhid24 am31 rhia55 siong55 cien11 teeu53 teu53 lu55，teen11 rhid24 gong11，ma11 he55 mi11 teu55 fu55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14357 | 有病醫病，無病救命 | `rhiu11 piang55 rhi11 piang55 mo53 piang55 giu31 miang55 ` | `rhiu11 piang55 rhi11 piang55，mo53 piang55 giu31 miang55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14359 | 有樣學樣，無樣自家想 | `rhiu11 rhiong55 hoo55 rhiong55 mo53 rhiong55 zi11 ga11 siong55 ` | `rhiu11 rhiong55 hoo55 rhiong55，mo53 rhiong55 zi11 ga11 siong55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14369 | 用笊籬戽水－－無採工 | `rhung55 zau31 li53 fu31 fi31 mo53 cai31 gung11 ` | `rhung55 zau31 li53 fu31 fi31－－mo53 cai31 gung11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14375 | 借錢笑噳噳，討錢假毋知 | `zia31 cien53 sioo55 ngi11 ngi11 too31 cien53 ga31 m11 di11 ` | `zia31 cien53 sioo55 ngi11 ngi11，too31 cien53 ga31 m11 di11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14447 | 歌不離口，拳不離手 | `goo11 bud24 li53 keu31 kun53 bud24 li53 shiu31 ` | `goo11 bud24 li53 keu31，kun53 bud24 li53 shiu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14451 | 好額無三代，散嘛無三代 | `hoo31 ngia24 mo53 sam11 toi55 san31 ma11 mo53 sam11 toi55 ` | `hoo31 ngia24 mo53 sam11 toi55，san31 ma11 mo53 sam11 toi55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14479 | 䀴人擔擔－－毋使出力 | `ngiang31 ngin53 dam11 dam11 m55 su31 chid24 lid43 ` | `ngiang31 ngin53 dam11 dam11－－m55 su31 chid24 lid43 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14541 | 好事無嫌少，朋友無嫌多 | `hoo31 su55 mo53 heem53 shioo31 pen53 rhiu31 mo53 heem53 doo11 ` | `hoo31 su55 mo53 heem53 shioo31，pen53 rhiu31 mo53 heem53 doo11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14564 | 老鼠㐁貓鼻－－尋死 | `loo31 chi31 leeb24 ngiau31 pinn55 cim53 si31 ` | `loo31 chi31 leeb24 ngiau31 pinn55－－cim53 si31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14565 | 老虎也會啄睡－－難免 | `loo31 fu31 rhia31 bbue55 du24 fe55 nan53 mien31 ` | `loo31 fu31 rhia31 bbue55 du24 fe55－－nan53 mien31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14599 | 毋驚萬事難，即驚驚麻煩 | `m55 giang11 bban55 su55 nan53 cid43 giang11 giang11 ma53 fan53 ` | `m55 giang11 bban55 su55 nan53，cid43 giang11 giang11 ma53 fan53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14601 | 毋識字，怨爺母；毋會趁錢，怨屋場 | `m11 shid24 cu55 bbien31 rhia53 bbu11 m11 bboi55 tan31 cien53 bbien31 bbu24 chong53 ` | `m11 shid24 cu55，bbien31 rhia53 bbu11；m11 bboi55 tan31 cien53，bbien31 bbu24 chong53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14602 | 毋做中人毋做保，一世人無煩無惱 | `m55 zoo31 zhung11 ngin53 m55 zoo31 boo31 rhid24 she31 ngin53 mo53 fan53 mo53 nau31 ` | `m55 zoo31 zhung11 ngin53 m55 zoo31 boo31，rhid24 she31 ngin53 mo53 fan53 mo53 nau31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14603 | 毋係遐個人，毋驚你會講；係遐個人，毋使講，佢會想 | `m11 he55 ga24 gai31 ngin53 m55 giang11 hen53 bbue55 gong31 he55 ga24 gai31 ngin53 m55 su31 gong31 gui53 bbue55 siong55 ` | `m11 he55 ga24 gai31 ngin53，m55 giang11 hen53 bbue55 gong31；he55 ga24 gai31 ngin53，m55 su31 gong31，gui53 bbue55 siong55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14608 | 麼个藤結麼个瓜，麼个人講麼个事 | `bboo24 gai31 ten53 gied24 bboo24 gai31 gua11 bboo24 gai31 ngin53 gong31 bboo24 gai31 su55 ` | `bboo24 gai31 ten53 gied24 bboo24 gai31 gua11，bboo24 gai31 ngin53 gong31 bboo24 gai31 su55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14617 | 瞞會過人，瞞毋會過天 | `man53 bbue55 goo31 ngin53 man53 m11 bboi55 goo31 teen11 ` | `man53 bbue55 goo31 ngin53，man53 m11 bboi55 goo31 teen11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14623 | 吂到冬節先搓圓，年三十夜喝無錢 | `mang11 doo31 dung11 zied24 sien11 soo11 bbien53 neen53 sam11 shib43 rhia55 hod24 mo53 cien53 ` | `mang11 doo31 dung11 zied24 sien11 soo11 bbien53，neen53 sam11 shib43 rhia55 hod24 mo53 cien53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14624 | 吂種瓜豆先搭棚，吂降細子先號名 | `mang11 zhung31 gua11 teu55 sien11 dab24 pang53 mang11 giung11 se31 zu31 sien11 hoo55 miang53 ` | `mang11 zhung31 gua11 teu55 sien11 dab24 pang53，mang11 giung11 se31 zu31 sien11 hoo55 miang53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14635 | 貓跋樹－－毋成猴 | `ngiau31 ba24 shi55 m55 shang53 heu53 ` | `ngiau31 ba24 shi55－－m55 shang53 heu53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14644 | 命䆀愛算命，人䆀愛照鏡 | `miang55 bbai11 oi31 son31 miang55 ngin53 bbai11 oi31 zhioo31 giang31 ` | `miang55 bbai11 oi31 son31 miang55，ngin53 bbai11 oi31 zhioo31 giang31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14661 | 青瞑䀴戲－－有聲無影 | `ciang11 miang11 ngiang31 hi31 rhiu11 shang11 mo53 rhiang31 ` | `ciang11 miang11 ngiang31 hi31－－rhiu11 shang11 mo53 rhiang31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14696 | 莫罵酉時妻，一夜受孤棲 | `mo55 ma31 rhiu31 shi53 ci11 rhid24 rhia55 shiu55 gu11 ci11 ` | `mo55 ma31 rhiu31 shi53 ci11，rhid24 rhia55 shiu55 gu11 ci11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14697 | 莫怨天，莫怨地，愛怨怨自家 | `mo55 bbien31 teen11 mo55 bbien31 ti55 oi31 bbien31 bbien31 zi11 ga11 ` | `mo55 bbien31 teen11，mo55 bbien31 ti55，oi31 bbien31 bbien31 zi11 ga11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14706 | 陰鴆狗，咬死人 | `rhim11 tim11 geu31 ngau11 si31 ngin53 ` | `rhim11 tim11 geu31，ngau11 si31 ngin53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14712 | 木匠揪大鋸－－有來有去 | `hm24 ciong55 kiu31 tai55 gi31 rhiu11 loi53 rhiu11 kui31 ` | `hm24 ciong55 kiu31 tai55 gi31－－rhiu11 loi53 rhiu11 kui31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14735 | 男驚入毋著行，女驚嫁毋著郎 | `nam53 giang11 ngib43 m55 choo55 hong53 m31 giang11 ga31 m55 choo55 long53 ` | `nam53 giang11 ngib43 m55 choo55 hong53，m31 giang11 ga31 m55 choo55 long53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14736 | 男子斷掌有官做，妹子斷掌守空房 | `nam53 zu31 ton11 zhong31 rhiu11 guan11 zoo31 moi31 zu31 ton11 zhong31 shiu31 kung11 fong53 ` | `nam53 zu31 ton11 zhong31 rhiu11 guan11 zoo31，moi31 zu31 ton11 zhong31 shiu31 kung11 fong53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14738 | 南蛇鑽壁籬，無死嘛㪐緣皮 | `nam53 sha53 zon31 bia24 li53 mo53 si31 ma11 lud24 rhen53 pi53 ` | `nam53 sha53 zon31 bia24 li53，mo53 si31 ma11 lud24 rhen53 pi53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14808 | 日時毋好講人，夜時毋好講鬼 | `ngid24 shi53 m55 hoo31 gong31 ngin53 rhia55 shi53 m55 hoo31 gong31 gui31 ` | `ngid24 shi53 m55 hoo31 gong31 ngin53，rhia55 shi53 m55 hoo31 gong31 gui31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14827 | 人係生成，鬼係講成 | `ngin53 he55 sang11 shin53 gui31 he55 gong31 shin53 ` | `ngin53 he55 sang11 shin53，gui31 he55 gong31 shin53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14828 | 人和人好，鬼和鬼好 | `ngin53 ham55 ngin53 hoo31 gui31 ham55 gui31 hoo31 ` | `ngin53 ham55 ngin53 hoo31，gui31 ham55 gui31 hoo31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14829 | 人多好作田，人少好過年 | `ngin53 doo11 hoo31 zoo24 teen53 ngin53 shioo31 hoo31 goo31 neen53 ` | `ngin53 doo11 hoo31 zoo24 teen53，ngin53 shioo31 hoo31 goo31 neen53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14830 | 人心節節高，料字寫做科 | `ngin53 sim11 zied24 zied24 goo11 leeu55 cu55 sia31 zoo31 koo11 ` | `ngin53 sim11 zied24 zied24 goo11，leeu55 cu55 sia31 zoo31 koo11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14831 | 人惡人驚天毋驚，人善人欺天不欺 | `ngin53 oo24 ngin53 giang11 teen11 m55 giang11 ngin53 shen55 ngin53 ki11 teen11 bud24 ki11 ` | `ngin53 oo24 ngin53 giang11 teen11 m55 giang11，ngin53 shen55 ngin53 ki11 teen11 bud24 ki11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14832 | 人老三件䆀，行路頭犁犁；屙屁屎嗄疶，屙尿涿溼鞋 | `ngin53 loo31 sam11 kien55 bbai11 hang53 lu55 teu53 le55 le55 oo11 pi31 shi31 sa31 cheed24 oo11 neeu55 du24 shib24 he53 ` | `ngin53 loo31 sam11 kien55 bbai11，hang53 lu55 teu53 le55 le55；oo11 pi31 shi31 sa31 cheed24，oo11 neeu55 du24 shib24 he53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14848 | 牛眼核摒屎胐－－䀴各人个本等 | `ngiu53 ngien31 fud43 bin31 shi31 fud24 ngiang31 goo24 ngin53 e55 bun31 den31 ` | `ngiu53 ngien31 fud43 bin31 shi31 fud24－－ngiang31 goo24 ngin53 e55 bun31 den31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14880 | 討死，氣毋斷 | `too31 si31 ki31 m55 ton11 ` | `too31 si31，ki31 m55 ton11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14949 | 七月半鴨－－毋知死活 | `cid24 ngied43 ban31 ab24 m11 di11 si31 ua55 ` | `cid24 ngied43 ban31 ab24－－m11 di11 si31 ua55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14951 | 千跪萬拜一爐香，較輸在生一碗湯 | `cien11 kui55 bban55 bai31 rhid24 lu53 hiong11 ka31 shi11 cai55 sang11 rhid24 bban31 tong11 ` | `cien11 kui55 bban55 bai31 rhid24 lu53 hiong11，ka31 shi11 cai55 sang11 rhid24 bban31 tong11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-14955 | 前人種竹，後人遮涼 | `cien53 ngin53 zhung31 zhu24 heu55 ngin53 zha11 liong53 ` | `cien53 ngin53 zhung31 zhu24，heu55 ngin53 zha11 liong53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15026 | 石灰委路－－白行 | `sha55 fue11 bbe55 lu55 pa55 hang53 ` | `sha55 fue11 bbe55 lu55－－pa55 hang53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15034 | 三月櫻花－－紅毋會久 | `sam11 ngied43 en11 fa11 fung53 m11 bboi55 giu31 ` | `sam11 ngied43 en11 fa11－－fung53 m11 bboi55 giu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15035 | 三兩人講四斤事－－膨風 | `sam11 liong31 ngin53 gong31 si31 gun11 su55 pong31 fung11 ` | `sam11 liong31 ngin53 gong31 si31 gun11 su55－－pong31 fung11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15036 | 三人共一心，黃泥變黃金 | `sam11 ngin53 kung55 rhid24 sim11 bbong53 ni53 bien31 bbong53 gim11 ` | `sam11 ngin53 kung55 rhid24 sim11，bbong53 ni53 bien31 bbong53 gim11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15037 | 三歲細子貼春聯－－毋知上下 | `sam11 se31 se31 zu31 dab24 chin11 lien53 m11 di11 shong55 ha11 ` | `sam11 se31 se31 zu31 dab24 chin11 lien53－－m11 di11 shong55 ha11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15038 | 三張紙畫一粒人頭－－面子嶄然大 | `sam11 zhong11 zhi31 fa55 rhid24 liab43 ngin53 teu53 mien31 zu31 zham31 rhen53 tai55 ` | `sam11 zhong11 zhi31 fa55 rhid24 liab43 ngin53 teu53－－mien31 zu31 zham31 rhen53 tai55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15048 | 山內無老虎，猴做大王 | `san11 nui55 mo53 loo31 fu31 heu53 zoo31 tai55 ong53 ` | `san11 nui55 mo53 loo31 fu31，heu53 zoo31 tai55 ong53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15059 | 省食頓頓飽，省著日日新 | `sang31 shied43 dun31 dun31 bau31 sang31 zhoo24 ngid24 ngid24 sin11 ` | `sang31 shied43 dun31 dun31 bau31，sang31 zhoo24 ngid24 ngid24 sin11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15082 | 細漢偷針，大漢偷金 | `se31 hon31 teu11 zhim11 tai55 hon31 teu11 gim11 ` | `se31 hon31 teu11 zhim11，tai55 hon31 teu11 gim11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15083 | 細新婦吂來，毋知大新婦好惜 | `se31 sim11 pe11 mang11 loi53 m11 di11 tai55 sim11 pe11 hoo31 sia24 ` | `se31 sim11 pe11 mang11 loi53，m11 di11 tai55 sim11 pe11 hoo31 sia24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15098 | 少食多香氣，多食無氣味 | `shio31 shied43 doo11 hiong11 ki31 doo11 shied43 mo53 ki31 bbi55 ` | `shio31 shied43 doo11 hiong11 ki31，doo11 shied43 mo53 ki31 bbi55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15109 | 喊豬喊狗，歸氣自家走 | `heem31 zhi11 heem31 geu31 gui11 ki31 zi11 ga11 zeu31 ` | `heem31 zhi11 heem31 geu31，gui11 ki31 zi11 ga11 zeu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15112 | 屎急褲帶打死結－－急死人 | `shi31 gib24 ku31 dai31 da31 si31 gied24 gib24 si31 ngin53 ` | `shi31 gib24 ku31 dai31 da31 si31 gied24－－gib24 si31 ngin53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15113 | 屎缸底个石頭－－又硬又臭 | `shi31 gong11 de31 e55 sha55 teu53 rhiu55 ngang55 rhiu55 chiu31 ` | `shi31 gong11 de31 e55 sha55 teu53－－rhiu55 ngang55 rhiu55 chiu31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15119 | 十步留一步，毋驚師子打師傅 | `shib43 pu55 liu53 rhid24 pu55 m55 giang11 su11 zu31 da31 su11 fu55 ` | `shib43 pu55 liu53 rhid24 pu55，m55 giang11 su11 zu31 da31 su11 fu55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15139 | 食人歡喜酒，趁人甘願錢 | `shied43 ngin53 fan11 hi31 ziu31 tan31 ngin53 gam11 ngien55 cien53 ` | `shied43 ngin53 fan11 hi31 ziu31，tan31 ngin53 gam11 ngien55 cien53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15140 | 食三粒黃豆，即想上西天 | `shied43 sam11 liab43 bbong53 teu55 cid43 siong55 shong11 se11 teen11 ` | `shied43 sam11 liab43 bbong53 teu55，cid43 siong55 shong11 se11 teen11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15145 | 神仙打鼓有時錯，腳步踏差麼儕無 | `shin53 sien11 da31 gu31 rhiu11 shi53 coo31 gioo24 pu55 tab43 ca11 bboo24 sa53 mo53 ` | `shin53 sien11 da31 gu31 rhiu11 shi53 coo31，gioo24 pu55 tab43 ca11 bboo24 sa53 mo53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15163 | 算命先生半路死，做木先生無眠床 | `son31 miang55 sien11 sen11 ban31 lu55 si31 zoo31 hm24 sien11 sen11 mo53 min53 song53 ` | `son31 miang55 sien11 sen11 ban31 lu55 si31，zoo31 hm24 sien11 sen11 mo53 min53 song53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15195 | 樹大分椏，子大分家 | `shi55 tai55 bun11 bba11 zu31 tai55 bun11 ga11 ` | `shi55 tai55 bun11 bba11，zu31 tai55 bun11 ga11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15204 | 水牛相鬥－－各打各 | `fi31 ngiu53 siong11 deu31 goo24 da31 goo24 ` | `fi31 ngiu53 siong11 deu31－－goo24 da31 goo24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15267 | 田愛逐日到，屋愛逐日掃 | `teen53 oi31 tu55 ngid24 doo31 bbu24 oi31 tu55 ngid24 soo31 ` | `teen53 oi31 tu55 ngid24 doo31，bbu24 oi31 tu55 ngid24 soo31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15328 | 食老不尊，教壞子孫 | `shied43 loo31 bud24 zun11 gau11 fai55 zu31 sun11 ` | `shied43 loo31 bud24 zun11，gau11 fai55 zu31 sun11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15335 | 禾田底个稗子－－雜種 | `bboo53 teen53 de31 e55 pe55 zu31 cab43 zhung31 ` | `bboo53 teen53 de31 e55 pe55 zu31－－cab43 zhung31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15337 | 擔米換番薯，會算毋會除 | `dam11 mi31 bban55 han11 shi53 bbue55 son31 m11 bboi55 chi53 ` | `dam11 mi31 bban55 han11 shi53，bbue55 son31 m11 bboi55 chi53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15348 | 烏鴉無隔夜卵－－急性 | `bbu11 a11 mo53 ga24 rhia55 lon31 gib24 sin31 ` | `bbu11 a11 mo53 ga24 rhia55 lon31－－gib24 sin31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15363 | 死一擺，總無死兩擺－－無麼个好驚 | `si31 rhid24 bai31 zung31 mo53 si31 liong31 bai31 mo53 bboo24 gai31 hoo31 giang11 ` | `si31 rhid24 bai31，zung31 mo53 si31 liong31 bai31－－mo53 bboo24 gai31 hoo31 giang11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15364 | 四兩人，講半斤事－－膨風 | `si31 liong31 ngin53 gong31 ban31 gun11 su55 pong31 fung11 ` | `si31 liong31 ngin53，gong31 ban31 gun11 su55－－pong31 fung11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15379 | 新起屎缸－－三日新 | `sin11 ki31 shi31 gong11 sam11 ngid24 sin11 ` | `sin11 ki31 shi31 gong11－－sam11 ngid24 sin11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15386 | 相打望人揪，相告望人和 | `siong11 da31 mong55 ngin53 kiu31 siong11 goo31 mong55 ngin53 foo53 ` | `siong11 da31 mong55 ngin53 kiu31，siong11 goo31 mong55 ngin53 foo53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15387 | 相罵無好事，相打無好拳 | `siong11 ma31 mo53 hoo31 su55 siong11 da31 mo53 hoo31 kun53 ` | `siong11 ma31 mo53 hoo31 su55，siong11 da31 mo53 hoo31 kun53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15431 | 正有錢毋好買田，正有穀毋好買屋 | `zhang31 rhiu11 cien53 m55 hoo31 mi11 teen53 zhang31 rhiu11 gu24 m55 hoo31 mi11 bbu24 ` | `zhang31 rhiu11 cien53 m55 hoo31 mi11 teen53，zhang31 rhiu11 gu24 m55 hoo31 mi11 bbu24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15481 | 做賊一更，守賊一夜 | `zoo31 ced43 rhid24 gang11 siu31 ced43 rhid24 rhia55 ` | `zoo31 ced43 rhid24 gang11，siu31 ced43 rhid24 rhia55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15482 | 做無一湯匙，食愛一碗公－－恁好空 | `zoo31 mo53 rhid24 tong11 shi53 shied43 oi31 rhid24 bban31 gung11 ngin31 hoo31 kung11 ` | `zoo31 mo53 rhid24 tong11 shi53，shied43 oi31 rhid24 bban31 gung11－－ngin31 hoo31 kung11 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15488 | 捉貓么，䀴貓嫲 | `zoo24 ngiau31 iaunn55 ngiang31 ngiau31 ma53 ` | `zoo24 ngiau31 iaunn55，ngiang31 ngiau31 ma53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15492 | 桌崠食飯，桌下屙屎 | `zoo24 dung31 shied43 pon55 zoo24 ha11 oo11 shi31 ` | `zoo24 dung31 shied43 pon55，zoo24 ha11 oo11 shi31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15498 | 嘴脣兩兜皮－－好䆀由在人 | `zhe31 fin53 liong31 deu11 pi53 hoo31 bbai11 rhiu53 cai55 ngin53 ` | `zhe31 fin53 liong31 deu11 pi53－－hoo31 bbai11 rhiu53 cai55 ngin53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 安 | gip-15520 | 豬八戒嫁阿妹－－毋使䀴 | `zhi11 beed24 goi31 ga31 a11 moi31 m55 su31 ngiang31 ` | `zhi11 beed24 goi31 ga31 a11 moi31－－m55 su31 ngiang31 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 海 | gip-9785 | 酒漏仔 | `ziu24 leu 33 er55 ` | `ziu24 leu33 er55 ` | 音節調號分離 | 音節字母與調值數字間誤夾空白或不換行空格（NBSP）。 |
| 海 | gip-10676 | 六月牛眼－－白咈（核） | `liug5 ngied2 ngiu55 ngan24－－pag2 fud2 ` | `liug5 ngied2 ngiu55 ngan24－－pag2 fud2 (fud2) ` | 少音節 | 歇後語「白核」與「白咈」同音（教典釋義明載），詞目括號內个諧音字「核」音讀漏標；補上摎「咈」共樣个音（核个教典讀音六腔都係 fud）。 |
| 海 | gip-10765 | 老虎也會啄目睡－－難免 | `lo24 fu24 rha33 voi33 dug5 mug5 shoi33 nan55 mien53 ` | `lo24 fu24 rha33 voi33 dug5 mug5 shoi33－－nan55 mien53 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 海 | gip-10947 | 麻布做衫－－看現現 | `ma55 bu11 zo11 sam53 kon11 hien33 hien33 ` | `ma55 bu11 zo11 sam53－－kon11 hien33 hien33 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 海 | gip-11968 | 人老三件歪，行路頭犁犁；打屁打出屎，屙尿淋溼鞋 | `ngin55 lo24 sam53 kien33 vai53 hang55 lu33 teu55 lai55 lai55 da24 pi11 da24 chud5 shi24 o53 ngiau33 lim55 shib5 hai55 ` | `ngin55 lo24 sam53 kien33 vai53，hang55 lu33 teu55 lai55 lai55；da24 pi11 da24 chud5 shi24，o53 ngiau33 lim55 shib5 hai55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 海 | gip-12016 | 牛眼核摒屎胐－－看各人个本等 | `ngiu55 ngan24 fud2 bin24 shi24 vud5 kon11 gog5 ngin55 gai11 bun24 den24 ` | `ngiu55 ngan24 fud2 bin24 shi24 vud5－－kon11 gog5 ngin55 gai11 bun24 den24 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 海 | gip-12289 | 棚頂高睡目－－高明 | `pang55 dang24 go53 shoi33 mug5 go53 min55 ` | `pang55 dang24 go53 shoi33 mug5－－go53 min55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 海 | gip-13039 | 三十暗晡个飯甑－－無閒 | `sam53 shib2 am11 bu53 gai11 pon33 zen11 mo55 han55 ` | `sam53 shib2 am11 bu53 gai11 pon33 zen11－－mo55 han55 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 海 | gip-13920 | 水牛相打－－各打各 | `shui24 ngiu55 siong53 da24 gog5 da24 gog5 ` | `shui24 ngiu55 siong53 da24－－gog5 da24 gog5 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |
| 海 | gip-14891 | 烏鴉無隔夜卵－－性急 | `vu53 a53 mo55 gag5 rha33 lon24 sin11 gib5 ` | `vu53 a53 mo55 gag5 rha33 lon24－－sin11 gib5 ` | 標點缺漏 | 詞目有分句標點（，；、－－），音讀卻無對應標點；依各分句字數摎音節數對應補上。 |

---
*（本報告於每次執行 `python3 process_all_data.py` 時自動同步更新）*
