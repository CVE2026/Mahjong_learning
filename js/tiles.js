/**
 * js/tiles.js
 * 麻雀牌データ定義・山生成・ソート・ドラ変換ユーティリティ
 *
 * 名前空間: window.Mahjong.Tiles
 * ES Modules 不使用（file:// プロトコルでそのまま動作）
 */
(function (root) {
  'use strict';

  var Mahjong = (root.Mahjong = root.Mahjong || {});

  var KANJI_NUMBERS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  var NUMBER_READINGS = ['イー', 'リャン', 'サン', 'スー', 'ウー', 'ロー', 'チー', 'パー', 'チュー'];

  var HONOR_DEFS = [
    { number: 1, name: '東', shortLabel: '東', reading: 'トン', isWind: true, isDragon: false },
    { number: 2, name: '南', shortLabel: '南', reading: 'ナン', isWind: true, isDragon: false },
    { number: 3, name: '西', shortLabel: '西', reading: 'シャー', isWind: true, isDragon: false },
    { number: 4, name: '北', shortLabel: '北', reading: 'ペー', isWind: true, isDragon: false },
    { number: 5, name: '白', shortLabel: '白', reading: 'ハク', isWind: false, isDragon: true },
    { number: 6, name: '發', shortLabel: '發', reading: 'ハツ', isWind: false, isDragon: true },
    { number: 7, name: '中', shortLabel: '中', reading: 'チュン', isWind: false, isDragon: true }
  ];

  var SUIT_META = [
    { suit: 'm', suitName: '萬子', suffixName: '萬', suffixReading: 'マン' },
    { suit: 'p', suitName: '筒子', suffixName: '筒', suffixReading: 'ピン' },
    { suit: 's', suitName: '索子', suffixName: '索', suffixReading: 'ソー' }
  ];

  /**
   * 34種の牌定義（typeId: 0..33）
   * 0..8: 1m..9m, 9..17: 1p..9p, 18..26: 1s..9s, 27..33: 1z..7z (東南西北白發中)
   */
  var TILE_TYPES = [];
  var TILE_BY_CODE = Object.create(null);

  (function initTileTypes() {
    var typeId = 0;

    for (var s = 0; s < SUIT_META.length; s++) {
      var meta = SUIT_META[s];
      for (var n = 1; n <= 9; n++) {
        var code = n + meta.suit;
        var isTerminal = n === 1 || n === 9;
        var def = Object.freeze({
          typeId: typeId,
          code: code,
          suit: meta.suit,
          suitName: meta.suitName,
          number: n,
          name: KANJI_NUMBERS[n - 1] + meta.suffixName,
          shortLabel: meta.suit === 'm' ? KANJI_NUMBERS[n - 1] : String(n),
          reading: NUMBER_READINGS[n - 1] + meta.suffixReading,
          isHonor: false,
          isTerminal: isTerminal,
          isYaochu: isTerminal,
          isSimple: !isTerminal,
          isWind: false,
          isDragon: false
        });
        TILE_TYPES.push(def);
        TILE_BY_CODE[code] = def;
        typeId++;
      }
    }

    for (var h = 0; h < HONOR_DEFS.length; h++) {
      var hd = HONOR_DEFS[h];
      var hCode = hd.number + 'z';
      var hDef = Object.freeze({
        typeId: typeId,
        code: hCode,
        suit: 'z',
        suitName: '字牌',
        number: hd.number,
        name: hd.name,
        shortLabel: hd.shortLabel,
        reading: hd.reading,
        isHonor: true,
        isTerminal: false,
        isYaochu: true,
        isSimple: false,
        isWind: hd.isWind,
        isDragon: hd.isDragon
      });
      TILE_TYPES.push(hDef);
      TILE_BY_CODE[hCode] = hDef;
      typeId++;
    }

    Object.freeze(TILE_TYPES);
  })();

  var CONSTANTS = Object.freeze({
    TOTAL_TILE_TYPES: 34,
    COPIES_PER_TYPE: 4,
    TOTAL_TILES: 136,
    WIND_EAST: 27,   // 1z 東
    WIND_SOUTH: 28,  // 2z 南
    WIND_WEST: 29,   // 3z 西
    WIND_NORTH: 30,  // 4z 北
    DRAGON_HAKU: 31, // 5z 白
    DRAGON_HATSU: 32,// 6z 發
    DRAGON_CHUN: 33  // 7z 中
  });

  var RED_CODE_MAP = Object.freeze({
    '0m': 4,  // 赤5萬 (5m = typeId 4)
    '0p': 13, // 赤5筒 (5p = typeId 13)
    '0s': 22  // 赤5索 (5s = typeId 22)
  });

  /**
   * 牌オブジェクト・牌コード('1m'・赤ドラ'0m'等)・typeId(0..33)を typeId に正規化する
   * @param {number|string|Object} tile
   * @returns {number} 0..33
   */
  function toTypeId(tile) {
    if (typeof tile === 'number') {
      if (Number.isInteger(tile) && tile >= 0 && tile < 34) {
        return tile;
      }
      throw new Error('Invalid tile typeId: ' + tile);
    }
    if (typeof tile === 'string') {
      if (RED_CODE_MAP[tile] !== undefined) {
        return RED_CODE_MAP[tile];
      }
      var def = TILE_BY_CODE[tile];
      if (def) {
        return def.typeId;
      }
      throw new Error('Invalid tile code: ' + tile);
    }
    if (tile && typeof tile === 'object') {
      if (typeof tile.typeId === 'number') {
        return toTypeId(tile.typeId);
      }
      if (typeof tile.code === 'string') {
        return toTypeId(tile.code);
      }
    }
    throw new Error('Invalid tile input: ' + String(tile));
  }

  /**
   * 赤ドラ牌（赤5萬・赤5筒・赤5索）かどうかを判定する
   * @param {number|string|Object} tile
   * @returns {boolean}
   */
  function isRedTile(tile) {
    if (typeof tile === 'string') {
      return RED_CODE_MAP[tile] !== undefined;
    }
    if (tile && typeof tile === 'object') {
      return Boolean(tile.isRed);
    }
    return false;
  }

  /**
   * 牌定義オブジェクトを取得する
   * @param {number|string|Object} tile
   * @returns {Object}
   */
  function getTileType(tile) {
    return TILE_TYPES[toTypeId(tile)];
  }

  /**
   * 牌コード ('1m'..'7z') を取得する
   * @param {number|string|Object} tile
   * @returns {string}
   */
  function toCode(tile) {
    return TILE_TYPES[toTypeId(tile)].code;
  }

  /**
   * 1枚の牌インスタンスを生成する
   * @param {number|string|Object} tile
   * @param {number} [copyIndex=0] 0..3
   * @param {boolean} [isRed] 赤ドラフラグ（'0m'/'0p'/'0s' 指定時は自動 true）
   * @returns {Object}
   */
  function createTile(tile, copyIndex, isRed) {
    var def = getTileType(tile);
    var copy = typeof copyIndex === 'number' ? copyIndex : 0;
    var redFlag = typeof isRed === 'boolean' ? isRed : isRedTile(tile);
    // 赤ドラは 5m / 5p / 5s のみ許可
    var validRed = Boolean(redFlag && (def.typeId === 4 || def.typeId === 13 || def.typeId === 22));
    return {
      id: def.typeId * 4 + copy,
      copyIndex: copy,
      typeId: def.typeId,
      code: def.code,
      redCode: validRed ? ('0' + def.suit) : def.code,
      isRed: validRed,
      suit: def.suit,
      suitName: def.suitName,
      number: def.number,
      name: validRed ? ('赤' + def.name) : def.name,
      shortLabel: def.shortLabel,
      reading: validRed ? ('アカ' + def.reading) : def.reading,
      isHonor: def.isHonor,
      isTerminal: def.isTerminal,
      isYaochu: def.isYaochu,
      isSimple: def.isSimple,
      isWind: def.isWind,
      isDragon: def.isDragon
    };
  }

  /**
   * 136枚の牌を未シャッフルで生成する（赤5萬・赤5筒・赤5索 各1枚入り）
   * @returns {Array<Object>}
   */
  function createAllTiles() {
    var tiles = [];
    for (var typeId = 0; typeId < 34; typeId++) {
      for (var copy = 0; copy < 4; copy++) {
        var isRedFive = copy === 0 && (typeId === 4 || typeId === 13 || typeId === 22);
        tiles.push(createTile(typeId, copy, isRedFive));
      }
    }
    return tiles;
  }

  /**
   * Fisher-Yates アルゴリズムで配列のシャッフルコピーを返す（非破壊）
   * @param {Array} tiles
   * @param {Function} [rng=Math.random]
   * @returns {Array}
   */
  function shuffleTiles(tiles, rng) {
    var random = typeof rng === 'function' ? rng : Math.random;
    var copy = tiles.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * シャッフル済みの山（136枚）を生成する
   * @param {Function} [rng=Math.random] テスト用乱数関数（省略時は Math.random）
   * @returns {Array<Object>}
   */
  function createWall(rng) {
    return shuffleTiles(createAllTiles(), rng);
  }

  /**
   * 牌配列を理牌（萬子→筒子→索子→字牌の昇順）して新しい配列を返す（非破壊）
   * 牌オブジェクト・コード文字列・typeId のいずれにも対応
   * @param {Array} tiles
   * @returns {Array}
   */
  function sortTiles(tiles) {
    if (!Array.isArray(tiles)) {
      return [];
    }
    return tiles.slice().sort(function (a, b) {
      var idA = toTypeId(a);
      var idB = toTypeId(b);
      if (idA !== idB) {
        return idA - idB;
      }
      var instA = a && typeof a === 'object' && typeof a.id === 'number' ? a.id : 0;
      var instB = b && typeof b === 'object' && typeof b.id === 'number' ? b.id : 0;
      return instA - instB;
    });
  }

  /**
   * ドラ表示牌からドラ牌の typeId を返す
   * - 数牌: 1→2→...→9→1
   * - 風牌: 東(1z)→南(2z)→西(3z)→北(4z)→東(1z)
   * - 三元牌: 白(5z)→發(6z)→中(7z)→白(5z)
   * @param {number|string|Object} indicator
   * @returns {number}
   */
  function getDoraTypeId(indicator) {
    var id = toTypeId(indicator);
    if (id < 27) {
      // 萬子(0..8), 筒子(9..17), 索子(18..26)
      var base = Math.floor(id / 9) * 9;
      var num = id % 9; // 0..8
      return base + ((num + 1) % 9);
    }
    if (id <= 30) {
      // 東(27)→南(28)→西(29)→北(30)→東(27)
      return 27 + ((id - 27 + 1) % 4);
    }
    // 白(31)→發(32)→中(33)→白(31)
    return 31 + ((id - 31 + 1) % 3);
  }

  /**
   * ドラ表示牌からドラ牌定義オブジェクトを返す
   * @param {number|string|Object} indicator
   * @returns {Object}
   */
  function getDoraFromIndicator(indicator) {
    return TILE_TYPES[getDoraTypeId(indicator)];
  }

  /**
   * ドラ表示牌からドラ牌コード ('2m' 等) を返す
   * @param {number|string|Object} indicator
   * @returns {string}
   */
  function getDoraCode(indicator) {
    return TILE_TYPES[getDoraTypeId(indicator)].code;
  }

  /**
   * 牌配列を34要素の枚数配列に変換する
   * @param {Array} tiles
   * @returns {Array<number>}
   */
  function toCounts(tiles) {
    var counts = new Array(34);
    for (var i = 0; i < 34; i++) {
      counts[i] = 0;
    }
    if (!Array.isArray(tiles)) {
      return counts;
    }
    for (var j = 0; j < tiles.length; j++) {
      counts[toTypeId(tiles[j])]++;
    }
    return counts;
  }

  /**
   * 短縮表記文字列（例: "123m406p789s11555z"、0は赤5）を牌コード配列に展開する
   * @param {string} notation
   * @returns {Array<string>}
   */
  function parseCodes(notation) {
    if (typeof notation !== 'string') {
      throw new Error('Notation must be a string');
    }
    var cleaned = notation.replace(/\s+/g, '');
    var codes = [];
    var digits = [];

    for (var i = 0; i < cleaned.length; i++) {
      var ch = cleaned.charAt(i);
      if (ch >= '0' && ch <= '9') {
        digits.push(ch);
      } else if (ch === 'm' || ch === 'p' || ch === 's' || ch === 'z') {
        if (digits.length === 0) {
          throw new Error('Missing tile number before suit: ' + ch);
        }
        for (var d = 0; d < digits.length; d++) {
          var code = digits[d] + ch;
          if (!TILE_BY_CODE[code] && RED_CODE_MAP[code] === undefined) {
            throw new Error('Invalid tile code in notation: ' + code);
          }
          codes.push(code);
        }
        digits = [];
      } else {
        throw new Error('Unexpected character in notation: ' + ch);
      }
    }

    if (digits.length > 0) {
      throw new Error('Trailing digits without suit in notation: ' + digits.join(''));
    }
    return codes;
  }

  /**
   * 短縮表記文字列を牌インスタンス配列に展開する（'0m'/'0p'/'0s'は赤ドラ）
   * @param {string} notation
   * @returns {Array<Object>}
   */
  function parseTiles(notation) {
    var codes = parseCodes(notation);
    var seen = new Array(34);
    for (var i = 0; i < 34; i++) {
      seen[i] = 0;
    }
    return codes.map(function (code) {
      var tid = toTypeId(code);
      var red = RED_CODE_MAP[code] !== undefined;
      var copyIndex = seen[tid]++;
      return createTile(tid, copyIndex, red);
    });
  }

  /**
   * 各種判定ユーティリティ
   */
  function isHonor(tile) {
    return TILE_TYPES[toTypeId(tile)].isHonor;
  }
  function isTerminal(tile) {
    return TILE_TYPES[toTypeId(tile)].isTerminal;
  }
  function isYaochu(tile) {
    return TILE_TYPES[toTypeId(tile)].isYaochu;
  }
  function isSimple(tile) {
    return TILE_TYPES[toTypeId(tile)].isSimple;
  }
  function isWind(tile) {
    return TILE_TYPES[toTypeId(tile)].isWind;
  }
  function isDragon(tile) {
    return TILE_TYPES[toTypeId(tile)].isDragon;
  }
  function getSuit(tile) {
    return TILE_TYPES[toTypeId(tile)].suit;
  }
  function getNumber(tile) {
    return TILE_TYPES[toTypeId(tile)].number;
  }

  Mahjong.Tiles = Object.freeze({
    TILE_TYPES: TILE_TYPES,
    TILE_BY_CODE: TILE_BY_CODE,
    CONSTANTS: CONSTANTS,
    toTypeId: toTypeId,
    isRedTile: isRedTile,
    getTileType: getTileType,
    toCode: toCode,
    createTile: createTile,
    createAllTiles: createAllTiles,
    shuffleTiles: shuffleTiles,
    createWall: createWall,
    sortTiles: sortTiles,
    getDoraTypeId: getDoraTypeId,
    getDoraFromIndicator: getDoraFromIndicator,
    getDoraCode: getDoraCode,
    toCounts: toCounts,
    parseCodes: parseCodes,
    parseTiles: parseTiles,
    isHonor: isHonor,
    isTerminal: isTerminal,
    isYaochu: isYaochu,
    isSimple: isSimple,
    isWind: isWind,
    isDragon: isDragon,
    getSuit: getSuit,
    getNumber: getNumber
  });
})(typeof window !== 'undefined' ? window : globalThis);
