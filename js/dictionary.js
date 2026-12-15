/**
 * js/dictionary.js
 * 初心者向けビジュアル「麻雀辞書」データ（牌の読み方・分類・形と待ち・ルール用語）
 *
 * 依存: js/tiles.js
 * 名前空間: window.Mahjong.Dictionary
 * ES Modules 不使用（file:// プロトコルでそのまま動作）
 */
(function (root) {
  'use strict';

  var Mahjong = (root.Mahjong = root.Mahjong || {});
  var Tiles = Mahjong.Tiles;

  if (!Tiles) {
    throw new Error('Mahjong.Tiles must be loaded before js/dictionary.js');
  }

  /**
   * 検索文字列の正規化（全角カタカナ→ひらがな、英数小文字化、空白除去）
   */
  function normalizeQuery(str) {
    if (!str) return '';
    return String(str)
      .trim()
      .toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, function (ch) {
        return String.fromCharCode(ch.charCodeAt(0) - 0x60);
      })
      .replace(/[ー－―‐]/g, 'ー')
      .replace(/\s+/g, '');
  }

  // =========================================================================
  // タブ1：牌の種類と読み方（全34種＋赤ドラ3種）
  // =========================================================================
  var NUMBER_READINGS = Object.freeze([
    { num: 1, kanji: '一', reading: 'イー', hira: 'いー' },
    { num: 2, kanji: '二', reading: 'リャン', hira: 'りゃん' },
    { num: 3, kanji: '三', reading: 'サン', hira: 'さん' },
    { num: 4, kanji: '四', reading: 'スー', hira: 'すー' },
    { num: 5, kanji: '五', reading: 'ウー', hira: 'うー' },
    { num: 6, kanji: '六', reading: 'ロー', hira: 'ろー' },
    { num: 7, kanji: '七', reading: 'チー', hira: 'ちー' },
    { num: 8, kanji: '八', reading: 'パー', hira: 'ぱー' },
    { num: 9, kanji: '九', reading: 'キュー（チュー）', hira: 'きゅーちゅー' }
  ]);

  var TILE_SECTIONS = Object.freeze([
    {
      id: 'manzu',
      title: '萬子（マンズ／ワンズ）',
      badge: '数牌・9種＋赤5',
      origin: '昔の中国の「お金の単位（一萬〜九萬）」が由来。漢数字＋「萬」の文字で書かれています。',
      tip: '見分けのコツ：「一萬（イーマン）」と「七萬（チーマン）」は少し似ているので、左上の数字も合わせて確認しましょう。',
      codes: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '0m']
    },
    {
      id: 'pinzu',
      title: '筒子（ピンズ）',
      badge: '数牌・9種＋赤5',
      origin: '丸い「硬貨（銅銭）」の形が由来。描かれている丸の数がそのまま数字になります。',
      tip: '見分けのコツ：一筒（イーピン）だけ大きな花模様ですが、2〜9は丸の個数を数えるだけで読めます。',
      codes: ['1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p', '0p']
    },
    {
      id: 'souzu',
      title: '索子（ソーズ）',
      badge: '数牌・9種＋赤5',
      origin: '硬貨の穴に通す「縄・竹の束」が由来。棒の本数がそのまま数字になります。',
      tip: '注目ポイント：一索（イーソー）だけ竹ではなく「鳥（孔雀）」の絵が描かれています！',
      codes: ['1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '0s']
    },
    {
      id: 'winds',
      title: '風牌（フォンパイ／カゼハイ）',
      badge: '字牌・4種',
      origin: '方位を表す「東・南・西・北」の4種。数字ではないため階段（順子）は作れません。',
      tip: '重要ルール：「東（トン）→ 南（ナン）→ 西（シャー）→ 北（ペー）→ 東」の順番が、親の移動やドラ表示牌の循環で使われます！',
      codes: ['1z', '2z', '3z', '4z']
    },
    {
      id: 'dragons',
      title: '三元牌（サンゲンパイ）',
      badge: '字牌・3種',
      origin: '「白（ハク）・發（ハツ）・中（チュン）」の3種。どの席に座っていても常に役牌になります。',
      tip: '重要ルール：3枚集めれば（ポンでもOK！）確実に1飜の「役牌」が成立。ドラ表示の順番は「白 → 發 → 中 → 白」です！',
      codes: ['5z', '6z', '7z']
    },
    {
      id: 'red_dora',
      title: '赤牌（赤ドラ）',
      badge: '特殊ドラ・各1枚（計3枚）',
      origin: '通常の五萬・五筒・五索のうち各1枚が赤く塗られた牌（雀魂でも採用される標準ルール）。',
      tip: '注意：手牌・副露にあるだけで1枚につき＋1飜になりますが、ドラだけでは「役なし」となりアガれません。',
      codes: ['0m', '0p', '0s']
    }
  ]);

  // 牌ごとの詳細＆検索インデックス（全34種＋赤3種＝37項目）
  var TILE_CUSTOM_READINGS = Object.freeze({
    '9m': 'キューマン（チューマン）',
    '9p': 'キューピン（チューピン）',
    '9s': 'キューソー（チューソー）'
  });

  function buildTileDetail(code) {
    var def = Tiles.getTileType(code);
    var isRed = Tiles.isRedTile(code);
    var doraNext = Tiles.getDoraFromIndicator(code);
    var displayName = isRed ? ('赤' + def.name) : def.name;
    var baseReading = TILE_CUSTOM_READINGS[def.code] || def.reading;
    var reading = isRed ? ('アカ' + baseReading) : baseReading;

    var mainGroup = def.isHonor ? '字牌（ジハイ）' : '数牌（シューパイ）';
    var subGroup = def.isHonor
      ? (def.isWind ? '風牌・么九牌' : '三元牌・么九牌')
      : (def.isTerminal ? '老頭牌（1・9）・么九牌' : '中張牌（2〜8・タンヤオOK）');

    var note = '';
    if (isRed) {
      note = '持っているだけで＋1飜になる赤ドラです（ドラのみではアガれません）。';
    } else if (def.code === '1s') {
      note = '索子の1だけ竹ではなく鳥の絵柄です。1・9牌のためタンヤオには使えません。';
    } else if (def.isDragon) {
      note = '三元牌はどの席でも3枚揃えると必ず「役牌（1飜）」になります（ポンOK）。';
    } else if (def.isWind) {
      note = '場風（東場なら東）または自分の風牌を3枚揃えると「役牌（1飜）」になります。';
    } else if (def.isTerminal) {
      note = '1・9の端牌は片側にしか階段を作れないため、序盤に孤立していれば切りやすい牌です。';
    } else {
      note = '2〜8の中張牌は両側に繋がりやすく、断么九（タンヤオ）の材料になります。';
    }

    var keywords = [
      code,
      def.code,
      displayName,
      def.name,
      def.suitName,
      reading,
      def.reading,
      mainGroup,
      subGroup,
      isRed ? 'あかどら あかぱい あか5' : '',
      def.isWind ? 'かぜはい ふぉんぱい' : '',
      def.isDragon ? 'さんげんぱい やくはい' : '',
      def.isYaochu ? 'やおちゅうはい' : 'ちゅんちゃんぱい たんやお'
    ].join(' ');

    return Object.freeze({
      code: code,
      typeId: def.typeId,
      isRed: isRed,
      name: displayName,
      reading: reading,
      suitName: def.suitName,
      mainGroup: mainGroup,
      subGroup: subGroup,
      doraNextCode: doraNext.code,
      doraNextName: doraNext.name,
      doraNextReading: doraNext.reading,
      note: note,
      searchIndex: normalizeQuery(keywords)
    });
  }

  var ALL_TILE_DETAILS = [];
  var TILE_DETAIL_BY_CODE = Object.create(null);
  (function initTileDetails() {
    var allCodes = [];
    for (var i = 0; i < Tiles.TILE_TYPES.length; i++) {
      allCodes.push(Tiles.TILE_TYPES[i].code);
    }
    allCodes.push('0m', '0p', '0s');
    for (var j = 0; j < allCodes.length; j++) {
      var detail = buildTileDetail(allCodes[j]);
      ALL_TILE_DETAILS.push(detail);
      TILE_DETAIL_BY_CODE[detail.code] = detail;
    }
    Object.freeze(ALL_TILE_DETAILS);
  })();

  function getTileDetail(tileOrCode) {
    var isRed = Tiles.isRedTile(tileOrCode);
    var def = Tiles.getTileType(tileOrCode);
    var key = isRed ? ('0' + def.suit) : def.code;
    return TILE_DETAIL_BY_CODE[key] || buildTileDetail(key);
  }

  // =========================================================================
  // タブ2：牌のグループ分け（役づくりで必須の分類）
  // =========================================================================
  var GROUP_CLASSIFICATIONS = Object.freeze([
    {
      id: 'shupai',
      name: '数牌（シューパイ）',
      reading: 'シューパイ',
      countLabel: '27種 × 4枚 ＝ 108枚',
      tone: 'sky',
      desc: '萬子・筒子・索子の1〜9の数字がついた牌すべて。同じ種類の連続した3枚で「階段（順子）」を作れます。',
      tip: '麻雀牌の約8割が数牌。手牌づくりの主役です！',
      tiles: ['1m', '5m', '9m', '2p', '5p', '8p', '1s', '5s', '9s'],
      keywords: '数牌 シューパイ しゅーぱい 萬子 筒子 索子 数字'
    },
    {
      id: 'jihai',
      name: '字牌（ジハイ）',
      reading: 'ジハイ',
      countLabel: '7種 × 4枚 ＝ 28枚',
      tone: 'purple',
      desc: '風牌（東南西北）と三元牌（白發中）の合計7種類。階段（順子）は作れず、同じ牌を集めることしかできません。',
      tip: '役牌（白・發・中・自風・場風）以外の孤立字牌は、真っ先に切るのが基本の型！',
      tiles: ['1z', '2z', '3z', '4z', '5z', '6z', '7z'],
      keywords: '字牌 ジハイ じはい 風牌 三元牌 東南西北 白發中 役牌'
    },
    {
      id: 'chunchanpai',
      name: '中張牌（チュンチャンパイ）',
      reading: 'チュンチャンパイ',
      countLabel: '21種 × 4枚 ＝ 84枚',
      tone: 'emerald',
      desc: '萬子・筒子・索子の「2〜8」の真ん中の数牌だけを指します。前後どちらにも繋がりやすく順子を作りやすい牌です。',
      tip: '中張牌だけで14枚を揃えると、定番役「断么九（タンヤオ・1飜）」が成立します！',
      tiles: ['2m', '3m', '4m', '5m', '6m', '7m', '8m', '5p', '5s'],
      keywords: '中張牌 チュンチャンパイ ちゅんちゃんぱい タンヤオ 断么九 2から8 真ん中'
    },
    {
      id: 'yaochuhai',
      name: '么九牌（ヤオチュウハイ）',
      reading: 'ヤオチュウハイ',
      countLabel: '13種 × 4枚 ＝ 52枚',
      tone: 'amber',
      desc: '「1と9の数牌（6種）」＋「字牌すべて（7種）」の合計13種類。タンヤオでは1枚も使えない牌の総称です。',
      tip: '13種をすべて1枚ずつ集めると役満「国士無双」、第1ツモで9種以上あると途中流局「九種九牌」になります！',
      tiles: ['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z', '4z', '5z', '6z', '7z'],
      keywords: '么九牌 ヤオチュウハイ やおちゅうはい 1 9 字牌 国士無双 チャンタ 九種九牌 流し満貫'
    },
    {
      id: 'routouhai',
      name: '老頭牌（ロウトウハイ／一九牌）',
      reading: 'ロウトウハイ',
      countLabel: '6種 × 4枚 ＝ 24枚',
      tone: 'rose',
      desc: '么九牌のうち字牌を除いた「1と9の数牌だけ」の6種類（端牌とも呼びます）。',
      tip: '老頭牌だけで揃えると役満「清老頭」、全組に1・9を絡めると「純全帯么九（ジュンチャン）」になります。',
      tiles: ['1m', '9m', '1p', '9p', '1s', '9s'],
      keywords: '老頭牌 ロウトウハイ ろうとうはい 一九牌 端牌 1 9 清老頭 ジュンチャン'
    }
  ]);

  // =========================================================================
  // タブ3：形・面子（メンツ）・待ちの名前
  // =========================================================================
  var MELD_SHAPES = Object.freeze([
    {
      id: 'shuntsu',
      name: '順子（シュンツ）',
      reading: 'シュンツ',
      badge: '完成3枚組',
      tone: 'emerald',
      desc: '同じ種類の数牌で数字が3つ連続した組み合わせ（例：二・三・四萬）。一番作りやすい基本の面子です。',
      tip: '「8・9・1」のようには繋がりません。字牌では順子は作れません。',
      tiles: ['2m', '3m', '4m'],
      keywords: '順子 シュンツ しゅんつ 階段 連続 面子 メンツ 3枚組'
    },
    {
      id: 'koutsu',
      name: '刻子（コーツ）',
      reading: 'コーツ',
      badge: '完成3枚組',
      tone: 'emerald',
      desc: 'まったく同じ牌を3枚揃えた組み合わせ。自分で揃えると「暗刻（アンコウ）」、ポンして揃えると「明刻（ミンコウ）」と呼びます。',
      tip: '役牌の刻子を作ればそれだけで1飜！4面子すべて刻子にすると「対々和（2飜）」になります。',
      tiles: ['5z', '5z', '5z'],
      keywords: '刻子 コーツ こーつ 暗刻 明刻 面子 メンツ 3枚組 ポン'
    },
    {
      id: 'kantsu',
      name: '槓子（カンツ）',
      reading: 'カンツ',
      badge: '完成4枚組',
      tone: 'sky',
      desc: '同じ牌を4枚揃えて「カン」を宣言した特別な面子。4枚ですがアガリ形では「1面子（刻子扱い）」として数えます。',
      tip: 'カンすると嶺上牌を1枚補充し、新しい槓ドラが増えます。暗槓なら門前を維持できます！',
      tiles: ['7z', '7z', '7z', '7z'],
      keywords: '槓子 カンツ かんつ カン 暗槓 大明槓 加槓 4枚組 嶺上'
    },
    {
      id: 'toitsu',
      name: '対子（トイツ）／ 雀頭（ジャントウ）',
      reading: 'トイツ・ジャントウ',
      badge: '2枚ペア',
      tone: 'sky',
      desc: '同じ牌が2枚揃ったペアを「対子」と呼び、アガリ形（4面子1雀頭）の2枚組として使う対子を「雀頭（アタマ）」と呼びます。',
      tip: '対子を7種類集めると特殊形「七対子（チートイツ・2飜）」でアガれます。',
      tiles: ['6p', '6p'],
      keywords: '対子 トイツ といつ 雀頭 ジャントウ じゃんとう アタマ ペア 2枚組 七対子'
    },
    {
      id: 'taatsu',
      name: '搭子（ターツ）',
      reading: 'ターツ',
      badge: 'あと1枚で面子',
      tone: 'amber',
      desc: 'あと1枚引けば3枚組（順子）が完成する2枚セットのこと。「両面（例：4・5）」「嵌張（例：4・6）」「辺張（例：1・2）」の3種があります。',
      tip: '5ブロック理論では、強い両面ターツを残して弱い端ターツ（1・2や7・9）を落とすのが基本の型！',
      tiles: ['4s', '5s'],
      keywords: '搭子 ターツ たーつ あと1枚 ブロック パーツ 未完成'
    }
  ]);

  var WAIT_SHAPES = Object.freeze([
    {
      id: 'ryanmen',
      name: '両面待ち（リャンメン）',
      reading: 'リャンメンマチ',
      strength: '★★★ 最強（2種8枚）',
      tone: 'emerald',
      desc: '「4・5」のように2〜8で隣り合う2枚を持ち、両端（3または6）のどちらでもアガれる一番広い待ちです。',
      tip: '平和（ピンフ）の必須条件！迷ったら両面待ちになるように手牌を組むのが雀魂で勝つコツです。',
      handTiles: ['4m', '5m'],
      waitTiles: ['3m', '6m'],
      keywords: '両面待ち リャンメン りゃんめん 待ち 平和 ピンフ 2種8枚'
    },
    {
      id: 'kanchan',
      name: '嵌張待ち（カンチャン）',
      reading: 'カンチャンマチ',
      strength: '★☆☆ 狭い（1種4枚）',
      tone: 'amber',
      desc: '「4・6」のように1つ飛びの2枚を持ち、真ん中の数字（5）だけを待つ形です。',
      tip: 'アガリ牌が1種4枚しかなく平和もつきません（ただし符計算では待ち符+2符がつきます）。',
      handTiles: ['4p', '6p'],
      waitTiles: ['5p'],
      keywords: '嵌張待ち カンチャン かんちゃん 間待ち 待ち 1種4枚'
    },
    {
      id: 'penchan',
      name: '辺張待ち（ペンチャン）',
      reading: 'ペンチャンマチ',
      strength: '★☆☆ 狭い（1種4枚）',
      tone: 'amber',
      desc: '「1・2」で3待ち、または「8・9」で7待ちのように、端の連続2枚で片側しか待てない形です。',
      tip: '1種4枚しか待てず平和も不成立。5ブロック理論では最初に落とす候補になります。',
      handTiles: ['1s', '2s'],
      waitTiles: ['3s'],
      keywords: '辺張待ち ペンチャン ぺんちゃん 端待ち 待ち 12 89 1種4枚'
    },
    {
      id: 'shanpon',
      name: '双碰待ち（シャンポン／シャボ）',
      reading: 'シャンポンマチ',
      strength: '★★☆ 中（2種4枚）',
      tone: 'sky',
      desc: '対子（2枚ペア）を2組持ち、どちらかが3枚目の刻子になればアガれる待ちです。',
      tip: '残りは各2枚×2種＝計4枚。役牌のシャンポン待ちは出アガリしやすく強力です。',
      handTiles: ['5z', '5z', '8m', '8m'],
      waitTiles: ['5z', '8m'],
      keywords: '双碰待ち シャンポン しゃんぽん シャボ しゃぼ 対子2つ 待ち'
    },
    {
      id: 'tanki',
      name: '単騎待ち（タンキ）',
      reading: 'タンキマチ',
      strength: '★☆☆ 狭い（1種3枚）',
      tone: 'purple',
      desc: 'すでに4面子が完成しており、最後の1枚（雀頭ペアの片割れ）を待つ形です。',
      tip: '七対子の待ちは常に単騎待ち。待ち牌を好きな牌にいつでも変えられる柔軟さが強みです。',
      handTiles: ['7z'],
      waitTiles: ['7z'],
      keywords: '単騎待ち タンキ たんき アタマ待ち 雀頭待ち 七対子 待ち'
    }
  ]);

  // よく出る「複数待ち（多面待ち）」のコツ（厳選4例）
  var COMPLEX_WAIT_SHAPES = Object.freeze([
    {
      id: 'nobetan',
      name: '4連形（ノベタン）',
      reading: 'ノベタン',
      strength: '★★☆ 2種6枚（両端の単騎）',
      tone: 'sky',
      desc: '連続した4枚（例：2・3・4・5萬）の形。「234＋5単騎」と「2単騎＋345」の2通りに分けられるため、両端の2種類が待ちになります。',
      tip: 'コツ：真ん中（3・4）ではなく「一番左と一番右」が待ち！雀頭（ペア）がまだ無い時に出る定番形です。',
      handTiles: ['2m', '3m', '4m', '5m'],
      waitTiles: ['2m', '5m'],
      keywords: '4連形 四連形 ノベタン のべたん 延べ単 複数待ち ふくすうまち 多面待ち ためんまち 多面 2345'
    },
    {
      id: 'sanmenchan',
      name: '5連形（三面張）',
      reading: 'サンメンチャン',
      strength: '★★★ 超強力（3種11枚）',
      tone: 'emerald',
      desc: '連続した5枚（例：2・3・4・5・6筒）の形。2・3の両面（1・4）と5・6の両面（4・7）が合体し、3種類すべてでアガれます。',
      tip: 'コツ：2・3・4・5・6なら「1・4・7」のように3つ飛ばし（スジ）が全部待ち！平和も成立する最強クラスです。',
      handTiles: ['2p', '3p', '4p', '5p', '6p'],
      waitTiles: ['1p', '4p', '7p'],
      keywords: '5連形 五連形 三面張 さんめんちゃん サンメンチャン 複数待ち ふくすうまち 多面待ち ためんまち 多面 23456'
    },
    {
      id: 'anko_plus_one',
      name: '暗刻＋1枚（変則多面待ち）',
      reading: 'アンコウプラスイチマイ',
      strength: '★★★ 変則3種（9〜10枚）',
      tone: 'purple',
      desc: '同じ牌3枚に隣の数牌が1枚くっついた形（例：3・3・3・4索）。「333＋4単騎」と「33ペア＋34両面」の両方に分解できます。',
      tip: 'コツ：「3枚組をそのまま残す形」と「2枚ペア＋両面に崩す形」の2つに分けて考えると待ちが見落とせません！',
      handTiles: ['3s', '3s', '3s', '4s'],
      waitTiles: ['2s', '4s', '5s'],
      keywords: '暗刻 暗刻＋1枚 変則多面待ち へんそくためんまち 複数待ち ふくすうまち 多面待ち ためんまち 多面 3334'
    },
    {
      id: 'aryanmen',
      name: '亜両面（3枚組＋両面）',
      reading: 'アリャンメン',
      strength: '★★☆ 2種6枚（見落とし注意）',
      tone: 'amber',
      desc: '順子（3・4・5萬）の端に同じ牌がもう1枚くっついた形（例：3・4・5・5萬）。「34両面＋55ペア」と「345＋5単騎」に分かれます。',
      tip: 'コツ：3・4・5＋5のように同じ牌が重なると「片側（2）＋重なった牌（5）」の2種待ち。実戦でよく見落とす定番形です！',
      handTiles: ['3m', '4m', '5m', '5m'],
      waitTiles: ['2m', '5m'],
      keywords: '亜両面 アリャンメン ありゃんめん 3枚組＋両面 複数待ち ふくすうまち 多面待ち ためんまち 多面 3455'
    }
  ]);

  // =========================================================================
  // タブ4：基本ルール・実戦用語ミニ辞典（28語・検索対応）
  // =========================================================================
  var GLOSSARY_TERMS = Object.freeze([
    {
      id: 'haipai',
      term: '配牌',
      reading: 'ハイパイ',
      category: '進行',
      desc: '局の最初に各プレイヤーへ配られる13枚（親は14枚）の手牌のこと。',
      tip: 'まずは配牌を見て「ブロックが何個あるか」「ドラは何枚か」を確認する癖をつけよう！',
      keywords: '配牌 ハイパイ はいぱい 最初 13枚'
    },
    {
      id: 'tsumo_draw',
      term: 'ツモ（自摸）',
      reading: 'ツモ',
      category: '進行',
      desc: '自分の順番で山から牌を1枚引いてくること。また、自分で引いた牌でアガること（ツモ和了）も指します。',
      tip: 'ツモ和了は他の3人全員から点数をもらえます。門前なら「門前清自摸和（1飜）」が自動でつきます！',
      keywords: 'ツモ つも 自摸 引く ツモ和了 門前ツモ'
    },
    {
      id: 'dahai_kawa',
      term: '打牌（ダハイ）・河（カワ）',
      reading: 'ダハイ・カワ',
      category: '進行',
      desc: '不要な牌を場へ捨てることを「打牌」、捨て牌が6枚×3段で並ぶ場所を「河」と呼びます。',
      tip: '相手の河は情報の宝庫！リーチ者の河にある牌は100%安全な「現物」になります。',
      keywords: '打牌 ダハイ だはい 河 カワ かわ 捨て牌 6枚'
    },
    {
      id: 'riipai',
      term: '理牌',
      reading: 'リーパイ',
      category: '進行',
      desc: '手牌を見やすく種類・数字の順番（萬子→筒子→索子→字牌）に並べ替えること。',
      tip: 'このゲームや雀魂では自動で理牌されるため、手牌の構成に集中できます。',
      keywords: '理牌 リーパイ りーぱい 並べ替え ソート'
    },
    {
      id: 'menzen',
      term: '門前',
      reading: 'メンゼン',
      category: '手牌・役',
      desc: '他家からポン・チー・大明槓を一度もせず、自分のツモだけで手牌を進めている状態（暗槓は門前を維持）。',
      tip: '立直・平和・一盃口・門前ツモ・七対子は「門前限定」の役なので、むやみに鳴かないのが鉄則！',
      keywords: '門前 メンゼン めんぜん 鳴かない 暗槓'
    },
    {
      id: 'naki_furo',
      term: '鳴き（副露）',
      reading: 'ナキ・フーロ',
      category: '進行',
      desc: '他家が捨てた牌をもらって面子を作る行為（ポン・チー・大明槓）の総称。',
      tip: '鳴くとスピードは上がりますが門前役が消えます。「役牌」や「タンヤオ」など残る役が確実な時に使おう！',
      keywords: '鳴き ナキ なき 副露 フーロ ふーろ ポン チー カン'
    },
    {
      id: 'pon_chi_kan',
      term: 'ポン・チー・カン',
      reading: 'ポン・チー・カン',
      category: '進行',
      desc: 'ポン＝誰からでも同じ牌3枚にする。チー＝左隣（上家）からのみ連続3枚にする。カン＝同じ牌4枚を揃えて嶺上牌を引く（暗槓・大明槓・加槓）。',
      tip: '複数人が同時に鳴ける時は「ロン ＞ ポン・カン ＞ チー」の順で優先されます。',
      keywords: 'ポン ぽん チー ちー カン かん 暗槓 大明槓 加槓 優先順位'
    },
    {
      id: 'tenpai',
      term: '聴牌',
      reading: 'テンパイ',
      category: '進行',
      desc: 'あと1枚アガリ牌が来ればアガリ形（4面子1雀頭・七対子・国士無双）が完成する一歩手前の状態。',
      tip: '自分の番で切るとテンパイになる牌には▲マークがつき、ホバーで待ち牌と残り枚数が見えます！',
      keywords: '聴牌 テンパイ てんぱい あと1枚 待ち'
    },
    {
      id: 'shanten',
      term: 'シャンテン数（向聴数）',
      reading: 'シャンテン',
      category: '進行',
      desc: 'テンパイまであと何枚有効牌が必要かを表す数字。0シャンテン＝テンパイ、1シャンテン（イーシャンテン）＝あと1枚でテンパイ。',
      tip: '画面左下の状況ガイドで現在のシャンテン数をいつでも確認できます。',
      keywords: 'シャンテン しゃんてん 向聴数 イーシャンテン リャンシャンテン'
    },
    {
      id: 'riichi',
      term: '立直',
      reading: 'リーチ',
      category: '手牌・役',
      desc: '門前テンパイ時に1,000点棒を場に出して宣言する最強の基本役（1飜）。宣言後は手牌を変えられず自動ツモ切りになります。',
      tip: '立直すると「一発」や「裏ドラ」のチャンスも生まれ、打点が一気に跳ね上がります！',
      keywords: '立直 リーチ りーち 1000点 裏ドラ 一発 ダブル立直'
    },
    {
      id: 'ippatsu',
      term: '一発',
      reading: 'イッパツ',
      category: '手牌・役',
      desc: 'リーチ宣言後、誰の鳴きも入らないまま1巡以内にロンまたはツモでアガると自動で＋1飜つく役。',
      tip: '誰かがポン・チー・カンをすると一発の権利は消えます。',
      keywords: '一発 イッパツ いっぱつ リーチ 1巡'
    },
    {
      id: 'ron_agari',
      term: 'ロン（栄和）・和了（アガリ）',
      reading: 'ロン・アガリ',
      category: '進行',
      desc: '他家が捨てた牌でアガることを「ロン」と言います。ロンされた人（放銃者）が1人で全額を支払います。',
      tip: '雀魂ルールでは複数人が同時にロンする「ダブルロン・トリプルロン」も有効です！',
      keywords: 'ロン ろん 和了 アガリ あがり 栄和 ダブロン トリロン'
    },
    {
      id: 'dora_all',
      term: 'ドラ（表ドラ・裏ドラ・槓ドラ・赤ドラ）',
      reading: 'ドラ',
      category: '点数',
      desc: '持っているだけで1枚につき＋1飜になるボーナス牌。ドラ表示牌の「次の牌」がドラになります（9→1、北→東、中→白と循環）。',
      tip: '重要：ドラは役ではないため、ドラが何枚あっても他の役が1つもなければアガれません！',
      keywords: 'ドラ どら 表ドラ 裏ドラ 槓ドラ 赤ドラ 表示牌 ボーナス'
    },
    {
      id: 'han_fu',
      term: '翻（ハン）と符（フ）',
      reading: 'ハン・フ',
      category: '点数',
      desc: 'アガリ点数は「翻（役の強さ＋ドラ枚数）」と「符（面子や待ちの形による細かな点）」の組み合わせで決まります。',
      tip: '最初は「翻が増えるほど点数が約2倍ずつ上がる！5翻以上で満貫8,000点（親12,000点）」と覚えればOK！',
      keywords: '翻 飜 ハン はん 符 フ ふ 点数計算'
    },
    {
      id: 'mangan_yakuman',
      term: '満貫・跳満・倍満・三倍満・役満',
      reading: 'マンガン・ハネマン・バイマン・ヤクマン',
      category: '点数',
      desc: '高翻数での固定点ランク。子：満貫8,000 / 跳満12,000 / 倍満16,000 / 三倍満24,000 / 役満32,000（親は1.5倍）。',
      tip: '雀魂は切り上げ満貫なし（30符4翻＝子7,700点 / 親11,600点）で計算されます。',
      keywords: '満貫 跳満 倍満 三倍満 役満 数え役満 まんがん はねまん やくまん'
    },
    {
      id: 'furiten',
      term: 'フリテン',
      reading: 'フリテン',
      category: '守備・実戦',
      desc: '自分の待ち牌のうち1種類でも過去に捨てている（または見逃した）状態。フリテン中は他家から一切ロンできません。',
      tip: 'フリテンでも「自分のツモ」なら問題なくアガれます！また、待ちを変えれば解消できます。',
      keywords: 'フリテン ふりてん ロン不可 見逃し 同巡 捨て牌'
    },
    {
      id: 'betaori_genbutsu',
      term: 'ベタオリ・現物',
      reading: 'ベタオリ・ゲンブツ',
      category: '守備・実戦',
      desc: '相手からリーチされた時にアガリを諦めて守備に徹することを「ベタオリ」、リーチ者の河にある100%安全な牌を「現物」と呼びます。',
      tip: '自分の手が遠い時は迷わず現物でベタオリ！ホバーの同種牌ハイライトで素早く探せます。',
      keywords: 'ベタオリ べたおり 現物 げんぶつ 安全牌 安牌 守備 オリ'
    },
    {
      id: 'suji',
      term: 'スジ（筋）※入門補足',
      reading: 'スジ',
      category: '守備・実戦',
      desc: '「1-4-7」「2-5-8」「3-6-9」の3つ飛びの組み合わせ。例えばリーチ者が「4」を捨てていれば、「1」や「7」は両面待ちには当たりにくい性質があります。',
      tip: '現物が尽きた時の次善策として便利。ただしカンチャン・単騎・シャンポンには当たるので過信は禁物！',
      keywords: 'スジ 筋 すじ 147 258 369 安全牌 守備'
    },
    {
      id: 'houjuu',
      term: '放銃（振り込み）',
      reading: 'ホウジュウ・フリコミ',
      category: '守備・実戦',
      desc: '自分が捨てた牌で他家にロンされてしまうこと。失点を1人で全額負担するため最も避けたい事態です。',
      tip: '雀魂で段位を上げる一番の近道は「放銃率を下げる（危ない時は現物でオリる）」ことです！',
      keywords: '放銃 ホウジュウ ほうじゅう 振り込み ふりこみ ロンされる'
    },
    {
      id: 'ryukyoku',
      term: '流局（荒牌流局・途中流局）',
      reading: 'リュウキョク',
      category: '進行',
      desc: '誰もアガれずに山牌が0枚になる「荒牌流局」と、九種九牌・四風連打・四家立直・四槓散了による「途中流局」があります。',
      tip: '荒牌流局ではテンパイ者がノーテン者から合計3,000点の「ノーテン罰符」をもらえます。',
      keywords: '流局 リュウキョク りゅうきょく 荒牌流局 途中流局 九種九牌 四風連打 四家立直 四槓散了'
    },
    {
      id: 'oya_ko',
      term: '親（東家）と子',
      reading: 'オヤ・コ',
      category: '点数',
      desc: '各局で「東」の席にいるプレイヤーが親、残り3人が子。親はアガリ点数が子の1.5倍ですが、子のツモ和了では倍額を支払います。',
      tip: '親がアガるか流局時にテンパイしていれば「連荘（もう1回親を続行）」になります。',
      keywords: '親 おや 子 こ 東家 1.5倍 親かぶり'
    },
    {
      id: 'tonpu_hanchan',
      term: '東風戦・半荘戦（東南戦）',
      reading: 'トンプウセン・ハンチャンセン',
      category: '進行',
      desc: '東1局〜東4局の計4局で争う短期戦が「東風戦」、東場＋南場の計8局で争う本格戦が「半荘戦」です。',
      tip: '雀魂では25,000点持ち・30,000点返しで、誰かが0点未満（トビ）になるとその時点で終了します。',
      keywords: '東風戦 とんぷうせん 半荘戦 はんちゃんせん 東南戦 オーラス 西入 トビ ウマ'
    },
    {
      id: 'renchan_honba',
      term: '連荘・本場',
      reading: 'レンチャン・ホンバ',
      category: '点数',
      desc: '親が続けて親番を行うことを「連荘」、連荘や流局のたびに1ずつ増えるカウンターを「本場」と呼びます。',
      tip: '1本場につきアガリ点に＋300点（ツモ時は各＋100点）が加算されます。',
      keywords: '連荘 レンチャン れんちゃん 本場 ホンバ ほんば 300点'
    },
    {
      id: 'kyoutaku',
      term: '供託（リーチ棒）',
      reading: 'キョウタク',
      category: '点数',
      desc: 'リーチ宣言時に場へ出された1,000点棒のこと。その局で最初にアガったプレイヤーが総取りできます。',
      tip: '流局すると次の局へ持ち越され、次にアガった人がまとめて獲得します！',
      keywords: '供託 キョウタク きょうたく リーチ棒 1000点'
    },
    {
      id: 'yakunashi',
      term: '役なし',
      reading: 'ヤクナシ',
      category: '手牌・役',
      desc: '4面子1雀頭の形は揃っているのに、立直・断么九・役牌などの「役」が1つも成立していない状態。',
      tip: '役なしではロンもツモもできません。鳴く前に「鳴いても残る役があるか」必ず確認しよう！',
      keywords: '役なし やくなし アガれない 鳴き 失敗'
    },
    {
      id: 'kuikae',
      term: '食い替え',
      reading: 'クイカエ',
      category: '進行',
      desc: '鳴いた直後に「鳴いた牌と同じ牌」や「チーのスジ牌」をそのまま捨てる行為。雀魂ルールでは禁止されています。',
      tip: 'このゲームでは食い替えになる牌は自動で暗くなり切れないよう保護されます。',
      keywords: '食い替え くいかえ クイカエ 禁止 鳴き'
    },
    {
      id: 'five_blocks',
      term: '5ブロック理論',
      reading: 'ゴブロックリロン',
      category: '守備・実戦',
      desc: 'アガリ形は「4面子＋1雀頭＝合計5ブロック」。手牌に6ブロックできたら、弱い端待ち（ペンチャン・カンチャン）を落として強い5ブロックに絞る実戦の型です。',
      tip: 'チュートリアル Step 5 でブロック数を見ながら実践練習できます！',
      keywords: '5ブロック ごぶろっく ブロック ターツ 打ち方 基本の型'
    },
    {
      id: 'noten_bappu',
      term: 'ノーテン罰符',
      reading: 'ノーテンバップ',
      category: '点数',
      desc: '荒牌流局時に、テンパイしていない人（ノーテン）からテンパイしている人へ合計3,000点を支払うルール。',
      tip: '1人テンパイなら+3,000点、2人なら各+1,500点、3人なら各+1,000点（全員同じなら移動なし）。',
      keywords: 'ノーテン罰符 のーてんばっぷ 3000点 流局 テンパイ'
    }
  ]);

  /**
   * キーワード横断検索（牌・分類・形と待ち・用語すべてをひらがな/カタカナ/漢字で即絞り込み）
   */
  function searchAll(rawQuery) {
    var q = normalizeQuery(rawQuery);
    if (!q) return null;

    var tiles = ALL_TILE_DETAILS.filter(function (t) {
      return t.searchIndex.indexOf(q) !== -1;
    });

    var groups = GROUP_CLASSIFICATIONS.filter(function (g) {
      return normalizeQuery(g.name + ' ' + g.reading + ' ' + g.desc + ' ' + g.tip + ' ' + g.keywords).indexOf(q) !== -1;
    });

    var shapes = MELD_SHAPES.filter(function (s) {
      return normalizeQuery(s.name + ' ' + s.reading + ' ' + s.desc + ' ' + s.tip + ' ' + s.keywords).indexOf(q) !== -1;
    });

    var waits = WAIT_SHAPES.concat(COMPLEX_WAIT_SHAPES).filter(function (w) {
      return normalizeQuery(w.name + ' ' + w.reading + ' ' + w.desc + ' ' + w.tip + ' ' + w.keywords).indexOf(q) !== -1;
    });

    var terms = GLOSSARY_TERMS.filter(function (tm) {
      return normalizeQuery(tm.term + ' ' + tm.reading + ' ' + tm.category + ' ' + tm.desc + ' ' + tm.tip + ' ' + tm.keywords).indexOf(q) !== -1;
    });

    return {
      query: rawQuery,
      total: tiles.length + groups.length + shapes.length + waits.length + terms.length,
      tiles: tiles,
      groups: groups,
      shapes: shapes,
      waits: waits,
      terms: terms
    };
  }

  Mahjong.Dictionary = Object.freeze({
    normalizeQuery: normalizeQuery,
    NUMBER_READINGS: NUMBER_READINGS,
    TILE_SECTIONS: TILE_SECTIONS,
    ALL_TILE_DETAILS: ALL_TILE_DETAILS,
    getTileDetail: getTileDetail,
    GROUP_CLASSIFICATIONS: GROUP_CLASSIFICATIONS,
    MELD_SHAPES: MELD_SHAPES,
    WAIT_SHAPES: WAIT_SHAPES,
    COMPLEX_WAIT_SHAPES: COMPLEX_WAIT_SHAPES,
    GLOSSARY_TERMS: GLOSSARY_TERMS,
    searchAll: searchAll
  });
})(typeof window !== 'undefined' ? window : globalThis);
