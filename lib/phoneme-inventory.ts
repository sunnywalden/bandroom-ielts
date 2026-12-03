/**
 * Canonical US English phoneme inventory, articulatory guide, and L1-Mandarin
 * HVPT minimal-pair catalog (Phase 1 multi-tenant pronunciation correction).
 *
 * Single source of truth for ARPABET <-> IPA <-> Azure IPA normalization so
 * self-listen profiles, HVPT ear-training, and Phase 2 Azure assessments write
 * to the same canonical `(expected, actual)` keys.
 */

export const INVENTORY_VERSION = "bandroom-arpabet-ipa-v1";

export type PhonemeCategory = "vowel" | "diphthong" | "consonant";

export type ArticulationPlace =
  | "bilabial"
  | "labiodental"
  | "dental"
  | "alveolar"
  | "postalveolar"
  | "palatal"
  | "velar"
  | "glottal"
  | "front"
  | "central"
  | "back";

export interface PhonemeEntry {
  arpabet: string;
  ipa: string;
  azureIpaAliases: readonly string[];
  category: PhonemeCategory;
  place: ArticulationPlace;
  manner: string;
  voiced: boolean;
  /** Normalized tongue/jaw coordinates for sagittal SVG diagram (0..100). */
  diagram: {
    tongueX: number; // 20 (front/teeth) .. 82 (velar/back)
    tongueY: number; // 24 (high/palate) .. 78 (low/open)
    lipRound: number; // 0 (spread) .. 1 (rounded)
    airflow: "oral" | "nasal" | "stop" | "fricative";
  };
  titleZh: string;
  mouthCueZh: string;
  l1TrapZh: string;
  examples: readonly string[];
}

export const PHONEME_INVENTORY: readonly PhonemeEntry[] = [
  // --- Monophthong Vowels (12) ---
  { arpabet: "IY", ipa: "iː", azureIpaAliases: ["i", "iː", "i:"], category: "vowel", place: "front", manner: "高前长元音", voiced: true, diagram: { tongueX: 28, tongueY: 28, lipRound: 0.05, airflow: "oral" }, titleZh: "长元音 /iː/", mouthCueZh: "嘴角向两侧拉开如微笑，舌前部抬高紧绷，声音拉长。", l1TrapZh: "容易发得太短，与 /ɪ/（sheep vs ship）混淆。", examples: ["sheep", "leave", "seat"] },
  { arpabet: "IH", ipa: "ɪ", azureIpaAliases: ["ɪ"], category: "vowel", place: "front", manner: "次高前短元音", voiced: true, diagram: { tongueX: 34, tongueY: 36, lipRound: 0.15, airflow: "oral" }, titleZh: "短元音 /ɪ/", mouthCueZh: "嘴唇自然放松不刻意咧开，舌面比 /iː/ 略低且松弛，短促有力。", l1TrapZh: "中文里没有对应松弛短音，常错发成短版 /iː/。", examples: ["ship", "live", "sit"] },
  { arpabet: "EH", ipa: "ɛ", azureIpaAliases: ["ɛ", "e"], category: "vowel", place: "front", manner: "中前短元音", voiced: true, diagram: { tongueX: 34, tongueY: 52, lipRound: 0.15, airflow: "oral" }, titleZh: "短元音 /ɛ/", mouthCueZh: "上下齿间约一指宽，舌前部自然平放，口型比 /æ/ 小。", l1TrapZh: "常与 /æ/（bed vs bad）或 /eɪ/ 混淆。", examples: ["bed", "men", "said"] },
  { arpabet: "AE", ipa: "æ", azureIpaAliases: ["æ"], category: "vowel", place: "front", manner: "低前元音", voiced: true, diagram: { tongueX: 32, tongueY: 72, lipRound: 0.1, airflow: "oral" }, titleZh: "梅花音 /æ/", mouthCueZh: "下巴明显向下张开（约两指宽），舌尖抵下齿背，嘴角微向两侧拉。", l1TrapZh: "开口度不够时容易听成 /ɛ/（bad 听成 bed）。", examples: ["bad", "man", "back"] },
  { arpabet: "AA", ipa: "ɑː", azureIpaAliases: ["ɑ", "ɑː", "ɑ:"], category: "vowel", place: "back", manner: "低后元音", voiced: true, diagram: { tongueX: 72, tongueY: 74, lipRound: 0.2, airflow: "oral" }, titleZh: "后低元音 /ɑː/", mouthCueZh: "口腔充分打开，舌身放平并略向后缩，不圆唇。", l1TrapZh: "容易圆唇过多听成 /ɔː/。", examples: ["hot", "father", "calm"] },
  { arpabet: "AO", ipa: "ɔː", azureIpaAliases: ["ɔ", "ɔː", "ɔ:"], category: "vowel", place: "back", manner: "中低后圆唇元音", voiced: true, diagram: { tongueX: 74, tongueY: 60, lipRound: 0.75, airflow: "oral" }, titleZh: "圆唇后元音 /ɔː/", mouthCueZh: "双唇向前收圆成椭圆，舌后部略抬高并后缩。", l1TrapZh: "常与 /oʊ/（law vs low）或 /ɑː/ 混淆。", examples: ["law", "caught", "thought"] },
  { arpabet: "AH", ipa: "ʌ", azureIpaAliases: ["ʌ", "ə"], category: "vowel", place: "central", manner: "中央松弛元音", voiced: true, diagram: { tongueX: 52, tongueY: 56, lipRound: 0.2, airflow: "oral" }, titleZh: "央元音 /ʌ/ /ə/", mouthCueZh: "唇舌完全放松，下巴微落，重读时短促 /ʌ/，非重读弱化为轻短 /ə/。", l1TrapZh: "非重读音节不弱化（按拼写读满）会显著破坏英语节奏。", examples: ["cup", "about", "support"] },
  { arpabet: "UH", ipa: "ʊ", azureIpaAliases: ["ʊ"], category: "vowel", place: "back", manner: "次高后短元音", voiced: true, diagram: { tongueX: 68, tongueY: 38, lipRound: 0.6, airflow: "oral" }, titleZh: "短元音 /ʊ/", mouthCueZh: "双唇微圆但保持松弛（不要撅嘴），发音短促。", l1TrapZh: "容易嘴唇撅太紧发成 /uː/（full 听成 fool）。", examples: ["full", "pull", "good"] },
  { arpabet: "UW", ipa: "uː", azureIpaAliases: ["u", "uː", "u:"], category: "vowel", place: "back", manner: "高后长圆唇元音", voiced: true, diagram: { tongueX: 74, tongueY: 28, lipRound: 0.95, airflow: "oral" }, titleZh: "长元音 /uː/", mouthCueZh: "双唇收圆前突成小孔，舌后部高抬，声音拉长。", l1TrapZh: "双唇不够圆突时易与 /ʊ/ 混淆。", examples: ["fool", "pool", "food"] },
  { arpabet: "ER", ipa: "ɝ", azureIpaAliases: ["ɝ", "ɚ", "ɜːr", "ɜr"], category: "vowel", place: "central", manner: "卷舌央元音", voiced: true, diagram: { tongueX: 54, tongueY: 44, lipRound: 0.45, airflow: "oral" }, titleZh: "卷舌元音 /ɝ/", mouthCueZh: "舌身中部上抬、舌尖微卷但不触碰上颚，双唇略前突。", l1TrapZh: "卷舌过度触碰硬腭或完全漏掉 r 色彩。", examples: ["work", "bird", "first"] },
  { arpabet: "AX", ipa: "ə", azureIpaAliases: ["ə"], category: "vowel", place: "central", manner: "非重读弱央元音", voiced: true, diagram: { tongueX: 52, tongueY: 50, lipRound: 0.2, airflow: "oral" }, titleZh: "弱读央元音 /ə/", mouthCueZh: "所有发音器官完全放松，极轻极短地带过。", l1TrapZh: "把非重读音节按字母拼写读得过重过长。", examples: ["banana", "problem", "system"] },
  { arpabet: "IX", ipa: "ɨ", azureIpaAliases: ["ɨ"], category: "vowel", place: "central", manner: "弱化高央元音", voiced: true, diagram: { tongueX: 44, tongueY: 36, lipRound: 0.15, airflow: "oral" }, titleZh: "弱化短音 /ɨ/", mouthCueZh: "出现在非重读 -ed / -es 词尾，轻短松弛带过。", l1TrapZh: "在词尾弱音节读得过重。", examples: ["roses", "wanted", "rabbit"] },

  // --- Diphthongs (5) ---
  { arpabet: "EY", ipa: "eɪ", azureIpaAliases: ["eɪ", "ei"], category: "diphthong", place: "front", manner: "双元音（滑动）", voiced: true, diagram: { tongueX: 32, tongueY: 42, lipRound: 0.1, airflow: "oral" }, titleZh: "双元音 /eɪ/", mouthCueZh: "从 /e/ 清晰滑向 /ɪ/，舌位由中前向上前滑动，收尾嘴角略收。", l1TrapZh: "滑动不完整容易变成单元音 /ɛ/（late 听成 let）。", examples: ["late", "main", "paper"] },
  { arpabet: "AY", ipa: "aɪ", azureIpaAliases: ["aɪ", "ai"], category: "diphthong", place: "front", manner: "双元音（滑动）", voiced: true, diagram: { tongueX: 46, tongueY: 66, lipRound: 0.1, airflow: "oral" }, titleZh: "双元音 /aɪ/", mouthCueZh: "先充分张口发 /a/，再平滑向上滑向 /ɪ/。", l1TrapZh: "在浊辅音前时长不够饱满（ride vs write）。", examples: ["time", "ride", "price"] },
  { arpabet: "OY", ipa: "ɔɪ", azureIpaAliases: ["ɔɪ", "oi"], category: "diphthong", place: "back", manner: "双元音（滑动）", voiced: true, diagram: { tongueX: 64, tongueY: 56, lipRound: 0.65, airflow: "oral" }, titleZh: "双元音 /ɔɪ/", mouthCueZh: "从圆唇 /ɔ/ 平滑展唇滑向 /ɪ/。", l1TrapZh: "起音不够圆唇或滑动过快。", examples: ["choice", "voice", "point"] },
  { arpabet: "OW", ipa: "oʊ", azureIpaAliases: ["oʊ", "ou", "əʊ"], category: "diphthong", place: "back", manner: "双元音（滑动）", voiced: true, diagram: { tongueX: 72, tongueY: 46, lipRound: 0.85, airflow: "oral" }, titleZh: "双元音 /oʊ/", mouthCueZh: "嘴唇从中等圆唇逐渐收紧变小滑向 /ʊ/。", l1TrapZh: "没有收圆滑动容易变成单元音 /ɔː/（low 听成 law）。", examples: ["low", "coat", "focus"] },
  { arpabet: "AW", ipa: "aʊ", azureIpaAliases: ["aʊ", "au"], category: "diphthong", place: "back", manner: "双元音（滑动）", voiced: true, diagram: { tongueX: 58, tongueY: 66, lipRound: 0.65, airflow: "oral" }, titleZh: "双元音 /aʊ/", mouthCueZh: "先大开口发 /a/，再迅速收圆双唇滑向 /ʊ/。", l1TrapZh: "收尾唇形未收圆导致发散。", examples: ["now", "house", "found"] },

  // --- Consonants (27, covering all 24 standard + syllabic/flap variants) ---
  { arpabet: "P", ipa: "p", azureIpaAliases: ["p"], category: "consonant", place: "bilabial", manner: "清双唇爆破音", voiced: false, diagram: { tongueX: 20, tongueY: 52, lipRound: 0.3, airflow: "stop" }, titleZh: "清爆破音 /p/", mouthCueZh: "双唇紧闭蓄气后突然放开送气，声带不振动。", l1TrapZh: "词尾 /p/ 容易吞掉或加多余元音“扑”。", examples: ["cap", "plan", "stop"] },
  { arpabet: "B", ipa: "b", azureIpaAliases: ["b"], category: "consonant", place: "bilabial", manner: "浊双唇爆破音", voiced: true, diagram: { tongueX: 20, tongueY: 52, lipRound: 0.3, airflow: "stop" }, titleZh: "浊爆破音 /b/", mouthCueZh: "双唇紧闭后轻放，声带振动，词尾前的元音需拉长。", l1TrapZh: "词尾 /b/ 清化导致 cab 听成 cap。", examples: ["cab", "back", "job"] },
  { arpabet: "T", ipa: "t", azureIpaAliases: ["t"], category: "consonant", place: "alveolar", manner: "清齿龈爆破音", voiced: false, diagram: { tongueX: 30, tongueY: 30, lipRound: 0.15, airflow: "stop" }, titleZh: "清爆破音 /t/", mouthCueZh: "舌尖紧抵上齿龈后送气弹开，声带不振动。", l1TrapZh: "词尾 /t/ 漏读或在辅音群中脱落（worked）。", examples: ["time", "seat", "fact"] },
  { arpabet: "D", ipa: "d", azureIpaAliases: ["d"], category: "consonant", place: "alveolar", manner: "浊齿龈爆破音", voiced: true, diagram: { tongueX: 30, tongueY: 30, lipRound: 0.15, airflow: "stop" }, titleZh: "浊爆破音 /d/", mouthCueZh: "舌尖抵上齿龈，声带振动；词尾 /d/ 前的元音显著长于 /t/ 前。", l1TrapZh: "词尾 /d/ 丢失或清化（need 听成 neat），或用 /d/ 替代 /ð/。", examples: ["day", "seed", "need"] },
  { arpabet: "K", ipa: "k", azureIpaAliases: ["k"], category: "consonant", place: "velar", manner: "清软腭爆破音", voiced: false, diagram: { tongueX: 76, tongueY: 30, lipRound: 0.2, airflow: "stop" }, titleZh: "清爆破音 /k/", mouthCueZh: "舌后部抵软腭蓄气爆破，声带不振动。", l1TrapZh: "词尾 /k/ 漏读或重加多余元音“克”。", examples: ["back", "key", "work"] },
  { arpabet: "G", ipa: "ɡ", azureIpaAliases: ["ɡ", "g"], category: "consonant", place: "velar", manner: "浊软腭爆破音", voiced: true, diagram: { tongueX: 76, tongueY: 30, lipRound: 0.2, airflow: "stop" }, titleZh: "浊爆破音 /ɡ/", mouthCueZh: "舌后部抵软腭，声带振动，词尾前元音拉长。", l1TrapZh: "词尾 /ɡ/ 清化导致 bag 听成 back。", examples: ["bag", "go", "big"] },
  { arpabet: "F", ipa: "f", azureIpaAliases: ["f"], category: "consonant", place: "labiodental", manner: "清唇齿摩擦音", voiced: false, diagram: { tongueX: 22, tongueY: 48, lipRound: 0.2, airflow: "fricative" }, titleZh: "清摩擦音 /f/", mouthCueZh: "上齿轻触下唇内侧，气流持续摩擦而出，声带不振动。", l1TrapZh: "部分方言区容易与 /h/ 混淆（fan vs hand）。", examples: ["fan", "leaf", "safe"] },
  { arpabet: "V", ipa: "v", azureIpaAliases: ["v"], category: "consonant", place: "labiodental", manner: "浊唇齿摩擦音", voiced: true, diagram: { tongueX: 22, tongueY: 48, lipRound: 0.2, airflow: "fricative" }, titleZh: "浊摩擦音 /v/", mouthCueZh: "上齿轻咬下唇内侧（必须接触），同时声带明显振动。", l1TrapZh: "极高频错误：上齿未触下唇，错发成圆唇 /w/（very 听成 wery）。", examples: ["very", "vine", "vest"] },
  { arpabet: "TH", ipa: "θ", azureIpaAliases: ["θ"], category: "consonant", place: "dental", manner: "清齿间摩擦音", voiced: false, diagram: { tongueX: 22, tongueY: 38, lipRound: 0.1, airflow: "fricative" }, titleZh: "清咬舌音 /θ/", mouthCueZh: "舌尖轻伸至上下齿之间（镜中可见舌尖），气流从舌齿缝平稳吹出，声带不振。", l1TrapZh: "极高频错误：舌尖缩回齿龈变成 /s/（think 听成 sink）。", examples: ["think", "thank", "path"] },
  { arpabet: "DH", ipa: "ð", azureIpaAliases: ["ð"], category: "consonant", place: "dental", manner: "浊齿间摩擦音", voiced: true, diagram: { tongueX: 22, tongueY: 38, lipRound: 0.1, airflow: "fricative" }, titleZh: "浊咬舌音 /ð/", mouthCueZh: "舌尖轻抵上下齿之间，气流持续摩擦且声带强烈振动。", l1TrapZh: "极高频错误：舌尖抵硬齿龈变成爆破音 /d/ 或 /z/（they 听成 day）。", examples: ["they", "this", "breathe"] },
  { arpabet: "S", ipa: "s", azureIpaAliases: ["s"], category: "consonant", place: "alveolar", manner: "清齿龈摩擦音", voiced: false, diagram: { tongueX: 30, tongueY: 32, lipRound: 0.1, airflow: "fricative" }, titleZh: "清摩擦音 /s/", mouthCueZh: "舌尖靠近上齿龈但不触碰牙齿，气流集中从舌尖中央通道嘶嘶流出。", l1TrapZh: "在 /i/ 前容易舌面抬太高听成 /ʃ/，或误用来替代 /θ/。", examples: ["sink", "seat", "pass"] },
  { arpabet: "Z", ipa: "z", azureIpaAliases: ["z"], category: "consonant", place: "alveolar", manner: "浊齿龈摩擦音", voiced: true, diagram: { tongueX: 30, tongueY: 32, lipRound: 0.1, airflow: "fricative" }, titleZh: "浊摩擦音 /z/", mouthCueZh: "舌位同 /s/，但全程保持声带振动（喉结有嗡嗡感）。", l1TrapZh: "词尾复数/三单 -s 常漏掉浊化（eyes 听成 ice）。", examples: ["zoo", "eyes", "close"] },
  { arpabet: "SH", ipa: "ʃ", azureIpaAliases: ["ʃ"], category: "consonant", place: "postalveolar", manner: "清龈后摩擦音", voiced: false, diagram: { tongueX: 38, tongueY: 30, lipRound: 0.65, airflow: "fricative" }, titleZh: "清摩擦音 /ʃ/", mouthCueZh: "舌叶后移至齿龈后部，双唇明显向前微圆突出，气流宽厚。", l1TrapZh: "不圆唇容易听成中文“西”，与 /s/ 区分不清（she vs see）。", examples: ["she", "ship", "short"] },
  { arpabet: "ZH", ipa: "ʒ", azureIpaAliases: ["ʒ"], category: "consonant", place: "postalveolar", manner: "浊龈后摩擦音", voiced: true, diagram: { tongueX: 38, tongueY: 30, lipRound: 0.65, airflow: "fricative" }, titleZh: "浊摩擦音 /ʒ/", mouthCueZh: "口型舌位同 /ʃ/，双唇微圆突出，同时声带振动。", l1TrapZh: "容易错发成 /dʒ/ 或中文“日”。", examples: ["vision", "measure", "decision"] },
  { arpabet: "HH", ipa: "h", azureIpaAliases: ["h"], category: "consonant", place: "glottal", manner: "清声门摩擦音", voiced: false, diagram: { tongueX: 78, tongueY: 56, lipRound: 0.2, airflow: "fricative" }, titleZh: "声门呼气音 /h/", mouthCueZh: "声门轻收呼气，舌位直接准备下一个元音，无需喉部刮擦。", l1TrapZh: "喉部摩擦太重变成中文“喝”的 /x/。", examples: ["hand", "heat", "house"] },
  { arpabet: "CH", ipa: "tʃ", azureIpaAliases: ["tʃ", "ʧ"], category: "consonant", place: "postalveolar", manner: "清破擦音", voiced: false, diagram: { tongueX: 38, tongueY: 30, lipRound: 0.6, airflow: "fricative" }, titleZh: "清破擦音 /tʃ/", mouthCueZh: "舌尖抵齿龈后部先阻断气流再爆破摩擦，双唇微圆突出。", l1TrapZh: "双唇未前突，容易与 /tr/ 混淆。", examples: ["cheap", "chair", "watch"] },
  { arpabet: "JH", ipa: "dʒ", azureIpaAliases: ["dʒ", "ʤ"], category: "consonant", place: "postalveolar", manner: "浊破擦音", voiced: true, diagram: { tongueX: 38, tongueY: 30, lipRound: 0.6, airflow: "fricative" }, titleZh: "浊破擦音 /dʒ/", mouthCueZh: "舌位唇形同 /tʃ/，全程伴随声带振动。", l1TrapZh: "词尾 /dʒ/ 容易清化（badge 听成 batch）。", examples: ["job", "page", "judge"] },
  { arpabet: "M", ipa: "m", azureIpaAliases: ["m"], category: "consonant", place: "bilabial", manner: "双唇鼻音", voiced: true, diagram: { tongueX: 20, tongueY: 54, lipRound: 0.25, airflow: "nasal" }, titleZh: "双唇鼻音 /m/", mouthCueZh: "双唇完全闭合，气流从鼻腔共鸣流出，声带振动。", l1TrapZh: "词尾 /m/ 双唇未完全闭合，听成 /n/（same 听成 sane）。", examples: ["map", "time", "same"] },
  { arpabet: "N", ipa: "n", azureIpaAliases: ["n"], category: "consonant", place: "alveolar", manner: "齿龈鼻音", voiced: true, diagram: { tongueX: 30, tongueY: 30, lipRound: 0.15, airflow: "nasal" }, titleZh: "前鼻音 /n/", mouthCueZh: "舌尖紧抵上齿龈，口腔闭合，气流走鼻腔。", l1TrapZh: "与后鼻音 /ŋ/（thin vs thing）混淆，或与 /l/ 混淆。", examples: ["no", "thin", "sin"] },
  { arpabet: "NG", ipa: "ŋ", azureIpaAliases: ["ŋ"], category: "consonant", place: "velar", manner: "软腭后鼻音", voiced: true, diagram: { tongueX: 76, tongueY: 30, lipRound: 0.2, airflow: "nasal" }, titleZh: "后鼻音 /ŋ/", mouthCueZh: "舌尖平放不动，舌后部抬起紧贴软腭，气流走鼻腔，不要额外爆出 /g/。", l1TrapZh: "与前鼻音 /n/ 混淆（sing vs sin），或在词尾多发 /k/ 或 /g/。", examples: ["sing", "thing", "long"] },
  { arpabet: "L", ipa: "l", azureIpaAliases: ["l", "ɫ"], category: "consonant", place: "alveolar", manner: "齿龈边音", voiced: true, diagram: { tongueX: 30, tongueY: 30, lipRound: 0.15, airflow: "oral" }, titleZh: "边音 /l/", mouthCueZh: "舌尖稳抵上齿龈，气流从舌两侧流出；词尾暗 /l/ 舌尖仍需上抬轻触齿龈。", l1TrapZh: "词尾暗 /l/ 偷懒不抬舌尖，变成元音 /oʊ/（feel 听成 few）；或与 /r/ 混淆。", examples: ["light", "lead", "feel"] },
  { arpabet: "R", ipa: "ɹ", azureIpaAliases: ["ɹ", "r"], category: "consonant", place: "postalveolar", manner: "龈后近音", voiced: true, diagram: { tongueX: 46, tongueY: 36, lipRound: 0.55, airflow: "oral" }, titleZh: "卷舌近音 /ɹ/", mouthCueZh: "舌身略后缩、舌尖微卷悬空（绝不碰上颚），双唇略向前收圆。", l1TrapZh: "舌尖碰到齿龈变成 /l/（right 听成 light），或摩擦过重变成中文“日”。", examples: ["right", "read", "around"] },
  { arpabet: "W", ipa: "w", azureIpaAliases: ["w"], category: "consonant", place: "bilabial", manner: "圆唇软腭半元音", voiced: true, diagram: { tongueX: 72, tongueY: 32, lipRound: 0.95, airflow: "oral" }, titleZh: "半元音 /w/", mouthCueZh: "双唇先收圆前突成小孔（不碰牙齿），再迅速滑向后接元音。", l1TrapZh: "常被误用来替代需要咬下唇的 /v/。", examples: ["west", "wine", "work"] },
  { arpabet: "Y", ipa: "j", azureIpaAliases: ["j"], category: "consonant", place: "palatal", manner: "硬腭半元音", voiced: true, diagram: { tongueX: 40, tongueY: 28, lipRound: 0.1, airflow: "oral" }, titleZh: "半元音 /j/", mouthCueZh: "舌前部靠近硬腭，迅速滑向后接元音，不要带摩擦声。", l1TrapZh: "在 /iː/ 前漏读（year 听成 ear）。", examples: ["year", "yes", "use"] },
  { arpabet: "DX", ipa: "ɾ", azureIpaAliases: ["ɾ"], category: "consonant", place: "alveolar", manner: "美式闪音（Flap T）", voiced: true, diagram: { tongueX: 30, tongueY: 32, lipRound: 0.15, airflow: "oral" }, titleZh: "美式闪音 /ɾ/", mouthCueZh: "两元音之间的非重读 t/d，舌尖极快轻弹一下上齿龈，听感近似轻 /d/。", l1TrapZh: "按字母拼写发成生硬送气的 /t/，显得节奏僵硬。", examples: ["water", "better", "data"] },
  { arpabet: "EL", ipa: "l̩", azureIpaAliases: ["l̩"], category: "consonant", place: "alveolar", manner: "成音节边音", voiced: true, diagram: { tongueX: 30, tongueY: 32, lipRound: 0.2, airflow: "oral" }, titleZh: "成音节 /l̩/", mouthCueZh: "直接从前一辅音过渡到舌尖抵齿龈的暗 /l/，不插多余元音。", l1TrapZh: "把 bottle / little 读成带重元音的“博头”。", examples: ["little", "bottle", "table"] },
  { arpabet: "EN", ipa: "n̩", azureIpaAliases: ["n̩"], category: "consonant", place: "alveolar", manner: "成音节鼻音", voiced: true, diagram: { tongueX: 30, tongueY: 30, lipRound: 0.15, airflow: "nasal" }, titleZh: "成音节 /n̩/", mouthCueZh: "舌尖保持抵齿龈，气流直接转入鼻腔释放。", l1TrapZh: "在 button / sudden 中插入过重元音。", examples: ["button", "sudden", "written"] },
];

const BY_ARPABET = new Map<string, PhonemeEntry>();
const BY_IPA = new Map<string, PhonemeEntry>();

for (const entry of PHONEME_INVENTORY) {
  BY_ARPABET.set(entry.arpabet, entry);
  BY_IPA.set(entry.ipa, entry);
  for (const alias of entry.azureIpaAliases) {
    if (!BY_IPA.has(alias)) BY_IPA.set(alias, entry);
  }
}

/**
 * Strip ARPABET lexical stress digits (e.g., `IY1` -> `IY`) and uppercase.
 * Preserves unknown tokens trimmed/uppercased rather than throwing.
 */
export function normalizeArpabet(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  const match = /^([A-Z]+)[012]$/.exec(cleaned);
  return match ? match[1] : cleaned;
}

/** Convert ARPABET (with or without stress digit) to canonical US IPA. */
export function arpabetToIpa(raw: string): string {
  const key = normalizeArpabet(raw);
  return BY_ARPABET.get(key)?.ipa ?? raw;
}

/**
 * Convert an IPA symbol (including Azure IPA output) back to canonical ARPABET.
 * Returns null if the symbol is not in the 44-phoneme US English inventory.
 */
export function ipaToArpabet(raw: string): string | null {
  const cleaned = raw.trim().replace(/^\/|\/$/g, "");
  if (!cleaned) return null;
  const direct = BY_IPA.get(cleaned);
  if (direct) return direct.arpabet;
  // Strip length marks or diacritics as a safe secondary lookup.
  const stripped = cleaned.replace(/[ː:ˈˌ]/g, "");
  return BY_IPA.get(stripped)?.arpabet ?? null;
}

export function getPhoneme(arpabet: string): PhonemeEntry | undefined {
  return BY_ARPABET.get(normalizeArpabet(arpabet));
}

export function canonicalPairKey(expected: string, actual: string): string {
  return `${normalizeArpabet(expected)}:${normalizeArpabet(actual)}`;
}

// ---------------------------------------------------------------------------
// Top-15 L1-Mandarin HVPT Minimal-Pair Catalog (Global Read-Only)
// ---------------------------------------------------------------------------

export interface MinimalPairWord {
  word: string;
  ipa: string;
  glossZh: string;
}

export interface MinimalPairItem {
  id: string;
  target: MinimalPairWord;
  contrast: MinimalPairWord;
  /** Which side is played as the canonical stimulus in a deterministic trial. */
  sentence: string;
}

export interface HvptContrastGroup {
  pairKey: string;
  expected: string;
  actual: string;
  titleZh: string;
  /** Intelligibility impact weight (1.0 - 5.0) for Top-2 priority queue. */
  intelligibilityWeight: number;
  /** Included in the 2-minute cold-start onboarding diagnostic. */
  inOnboardingDiagnostic: boolean;
  contrastTipZh: string;
  items: readonly MinimalPairItem[];
}

export const HVPT_CATALOG: readonly HvptContrastGroup[] = [
  {
    pairKey: "TH:S",
    expected: "TH",
    actual: "S",
    titleZh: "清咬舌 /θ/ vs 齿龈 /s/",
    intelligibilityWeight: 5.0,
    inOnboardingDiagnostic: true,
    contrastTipZh: "/θ/ 舌尖轻伸至上下齿间吹气；/s/ 舌尖缩回齿龈后。",
    items: [
      { id: "th-s-1", target: { word: "think", ipa: "/θɪŋk/", glossZh: "思考" }, contrast: { word: "sink", ipa: "/sɪŋk/", glossZh: "下沉" }, sentence: "I think we should check the sink." },
      { id: "th-s-2", target: { word: "thank", ipa: "/θæŋk/", glossZh: "感谢" }, contrast: { word: "sank", ipa: "/sæŋk/", glossZh: "沉没" }, sentence: "Thank you for noting when it sank." },
      { id: "th-s-3", target: { word: "thick", ipa: "/θɪk/", glossZh: "厚的" }, contrast: { word: "sick", ipa: "/sɪk/", glossZh: "生病的" }, sentence: "The thick report took hours while I was sick." },
      { id: "th-s-4", target: { word: "path", ipa: "/pæθ/", glossZh: "路径" }, contrast: { word: "pass", ipa: "/pæs/", glossZh: "通过" }, sentence: "Follow the clear path to pass the review." },
      { id: "th-s-5", target: { word: "mouth", ipa: "/maʊθ/", glossZh: "嘴巴" }, contrast: { word: "mouse", ipa: "/maʊs/", glossZh: "鼠标" }, sentence: "Keep your mouth relaxed while moving the mouse." },
      { id: "th-s-6", target: { word: "thumb", ipa: "/θʌm/", glossZh: "拇指" }, contrast: { word: "sum", ipa: "/sʌm/", glossZh: "总和" }, sentence: "As a rule of thumb, verify the total sum." },
    ],
  },
  {
    pairKey: "DH:D",
    expected: "DH",
    actual: "D",
    titleZh: "浊咬舌 /ð/ vs 浊爆破 /d/",
    intelligibilityWeight: 4.8,
    inOnboardingDiagnostic: false,
    contrastTipZh: "/ð/ 舌尖轻抵齿间持续摩擦振动；/d/ 舌尖顶齿龈瞬间爆破。",
    items: [
      { id: "dh-d-1", target: { word: "they", ipa: "/ðeɪ/", glossZh: "他们" }, contrast: { word: "day", ipa: "/deɪ/", glossZh: "白天" }, sentence: "They shipped the patch earlier that day." },
      { id: "dh-d-2", target: { word: "then", ipa: "/ðɛn/", glossZh: "然后" }, contrast: { word: "den", ipa: "/dɛn/", glossZh: "窝" }, sentence: "We reviewed the logs, then closed the ticket." },
      { id: "dh-d-3", target: { word: "there", ipa: "/ðɛr/", glossZh: "那里" }, contrast: { word: "dare", ipa: "/dɛr/", glossZh: "敢于" }, sentence: "There is no reason to dare a risky rollout." },
      { id: "dh-d-4", target: { word: "breathe", ipa: "/briːð/", glossZh: "呼吸" }, contrast: { word: "breed", ipa: "/briːd/", glossZh: "品种" }, sentence: "Pause to breathe before answering the question." },
      { id: "dh-d-5", target: { word: "those", ipa: "/ðoʊz/", glossZh: "那些" }, contrast: { word: "doze", ipa: "/doʊz/", glossZh: "打盹" }, sentence: "Those metrics need attention so nobody can doze." },
      { id: "dh-d-6", target: { word: "worthy", ipa: "/ˈwɝði/", glossZh: "值得的" }, contrast: { word: "wordy", ipa: "/ˈwɝdi/", glossZh: "冗长的" }, sentence: "Keep the worthy points without sounding wordy." },
    ],
  },
  {
    pairKey: "V:W",
    expected: "V",
    actual: "W",
    titleZh: "咬唇浊音 /v/ vs 圆唇 /w/",
    intelligibilityWeight: 4.9,
    inOnboardingDiagnostic: true,
    contrastTipZh: "/v/ 上齿必须轻触下唇并振动声带；/w/ 双唇收圆不碰牙齿。",
    items: [
      { id: "v-w-1", target: { word: "vest", ipa: "/vɛst/", glossZh: "背心" }, contrast: { word: "west", ipa: "/wɛst/", glossZh: "西方" }, sentence: "He wore a bright vest heading west." },
      { id: "v-w-2", target: { word: "vine", ipa: "/vaɪn/", glossZh: "藤蔓" }, contrast: { word: "wine", ipa: "/waɪn/", glossZh: "葡萄酒" }, sentence: "The vineyard vine produces dry wine." },
      { id: "v-w-3", target: { word: "veil", ipa: "/veɪl/", glossZh: "面纱" }, contrast: { word: "whale", ipa: "/weɪl/", glossZh: "鲸鱼" }, sentence: "A thin veil of mist hid the whale." },
      { id: "v-w-4", target: { word: "vary", ipa: "/ˈvɛri/", glossZh: "变化" }, contrast: { word: "wary", ipa: "/ˈwɛri/", glossZh: "谨慎的" }, sentence: "Results vary, so stay wary of averages." },
      { id: "v-w-5", target: { word: "vent", ipa: "/vɛnt/", glossZh: "通风口" }, contrast: { word: "went", ipa: "/wɛnt/", glossZh: "去过" }, sentence: "Air went smoothly through the side vent." },
      { id: "v-w-6", target: { word: "verse", ipa: "/vɝs/", glossZh: "诗节" }, contrast: { word: "worse", ipa: "/wɝs/", glossZh: "更糟" }, sentence: "The second verse sounded worse than the first." },
    ],
  },
  {
    pairKey: "IY:IH",
    expected: "IY",
    actual: "IH",
    titleZh: "长紧元音 /iː/ vs 短松元音 /ɪ/",
    intelligibilityWeight: 4.9,
    inOnboardingDiagnostic: true,
    contrastTipZh: "/iː/ 咧嘴紧绷拉长；/ɪ/ 嘴唇放松短促，不是短版 /iː/。",
    items: [
      { id: "iy-ih-1", target: { word: "sheep", ipa: "/ʃiːp/", glossZh: "绵羊" }, contrast: { word: "ship", ipa: "/ʃɪp/", glossZh: "轮船/交付" }, sentence: "We need to ship the release before counting sheep." },
      { id: "iy-ih-2", target: { word: "leave", ipa: "/liːv/", glossZh: "离开" }, contrast: { word: "live", ipa: "/lɪv/", glossZh: "居住" }, sentence: "I live nearby and leave early for meetings." },
      { id: "iy-ih-3", target: { word: "seat", ipa: "/siːt/", glossZh: "座位" }, contrast: { word: "sit", ipa: "/sɪt/", glossZh: "坐下" }, sentence: "Please take a seat and sit comfortably." },
      { id: "iy-ih-4", target: { word: "reach", ipa: "/riːtʃ/", glossZh: "到达" }, contrast: { word: "rich", ipa: "/rɪtʃ/", glossZh: "丰富的" }, sentence: "We can reach a rich solution this sprint." },
      { id: "iy-ih-5", target: { word: "feel", ipa: "/fiːl/", glossZh: "感觉" }, contrast: { word: "fill", ipa: "/fɪl/", glossZh: "填满" }, sentence: "I feel ready to fill the gap." },
      { id: "iy-ih-6", target: { word: "heat", ipa: "/hiːt/", glossZh: "热量" }, contrast: { word: "hit", ipa: "/hɪt/", glossZh: "命中" }, sentence: "The heat wave hit the whole region." },
    ],
  },
  {
    pairKey: "AE:EH",
    expected: "AE",
    actual: "EH",
    titleZh: "梅花音 /æ/ vs 中前元音 /ɛ/",
    intelligibilityWeight: 4.5,
    inOnboardingDiagnostic: false,
    contrastTipZh: "/æ/ 下巴明显张大（两指宽）；/ɛ/ 开口约一指宽。",
    items: [
      { id: "ae-eh-1", target: { word: "bad", ipa: "/bæd/", glossZh: "糟糕的" }, contrast: { word: "bed", ipa: "/bɛd/", glossZh: "床" }, sentence: "A bad night in bed ruins morning focus." },
      { id: "ae-eh-2", target: { word: "man", ipa: "/mæn/", glossZh: "男人" }, contrast: { word: "men", ipa: "/mɛn/", glossZh: "男人们" }, sentence: "One man spoke for all the men on stage." },
      { id: "ae-eh-3", target: { word: "pan", ipa: "/pæn/", glossZh: "平底锅" }, contrast: { word: "pen", ipa: "/pɛn/", glossZh: "钢笔" }, sentence: "Put down the pen and check the pan." },
      { id: "ae-eh-4", target: { word: "track", ipa: "/træk/", glossZh: "追踪" }, contrast: { word: "trek", ipa: "/trɛk/", glossZh: "长途跋涉" }, sentence: "We track every milestone on this trek." },
      { id: "ae-eh-5", target: { word: "salary", ipa: "/ˈsæləri/", glossZh: "薪水" }, contrast: { word: "celery", ipa: "/ˈsɛləri/", glossZh: "芹菜" }, sentence: "Compare the salary package carefully." },
      { id: "ae-eh-6", target: { word: "band", ipa: "/bænd/", glossZh: "分数段" }, contrast: { word: "bend", ipa: "/bɛnd/", glossZh: "弯曲" }, sentence: "Aim for a higher band without bending the rules." },
    ],
  },
  {
    pairKey: "R:L",
    expected: "R",
    actual: "L",
    titleZh: "卷舌 /ɹ/ vs 边音 /l/",
    intelligibilityWeight: 4.7,
    inOnboardingDiagnostic: true,
    contrastTipZh: "/ɹ/ 舌尖卷起悬空不碰上颚且微圆唇；/l/ 舌尖稳抵上齿龈。",
    items: [
      { id: "r-l-1", target: { word: "right", ipa: "/raɪt/", glossZh: "正确" }, contrast: { word: "light", ipa: "/laɪt/", glossZh: "轻/灯光" }, sentence: "Turn right at the traffic light." },
      { id: "r-l-2", target: { word: "read", ipa: "/riːd/", glossZh: "阅读" }, contrast: { word: "lead", ipa: "/liːd/", glossZh: "带领" }, sentence: "Read the brief before you lead the meeting." },
      { id: "r-l-3", target: { word: "rate", ipa: "/reɪt/", glossZh: "速率" }, contrast: { word: "late", ipa: "/leɪt/", glossZh: "迟到" }, sentence: "At this rate we will not be late." },
      { id: "r-l-4", target: { word: "correct", ipa: "/kəˈrɛkt/", glossZh: "纠正" }, contrast: { word: "collect", ipa: "/kəˈlɛkt/", glossZh: "收集" }, sentence: "Collect the samples and correct the errors." },
      { id: "r-l-5", target: { word: "grass", ipa: "/ɡræs/", glossZh: "草地" }, contrast: { word: "glass", ipa: "/ɡlæs/", glossZh: "玻璃" }, sentence: "Set the glass beside the grass." },
      { id: "r-l-6", target: { word: "pray", ipa: "/preɪ/", glossZh: "祈祷" }, contrast: { word: "play", ipa: "/pleɪ/", glossZh: "播放/玩" }, sentence: "Press play to hear the recording again." },
    ],
  },
  {
    pairKey: "UW:UH",
    expected: "UW",
    actual: "UH",
    titleZh: "长圆唇 /uː/ vs 短松 /ʊ/",
    intelligibilityWeight: 4.2,
    inOnboardingDiagnostic: false,
    contrastTipZh: "/uː/ 双唇撅圆拉长；/ʊ/ 双唇放松短促。",
    items: [
      { id: "uw-uh-1", target: { word: "fool", ipa: "/fuːl/", glossZh: "愚弄" }, contrast: { word: "full", ipa: "/fʊl/", glossZh: "满的" }, sentence: "Never fool yourself when the queue is full." },
      { id: "uw-uh-2", target: { word: "pool", ipa: "/puːl/", glossZh: "池子" }, contrast: { word: "pull", ipa: "/pʊl/", glossZh: "拉取" }, sentence: "Pull the latest data from the shared pool." },
      { id: "uw-uh-3", target: { word: "suit", ipa: "/suːt/", glossZh: "适合/西装" }, contrast: { word: "soot", ipa: "/sʊt/", glossZh: "煤烟" }, sentence: "This plan should suit the team." },
      { id: "uw-uh-4", target: { word: "luke", ipa: "/luːk/", glossZh: "人名" }, contrast: { word: "look", ipa: "/lʊk/", glossZh: "查看" }, sentence: "Take a close look at the metrics." },
      { id: "uw-uh-5", target: { word: "stewed", ipa: "/stuːd/", glossZh: "炖的" }, contrast: { word: "stood", ipa: "/stʊd/", glossZh: "站立" }, sentence: "She stood firmly behind the proposal." },
      { id: "uw-uh-6", target: { word: "wooed", ipa: "/wuːd/", glossZh: "争取" }, contrast: { word: "wood", ipa: "/wʊd/", glossZh: "木头" }, sentence: "The cabinet is built from solid wood." },
    ],
  },
  {
    pairKey: "NG:N",
    expected: "NG",
    actual: "N",
    titleZh: "后鼻音 /ŋ/ vs 前鼻音 /n/",
    intelligibilityWeight: 4.4,
    inOnboardingDiagnostic: false,
    contrastTipZh: "/ŋ/ 舌后抬贴软腭、舌尖不动；/n/ 舌尖抵上齿龈。",
    items: [
      { id: "ng-n-1", target: { word: "thing", ipa: "/θɪŋ/", glossZh: "事情" }, contrast: { word: "thin", ipa: "/θɪn/", glossZh: "薄的" }, sentence: "The main thing is keeping the margin thin." },
      { id: "ng-n-2", target: { word: "sing", ipa: "/sɪŋ/", glossZh: "唱歌" }, contrast: { word: "sin", ipa: "/sɪn/", glossZh: "过错" }, sentence: "Listen closely when they sing." },
      { id: "ng-n-3", target: { word: "wing", ipa: "/wɪŋ/", glossZh: "机翼" }, contrast: { word: "win", ipa: "/wɪn/", glossZh: "获胜" }, sentence: "A clear plan helps the team win." },
      { id: "ng-n-4", target: { word: "rang", ipa: "/ræŋ/", glossZh: "响铃" }, contrast: { word: "ran", ipa: "/ræn/", glossZh: "跑/运行" }, sentence: "The alarm rang right after the script ran." },
      { id: "ng-n-5", target: { word: "bang", ipa: "/bæŋ/", glossZh: "巨响" }, contrast: { word: "ban", ipa: "/bæn/", glossZh: "禁止" }, sentence: "The policy ban took effect immediately." },
      { id: "ng-n-6", target: { word: "ping", ipa: "/pɪŋ/", glossZh: "探测" }, contrast: { word: "pin", ipa: "/pɪn/", glossZh: "固定" }, sentence: "Pin the version and ping the service." },
    ],
  },
  {
    pairKey: "SH:S",
    expected: "SH",
    actual: "S",
    titleZh: "圆唇 /ʃ/ vs 展唇 /s/",
    intelligibilityWeight: 4.1,
    inOnboardingDiagnostic: false,
    contrastTipZh: "/ʃ/ 双唇前突微圆、舌叶后移；/s/ 嘴角自然展平。",
    items: [
      { id: "sh-s-1", target: { word: "she", ipa: "/ʃiː/", glossZh: "她" }, contrast: { word: "see", ipa: "/siː/", glossZh: "看见" }, sentence: "She can see the trend clearly." },
      { id: "sh-s-2", target: { word: "short", ipa: "/ʃɔːrt/", glossZh: "简短的" }, contrast: { word: "sort", ipa: "/sɔːrt/", glossZh: "排序" }, sentence: "Sort the list and keep the update short." },
      { id: "sh-s-3", target: { word: "sheet", ipa: "/ʃiːt/", glossZh: "表格" }, contrast: { word: "seat", ipa: "/siːt/", glossZh: "座位" }, sentence: "Review the balance sheet from your seat." },
      { id: "sh-s-4", target: { word: "shock", ipa: "/ʃɑːk/", glossZh: "震惊" }, contrast: { word: "sock", ipa: "/sɑːk/", glossZh: "袜子" }, sentence: "The outage came as a shock." },
      { id: "sh-s-5", target: { word: "shell", ipa: "/ʃɛl/", glossZh: "终端/外壳" }, contrast: { word: "sell", ipa: "/sɛl/", glossZh: "销售" }, sentence: "Run the shell command before we sell." },
      { id: "sh-s-6", target: { word: "shift", ipa: "/ʃɪft/", glossZh: "切换" }, contrast: { word: "sift", ipa: "/sɪft/", glossZh: "筛选" }, sentence: "Sift the logs before the shift handoff." },
    ],
  },
  {
    pairKey: "D:T",
    expected: "D",
    actual: "T",
    titleZh: "词尾浊音 /d/ vs 清音 /t/",
    intelligibilityWeight: 4.6,
    inOnboardingDiagnostic: true,
    contrastTipZh: "词尾 /d/ 不仅要轻带声带振动，更关键是把前面的元音拉长约 1.5 倍。",
    items: [
      { id: "d-t-1", target: { word: "need", ipa: "/niːd/", glossZh: "需要" }, contrast: { word: "neat", ipa: "/niːt/", glossZh: "整洁" }, sentence: "We need a neat summary for leadership." },
      { id: "d-t-2", target: { word: "code", ipa: "/koʊd/", glossZh: "代码" }, contrast: { word: "coat", ipa: "/koʊt/", glossZh: "外套" }, sentence: "Ship the clean code before grabbing your coat." },
      { id: "d-t-3", target: { word: "ride", ipa: "/raɪd/", glossZh: "乘车" }, contrast: { word: "write", ipa: "/raɪt/", glossZh: "书写" }, sentence: "Write the notes during the train ride." },
      { id: "d-t-4", target: { word: "build", ipa: "/bɪld/", glossZh: "构建" }, contrast: { word: "built", ipa: "/bɪlt/", glossZh: "已构建" }, sentence: "We build what the design team built last quarter." },
      { id: "d-t-5", target: { word: "card", ipa: "/kɑːrd/", glossZh: "卡片" }, contrast: { word: "cart", ipa: "/kɑːrt/", glossZh: "推车" }, sentence: "Tap the card before leaving the cart." },
      { id: "d-t-6", target: { word: "seed", ipa: "/siːd/", glossZh: "种子" }, contrast: { word: "seat", ipa: "/siːt/", glossZh: "座位" }, sentence: "Seed the database from the test seat." },
    ],
  },
  {
    pairKey: "Z:S",
    expected: "Z",
    actual: "S",
    titleZh: "词尾浊摩擦 /z/ vs 清摩擦 /s/",
    intelligibilityWeight: 4.3,
    inOnboardingDiagnostic: false,
    contrastTipZh: "/z/ 前元音拉长且全程喉部振动，区别动词/复数词尾与清音词。",
    items: [
      { id: "z-s-1", target: { word: "eyes", ipa: "/aɪz/", glossZh: "眼睛" }, contrast: { word: "ice", ipa: "/aɪs/", glossZh: "冰" }, sentence: "Keep your eyes on the ice warning." },
      { id: "z-s-2", target: { word: "prize", ipa: "/praɪz/", glossZh: "奖品" }, contrast: { word: "price", ipa: "/praɪs/", glossZh: "价格" }, sentence: "Check the price before claiming the prize." },
      { id: "z-s-3", target: { word: "raise", ipa: "/reɪz/", glossZh: "提出/提高" }, contrast: { word: "race", ipa: "/reɪs/", glossZh: "竞赛" }, sentence: "Raise the concern before the release race." },
      { id: "z-s-4", target: { word: "lose", ipa: "/luːz/", glossZh: "丢失" }, contrast: { word: "loose", ipa: "/luːs/", glossZh: "松散的" }, sentence: "Do not lose track of loose requirements." },
      { id: "z-s-5", target: { word: "buzz", ipa: "/bʌz/", glossZh: "嗡嗡声" }, contrast: { word: "bus", ipa: "/bʌs/", glossZh: "公交车" }, sentence: "The phone gave a buzz on the bus." },
      { id: "z-s-6", target: { word: "use", ipa: "/juːz/", glossZh: "使用(动)" }, contrast: { word: "use", ipa: "/juːs/", glossZh: "用途(名)" }, sentence: "We use the tool for daily use." },
    ],
  },
  {
    pairKey: "B:P",
    expected: "B",
    actual: "P",
    titleZh: "词尾浊爆破 /b/ vs 清爆破 /p/",
    intelligibilityWeight: 3.9,
    inOnboardingDiagnostic: false,
    contrastTipZh: "词尾 /b/ 前元音明显拉长且不强送气；/p/ 前元音短促。",
    items: [
      { id: "b-p-1", target: { word: "cab", ipa: "/kæb/", glossZh: "出租车" }, contrast: { word: "cap", ipa: "/kæp/", glossZh: "上限/帽子" }, sentence: "Set a daily cap on cab expenses." },
      { id: "b-p-2", target: { word: "lab", ipa: "/læb/", glossZh: "实验室" }, contrast: { word: "lap", ipa: "/læp/", glossZh: "一圈" }, sentence: "Finish one lap around the lab." },
      { id: "b-p-3", target: { word: "rib", ipa: "/rɪb/", glossZh: "肋骨" }, contrast: { word: "rip", ipa: "/rɪp/", glossZh: "撕裂" }, sentence: "Avoid any rip in the fabric." },
      { id: "b-p-4", target: { word: "tab", ipa: "/tæb/", glossZh: "标签页" }, contrast: { word: "tap", ipa: "/tæp/", glossZh: "轻点" }, sentence: "Tap the tab to inspect the report." },
      { id: "b-p-5", target: { word: "robe", ipa: "/roʊb/", glossZh: "长袍" }, contrast: { word: "rope", ipa: "/roʊp/", glossZh: "绳子" }, sentence: "Tie the rope neatly." },
      { id: "b-p-6", target: { word: "cub", ipa: "/kʌb/", glossZh: "幼兽" }, contrast: { word: "cup", ipa: "/kʌp/", glossZh: "杯子" }, sentence: "Grab a cup before the standup." },
    ],
  },
  {
    pairKey: "EY:EH",
    expected: "EY",
    actual: "EH",
    titleZh: "双元音 /eɪ/ vs 单元音 /ɛ/",
    intelligibilityWeight: 4.0,
    inOnboardingDiagnostic: false,
    contrastTipZh: "/eɪ/ 要清晰滑向 /ɪ/，避免停在 /ɛ/ 处截断。",
    items: [
      { id: "ey-eh-1", target: { word: "late", ipa: "/leɪt/", glossZh: "迟到" }, contrast: { word: "let", ipa: "/lɛt/", glossZh: "允许" }, sentence: "Let us know if you will be late." },
      { id: "ey-eh-2", target: { word: "main", ipa: "/meɪn/", glossZh: "主要的" }, contrast: { word: "men", ipa: "/mɛn/", glossZh: "人们" }, sentence: "The main branch is ready for review." },
      { id: "ey-eh-3", target: { word: "pain", ipa: "/peɪn/", glossZh: "痛点" }, contrast: { word: "pen", ipa: "/pɛn/", glossZh: "钢笔" }, sentence: "Note the key pain point with a pen." },
      { id: "ey-eh-4", target: { word: "gate", ipa: "/ɡeɪt/", glossZh: "门禁" }, contrast: { word: "get", ipa: "/ɡɛt/", glossZh: "获取" }, sentence: "Get approval before passing the gate." },
      { id: "ey-eh-5", target: { word: "taste", ipa: "/teɪst/", glossZh: "体验/味道" }, contrast: { word: "test", ipa: "/tɛst/", glossZh: "测试" }, sentence: "Run the full test before shipping." },
      { id: "ey-eh-6", target: { word: "paper", ipa: "/ˈpeɪpər/", glossZh: "论文/文档" }, contrast: { word: "pepper", ipa: "/ˈpɛpər/", glossZh: "胡椒" }, sentence: "Summarize the paper in three bullets." },
    ],
  },
  {
    pairKey: "OW:AO",
    expected: "OW",
    actual: "AO",
    titleZh: "双元音 /oʊ/ vs 单元音 /ɔː/",
    intelligibilityWeight: 3.8,
    inOnboardingDiagnostic: false,
    contrastTipZh: "/oʊ/ 末尾双唇要明显收小滑向 /ʊ/；/ɔː/ 保持开口圆唇不滑动。",
    items: [
      { id: "ow-ao-1", target: { word: "low", ipa: "/loʊ/", glossZh: "低的" }, contrast: { word: "law", ipa: "/lɔː/", glossZh: "法律" }, sentence: "Keep latency low while following the law." },
      { id: "ow-ao-2", target: { word: "coat", ipa: "/koʊt/", glossZh: "外套" }, contrast: { word: "caught", ipa: "/kɔːt/", glossZh: "捕获" }, sentence: "The guard caught the bug early." },
      { id: "ow-ao-3", target: { word: "boat", ipa: "/boʊt/", glossZh: "小船" }, contrast: { word: "bought", ipa: "/bɔːt/", glossZh: "买了" }, sentence: "They bought a ticket for the boat." },
      { id: "ow-ao-4", target: { word: "flow", ipa: "/floʊ/", glossZh: "流程" }, contrast: { word: "flaw", ipa: "/flɔː/", glossZh: "缺陷" }, sentence: "Fix the flaw in the onboarding flow." },
      { id: "ow-ao-5", target: { word: "note", ipa: "/noʊt/", glossZh: "笔记" }, contrast: { word: "naught", ipa: "/nɔːt/", glossZh: "零" }, sentence: "Leave a clear note on the ticket." },
      { id: "ow-ao-6", target: { word: "coal", ipa: "/koʊl/", glossZh: "煤炭" }, contrast: { word: "call", ipa: "/kɔːl/", glossZh: "通话" }, sentence: "Schedule a short call tomorrow." },
    ],
  },
  {
    pairKey: "F:HH",
    expected: "F",
    actual: "HH",
    titleZh: "唇齿 /f/ vs 声门 /h/",
    intelligibilityWeight: 3.7,
    inOnboardingDiagnostic: false,
    contrastTipZh: "/f/ 上齿轻触下唇摩擦；/h/ 唇齿完全分离，纯声门呼气。",
    items: [
      { id: "f-hh-1", target: { word: "fan", ipa: "/fæn/", glossZh: "风扇/粉丝" }, contrast: { word: "hand", ipa: "/hænd/", glossZh: "手" }, sentence: "Raise your hand if you are a fan." },
      { id: "f-hh-2", target: { word: "feet", ipa: "/fiːt/", glossZh: "脚" }, contrast: { word: "heat", ipa: "/hiːt/", glossZh: "热量" }, sentence: "Feel the heat under your feet." },
      { id: "f-hh-3", target: { word: "fail", ipa: "/feɪl/", glossZh: "失败" }, contrast: { word: "hail", ipa: "/heɪl/", glossZh: "冰雹" }, sentence: "Tests fail fast when inputs are invalid." },
      { id: "f-hh-4", target: { word: "fold", ipa: "/foʊld/", glossZh: "折叠" }, contrast: { word: "hold", ipa: "/hoʊld/", glossZh: "保持" }, sentence: "Hold the release until checks pass." },
      { id: "f-hh-5", target: { word: "four", ipa: "/fɔːr/", glossZh: "四" }, contrast: { word: "hall", ipa: "/hɔːl/", glossZh: "大厅" }, sentence: "Meet at four in the main hall." },
      { id: "f-hh-6", target: { word: "fund", ipa: "/fʌnd/", glossZh: "资金" }, contrast: { word: "hunt", ipa: "/hʌnt/", glossZh: "搜寻" }, sentence: "Secure the fund before the bug hunt." },
    ],
  },
];

const HVPT_BY_KEY = new Map<string, HvptContrastGroup>(
  HVPT_CATALOG.map(group => [group.pairKey, group]),
);

export function getHvptGroup(pairKey: string): HvptContrastGroup | undefined {
  const parts = pairKey.split(":");
  if (parts.length !== 2) return undefined;
  return HVPT_BY_KEY.get(canonicalPairKey(parts[0], parts[1]));
}

export function getHvptItem(itemId: string): { group: HvptContrastGroup; item: MinimalPairItem } | undefined {
  for (const group of HVPT_CATALOG) {
    const item = group.items.find(row => row.id === itemId);
    if (item) return { group, item };
  }
  return undefined;
}

/**
 * 2-minute cold-start onboarding diagnostic: 10 items (2 per top-5 L1-Mandarin
 * high-impact contrast) so new multi-tenant learners immediately build their
 * pronunciation target queue without needing Stage B NC detector data.
 */
export function getOnboardingDiagnosticItems(): Array<{
  pairKey: string;
  expected: string;
  actual: string;
  titleZh: string;
  item: MinimalPairItem;
}> {
  const out: Array<{
    pairKey: string;
    expected: string;
    actual: string;
    titleZh: string;
    item: MinimalPairItem;
  }> = [];
  for (const group of HVPT_CATALOG) {
    if (!group.inOnboardingDiagnostic) continue;
    for (const item of group.items.slice(0, 2)) {
      out.push({
        pairKey: group.pairKey,
        expected: group.expected,
        actual: group.actual,
        titleZh: group.titleZh,
        item,
      });
    }
  }
  return out;
}

export function intelligibilityWeightFor(expected: string, actual: string): number {
  return HVPT_BY_KEY.get(canonicalPairKey(expected, actual))?.intelligibilityWeight ?? 2.5;
}

// ---------------------------------------------------------------------------
// Phase 2: 60-Second Diagnostic Read-Aloud Pack (3 phonetically rich sentences)
// ---------------------------------------------------------------------------

export interface DiagnosticSentence {
  id: string;
  titleZh: string;
  sentence: string;
  focusPairs: readonly string[];
}

export const DIAGNOSTIC_SENTENCES: readonly DiagnosticSentence[] = [
  {
    id: "diag-1",
    titleZh: "诊断句 1：咬舌音 /θ/ /ð/ 与长短元音 /iː/ /ɪ/",
    sentence: "I think they need to ship these three thick sheets before we leave.",
    focusPairs: ["TH:S", "DH:D", "IY:IH"],
  },
  {
    id: "diag-2",
    titleZh: "诊断句 2：/v/ /w/、卷舌 /ɹ/ /l/ 与前后鼻音 /ŋ/ /n/",
    sentence: "Very clear weekly reviews really help the team bring the right plan along.",
    focusPairs: ["V:W", "R:L", "NG:N"],
  },
  {
    id: "diag-3",
    titleZh: "诊断句 3：词尾浊辅音 /d/ /z/、梅花音 /æ/ 与双元音节奏",
    sentence: "We checked the bad code, raised the main gate, and saved a solid note.",
    focusPairs: ["D:T", "Z:S", "AE:EH", "EY:EH", "OW:AO"],
  },
];

export function getDiagnosticSentence(id: string): DiagnosticSentence | undefined {
  return DIAGNOSTIC_SENTENCES.find(row => row.id === id);
}
