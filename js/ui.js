/**
 * js/ui.js
 * 雀卓UIレンダリング・SVG牌描画・イベントバインド
 *
 * 依存: js/tiles.js, js/engine.js, js/ai.js, js/game.js
 * 名前空間: window.Mahjong.UI
 * ES Modules 不使用（file:// プロトコルでそのまま動作）
 */
(function (root) {
  'use strict';

  var Mahjong = (root.Mahjong = root.Mahjong || {});
  var Tiles = Mahjong.Tiles;
  var Engine = Mahjong.Engine;
  var AI = Mahjong.AI;
  var Game = Mahjong.Game;
  var Scenarios = Mahjong.Scenarios;
  var Dictionary = Mahjong.Dictionary;
  var Sound = Mahjong.Sound || {
    unlock: function () {},
    isEnabled: function () { return false; },
    toggle: function () { return false; },
    playDiscard: function () {},
    playPrompt: function () {},
    playAction: function () {},
    playCorrect: function () {},
    playError: function () {},
    playFanfare: function () {}
  };

  if (!Tiles || !Engine || !AI || !Game || !Scenarios) {
    throw new Error('Tiles, Engine, AI, Game, and Scenarios must be loaded before js/ui.js');
  }

  // =========================================================================
  // 牌のSVG描画（外部画像ゼロ）
  // =========================================================================

  var SVG_CACHE = Object.create(null);

  var PIN_COLOR = {
    blue: '#1d4ed8',
    red: '#dc2626',
    green: '#15803d'
  };

  /**
   * 筒子の1つの円（二重丸風）を生成
   */
  function svgPinCircle(cx, cy, r, color) {
    return (
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + color + '" />' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.52).toFixed(1) + '" fill="none" stroke="#fffef7" stroke-width="1.3" />' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.2).toFixed(1) + '" fill="#fffef7" />'
    );
  }

  /**
   * 索子の竹棒1本を生成
   */
  function svgBamboo(x, y, w, h, color) {
    var rx = (w / 2).toFixed(1);
    var midY = (y + h / 2).toFixed(1);
    return (
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + color + '" />' +
      '<line x1="' + (x + 0.8) + '" y1="' + midY + '" x2="' + (x + w - 0.8) + '" y2="' + midY + '" stroke="#fffef7" stroke-width="1.2" />'
    );
  }

  /**
   * 萬子 (1m..9m / 赤5m) SVG
   */
  function buildManSvg(def, isRed) {
    var topColor = isRed ? '#dc2626' : '#1e293b';
    var numLabel = isRed ? '赤5' : String(def.number);
    var numColor = isRed ? '#dc2626' : '#64748b';
    return (
      '<svg viewBox="0 0 44 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<text x="3.5" y="10" font-size="8" font-weight="800" fill="' + numColor + '" font-family="sans-serif">' + numLabel + '</text>' +
        '<text x="22" y="28" text-anchor="middle" font-size="22" font-weight="900" fill="' + topColor + '" font-family="Yu Mincho, Hiragino Mincho ProN, serif">' + def.shortLabel + '</text>' +
        '<text x="22" y="52" text-anchor="middle" font-size="22" font-weight="900" fill="#c81e1e" font-family="Yu Mincho, Hiragino Mincho ProN, serif">萬</text>' +
      '</svg>'
    );
  }

  /**
   * 筒子 (1p..9p / 赤5p) SVG
   */
  function buildPinSvg(def, isRed) {
    var n = def.number;
    var shapes = '';
    var B = isRed ? PIN_COLOR.red : PIN_COLOR.blue;
    var R = PIN_COLOR.red;
    var G = isRed ? PIN_COLOR.red : PIN_COLOR.green;

    if (n === 1) {
      shapes =
        '<circle cx="22" cy="31" r="16" fill="' + R + '" />' +
        '<circle cx="22" cy="31" r="12" fill="none" stroke="#fffef7" stroke-width="2" stroke-dasharray="4 2.5" />' +
        '<circle cx="22" cy="31" r="8" fill="' + G + '" />' +
        '<circle cx="22" cy="31" r="4.2" fill="' + R + '" stroke="#fffef7" stroke-width="1.2" />' +
        '<circle cx="22" cy="31" r="1.6" fill="#fffef7" />';
    } else if (n === 2) {
      shapes = svgPinCircle(22, 18, 7.6, G) + svgPinCircle(22, 43, 7.6, B);
    } else if (n === 3) {
      shapes = svgPinCircle(12, 15, 6.2, B) + svgPinCircle(22, 31, 6.2, R) + svgPinCircle(32, 47, 6.2, G);
    } else if (n === 4) {
      shapes =
        svgPinCircle(13, 18, 6.4, B) + svgPinCircle(31, 18, 6.4, G) +
        svgPinCircle(13, 43, 6.4, G) + svgPinCircle(31, 43, 6.4, B);
    } else if (n === 5) {
      shapes =
        svgPinCircle(12, 15, 5.8, B) + svgPinCircle(32, 15, 5.8, G) +
        svgPinCircle(22, 31, 5.8, R) +
        svgPinCircle(12, 47, 5.8, G) + svgPinCircle(32, 47, 5.8, B);
    } else if (n === 6) {
      shapes =
        svgPinCircle(13, 14, 5.6, G) + svgPinCircle(31, 14, 5.6, G) +
        svgPinCircle(13, 33, 5.6, R) + svgPinCircle(31, 33, 5.6, R) +
        svgPinCircle(13, 48, 5.6, R) + svgPinCircle(31, 48, 5.6, R);
    } else if (n === 7) {
      shapes =
        svgPinCircle(10, 12, 4.9, G) + svgPinCircle(22, 17, 4.9, G) + svgPinCircle(34, 22, 4.9, G) +
        svgPinCircle(13, 36, 5.3, R) + svgPinCircle(31, 36, 5.3, R) +
        svgPinCircle(13, 49, 5.3, R) + svgPinCircle(31, 49, 5.3, R);
    } else if (n === 8) {
      var ys8 = [13, 25, 37, 49];
      for (var i8 = 0; i8 < ys8.length; i8++) {
        shapes += svgPinCircle(13, ys8[i8], 4.8, B) + svgPinCircle(31, ys8[i8], 4.8, B);
      }
    } else if (n === 9) {
      var xs9 = [10.5, 22, 33.5];
      var rows9 = [
        { y: 14, c: B },
        { y: 31, c: R },
        { y: 48, c: G }
      ];
      for (var r9 = 0; r9 < rows9.length; r9++) {
        for (var c9 = 0; c9 < xs9.length; c9++) {
          shapes += svgPinCircle(xs9[c9], rows9[r9].y, 4.8, rows9[r9].c);
        }
      }
    }

    var cornerLabel = isRed ? '赤5' : String(n);
    var cornerColor = isRed ? '#dc2626' : '#64748b';
    return (
      '<svg viewBox="0 0 44 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<text x="3.5" y="9.5" font-size="8" font-weight="800" fill="' + cornerColor + '" opacity="' + (isRed ? '1' : '0.72') + '" font-family="sans-serif">' + cornerLabel + '</text>' +
        shapes +
      '</svg>'
    );
  }

  /**
   * 索子 (1s..9s / 赤5s) SVG
   */
  function buildSouSvg(def, isRed) {
    var n = def.number;
    var G = isRed ? '#dc2626' : '#15803d';
    var R = '#dc2626';
    var shapes = '';

    if (n === 1) {
      // 一索：孔雀風の簡易エンブレム
      shapes =
        '<ellipse cx="22" cy="34" rx="9" ry="13" fill="' + G + '" />' +
        '<circle cx="22" cy="18" r="5.2" fill="' + G + '" />' +
        '<polygon points="22,12 26,15 22,16" fill="' + R + '" />' +
        '<circle cx="20.6" cy="17.5" r="1.2" fill="#fffef7" />' +
        '<path d="M13 33 Q22 25 31 33 Q22 43 13 33 Z" fill="' + R + '" opacity="0.9" />' +
        '<path d="M12 48 L18 44 L22 52 L26 44 L32 48" fill="none" stroke="' + G + '" stroke-width="2.4" stroke-linecap="round" />';
    } else if (n === 2) {
      shapes = svgBamboo(19, 10, 6, 18, G) + svgBamboo(19, 34, 6, 18, G);
    } else if (n === 3) {
      shapes = svgBamboo(19, 9, 5.6, 17, G) + svgBamboo(11, 33, 5.6, 18, G) + svgBamboo(27.4, 33, 5.6, 18, G);
    } else if (n === 4) {
      shapes =
        svgBamboo(11, 10, 5.8, 18, G) + svgBamboo(27.2, 10, 5.8, 18, G) +
        svgBamboo(11, 34, 5.8, 18, G) + svgBamboo(27.2, 34, 5.8, 18, G);
    } else if (n === 5) {
      shapes =
        svgBamboo(9, 10, 5.2, 18, G) + svgBamboo(29.8, 10, 5.2, 18, G) +
        svgBamboo(19.4, 21, 5.2, 18, R) +
        svgBamboo(9, 34, 5.2, 18, G) + svgBamboo(29.8, 34, 5.2, 18, G);
    } else if (n === 6) {
      var xs6 = [9, 19.4, 29.8];
      for (var i6 = 0; i6 < 3; i6++) {
        shapes += svgBamboo(xs6[i6], 10, 5.2, 18, G) + svgBamboo(xs6[i6], 34, 5.2, 18, G);
      }
    } else if (n === 7) {
      var xs7 = [9, 19.4, 29.8];
      shapes = svgBamboo(19.4, 7, 5.2, 13, R);
      for (var i7 = 0; i7 < 3; i7++) {
        shapes += svgBamboo(xs7[i7], 23, 5.2, 13, G) + svgBamboo(xs7[i7], 40, 5.2, 13, G);
      }
    } else if (n === 8) {
      var xs8 = [8, 16, 24, 32];
      for (var i8 = 0; i8 < 4; i8++) {
        shapes += svgBamboo(xs8[i8], 10, 4.6, 18, G) + svgBamboo(xs8[i8], 34, 4.6, 18, G);
      }
    } else if (n === 9) {
      var xs9 = [9, 19.4, 29.8];
      var ys9 = [8, 24, 40];
      for (var r9 = 0; r9 < 3; r9++) {
        for (var c9 = 0; c9 < 3; c9++) {
          shapes += svgBamboo(xs9[c9], ys9[r9], 5.2, 13, c9 === 1 ? R : G);
        }
      }
    }

    var cornerLabel = isRed ? '赤5' : String(n);
    var cornerColor = isRed ? '#dc2626' : '#64748b';
    return (
      '<svg viewBox="0 0 44 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<text x="3.5" y="9.5" font-size="8" font-weight="800" fill="' + cornerColor + '" opacity="' + (isRed ? '1' : '0.72') + '" font-family="sans-serif">' + cornerLabel + '</text>' +
        shapes +
      '</svg>'
    );
  }

  /**
   * 字牌 (1z..7z) SVG
   */
  function buildHonorSvg(def) {
    if (def.code === '5z') {
      // 白：二重枠デザイン
      return (
        '<svg viewBox="0 0 44 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<rect x="7" y="8" width="30" height="44" rx="4" fill="none" stroke="#334155" stroke-width="2.4" />' +
          '<rect x="11" y="12" width="22" height="36" rx="2" fill="none" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 2" />' +
          '<text x="22" y="34" text-anchor="middle" font-size="11" font-weight="700" fill="#94a3b8" font-family="sans-serif">白</text>' +
        '</svg>'
      );
    }

    var color = '#0f172a';
    if (def.code === '6z') color = '#15803d'; // 發
    if (def.code === '7z') color = '#c81e1e'; // 中

    return (
      '<svg viewBox="0 0 44 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<text x="22" y="40" text-anchor="middle" font-size="30" font-weight="900" fill="' + color + '" font-family="Yu Mincho, Hiragino Mincho ProN, serif">' + def.shortLabel + '</text>' +
      '</svg>'
    );
  }

  /**
   * 牌コードに対応するSVG文字列を取得（キャッシュ済み・赤5対応）
   */
  function getTileSvg(tileOrCode) {
    var def = Tiles.getTileType(tileOrCode);
    var isRed = Tiles.isRedTile(tileOrCode);
    var cacheKey = isRed ? ('0' + def.suit) : def.code;
    if (!SVG_CACHE[cacheKey]) {
      if (def.suit === 'm') SVG_CACHE[cacheKey] = buildManSvg(def, isRed);
      else if (def.suit === 'p') SVG_CACHE[cacheKey] = buildPinSvg(def, isRed);
      else if (def.suit === 's') SVG_CACHE[cacheKey] = buildSouSvg(def, isRed);
      else SVG_CACHE[cacheKey] = buildHonorSvg(def);
    }
    return SVG_CACHE[cacheKey];
  }

  /**
   * 初心者向け補助ラベル（「1萬」「赤5筒」「7索」「東」「白」等）を返す
   */
  function getShortAssistLabel(tileOrCode) {
    var def = Tiles.getTileType(tileOrCode);
    var prefix = Tiles.isRedTile(tileOrCode) ? '赤' : '';
    if (def.suit === 'm') return prefix + def.number + '萬';
    if (def.suit === 'p') return prefix + def.number + '筒';
    if (def.suit === 's') return prefix + def.number + '索';
    return def.name;
  }

  /**
   * 基本10役 図鑑データ（完成形の牌姿例付き）
   */
  var YAKU_CATALOG = Object.freeze([
    {
      id: 'riichi',
      name: '立直',
      reading: 'リーチ',
      hanLabel: '1飜',
      openType: 'menzen',
      openLabel: '門前限定',
      desc: '鳴かずにテンパイし、1,000点を出してリーチを宣言してアガる基本役です。',
      exampleHand: '123m 456p 789s 23m 99s',
      exampleWin: '4m',
      exampleMelds: [],
      exampleNote: 'リーチ宣言後にアガリ'
    },
    {
      id: 'menzen_tsumo',
      name: '門前清自摸和',
      reading: 'メンゼンツモ',
      hanLabel: '1飜',
      openType: 'menzen',
      openLabel: '門前限定',
      desc: '鳴かずに自分のツモ（山から引いた牌）でアガると1飜付きます。',
      exampleHand: '123m 456p 789s 24m 55z',
      exampleWin: '3m',
      exampleMelds: [],
      exampleNote: '自分のツモでアガリ'
    },
    {
      id: 'tanyao',
      name: '断么九',
      reading: 'タンヤオ',
      hanLabel: '1飜',
      openType: 'open',
      openLabel: '鳴きOK',
      desc: '1・9・字牌を使わず、2〜8の数牌だけで揃える役です。',
      exampleHand: '234m 456p 678s 33m 55p',
      exampleWin: '3m',
      exampleMelds: [],
      exampleNote: 'すべて2〜8のみ'
    },
    {
      id: 'yakuhai',
      name: '役牌',
      reading: 'ヤクハイ（白・發・中・自風・場風）',
      hanLabel: '各1飜',
      openType: 'open',
      openLabel: '鳴きOK',
      desc: '白・發・中、または場風（東など）・自風の牌を3枚揃えると成立します（ポン可）。',
      exampleHand: '234m 567p 789s 2s',
      exampleWin: '2s',
      exampleMelds: [{ type: 'pon', tiles: ['5z', '5z', '5z'] }],
      exampleNote: '白をポンして3枚揃え'
    },
    {
      id: 'pinfu',
      name: '平和',
      reading: 'ピンフ',
      hanLabel: '1飜',
      openType: 'menzen',
      openLabel: '門前限定',
      desc: '門前で「4順子・役牌以外の雀頭・両面待ち（例：2・3待ちの1か4）」を満たすと成立します。',
      exampleHand: '23m 456p 789s 123p 88m',
      exampleWin: '4m',
      exampleMelds: [],
      exampleNote: '2・3m待ちの両面アガリ'
    },
    {
      id: 'iipeikou',
      name: '一盃口',
      reading: 'イーペーコー',
      hanLabel: '1飜',
      openType: 'menzen',
      openLabel: '門前限定',
      desc: '門前で、同じ種類・数字の順子（例：二三四萬を2組）を揃えると成立します。',
      exampleHand: '234m 23m 567p 789s 99p',
      exampleWin: '4m',
      exampleMelds: [],
      exampleNote: '234mが同じ2組'
    },
    {
      id: 'chiitoitsu',
      name: '七対子',
      reading: 'チートイツ',
      hanLabel: '2飜',
      openType: 'menzen',
      openLabel: '門前限定',
      desc: '4面子ではなく、異なる7種類の対子（ペア）を揃える特殊形です（同じ牌4枚は2対子になりません）。',
      exampleHand: '11m 44m 22p 66p 33s 88s 7z',
      exampleWin: '7z',
      exampleMelds: [],
      exampleNote: '異なる7ペア'
    },
    {
      id: 'toitoi',
      name: '対々和',
      reading: 'トイトイ',
      hanLabel: '2飜',
      openType: 'open',
      openLabel: '鳴きOK',
      desc: '4面子すべてを同じ牌3枚（刻子）で揃える役です。ポンを使って狙えます。',
      exampleHand: '222m 88p 55s',
      exampleWin: '8p',
      exampleMelds: [
        { type: 'pon', tiles: ['1m', '1m', '1m'] },
        { type: 'pon', tiles: ['6z', '6z', '6z'] }
      ],
      exampleNote: '4面子すべて3枚組'
    },
    {
      id: 'honitsu',
      name: '混一色',
      reading: 'ホンイツ',
      hanLabel: '門前3飜 / 鳴き2飜',
      openType: 'kuisagari',
      openLabel: '食い下がり',
      desc: '1種類の数牌（萬子・筒子・索子のいずれか）と字牌だけで揃える役です。鳴くと2飜になります。',
      exampleHand: '123m 456m 789m 555z 1z',
      exampleWin: '1z',
      exampleMelds: [],
      exampleNote: '萬子＋字牌のみ'
    },
    {
      id: 'chinitsu',
      name: '清一色',
      reading: 'チンイツ',
      hanLabel: '門前6飜 / 鳴き5飜',
      openType: 'kuisagari',
      openLabel: '食い下がり',
      desc: '字牌を含めず、1種類の数牌だけで14枚すべてを揃える役です。門前なら単独で跳満になります。',
      exampleHand: '123p 345p 567p 78p 22p',
      exampleWin: '9p',
      exampleMelds: [],
      exampleNote: '筒子だけで14枚'
    }
  ]);

  /**
   * 全標準役一覧（26種＋流し満貫・全件SVG牌姿例付き）
   */
  var FULL_STANDARD_YAKU = Object.freeze([
    {
      name: '立直', reading: 'リーチ', hanLabel: '1飜', openType: 'menzen', openLabel: '門前限定',
      desc: '門前テンパイで1,000点を供託して宣言する基本役です。裏ドラの権利も得られます。',
      exampleHand: '123m 456p 789s 23m 99s', exampleWin: '4m', exampleMelds: [], exampleNote: '門前でリーチ宣言後のアガリ'
    },
    {
      name: '一発', reading: 'イッパツ', hanLabel: '1飜', openType: 'menzen', openLabel: '門前限定',
      desc: 'リーチ後、鳴きが入らず1巡以内にアガると加算されます。',
      exampleHand: '234m 456p 678s 34p 55s', exampleWin: '5p', exampleMelds: [], exampleNote: 'リーチ後1巡以内のアガリ（鳴きなし）'
    },
    {
      name: '門前清自摸和', reading: 'メンゼンツモ', hanLabel: '1飜', openType: 'menzen', openLabel: '門前限定',
      desc: '鳴かずに自分のツモ牌でアガると成立します。',
      exampleHand: '123m 456p 789s 24m 55z', exampleWin: '3m', exampleMelds: [], exampleNote: '鳴かずに自分のツモでアガリ'
    },
    {
      name: '断么九', reading: 'タンヤオ', hanLabel: '1飜', openType: 'open', openLabel: '鳴きOK',
      desc: '1・9・字牌を使わず2〜8の数牌だけで揃えます（喰いタンあり）。',
      exampleHand: '234m 456p 678s 33m 55p', exampleWin: '3m', exampleMelds: [], exampleNote: 'すべて2〜8の数牌のみ'
    },
    {
      name: '平和', reading: 'ピンフ', hanLabel: '1飜', openType: 'menzen', openLabel: '門前限定',
      desc: '門前・4順子・役牌以外の雀頭・両面待ちのすべてを満たすと成立します。',
      exampleHand: '23m 456p 789s 123p 88m', exampleWin: '4m', exampleMelds: [], exampleNote: '4順子・非役牌雀頭・両面待ち'
    },
    {
      name: '一盃口', reading: 'イーペーコー', hanLabel: '1飜', openType: 'menzen', openLabel: '門前限定',
      desc: '門前で同じ種類・数字の順子を2組揃えます。',
      exampleHand: '234m 23m 567p 789s 99p', exampleWin: '4m', exampleMelds: [], exampleNote: '二三四萬が同じ2組'
    },
    {
      name: '役牌', reading: 'ヤクハイ', hanLabel: '各1飜', openType: 'open', openLabel: '鳴きOK',
      desc: '白・發・中・場風・自風の刻子または槓子で成立します（連風牌は2飜）。',
      exampleHand: '234m 567p 789s 2s', exampleWin: '2s',
      exampleMelds: [{ type: 'pon', tiles: ['5z', '5z', '5z'] }],
      exampleNote: '白をポンして3枚揃え'
    },
    {
      name: '嶺上開花', reading: 'リンシャンカイホウ', hanLabel: '1飜', openType: 'open', openLabel: '鳴きOK',
      desc: 'カンした直後に補充する嶺上牌のツモでアガると成立します。',
      exampleHand: '234m 567p 78s 99p', exampleWin: '6s',
      exampleMelds: [{ type: 'daiminkan', label: 'カン', tiles: ['5z', '5z', '5z', '5z'] }],
      exampleNote: 'カン直後の補充牌でツモ'
    },
    {
      name: '槍槓', reading: 'チャンカン', hanLabel: '1飜', openType: 'open', openLabel: '鳴きOK',
      desc: '他家が加槓を宣言した牌をロン和了すると成立します。',
      exampleHand: '123m 456p 789s 56m 22p', exampleWin: '4m', exampleMelds: [], exampleNote: '他家が加槓した四萬をロン'
    },
    {
      name: '海底摸月', reading: 'ハイテイラオユエ', hanLabel: '1飜', openType: 'open', openLabel: '鳴きOK',
      desc: '山の最後の1枚（海底牌）をツモってアガると成立します。',
      exampleHand: '123m 456p 789s 67p 88s', exampleWin: '5p', exampleMelds: [], exampleNote: '山最後のツモでアガリ'
    },
    {
      name: '河底撈魚', reading: 'ホウテイラオユイ', hanLabel: '1飜', openType: 'open', openLabel: '鳴きOK',
      desc: '局の最後の捨て牌（河底牌）をロンしてアガると成立します。',
      exampleHand: '234m 456p 678s 23s 77m', exampleWin: '4s', exampleMelds: [], exampleNote: '局最後の捨て牌をロン'
    },
    {
      name: 'ダブル立直', reading: 'ダブルリーチ', hanLabel: '2飜', openType: 'menzen', openLabel: '門前限定',
      desc: '鳴きが入らない第1巡目の打牌でリーチ宣言すると成立します。',
      exampleHand: '123m 456p 789s 34s 66m', exampleWin: '5s', exampleMelds: [], exampleNote: '鳴きなし第1巡目のリーチ宣言'
    },
    {
      name: '三色同順', reading: 'サンショクドウジュン', hanLabel: '門前2 / 鳴き1', openType: 'kuisagari', openLabel: '食い下がり',
      desc: '萬子・筒子・索子で同じ数字の並びの順子を3組揃えます。',
      exampleHand: '234m 234p 23s 789s 66p', exampleWin: '4s', exampleMelds: [], exampleNote: '萬・筒・索すべて二三四'
    },
    {
      name: '一気通貫', reading: 'イッキツウカン', hanLabel: '門前2 / 鳴き1', openType: 'kuisagari', openLabel: '食い下がり',
      desc: '同じ種類で123・456・789の3順子を揃えます。',
      exampleHand: '123p 456p 78p 345m 88s', exampleWin: '9p', exampleMelds: [], exampleNote: '筒子で123・456・789'
    },
    {
      name: '混全帯么九', reading: 'チャンタ', hanLabel: '門前2 / 鳴き1', openType: 'kuisagari', openLabel: '食い下がり',
      desc: 'すべての面子と雀頭に1・9・字牌を含み、順子と字牌を含みます。',
      exampleHand: '123m 789p 78s 111z 55z', exampleWin: '9s', exampleMelds: [], exampleNote: '全組に1・9・字牌（順子あり）'
    },
    {
      name: '七対子', reading: 'チートイツ', hanLabel: '2飜（25符固定）', openType: 'menzen', openLabel: '門前限定',
      desc: '異なる7種類の対子（2枚ペア）を揃える特殊形です。',
      exampleHand: '11m 44m 22p 66p 33s 88s 7z', exampleWin: '7z', exampleMelds: [], exampleNote: '異なる7種類の2枚ペア'
    },
    {
      name: '対々和', reading: 'トイトイ', hanLabel: '2飜', openType: 'open', openLabel: '鳴きOK',
      desc: '4面子すべてを刻子または槓子で揃えます。',
      exampleHand: '222m 88p 55s', exampleWin: '8p',
      exampleMelds: [
        { type: 'pon', tiles: ['1m', '1m', '1m'] },
        { type: 'pon', tiles: ['6z', '6z', '6z'] }
      ],
      exampleNote: '4面子すべて同じ牌3枚組'
    },
    {
      name: '三暗刻', reading: 'サンアンコウ', hanLabel: '2飜', openType: 'open', openLabel: '鳴きOK',
      desc: '鳴かずに揃えた刻子（暗刻・暗槓）を3組作ります。',
      exampleHand: '222m 555p 888s 34m 99p', exampleWin: '5m', exampleMelds: [], exampleNote: '鳴かずに揃えた刻子が3組'
    },
    {
      name: '混老頭', reading: 'ホンロウトウ', hanLabel: '2飜', openType: 'open', openLabel: '鳴きOK',
      desc: '1・9の数牌と字牌だけで揃えます（対々和または七対子と複合）。',
      exampleHand: '111m 999p 11s 55z', exampleWin: '1s',
      exampleMelds: [{ type: 'pon', tiles: ['1z', '1z', '1z'] }],
      exampleNote: '1・9と字牌のみ（対々和と複合）'
    },
    {
      name: '三色同刻', reading: 'サンショクドウコウ', hanLabel: '2飜', openType: 'open', openLabel: '鳴きOK',
      desc: '萬子・筒子・索子で同じ数字の刻子または槓子を3組揃えます。',
      exampleHand: '555m 555p 55s 234m 99p', exampleWin: '5s', exampleMelds: [], exampleNote: '萬・筒・索すべて五の刻子'
    },
    {
      name: '三槓子', reading: 'サンカンツ', hanLabel: '2飜', openType: 'open', openLabel: '鳴きOK',
      desc: 'カン（暗槓・大明槓・加槓）を3組作ると成立します。',
      exampleHand: '45p 88s', exampleWin: '6p',
      exampleMelds: [
        { type: 'ankan', label: '暗槓', tiles: ['2m', '2m', '2m', '2m'] },
        { type: 'daiminkan', label: 'カン', tiles: ['5z', '5z', '5z', '5z'] },
        { type: 'daiminkan', label: 'カン', tiles: ['9p', '9p', '9p', '9p'] }
      ],
      exampleNote: 'カン（4枚組）が3組'
    },
    {
      name: '小三元', reading: 'ショウサンゲン', hanLabel: '2飜（実質4飜〜）', openType: 'open', openLabel: '鳴きOK',
      desc: '白・發・中のうち2種を刻子、1種を雀頭にします。',
      exampleHand: '234m 67p 555z 77z', exampleWin: '8p',
      exampleMelds: [{ type: 'pon', tiles: ['6z', '6z', '6z'] }],
      exampleNote: '白・發が刻子、中が雀頭'
    },
    {
      name: '混一色', reading: 'ホンイツ', hanLabel: '門前3 / 鳴き2', openType: 'kuisagari', openLabel: '食い下がり',
      desc: '1種類の数牌と字牌だけで揃えます。',
      exampleHand: '123m 456m 789m 555z 1z', exampleWin: '1z', exampleMelds: [], exampleNote: '萬子と字牌のみ'
    },
    {
      name: '純全帯么九', reading: 'ジュンチャン', hanLabel: '門前3 / 鳴き2', openType: 'kuisagari', openLabel: '食い下がり',
      desc: '字牌なしですべての面子と雀頭に1または9を含み、順子を含みます。',
      exampleHand: '123m 789m 123p 78s 99p', exampleWin: '9s', exampleMelds: [], exampleNote: '字牌なし・全組に1か9'
    },
    {
      name: '二盃口', reading: 'リャンペーコー', hanLabel: '3飜', openType: 'menzen', openLabel: '門前限定',
      desc: '門前で一盃口を2組揃えます（七対子とは複合せず高得点側を採用）。',
      exampleHand: '234m 234m 567p 56p 88s', exampleWin: '7p', exampleMelds: [], exampleNote: '同じ順子のペアが2組'
    },
    {
      name: '清一色', reading: 'チンイツ', hanLabel: '門前6 / 鳴き5', openType: 'kuisagari', openLabel: '食い下がり',
      desc: '字牌を使わず1種類の数牌だけで14枚すべてを揃えます。',
      exampleHand: '123p 345p 567p 78p 22p', exampleWin: '9p', exampleMelds: [], exampleNote: '筒子だけで14枚'
    },
    {
      name: '流し満貫', reading: 'ナガシマンガン', hanLabel: '満貫（特殊）', openType: 'open', openLabel: '流局時成立',
      desc: '自分の捨て牌すべてが1・9・字牌で、一度も鳴かれず荒牌流局すると成立します。',
      exampleDiscards: '1m 9m 1p 9p 1s 9s 1z 2z 3z 4z 5z 6z 7z',
      exampleNote: 'すべて1・9・字牌の捨て牌・鳴かれず流局'
    }
  ]);

  /**
   * 役満一覧（全12種・ダブル役満対応・全件SVG牌姿例付き）
   */
  var YAKUMAN_CATALOG = Object.freeze([
    {
      name: '国士無双（十三面待ち）', reading: 'コクシムソウ', hanLabel: '役満 / ダブル役満', openType: 'menzen', openLabel: '門前限定',
      desc: '1・9・字牌の全13種を1枚ずつと、そのうち1枚を対子にします。13面待ちはダブル役満です。',
      exampleHand: '1m 9m 1p 9p 1s 9s 1z 2z 3z 4z 5z 6z 7z', exampleWin: '1m', exampleMelds: [],
      exampleNote: '1・9・字牌13種すべて＋どれか1枚'
    },
    {
      name: '四暗刻（単騎）', reading: 'スーアンコウ', hanLabel: '役満 / ダブル役満', openType: 'menzen', openLabel: '門前限定',
      desc: '暗刻・暗槓を4組揃えます。単騎待ち（ロン可）はダブル役満です。',
      exampleHand: '222m 555p 888s 111z 7z', exampleWin: '7z', exampleMelds: [],
      exampleNote: '暗刻4組（単騎待ちはダブル役満）'
    },
    {
      name: '大三元', reading: 'ダイサンゲン', hanLabel: '役満', openType: 'open', openLabel: '鳴きOK',
      desc: '白・發・中の3種すべてを刻子または槓子で揃えます。',
      exampleHand: '234m 555z 666z 8p', exampleWin: '8p',
      exampleMelds: [{ type: 'pon', tiles: ['7z', '7z', '7z'] }],
      exampleNote: '白・發・中の3種すべて刻子'
    },
    {
      name: '字一色', reading: 'ツーイーソー', hanLabel: '役満', openType: 'open', openLabel: '鳴きOK',
      desc: '14枚すべてを字牌（東南西北白發中）だけで揃えます。',
      exampleHand: '111z 222z 555z 7z', exampleWin: '7z',
      exampleMelds: [{ type: 'pon', tiles: ['6z', '6z', '6z'] }],
      exampleNote: '14枚すべて字牌のみ'
    },
    {
      name: '小四喜', reading: 'ショウスーシー', hanLabel: '役満', openType: 'open', openLabel: '鳴きOK',
      desc: '東南西北のうち3種を刻子または槓子、1種を雀頭にします。',
      exampleHand: '23m 111z 222z 44z', exampleWin: '4m',
      exampleMelds: [{ type: 'pon', tiles: ['3z', '3z', '3z'] }],
      exampleNote: '風牌3種が刻子、1種が雀頭'
    },
    {
      name: '大四喜', reading: 'ダイスーシー', hanLabel: 'ダブル役満', openType: 'open', openLabel: '鳴きOK',
      desc: '東南西北の4種すべてを刻子または槓子で揃えます。',
      exampleHand: '111z 222z 8p', exampleWin: '8p',
      exampleMelds: [
        { type: 'pon', tiles: ['3z', '3z', '3z'] },
        { type: 'pon', tiles: ['4z', '4z', '4z'] }
      ],
      exampleNote: '東南西北4種すべて刻子'
    },
    {
      name: '緑一色', reading: 'リューイーソー', hanLabel: '役満', openType: 'open', openLabel: '鳴きOK',
      desc: '二索・三索・四索・六索・八索・發の緑色の牌だけで揃えます。',
      exampleHand: '234s 234s 666s 88s 66z', exampleWin: '6z', exampleMelds: [],
      exampleNote: '2・3・4・6・8索と發のみ'
    },
    {
      name: '清老頭', reading: 'チンロウトウ', hanLabel: '役満', openType: 'open', openLabel: '鳴きOK',
      desc: '字牌を使わず1・9の数牌だけで揃えます。',
      exampleHand: '111m 999p 11s 99s', exampleWin: '1s',
      exampleMelds: [{ type: 'pon', tiles: ['9m', '9m', '9m'] }],
      exampleNote: '1・9の数牌のみで14枚'
    },
    {
      name: '九蓮宝燈（純正）', reading: 'チューレンポウトウ', hanLabel: '役満 / ダブル役満', openType: 'menzen', openLabel: '門前限定',
      desc: '門前で1種類の数牌を「1112345678999＋同色1枚」で揃えます。9面待ちはダブル役満です。',
      exampleHand: '111m 2345678m 999m', exampleWin: '5m', exampleMelds: [],
      exampleNote: '1112345678999＋任意1枚（9面待ちは純正）'
    },
    {
      name: '四槓子', reading: 'スーカンツ', hanLabel: '役満', openType: 'open', openLabel: '鳴きOK',
      desc: 'カン（4枚組）を4組揃えてアガります。',
      exampleHand: '5z', exampleWin: '5z',
      exampleMelds: [
        { type: 'ankan', label: '暗槓', tiles: ['1m', '1m', '1m', '1m'] },
        { type: 'daiminkan', label: 'カン', tiles: ['9p', '9p', '9p', '9p'] },
        { type: 'daiminkan', label: 'カン', tiles: ['3s', '3s', '3s', '3s'] },
        { type: 'daiminkan', label: 'カン', tiles: ['7z', '7z', '7z', '7z'] }
      ],
      exampleNote: 'カン（4枚組）が4組'
    },
    {
      name: '天和', reading: 'テンホウ', hanLabel: '役満', openType: 'menzen', openLabel: '親・第1ツモ',
      desc: '親が配牌の14枚でそのままツモ和了すると成立します。',
      exampleHand: '123m 456p 789s 234s 5z', exampleWin: '5z', exampleMelds: [],
      exampleNote: '親の配牌14枚でそのままツモ和了'
    },
    {
      name: '地和', reading: 'チーホウ', hanLabel: '役満', openType: 'menzen', openLabel: '子・第1ツモ',
      desc: '子が鳴きの入らない第1ツモでそのままツモ和了すると成立します。',
      exampleHand: '234m 345p 678s 567m 8p', exampleWin: '8p', exampleMelds: [],
      exampleNote: '子が鳴きなし第1ツモで和了'
    }
  ]);

  /**
   * 牌のDOM要素を作成する
   * @param {Object|string|number} tile
   * @param {Object} [opts]
   * @returns {HTMLElement}
   */
  function createTileElement(tile, opts) {
    var options = opts || {};
    var def = Tiles.getTileType(tile);
    var isRed = Tiles.isRedTile(tile);
    var size = options.size || 'lg'; // 'lg' | 'md' | 'sm'

    var el = document.createElement(options.clickable ? 'button' : 'div');
    if (options.clickable) {
      el.type = 'button';
    }

    var classes = ['tile', 'tile-' + size];
    if (options.clickable) classes.push('tile-clickable');
    if (options.disabled) classes.push('tile-disabled');
    if (options.riichiValid) classes.push('tile-riichi-valid');
    if (options.isDora) classes.push('tile-dora');
    if (options.isDora && options.doraShimmer) classes.push('tile-dora-shimmer');
    if (isRed) classes.push('tile-red-dora');
    if (options.isTenpaiDiscard) classes.push('tile-tenpai-discard');
    if (options.isRiichiDeclare) classes.push('tile-riichi-declare');
    if (options.wasCalled) classes.push('tile-called');
    if (options.isLatestDiscard) classes.push('tile-latest-discard');
    if (options.isCallTarget) classes.push('tile-call-target');
    if (options.isRonTarget) classes.push('tile-ron-target');
    if (options.extraClass) classes.push(options.extraClass);
    if (options.showAssistLabel) classes.push('tile-show-label');
    if (options.hintRecommended) classes.push('tile-hint-recommended');
    if (options.tutorialTarget) classes.push('tile-tutorial-target');
    if (options.safeGenbutsu) classes.push('tile-safe-genbutsu');

    var displayName = isRed ? ('赤' + def.name) : def.name;
    el.className = classes.join(' ');
    el.setAttribute('data-type-id', String(def.typeId));
    el.title = displayName + '（' + (isRed ? 'アカ' : '') + def.reading + '）';
    el.setAttribute('aria-label', displayName);

    var inner = getTileSvg(tile);
    if (options.isTenpaiDiscard) {
      inner += '<span class="tenpai-marker" aria-hidden="true">▲</span>';
    }
    if (options.showAssistLabel) {
      inner += '<span class="tile-assist-label">' + getShortAssistLabel(tile) + '</span>';
    }
    if (options.safeGenbutsu) {
      inner += '<span class="tile-safe-badge">🛡 安全</span>';
    } else if (options.tutorialTarget) {
      inner += '<span class="tile-tutorial-badge">これを切る</span>';
    } else if (options.hintRecommended) {
      inner += '<span class="tile-hint-badge">おすすめ</span>';
    }
    el.innerHTML = inner;

    if (options.onClick && options.clickable && !options.disabled) {
      el.addEventListener('click', options.onClick);
    }
    if (options.onMouseEnter) {
      el.addEventListener('mouseenter', options.onMouseEnter);
    }
    if (options.onMouseLeave) {
      el.addEventListener('mouseleave', options.onMouseLeave);
    }
    return el;
  }

  // =========================================================================
  // UI コントローラ
  // =========================================================================

  var shoutTimer = null;

  function formatScore(num) {
    return Number(num).toLocaleString('ja-JP');
  }

  function formatDelta(num) {
    if (num > 0) return '+' + formatScore(num);
    if (num < 0) return formatScore(num);
    return '±0';
  }

  function initApp() {
    var els = {
      homeScreen: document.getElementById('home-screen'),
      gameScreen: document.getElementById('game-screen'),
      homeTutorialProgress: document.getElementById('home-tutorial-progress'),
      homeGraduationBadge: document.getElementById('home-graduation-badge'),
      homeTutorialProgressBar: document.getElementById('home-tutorial-progress-bar'),
      homeChallengeProgress: document.getElementById('home-challenge-progress'),
      homeTutorialSteps: document.getElementById('home-tutorial-steps'),
      btnOpenChallenges: document.getElementById('btn-open-challenges'),
      btnHomeOneHand: document.getElementById('btn-home-one-hand'),
      btnHomeTonpu: document.getElementById('btn-home-tonpu'),
      btnHomeHanchan: document.getElementById('btn-home-hanchan'),
      btnHomeDictionary: document.getElementById('btn-home-dictionary'),
      btnHomeYakuGuide: document.getElementById('btn-home-yaku-guide'),

      btnHome: document.getElementById('btn-home'),
      gameModeSubtitle: document.getElementById('game-mode-subtitle'),
      freeModeSwitch: document.getElementById('free-mode-switch'),

      tutorialBanner: document.getElementById('tutorial-banner'),
      tutorialStepPill: document.getElementById('tutorial-step-pill'),
      tutorialPhasePill: document.getElementById('tutorial-phase-pill'),
      tutorialStepTitle: document.getElementById('tutorial-step-title'),
      tutorialBlockCounter: document.getElementById('tutorial-block-counter'),
      tutorialTurnPill: document.getElementById('tutorial-turn-pill'),
      tutorialSpeech: document.getElementById('tutorial-speech'),
      tutorialFeedbackBox: document.getElementById('tutorial-feedback-box'),

      tutorialBriefingModal: document.getElementById('tutorial-briefing-modal'),
      briefingCategoryTag: document.getElementById('briefing-category-tag'),
      briefingModalTitle: document.getElementById('briefing-modal-title'),
      briefingHeadline: document.getElementById('briefing-headline'),
      briefingPoints: document.getElementById('briefing-points'),
      briefingDiagrams: document.getElementById('briefing-diagrams'),
      btnBriefingStart: document.getElementById('btn-briefing-start'),
      btnBriefingHome: document.getElementById('btn-briefing-home'),

      btnSoundHome: document.getElementById('btn-sound-home'),
      btnSoundToggle: document.getElementById('btn-sound-toggle'),

      actionPopupWrap: document.getElementById('action-popup-wrap'),
      callContextBadge: document.getElementById('call-context-badge'),
      resultTakeawaysSection: document.getElementById('result-takeaways-section'),
      resultTakeawaysList: document.getElementById('result-takeaways-list'),

      challengeBanner: document.getElementById('challenge-banner'),
      challengeTargetName: document.getElementById('challenge-target-name'),
      challengeTargetHan: document.getElementById('challenge-target-han'),
      challengeChecklist: document.getElementById('challenge-checklist'),
      btnChangeChallenge: document.getElementById('btn-change-challenge'),

      challengeModal: document.getElementById('challenge-modal'),
      challengePickerGrid: document.getElementById('challenge-picker-grid'),
      btnCloseChallenge: document.getElementById('btn-close-challenge'),
      btnCloseChallengeTop: document.getElementById('btn-close-challenge-top'),

      resultScenarioBanner: document.getElementById('result-scenario-banner'),
      btnResultHome: document.getElementById('btn-result-home'),

      statusMessage: document.getElementById('status-message'),
      modeOneHand: document.getElementById('mode-one-hand'),
      modeTonpu: document.getElementById('mode-tonpu'),
      modeHanchan: document.getElementById('mode-hanchan'),
      btnRestart: document.getElementById('btn-restart'),
      btnOpenDictionary: document.getElementById('btn-open-dictionary'),
      btnYakuGuide: document.getElementById('btn-yaku-guide'),

      toggleAssistLabels: document.getElementById('toggle-assist-labels'),
      toggleAssistGuide: document.getElementById('toggle-assist-guide'),
      toggleAssistAlerts: document.getElementById('toggle-assist-alerts'),
      toggleAssistSets: document.getElementById('toggle-assist-sets'),
      btnHint: document.getElementById('btn-hint'),

      assistPanel: document.getElementById('assist-panel'),
      assistGuideRow: document.getElementById('assist-guide-row'),
      assistProgress: document.getElementById('assist-progress'),
      assistWaits: document.getElementById('assist-waits'),
      assistHintBox: document.getElementById('assist-hint-box'),
      assistAlerts: document.getElementById('assist-alerts'),
      hoverTenpaiPopup: document.getElementById('hover-tenpai-popup'),

      tutorialInsightModal: document.getElementById('tutorial-insight-modal'),
      insightModalTitle: document.getElementById('insight-modal-title'),
      insightModalSubtitle: document.getElementById('insight-modal-subtitle'),
      insightModalBody: document.getElementById('insight-modal-body'),
      btnInsightRewind: document.getElementById('btn-insight-rewind'),

      yakuModal: document.getElementById('yaku-modal'),
      yakuCardsGrid: document.getElementById('yaku-cards-grid'),
      btnSwitchToDict: document.getElementById('btn-switch-to-dict'),
      btnCloseYaku: document.getElementById('btn-close-yaku'),
      btnCloseYakuTop: document.getElementById('btn-close-yaku-top'),

      dictionaryModal: document.getElementById('dictionary-modal'),
      btnSwitchToYaku: document.getElementById('btn-switch-to-yaku'),
      btnCloseDict: document.getElementById('btn-close-dict'),
      btnCloseDictTop: document.getElementById('btn-close-dict-top'),
      dictSearchInput: document.getElementById('dict-search-input'),
      btnDictSearchClear: document.getElementById('btn-dict-search-clear'),
      dictContentRoot: document.getElementById('dict-content-root'),
      dictTileInspector: document.getElementById('dict-tile-inspector'),

      portraitRotateOverlay: document.getElementById('portrait-rotate-overlay'),
      btnDismissPortrait: document.getElementById('btn-dismiss-portrait'),

      roundLabel: document.getElementById('round-label'),
      honbaLabel: document.getElementById('honba-label'),
      riichiSticksLabel: document.getElementById('riichi-sticks-label'),
      wallRemaining: document.getElementById('wall-remaining'),
      doraIndicatorsRow: document.getElementById('dora-indicators-row'),
      doraActualText: document.getElementById('dora-actual-text'),

      autoToggleRow: document.getElementById('auto-toggle-row'),
      toggleNoCall: document.getElementById('toggle-no-call'),
      noCallToggleWrap: document.getElementById('no-call-toggle-wrap'),
      toggleAutoWin: document.getElementById('toggle-auto-win'),
      autoWinToggleWrap: document.getElementById('auto-win-toggle-wrap'),
      toggleAutoTsumogiri: document.getElementById('toggle-auto-tsumogiri'),
      autoTsumogiriToggleWrap: document.getElementById('auto-tsumogiri-toggle-wrap'),

      shoutLayer: document.getElementById('shout-layer'),
      shoutOverlay: document.getElementById('shout-overlay'),
      shoutWho: document.getElementById('shout-who'),
      shoutText: document.getElementById('shout-text'),
      revealSkipHint: document.getElementById('reveal-skip-hint'),
      mahjongTable: document.querySelector('#game-screen .mahjong-table'),

      shantenBadge: document.getElementById('shanten-badge'),
      furitenBadge: document.getElementById('furiten-badge'),

      btnTsumo: document.getElementById('btn-tsumo'),
      btnRon: document.getElementById('btn-ron'),
      btnRiichi: document.getElementById('btn-riichi'),
      btnPon: document.getElementById('btn-pon'),
      btnChi: document.getElementById('btn-chi'),
      btnKan: document.getElementById('btn-kan'),
      btnKyuushu: document.getElementById('btn-kyuushu'),
      btnPass: document.getElementById('btn-pass'),

      chiChooser: document.getElementById('chi-chooser'),
      chiOptionsList: document.getElementById('chi-options-list'),
      kanChooser: document.getElementById('kan-chooser'),
      kanOptionsList: document.getElementById('kan-options-list'),

      hand0: document.getElementById('hand-0'),
      drawn0: document.getElementById('drawn-0'),
      melds0: document.getElementById('melds-0'),

      resultModal: document.getElementById('result-modal'),
      resultRoundTag: document.getElementById('result-round-tag'),
      resultTitle: document.getElementById('result-title'),
      resultSubtitle: document.getElementById('result-subtitle'),
      resultHandSection: document.getElementById('result-hand-section'),
      resultHandDisplay: document.getElementById('result-hand-display'),
      resultYakuSection: document.getElementById('result-yaku-section'),
      resultYakuList: document.getElementById('result-yaku-list'),
      resultDoraStrip: document.getElementById('result-dora-strip'),
      resultUraDoraRow: document.getElementById('result-ura-dora-row'),
      resultScoreSummary: document.getElementById('result-score-summary'),
      resultRyukyokuSection: document.getElementById('result-ryukyoku-section'),
      resultRyukyokuList: document.getElementById('result-ryukyoku-list'),
      resultScoresTbody: document.getElementById('result-scores-tbody'),
      resultStandingsSection: document.getElementById('result-standings-section'),
      resultStandingsList: document.getElementById('result-standings-list'),
      btnNextRound: document.getElementById('btn-next-round'),
      btnSwitchMode: document.getElementById('btn-switch-mode')
    };

    // 初心者アシスト設定状態（デフォルトON）
    var assistSettings = {
      labels: true,
      guide: true,
      alerts: true,
      sets: false
    };
    var activeHint = null; // { tileId, typeId, tileName, reason, handSignature }
    var lastSnapshot = null;
    var yakuFilter = 'basic';
    var dictActiveTab = 'tiles';
    var dictSelectedCode = null;

    // スマホ／タブレット向け「2段階タップ」管理（PCマウス操作には影響させない）
    var selectedTouchTileId = null;
    var touchPointerDetected = false;
    var coarsePointerMq = (typeof window !== 'undefined' && window.matchMedia)
      ? window.matchMedia('(hover: none), (pointer: coarse)')
      : null;

    function isTouchInteractionMode() {
      return Boolean(touchPointerDetected || (coarsePointerMq && coarsePointerMq.matches));
    }

    function clearTouchTileSelection() {
      selectedTouchTileId = null;
      if (els.gameScreen) {
        var prev = els.gameScreen.querySelectorAll('.tile-touch-selected');
        for (var i = 0; i < prev.length; i++) {
          prev[i].classList.remove('tile-touch-selected');
        }
      }
      clearSameTileHighlight();
      hideHoverTenpaiPopup();
    }

    function selectTouchTile(tileObj, tileEl, tenpaiEntry, doraTypeSet) {
      if (els.gameScreen) {
        var prev = els.gameScreen.querySelectorAll('.tile-touch-selected');
        for (var i = 0; i < prev.length; i++) {
          prev[i].classList.remove('tile-touch-selected');
        }
      }
      selectedTouchTileId = tileObj.id;
      if (tileEl) tileEl.classList.add('tile-touch-selected');
      applySameTileHighlight(String(tileObj.typeId));
      if (tenpaiEntry) {
        showHoverTenpaiPopup(tenpaiEntry, doraTypeSet);
      } else {
        hideHoverTenpaiPopup();
      }
    }

    // 現在のアクティビティ種別: 'home' | 'free' | 'tutorial' | 'challenge'
    var currentActivity = 'home';
    var currentTutorial = null;
    var currentChallenge = null;
    var currentTutorialGuidance = null;
    var tutorialFeedbackMessage = null;
    var lastTurnPhaseKey = '';
    var lastPromptSoundKey = '';
    var lastFanfareKey = '';
    var discardPopupDismissed = false;

    // Step 3（むやみに鳴くと役なし失敗→巻き戻しリベンジ）状態
    var step3Act = 1;
    var step3CheckpointSaved = false;
    var step3InsightShown = false;
    var step3InsightTimer = null;
    var pendingBriefingStep = null;

    function isTutorialStepCleared(step, res) {
      if (!step || !res) return false;
      if (typeof step.isCleared === 'function') return Boolean(step.isCleared(res));
      return res.winnerSeat === 0;
    }

    function openBriefingModal(step) {
      if (!els.tutorialBriefingModal || !step || !step.briefing) {
        launchTutorialScenario(step);
        return;
      }
      pendingBriefingStep = step;
      var b = step.briefing;
      els.briefingCategoryTag.textContent = (step.categoryLabel || 'チュートリアル') + '・Step ' + step.stepNumber + ' / ' + Scenarios.TUTORIAL_STEPS.length;
      els.briefingModalTitle.textContent = step.title;
      els.briefingHeadline.textContent = b.headline || step.subtitle;

      els.briefingPoints.innerHTML = '';
      var pts = Array.isArray(b.points) ? b.points : [];
      for (var i = 0; i < pts.length; i++) {
        var li = document.createElement('li');
        li.textContent = pts[i];
        els.briefingPoints.appendChild(li);
      }

      els.briefingDiagrams.innerHTML = '';
      var diags = Array.isArray(b.diagrams) ? b.diagrams : [];
      for (var d = 0; d < diags.length; d++) {
        var dg = diags[d];
        var box = document.createElement('div');
        box.className = 'briefing-diagram-box tone-' + (dg.tone || 'neutral');

        var lbl = document.createElement('div');
        lbl.className = 'briefing-diagram-label';
        lbl.textContent = dg.label;
        box.appendChild(lbl);

        var tRow = document.createElement('div');
        tRow.className = 'briefing-diagram-tiles';
        for (var k = 0; k < dg.tiles.length; k++) {
          tRow.appendChild(createTileElement(dg.tiles[k], { size: 'sm' }));
        }
        box.appendChild(tRow);

        if (dg.note) {
          var nt = document.createElement('div');
          nt.className = 'briefing-diagram-note';
          nt.textContent = dg.note;
          box.appendChild(nt);
        }
        els.briefingDiagrams.appendChild(box);
      }

      els.tutorialBriefingModal.classList.remove('hidden');
    }

    function closeBriefingModal() {
      pendingBriefingStep = null;
      if (els.tutorialBriefingModal) {
        els.tutorialBriefingModal.classList.add('hidden');
      }
    }

    // ホバー聴牌ポップアップ＆同種牌ハイライト用
    var currentTenpaiMap = Object.create(null);
    var activeSameTileTypeId = null;

    // 和了・流局ワンクッション演出（発声カットイン＋倒牌公開 → 1.5s/1.2s後にリザルト表示）
    var revealGen = 0;
    var revealTimer = null;
    var revealStartedAt = 0;
    var revealPendingKey = '';
    var revealCompletedKey = '';
    var revealPendingPayload = null;

    function clearShoutLayer() {
      if (shoutTimer) {
        clearTimeout(shoutTimer);
        shoutTimer = null;
      }
      if (els.shoutLayer) els.shoutLayer.innerHTML = '';
      if (els.shoutOverlay) els.shoutOverlay.classList.add('hidden');
    }

    function cancelPendingReveal() {
      revealGen++;
      if (revealTimer) {
        clearTimeout(revealTimer);
        revealTimer = null;
      }
      revealPendingKey = '';
      revealCompletedKey = '';
      revealPendingPayload = null;
      revealStartedAt = 0;
      clearShoutLayer();
      if (els.revealSkipHint) els.revealSkipHint.classList.add('hidden');
      if (els.resultModal) {
        els.resultModal.classList.add('hidden');
        els.resultModal.classList.remove('modal-fade-in');
      }
    }

    function finishPendingRevealNow() {
      if (!revealTimer || !revealPendingPayload) return;
      clearTimeout(revealTimer);
      revealTimer = null;
      var payload = revealPendingPayload;
      revealPendingPayload = null;
      revealCompletedKey = payload.key;
      if (els.revealSkipHint) els.revealSkipHint.classList.add('hidden');
      clearShoutLayer();
      if (lastSnapshot && (lastSnapshot.phase === 'ROUND_OVER' || lastSnapshot.phase === 'MATCH_OVER')) {
        renderResultModal(payload.res, payload.doraTypeSet, true);
      }
    }

    document.body.classList.toggle('assist-labels-on', assistSettings.labels);
    document.body.classList.toggle('assist-sets-on', assistSettings.sets);

    function setSetsGuideEnabled(flag) {
      assistSettings.sets = Boolean(flag);
      document.body.classList.toggle('assist-sets-on', assistSettings.sets);
      if (els.toggleAssistSets) els.toggleAssistSets.checked = assistSettings.sets;
    }

    function clearSameTileHighlight() {
      if (activeSameTileTypeId === null) return;
      activeSameTileTypeId = null;
      var highlighted = document.querySelectorAll('#game-screen .tile-same-highlight');
      for (var i = 0; i < highlighted.length; i++) {
        highlighted[i].classList.remove('tile-same-highlight');
      }
    }

    function applySameTileHighlight(typeIdStr) {
      if (activeSameTileTypeId === typeIdStr) return;
      clearSameTileHighlight();
      if (!typeIdStr) return;
      activeSameTileTypeId = typeIdStr;
      var matches = document.querySelectorAll('#game-screen [data-type-id="' + typeIdStr + '"]');
      for (var i = 0; i < matches.length; i++) {
        matches[i].classList.add('tile-same-highlight');
      }
    }

    function hideHoverTenpaiPopup() {
      if (!els.hoverTenpaiPopup) return;
      els.hoverTenpaiPopup.classList.add('hidden');
      els.hoverTenpaiPopup.innerHTML = '';
    }

    function showStep3InsightModal() {
      if (!els.tutorialInsightModal) return;
      els.insightModalTitle.textContent = '待ち牌「四索」が出ましたがロンできませんでした';
      els.insightModalSubtitle.textContent = '4セット1ペアは揃っていますが、役がないためアガれません。';
      els.insightModalBody.innerHTML =
        '<div class="insight-callout">原因：鳴いたことで「立直」「門前ツモ」が使えなくなり、役が1つもない「役なし」になっていました。</div>' +
        '<p>手牌に一萬・九萬があるためタンヤオにならず、役牌もありません。この状態で鳴くと、形が揃ってもアガれない状態になります。</p>' +
        '<div class="insight-tip">対処法：鳴いても残る役がない時は「スキップ」して門前を保ち、リーチを狙います。下のボタンで鳴く前に戻れます。</div>';
      els.tutorialInsightModal.classList.remove('hidden');
      Sound.playError();
    }

    function closeStep3InsightModal() {
      if (els.tutorialInsightModal) {
        els.tutorialInsightModal.classList.add('hidden');
      }
    }

    function syncSoundButtons() {
      var on = Sound.isEnabled();
      var label = on ? '🔊 音ON' : '🔇 音OFF';
      var btns = [els.btnSoundHome, els.btnSoundToggle];
      for (var i = 0; i < btns.length; i++) {
        if (!btns[i]) continue;
        btns[i].textContent = label;
        btns[i].classList.toggle('is-muted', !on);
      }
    }
    syncSoundButtons();

    var controller = new Game.GameController({
      onDiscard: function (payload) {
        Sound.playDiscard();
        // Step 3 第1幕：鳴いて役なしテンパイの状態でCPU1が待ち牌4sを捨ててスルーされた瞬間を検出
        if (
          currentActivity === 'tutorial' &&
          currentTutorial &&
          currentTutorial.id === 'step3' &&
          step3Act === 1 &&
          !step3InsightShown &&
          payload &&
          payload.seat === 1 &&
          payload.tile &&
          payload.tile.code === '4s' &&
          controller.state.players[0] &&
          controller.state.players[0].melds.length > 0
        ) {
          step3InsightShown = true;
          controller.pause();
          if (step3InsightTimer) clearTimeout(step3InsightTimer);
          step3InsightTimer = setTimeout(function () {
            showStep3InsightModal();
          }, 380);
        }
      },
      onCallShout: function (payload) {
        Sound.playAction(payload.type);
        showShout(payload);
      },
      onStateChange: function (snap) {
        lastSnapshot = snap;
        var turnKey = snap.turnCount + '|' + snap.phase + '|' + Boolean(snap.humanActions.riichiSelecting);
        if (turnKey !== lastTurnPhaseKey) {
          lastTurnPhaseKey = turnKey;
          tutorialFeedbackMessage = null;
          if (snap.phase !== 'WAIT_HUMAN_DISCARD') {
            discardPopupDismissed = false;
          } else {
            // 新しいツモ番が来たらポップアップ非表示フラグをリセット
            discardPopupDismissed = false;
          }
        }

        // 自分の打牌番が終わった・手牌構成が変わったらヒントハイライトをリセット
        if (activeHint) {
          if (snap.phase !== 'WAIT_HUMAN_DISCARD' || getHumanHandSignature(snap) !== activeHint.handSignature) {
            activeHint = null;
          }
        }

        // 操作待ち通知音（ツモ・ロン・リーチ・ポン・チー出現の瞬間に1回だけ鳴らす）
        triggerPromptSoundIfNeeded(snap);

        // 和了／クリア時の短いファンファーレ
        triggerResultFanfareIfNeeded(snap);

        renderState(snap);
      }
    });

    function triggerPromptSoundIfNeeded(snap) {
      var a = snap.humanActions;
      var hasWin = a.canTsumo || a.canRon;
      var hasCall = a.canPon || a.canChi || a.canKan;
      var hasRiichi = a.canRiichi && !a.riichiSelecting;

      if (!hasWin && !hasCall && !hasRiichi) {
        lastPromptSoundKey = '';
        return;
      }

      var key = [
        snap.turnCount,
        snap.phase,
        hasWin ? 'W' : '',
        hasCall ? 'C' : '',
        hasRiichi ? 'R' : '',
        snap.lastDiscard ? snap.lastDiscard.tile.id : ''
      ].join('|');

      if (key !== lastPromptSoundKey) {
        lastPromptSoundKey = key;
        if (hasWin) {
          Sound.playPrompt('win');
        } else if (hasCall) {
          Sound.playPrompt('call');
        } else if (hasRiichi) {
          Sound.playPrompt('riichi');
        }
      }
    }

    function triggerResultFanfareIfNeeded(snap) {
      if ((snap.phase === 'ROUND_OVER' || snap.phase === 'MATCH_OVER') && snap.roundResult) {
        var r = snap.roundResult;
        var fKey = snap.turnCount + '|' + r.type + '|' + r.winnerSeat;
        if (fKey !== lastFanfareKey) {
          lastFanfareKey = fKey;
          var isWinOrCleared = r.winnerSeat === 0 || (currentActivity === 'tutorial' && currentTutorial && isTutorialStepCleared(currentTutorial, r));
          if (isWinOrCleared) {
            Sound.playFanfare();
          }
        }
      } else {
        lastFanfareKey = '';
      }
    }

    function getHumanHandSignature(snap) {
      var h = snap.players[0];
      var ids = h.hand.map(function (t) { return t.id; });
      if (h.drawnTile) ids.push(h.drawnTile.id);
      return snap.phase + '|' + Boolean(snap.humanActions.riichiSelecting) + '|' + ids.join(',');
    }

    /**
     * engine.js / ai.js を使って初心者向けの推奨打牌と日本語理由を算出する
     */
    function computeDiscardHint(snap) {
      if (!snap || snap.phase !== 'WAIT_HUMAN_DISCARD') return null;
      var human = snap.players[0];

      // ツモ和了できるなら最優先でツモを推奨
      if (snap.humanActions.canTsumo) {
        return {
          tileId: null,
          typeId: null,
          tileName: null,
          reason: 'ツモ和了できます。「ツモ」ボタンを押してください。',
          handSignature: getHumanHandSignature(snap)
        };
      }

      var allTiles = human.hand.slice();
      if (human.drawnTile) allTiles.push(human.drawnTile);
      if (allTiles.length === 0) return null;

      var recTile = null;
      if (snap.humanActions.riichiSelecting && snap.humanActions.riichiDiscardTypeIds.length > 0) {
        var rDec = AI.decideRiichi(human, snap, snap.humanActions.riichiDiscardTypeIds);
        recTile = rDec.discardTile;
        if (!recTile) {
          var firstId = snap.humanActions.riichiDiscardTypeIds[0];
          for (var ri = 0; ri < allTiles.length; ri++) {
            if (allTiles[ri].typeId === firstId) { recTile = allTiles[ri]; break; }
          }
        }
      } else {
        recTile = AI.chooseDiscard(human, snap, snap.forbiddenDiscardTypeIds);
      }

      if (!recTile) return null;

      // 推奨牌を切った後の残り手牌とシャンテン数・待ち牌を計算
      var remaining = [];
      var removed = false;
      for (var i = 0; i < allTiles.length; i++) {
        if (!removed && allTiles[i].id === recTile.id) {
          removed = true;
          continue;
        }
        remaining.push(allTiles[i]);
      }

      var afterShanten = Engine.calculateShanten(remaining, human.melds);
      var handCounts = Tiles.toCounts(allTiles);
      var tid = recTile.typeId;
      var def = Tiles.getTileType(tid);
      var reason = '';

      if (afterShanten === 0) {
        var waits = Engine.getWaitingTiles(remaining, human.melds);
        var waitStr = waits.map(function (c) { return Tiles.getTileType(c).name; }).join('・');
        if (snap.humanActions.canRiichi && snap.humanActions.riichiDiscardTypeIds.indexOf(tid) !== -1) {
          reason = '「' + def.name + '」を切るとテンパイ（待ち：' + waitStr + '）です。リーチも選べます。';
        } else {
          reason = '「' + def.name + '」を切るとテンパイ（待ち：' + waitStr + '）になります。';
        }
      } else {
        // 孤立牌かどうかを解析して分かりやすい理由を生成
        var isSingle = handCounts[tid] === 1;
        var hasNeighbor = false;
        if (!def.isHonor) {
          var base = Math.floor(tid / 9) * 9;
          var numIdx = tid % 9;
          if (numIdx >= 1 && handCounts[base + numIdx - 1] > 0) hasNeighbor = true;
          if (numIdx <= 7 && handCounts[base + numIdx + 1] > 0) hasNeighbor = true;
          if (numIdx >= 2 && handCounts[base + numIdx - 2] > 0) hasNeighbor = true;
          if (numIdx <= 6 && handCounts[base + numIdx + 2] > 0) hasNeighbor = true;
        }

        if (def.isHonor && isSingle) {
          var isYakuhai =
            tid === Tiles.CONSTANTS.DRAGON_HAKU ||
            tid === Tiles.CONSTANTS.DRAGON_HATSU ||
            tid === Tiles.CONSTANTS.DRAGON_CHUN ||
            tid === Tiles.toTypeId(snap.roundWind) ||
            tid === Tiles.toTypeId(human.seatWind);
          reason = isYakuhai
            ? '「' + def.name + '」は1枚だけの孤立した字牌です。組を作りやすい数牌を残します。'
            : '「' + def.name + '」は役にならない孤立字牌のため、切っても形が崩れにくいです。';
        } else if (def.isTerminal && isSingle && !hasNeighbor) {
          reason = '「' + def.name + '」は孤立した端牌（1・9）で、順子を作りにくいため切りやすい牌です。';
        } else if (!def.isHonor && isSingle && !hasNeighbor) {
          reason = '「' + def.name + '」は周囲と繋がらない孤立牌のため、切っても形が崩れません。';
        } else {
          reason = '「' + def.name + '」を切ると有効牌を最も多く残せます（あと' + afterShanten + '枚でテンパイ）。';
        }
      }

      return {
        tileId: recTile.id,
        typeId: recTile.typeId,
        tileName: def.name,
        reason: reason,
        handSignature: getHumanHandSignature(snap)
      };
    }

    // デバッグ・検証用参照
    Mahjong.app = controller;

    // ===== 発声エフェクト（雀魂風・単発／ダブロン・トリロン複数席／流局中央カットイン） =====
    function showShout(payload) {
      var snap = controller.getSnapshot();
      var duration = (payload.type === 'ron' || payload.type === 'tsumo')
        ? 1550
        : ((payload.type === 'ryukyoku' || payload.type === 'abortive') ? 1150 : 950);

      if (els.shoutLayer) {
        els.shoutLayer.innerHTML = '';
        if (els.shoutOverlay) els.shoutOverlay.classList.add('hidden');

        var seatsToShow = Array.isArray(payload.seats) && payload.seats.length > 0
          ? payload.seats
          : [payload.seat];

        for (var i = 0; i < seatsToShow.length; i++) {
          var sIdx = seatsToShow[i];
          var box = document.createElement('div');
          var posCls = (typeof sIdx === 'number' && sIdx >= 0 && sIdx <= 3)
            ? ('seat-pos-' + sIdx)
            : 'seat-pos-center';
          var isPlayerWin = sIdx === 0 && (payload.type === 'ron' || payload.type === 'tsumo');
          box.className = 'shout-overlay type-' + payload.type + ' ' + posCls + (isPlayerWin ? ' is-player-win' : '');

          var whoText = (typeof sIdx === 'number' && snap.players[sIdx])
            ? snap.players[sIdx].name
            : (payload.type === 'abortive' ? '途中流局' : (payload.type === 'ryukyoku' ? '荒牌流局' : ''));
          var textStr = (seatsToShow.length > 1 && payload.perSeatText) ? payload.perSeatText : payload.text;

          box.innerHTML =
            (whoText ? '<span class="shout-who">' + escapeHtml(whoText) + '</span>' : '') +
            '<span class="shout-text">' + escapeHtml(textStr) + '</span>';
          els.shoutLayer.appendChild(box);
        }

        if (shoutTimer) clearTimeout(shoutTimer);
        shoutTimer = setTimeout(function () {
          shoutTimer = null;
          if (els.shoutLayer) els.shoutLayer.innerHTML = '';
        }, duration);
        return;
      }

      if (!els.shoutOverlay) return;
      var who = snap.players[payload.seat] ? snap.players[payload.seat].name : '';
      els.shoutWho.textContent = who;
      els.shoutText.textContent = payload.text;
      els.shoutOverlay.className = 'shout-overlay type-' + payload.type + ' seat-pos-' + payload.seat;
      if (shoutTimer) clearTimeout(shoutTimer);
      shoutTimer = setTimeout(function () {
        els.shoutOverlay.classList.add('hidden');
      }, duration);
    }

    // ===== 盤面の見えている牌カウント（待ち牌ポップアップの残り枚数計算用） =====
    function computeVisibleTileCounts(snap) {
      var counts = new Array(34);
      for (var i = 0; i < 34; i++) counts[i] = 0;
      if (!snap) return counts;

      var inds = Array.isArray(snap.doraIndicators) ? snap.doraIndicators : [];
      for (var d = 0; d < inds.length; d++) {
        counts[inds[d].typeId]++;
      }
      for (var s = 0; s < 4; s++) {
        var p = snap.players[s];
        if (!p) continue;
        for (var r = 0; r < p.discards.length; r++) {
          if (!p.discards[r].wasCalled) {
            counts[p.discards[r].tile.typeId]++;
          }
        }
        for (var m = 0; m < p.melds.length; m++) {
          var mt = p.melds[m].tiles;
          for (var j = 0; j < mt.length; j++) {
            counts[mt[j].typeId]++;
          }
        }
      }
      var human = snap.players[0];
      if (human) {
        for (var h = 0; h < human.hand.length; h++) {
          counts[human.hand[h].typeId]++;
        }
        if (human.drawnTile) counts[human.drawnTile.typeId]++;
      }
      return counts;
    }

    // ===== 打牌ホバー時の「聴牌・待ち牌ポップアップ」事前計算 =====
    function computeTenpaiDiscardMap(snap) {
      var map = Object.create(null);
      if (!snap || snap.phase !== 'WAIT_HUMAN_DISCARD') return map;
      var human = snap.players[0];
      var allTiles = human.hand.slice();
      if (human.drawnTile) allTiles.push(human.drawnTile);
      if (allTiles.length + human.melds.length * 3 !== 14) return map;

      var visibleCounts = computeVisibleTileCounts(snap);
      var discardTiles = human.discards.map(function (d) { return d.tile; });
      var tried = Object.create(null);

      for (var i = 0; i < allTiles.length; i++) {
        var cand = allTiles[i];
        var tid = cand.typeId;
        if (tried[tid]) continue;
        tried[tid] = true;

        var remaining = [];
        var removed = false;
        for (var j = 0; j < allTiles.length; j++) {
          if (!removed && allTiles[j].id === cand.id) {
            removed = true;
            continue;
          }
          remaining.push(allTiles[j]);
        }

        var waits = Engine.getWaitingTiles(remaining, human.melds);
        if (waits.length === 0) continue;

        var isFuriten = Engine.isFuriten({
          hand: remaining,
          melds: human.melds,
          waitingTiles: waits,
          discards: discardTiles.concat([cand]),
          sameTurnDiscards: [],
          isRiichi: human.isRiichi,
          riichiMissedTiles: human.riichiMissedTiles
        });

        var waitEntries = [];
        var totalRem = 0;
        var anyYaku = false;

        for (var w = 0; w < waits.length; w++) {
          var wCode = waits[w];
          var wDef = Tiles.getTileType(wCode);
          var remCnt = Math.max(0, 4 - visibleCounts[wDef.typeId]);
          totalRem += remCnt;

          var ronEv = Engine.evaluateHand({
            hand: remaining,
            winTile: wCode,
            melds: human.melds,
            isTsumo: false,
            isRiichi: human.isRiichi || Boolean(snap.humanActions.riichiSelecting),
            isDealer: human.isDealer,
            roundWind: snap.roundWind,
            seatWind: human.seatWind,
            doraIndicators: snap.doraIndicators
          });
          var tsumoEv = Engine.evaluateHand({
            hand: remaining,
            winTile: wCode,
            melds: human.melds,
            isTsumo: true,
            isRiichi: human.isRiichi || Boolean(snap.humanActions.riichiSelecting),
            isDealer: human.isDealer,
            roundWind: snap.roundWind,
            seatWind: human.seatWind,
            doraIndicators: snap.doraIndicators
          });

          var yakuText;
          var isNoYaku = false;
          if (ronEv.hasYaku) {
            anyYaku = true;
            yakuText = ronEv.yakuNames.slice(0, 2).join('・') + (ronEv.isYakuman ? '' : ' ' + ronEv.totalHan + '飜');
          } else if (tsumoEv.hasYaku) {
            anyYaku = true;
            yakuText = 'ツモのみ';
          } else {
            yakuText = '役なし';
            isNoYaku = true;
          }

          waitEntries.push({
            code: wCode,
            def: wDef,
            remaining: remCnt,
            yakuText: yakuText,
            isNoYaku: isNoYaku
          });
        }

        map[tid] = {
          discardDef: Tiles.getTileType(tid),
          totalRemaining: totalRem,
          isFuriten: isFuriten,
          allNoYaku: !anyYaku,
          waits: waitEntries
        };
      }
      return map;
    }

    function showHoverTenpaiPopup(entry, doraTypeSet) {
      if (!els.hoverTenpaiPopup || !entry) return;
      els.hoverTenpaiPopup.innerHTML = '';

      var head = document.createElement('div');
      head.className = 'hover-tenpai-head';
      head.innerHTML =
        '<span>「' + escapeHtml(entry.discardDef.name) + '」切りでテンパイ</span>' +
        '<span class="hover-tenpai-total">残り計 ' + entry.totalRemaining + '枚</span>' +
        (entry.isFuriten ? '<span class="hover-tenpai-warn-pill">フリテン（ロン不可）</span>' : '') +
        (entry.allNoYaku ? '<span class="hover-tenpai-warn-pill">役なし</span>' : '');
      els.hoverTenpaiPopup.appendChild(head);

      var list = document.createElement('div');
      list.className = 'hover-tenpai-waits';
      for (var i = 0; i < entry.waits.length; i++) {
        var wi = entry.waits[i];
        var item = document.createElement('div');
        item.className = 'hover-wait-item' + (wi.isNoYaku ? ' is-no-yaku' : '');
        item.appendChild(createTileElement(wi.code, {
          size: 'sm',
          isDora: Boolean(doraTypeSet[wi.def.typeId])
        }));
        var meta = document.createElement('div');
        meta.className = 'hover-wait-meta';
        meta.innerHTML =
          '<span class="hover-wait-rem' + (wi.remaining === 0 ? ' is-zero' : '') + '">残り ' + wi.remaining + '枚</span>' +
          '<span class="hover-wait-yaku" title="飜（ハン）＝役の強さポイント。増えるほど高得点になります">' + escapeHtml(wi.yakuText) + '</span>';
        item.appendChild(meta);
        list.appendChild(item);
      }
      els.hoverTenpaiPopup.appendChild(list);
      els.hoverTenpaiPopup.classList.remove('hidden');
    }

    // ===== チュートリアル＆初心者向け「セット分解ガイド（4セット＋1ペア色分け）」 =====
    function computeHandGrouping(concealedTiles) {
      if (!Array.isArray(concealedTiles) || concealedTiles.length === 0) return [];

      // typeId ごとに実タイル配列のインデックスをキュー化
      var counts = new Array(34);
      for (var i = 0; i < 34; i++) counts[i] = 0;
      for (var t = 0; t < concealedTiles.length; t++) {
        counts[concealedTiles[t].typeId]++;
      }

      var bestScore = -1;
      var bestGroups = [];

      function search(idx, sets, pairs, taatsus, current) {
        while (idx < 34 && counts[idx] === 0) idx++;
        if (idx >= 34) {
          // 優先度: 完成3枚組 > 最初の雀頭(2枚組) > 搭子(あと1枚) > 複数対子
          var effectivePairs = Math.min(pairs, 1);
          var extraPairs = Math.max(0, pairs - 1);
          var score = sets * 100 + effectivePairs * 32 + taatsus * 16 + extraPairs * 15;
          if (score > bestScore) {
            bestScore = score;
            bestGroups = current.slice();
          }
          return;
        }

        var triedBranch = false;

        // 1) 刻子（同じ牌3枚）
        if (counts[idx] >= 3) {
          triedBranch = true;
          counts[idx] -= 3;
          current.push({ kind: 'set', label: '3枚組', ids: [idx, idx, idx] });
          search(idx, sets + 1, pairs, taatsus, current);
          current.pop();
          counts[idx] += 3;
        }

        // 2) 順子（階段3枚）
        if (idx < 27 && idx % 9 <= 6 && counts[idx + 1] > 0 && counts[idx + 2] > 0) {
          triedBranch = true;
          counts[idx]--;
          counts[idx + 1]--;
          counts[idx + 2]--;
          current.push({ kind: 'set', label: '3枚組', ids: [idx, idx + 1, idx + 2] });
          search(idx, sets + 1, pairs, taatsus, current);
          current.pop();
          counts[idx]++;
          counts[idx + 1]++;
          counts[idx + 2]++;
        }

        // 3) 対子（2枚組）
        if (counts[idx] >= 2) {
          triedBranch = true;
          counts[idx] -= 2;
          current.push({ kind: 'pair', label: '2枚組', ids: [idx, idx] });
          search(idx, sets, pairs + 1, taatsus, current);
          current.pop();
          counts[idx] += 2;
        }

        // 4) 両面・辺張搭子（隣り合う2枚）
        if (idx < 27 && idx % 9 <= 7 && counts[idx + 1] > 0) {
          triedBranch = true;
          counts[idx]--;
          counts[idx + 1]--;
          current.push({ kind: 'taatsu', label: 'あと1枚', ids: [idx, idx + 1] });
          search(idx, sets, pairs, taatsus + 1, current);
          current.pop();
          counts[idx]++;
          counts[idx + 1]++;
        }

        // 5) 嵌張搭子（1つ飛びの2枚）
        if (idx < 27 && idx % 9 <= 6 && counts[idx + 2] > 0) {
          triedBranch = true;
          counts[idx]--;
          counts[idx + 2]--;
          current.push({ kind: 'taatsu', label: 'あと1枚', ids: [idx, idx + 2] });
          search(idx, sets, pairs, taatsus + 1, current);
          current.pop();
          counts[idx]++;
          counts[idx + 2]++;
        }

        // 6) 孤立として1枚スキップ（他の組み合わせが有利な場合のみ）
        if (!triedBranch || counts[idx] === 1) {
          counts[idx]--;
          search(idx, sets, pairs, taatsus, current);
          counts[idx]++;
        }
      }

      search(0, 0, 0, 0, []);

      // 見つかったグループを各牌の配列インデックスへ割り当て
      var queues = Object.create(null);
      for (var k = 0; k < concealedTiles.length; k++) {
        var tid = concealedTiles[k].typeId;
        if (!queues[tid]) queues[tid] = [];
        queues[tid].push(k);
      }

      var assignment = new Array(concealedTiles.length);
      for (var g = 0; g < bestGroups.length; g++) {
        var grp = bestGroups[g];
        var indices = [];
        for (var p = 0; p < grp.ids.length; p++) {
          var q = queues[grp.ids[p]];
          if (q && q.length > 0) indices.push(q.shift());
        }
        indices.sort(function (a, b) { return a - b; });
        for (var idxPos = 0; idxPos < indices.length; idxPos++) {
          var slotIdx = indices[idxPos];
          var isContiguousPrev = idxPos > 0 && indices[idxPos - 1] === slotIdx - 1;
          var isContiguousNext = idxPos < indices.length - 1 && indices[idxPos + 1] === slotIdx + 1;
          var seg = isContiguousPrev && isContiguousNext
            ? 'mid'
            : (isContiguousNext ? 'start' : (isContiguousPrev ? 'end' : 'single'));
          assignment[slotIdx] = {
            groupId: g,
            kind: grp.kind,
            label: idxPos === 0 ? grp.label : '',
            seg: seg
          };
        }
      }

      for (var u = 0; u < concealedTiles.length; u++) {
        if (!assignment[u]) {
          assignment[u] = { groupId: -1, kind: 'isolated', label: '孤立', seg: 'single' };
        }
      }
      return assignment;
    }

    // ===== メイン描画 =====
    function renderState(snap) {
      clearSameTileHighlight();
      hideHoverTenpaiPopup();

      var doraTiles = Array.isArray(snap.doraTiles) && snap.doraTiles.length > 0
        ? snap.doraTiles
        : (snap.doraTile ? [snap.doraTile] : []);
      var doraTypeSet = Object.create(null);
      for (var dt = 0; dt < doraTiles.length; dt++) {
        doraTypeSet[doraTiles[dt].typeId] = true;
      }

      // ヘッダー・モードボタン
      els.statusMessage.textContent = snap.statusMessage;
      els.modeOneHand.classList.toggle('active', snap.mode === 'one_hand');
      els.modeTonpu.classList.toggle('active', snap.mode === 'tonpu');
      if (els.modeHanchan) els.modeHanchan.classList.toggle('active', snap.mode === 'hanchan');

      // 中央パネル
      els.roundLabel.textContent = snap.roundLabel;
      els.honbaLabel.textContent = snap.honba + '本場';
      els.riichiSticksLabel.textContent = '供託 ' + (snap.riichiSticks * 1000);
      els.wallRemaining.textContent = String(snap.wallRemaining);

      // ドラ表示牌（初期1枚＋槓ドラ最大4枚＝計5枚まで重なりなしで表示）
      var doraInds = Array.isArray(snap.doraIndicators) && snap.doraIndicators.length > 0
        ? snap.doraIndicators
        : (snap.doraIndicator ? [snap.doraIndicator] : []);
      if (els.doraIndicatorsRow) {
        els.doraIndicatorsRow.innerHTML = '';
        for (var di = 0; di < doraInds.length; di++) {
          els.doraIndicatorsRow.appendChild(createTileElement(doraInds[di], { size: 'sm' }));
        }
      }
      if (els.doraActualText) {
        els.doraActualText.textContent = doraTiles.length > 0
          ? 'ドラ：' + doraTiles.map(function (t) { return getShortAssistLabel(t); }).join('・')
          : 'ドラ：—';
      }

      // 終局時の倒牌公開対象マップ＆放銃牌情報
      var isEndPhaseState = (snap.phase === 'ROUND_OVER' || snap.phase === 'MATCH_OVER') && Boolean(snap.roundResult);
      var openCpuMap = Object.create(null);
      var ronHighlightSeat = null;
      var ronHighlightTileId = null;

      if (isEndPhaseState) {
        var rRes = snap.roundResult;
        if (rRes.type === 'tsumo' || rRes.type === 'ron') {
          var winList = Array.isArray(rRes.winners) && rRes.winners.length > 0
            ? rRes.winners
            : [{ seat: rRes.winnerSeat, hand: rRes.hand, melds: rRes.melds, evalResult: rRes.evalResult }];
          for (var wi = 0; wi < winList.length; wi++) {
            var wItem = winList[wi];
            if (wItem.seat !== 0) {
              openCpuMap[wItem.seat] = {
                mode: 'win',
                hand: wItem.hand || snap.players[wItem.seat].hand,
                winTile: rRes.winTile,
                winType: rRes.type
              };
            }
          }
          if (rRes.type === 'ron' && typeof rRes.loserSeat === 'number' && rRes.winTile) {
            ronHighlightSeat = rRes.loserSeat;
            ronHighlightTileId = rRes.winTile.id;
          }
        } else if (rRes.type === 'ryukyoku' && Array.isArray(rRes.tenpaiSeats)) {
          for (var ti2 = 0; ti2 < rRes.tenpaiSeats.length; ti2++) {
            var tSeat = rRes.tenpaiSeats[ti2];
            if (tSeat !== 0) {
              var tHandObj = rRes.tenpaiHands && rRes.tenpaiHands[tSeat];
              openCpuMap[tSeat] = {
                mode: 'tenpai',
                hand: tHandObj ? tHandObj.hand : snap.players[tSeat].hand
              };
            }
          }
        }
      }

      // 4プレイヤー情報・河・鳴き牌
      for (var seat = 0; seat < 4; seat++) {
        var p = snap.players[seat];
        var seatEl = document.getElementById('seat-' + seat);
        var windEl = document.getElementById('wind-' + seat);
        var nameEl = document.getElementById('name-' + seat);
        var scoreEl = document.getElementById('score-' + seat);
        var riichiEl = document.getElementById('riichi-' + seat);
        var compassEl = document.getElementById('compass-' + seat);
        var cwindEl = document.getElementById('cwind-' + seat);
        var cscoreEl = document.getElementById('cscore-' + seat);

        var isActive =
          snap.currentTurn === seat &&
          snap.phase !== 'ROUND_OVER' &&
          snap.phase !== 'MATCH_OVER';

        if (seatEl) seatEl.classList.toggle('active-turn', isActive);
        if (compassEl) compassEl.classList.toggle('active', isActive);

        if (windEl) {
          windEl.textContent = p.seatWindLabel;
          windEl.classList.toggle('is-dealer', p.isDealer);
        }
        if (nameEl) nameEl.textContent = p.name;
        if (scoreEl) scoreEl.textContent = formatScore(p.score);
        if (riichiEl) riichiEl.classList.toggle('hidden', !p.isRiichi);
        if (cwindEl) cwindEl.textContent = p.seatWindLabel;
        if (cscoreEl) cscoreEl.textContent = formatScore(p.score);

        // リーチ棒グラフィック（各家の河の前に配置）
        var stickEl = document.getElementById('riichi-stick-' + seat);
        if (stickEl) stickEl.classList.toggle('is-placed', Boolean(p.isRiichi));

        // 捨て牌（河：6枚×3段・ロン和了時は放銃牌を強発光）
        renderRiver(
          seat,
          p.discards,
          snap.lastDiscard,
          doraTypeSet,
          snap.phase === 'WAIT_HUMAN_CALL',
          ronHighlightSeat === seat ? ronHighlightTileId : null
        );

        // 鳴き牌・暗槓（横向き＆加槓積み対応）
        renderMelds(seat, p.melds, doraTypeSet);

        // CPU手牌（和了／流局テンパイ時は表向き公開＝倒牌、通常時は裏向き）
        if (seat !== 0) {
          if (openCpuMap[seat]) {
            renderCpuHandOpen(seat, openCpuMap[seat], doraTypeSet);
          } else {
            renderCpuHandBacks(seat, p.hand.length + (p.drawnTile ? 1 : 0));
          }
        }
      }

      // チュートリアルガイド / 役チャレンジチェックリスト更新
      currentTutorialGuidance = null;
      if (currentActivity === 'tutorial' && currentTutorial) {
        currentTutorialGuidance = currentTutorial.getGuidance(snap, { step3Act: step3Act });
        if (currentTutorialGuidance && currentTutorialGuidance.saveCheckpointHere && !step3CheckpointSaved) {
          step3CheckpointSaved = true;
          controller.saveCheckpoint();
        }
        els.tutorialBanner.classList.remove('hidden');
        els.challengeBanner.classList.add('hidden');
        els.tutorialStepPill.textContent = 'Step ' + currentTutorial.stepNumber + ' / ' + Scenarios.TUTORIAL_STEPS.length;
        if (els.tutorialPhasePill) {
          var pLabel = currentTutorialGuidance.phaseLabel || 'ガイド練習';
          els.tutorialPhasePill.textContent = pLabel;
          els.tutorialPhasePill.classList.toggle('is-self', pLabel.indexOf('自力') !== -1);
        }
        els.tutorialStepTitle.textContent = currentTutorial.shortTitle;
        if (els.tutorialTurnPill) {
          els.tutorialTurnPill.textContent = currentTutorialGuidance.turnProgress || '';
        }

        // Step 5：5ブロック数インジケータ（完成組＋ターツ/対子＝計〇ブロック）
        if (els.tutorialBlockCounter) {
          if (currentTutorial.showBlockCounter) {
            var h0 = snap.players[0];
            var allC = h0.drawnTile ? h0.hand.concat([h0.drawnTile]) : h0.hand.slice();
            var grpRes = computeHandGrouping(allC);
            var seenG = Object.create(null);
            var cSets = h0.melds.length;
            var cPairs = 0;
            var cTaatsu = 0;
            for (var gi = 0; gi < grpRes.length; gi++) {
              var gItem = grpRes[gi];
              if (!gItem || gItem.groupId < 0 || seenG[gItem.groupId]) continue;
              seenG[gItem.groupId] = true;
              if (gItem.kind === 'set') cSets++;
              else if (gItem.kind === 'pair') cPairs++;
              else if (gItem.kind === 'taatsu') cTaatsu++;
            }
            var totalBlocks = cSets + cPairs + cTaatsu;
            var statusLabel = totalBlocks > 5
              ? '（1つ多いため狭い組を整理します）'
              : (totalBlocks === 5 ? '（5ブロック）' : '');
            els.tutorialBlockCounter.textContent =
              '完成 ' + cSets + ' ＋ あと1枚/ペア ' + (cPairs + cTaatsu) + ' ＝ 計 ' + totalBlocks + 'ブロック' + statusLabel;
            els.tutorialBlockCounter.className = 'tutorial-block-counter' + (totalBlocks > 5 ? ' is-over' : (totalBlocks === 5 ? ' is-ideal' : ''));
          } else {
            els.tutorialBlockCounter.classList.add('hidden');
          }
        }

        els.tutorialSpeech.textContent = currentTutorialGuidance.message;

        // 誤選択フィードバック吹き出し
        if (els.tutorialFeedbackBox) {
          if (tutorialFeedbackMessage) {
            els.tutorialFeedbackBox.textContent = tutorialFeedbackMessage;
            els.tutorialFeedbackBox.classList.remove('hidden');
          } else {
            els.tutorialFeedbackBox.classList.add('hidden');
            els.tutorialFeedbackBox.textContent = '';
          }
        }
      } else if (currentActivity === 'challenge' && currentChallenge) {
        els.tutorialBanner.classList.add('hidden');
        els.challengeBanner.classList.remove('hidden');
        renderChallengeChecklist(snap);
      } else {
        els.tutorialBanner.classList.add('hidden');
        els.challengeBanner.classList.add('hidden');
      }

      // 雀魂風オートトグル群（チュートリアル中は隠す）
      if (els.autoToggleRow) {
        els.autoToggleRow.classList.toggle('hidden', currentActivity === 'tutorial');
      }
      if (els.noCallToggleWrap) {
        els.noCallToggleWrap.classList.toggle('is-active', Boolean(snap.humanNoCall));
        if (els.toggleNoCall) els.toggleNoCall.checked = Boolean(snap.humanNoCall);
      }
      if (els.autoWinToggleWrap) {
        els.autoWinToggleWrap.classList.toggle('is-active', Boolean(snap.humanAutoWin));
        if (els.toggleAutoWin) els.toggleAutoWin.checked = Boolean(snap.humanAutoWin);
      }
      if (els.autoTsumogiriToggleWrap) {
        els.autoTsumogiriToggleWrap.classList.toggle('is-active', Boolean(snap.humanAutoTsumogiri));
        if (els.toggleAutoTsumogiri) els.toggleAutoTsumogiri.checked = Boolean(snap.humanAutoTsumogiri);
      }

      // プレイヤー（seat 0）手牌＋ツモ牌（ホバー聴牌マップ＆セット色分け込み）
      currentTenpaiMap = computeTenpaiDiscardMap(snap);
      renderHumanHand(snap, doraTypeSet);

      // シャンテン数・フリテンバッジ
      renderHumanStatusBadges(snap.humanInfo);

      // 初心者アシストパネル（リアルタイム状況ガイド・待ち牌・ヒント・つまずき防止アラート）
      renderAssistPanel(snap, doraTypeSet);

      // アクションボタン・チー/カン選択バー
      renderActionButtons(snap);

      // リザルトモーダル（和了・流局時はワンクッション演出→遅延表示・instant時は即表示）
      if ((snap.phase === 'ROUND_OVER' || snap.phase === 'MATCH_OVER') && snap.roundResult) {
        var resObj = snap.roundResult;
        var resKey = [
          snap.roundLabel,
          snap.turnCount,
          resObj.type,
          resObj.winnerSeat,
          resObj.abortReason || ''
        ].join('|');

        var delayMs = controller.fixedDelayMs === 0
          ? 0
          : ((resObj.type === 'tsumo' || resObj.type === 'ron') ? 1550 : 1200);

        if (delayMs === 0 || revealCompletedKey === resKey) {
          if (els.revealSkipHint) els.revealSkipHint.classList.add('hidden');
          renderResultModal(resObj, doraTypeSet, false);
        } else if (revealPendingKey !== resKey) {
          els.resultModal.classList.add('hidden');
          els.resultModal.classList.remove('modal-fade-in');
          if (revealTimer) clearTimeout(revealTimer);
          revealPendingKey = resKey;
          revealPendingPayload = { res: resObj, doraTypeSet: doraTypeSet, key: resKey };
          revealStartedAt = Date.now();
          if (els.revealSkipHint) els.revealSkipHint.classList.remove('hidden');

          var capturedGen = ++revealGen;
          revealTimer = setTimeout(function () {
            if (capturedGen !== revealGen) return;
            revealTimer = null;
            var payload = revealPendingPayload;
            revealPendingPayload = null;
            revealCompletedKey = resKey;
            if (els.revealSkipHint) els.revealSkipHint.classList.add('hidden');
            if (lastSnapshot && (lastSnapshot.phase === 'ROUND_OVER' || lastSnapshot.phase === 'MATCH_OVER')) {
              renderResultModal(payload ? payload.res : resObj, payload ? payload.doraTypeSet : doraTypeSet, true);
            }
          }, delayMs);
        }
      } else {
        if (revealTimer || revealPendingKey || revealCompletedKey) {
          cancelPendingReveal();
        } else {
          els.resultModal.classList.add('hidden');
        }
      }
    }

    /**
     * 河（捨て牌）描画：4家すべて実麻雀・雀魂と同じ6枚×3段（19枚目以降は3段目に延長）
     */
    function renderRiver(seat, discards, lastDiscard, doraTypeSet, isWaitingCall, ronTargetTileId) {
      var riverEl = document.getElementById('river-' + seat);
      if (!riverEl) return;
      riverEl.innerHTML = '';

      var rows = [
        document.createElement('div'),
        document.createElement('div'),
        document.createElement('div')
      ];
      for (var r = 0; r < 3; r++) {
        rows[r].className = 'river-row';
        riverEl.appendChild(rows[r]);
      }

      for (var i = 0; i < discards.length; i++) {
        var rec = discards[i];
        var isLatest =
          lastDiscard &&
          lastDiscard.seat === seat &&
          i === discards.length - 1 &&
          !rec.wasCalled;
        var isRonHit = Boolean(ronTargetTileId && rec.tile.id === ronTargetTileId);

        var tileEl = createTileElement(rec.tile, {
          size: 'sm',
          isDora: Boolean(doraTypeSet[rec.tile.typeId]),
          isRiichiDeclare: rec.isRiichiDeclare,
          wasCalled: rec.wasCalled,
          isLatestDiscard: isLatest && !isWaitingCall && !isRonHit,
          isCallTarget: Boolean(isLatest && isWaitingCall && !isRonHit),
          isRonTarget: isRonHit
        });

        var rowIdx = i < 6 ? 0 : (i < 12 ? 1 : 2);
        rows[rowIdx].appendChild(tileEl);
      }
    }

    /**
     * 雀魂風・副露レンダラ：
     * - 暗槓：両端裏向き・中2枚表向き
     * - ポン・チー・大明槓：鳴いた相手（上家＝左端、対面＝中央、下家＝右端）の位置に90度横向き
     * - 加槓：横向き牌の上に4枚目を横積み
     */
    function createMeldGroupElement(m, tileSize, doraTypeSet, showLabel, ownerSeat) {
      var group = document.createElement('div');
      group.className = 'meld-group';
      var titleMap = { pon: 'ポン', chi: 'チー', ankan: '暗槓（門前）', daiminkan: '大明槓', kakan: '加槓' };
      group.title = titleMap[m.type] || '副露';

      var isAnkan = m.type === 'ankan' && m.tiles.length === 4;
      if (isAnkan) {
        for (var j = 0; j < m.tiles.length; j++) {
          var t = m.tiles[j];
          if (j === 0 || j === 3) {
            var back = document.createElement('div');
            back.className = 'tile tile-' + tileSize + ' tile-ankan-back';
            back.title = '暗槓（裏）';
            group.appendChild(back);
          } else {
            group.appendChild(createTileElement(t, {
              size: tileSize,
              isDora: Boolean(doraTypeSet[t.typeId]),
              doraShimmer: true,
              showAssistLabel: Boolean(showLabel)
            }));
          }
        }
        return group;
      }

      // 横向き位置決定（fromSeat がある場合：上家=0, 対面=1, 下家=末尾）
      var hasFrom = typeof m.fromSeat === 'number' && typeof ownerSeat === 'number';
      var rel = hasFrom ? ((m.fromSeat - ownerSeat + 4) % 4) : 3;
      var calledTile = m.calledTile || null;
      var kakanTile = m.kakanTile || null;

      // 残り通常牌リストを組み立て
      var normalTiles = [];
      var calledFound = null;
      var kakanFound = null;

      for (var k = 0; k < m.tiles.length; k++) {
        var cur = m.tiles[k];
        if (!calledFound && calledTile && cur.id && calledTile.id && cur.id === calledTile.id) {
          calledFound = cur;
        } else if (!kakanFound && m.type === 'kakan' && kakanTile && cur.id && kakanTile.id && cur.id === kakanTile.id) {
          kakanFound = cur;
        } else {
          normalTiles.push(cur);
        }
      }
      if (!calledFound && normalTiles.length > 0 && hasFrom) {
        calledFound = normalTiles.shift();
      }
      if (m.type === 'kakan' && !kakanFound && normalTiles.length > 2) {
        kakanFound = normalTiles.pop();
      }

      // 横向きスロット生成ヘルパー
      function makeSidewaysWrap(tileObj) {
        var slot = document.createElement('div');
        slot.className = 'meld-sideways-slot size-' + tileSize;
        slot.appendChild(createTileElement(tileObj, {
          size: tileSize,
          isDora: Boolean(doraTypeSet[tileObj.typeId]),
          doraShimmer: true,
          showAssistLabel: false
        }));
        return slot;
      }

      var sidewaysEl = null;
      if (calledFound) {
        if (m.type === 'kakan' && kakanFound) {
          var stack = document.createElement('div');
          stack.className = 'meld-kakan-stack';
          stack.appendChild(makeSidewaysWrap(kakanFound));
          stack.appendChild(makeSidewaysWrap(calledFound));
          sidewaysEl = stack;
        } else {
          sidewaysEl = makeSidewaysWrap(calledFound);
        }
      }

      var insertIdx = 0;
      if (m.type === 'chi') {
        insertIdx = 0; // チーは常に上家（左端）
      } else if (rel === 3) {
        insertIdx = 0; // 上家＝左端
      } else if (rel === 2) {
        insertIdx = 1; // 対面＝中央
      } else {
        insertIdx = normalTiles.length; // 下家＝右端
      }

      for (var n = 0; n <= normalTiles.length; n++) {
        if (sidewaysEl && n === insertIdx) {
          group.appendChild(sidewaysEl);
        }
        if (n < normalTiles.length) {
          var nt = normalTiles[n];
          group.appendChild(createTileElement(nt, {
            size: tileSize,
            isDora: Boolean(doraTypeSet[nt.typeId]),
            doraShimmer: true,
            showAssistLabel: Boolean(showLabel)
          }));
        }
      }
      return group;
    }

    function renderMelds(seat, melds, doraTypeSet) {
      var meldsEl = document.getElementById('melds-' + seat);
      if (!meldsEl) return;
      meldsEl.innerHTML = '';

      var tileSize = seat === 0 ? 'md' : 'sm';
      for (var i = 0; i < melds.length; i++) {
        meldsEl.appendChild(createMeldGroupElement(melds[i], tileSize, doraTypeSet, seat === 0, seat));
      }
    }

    function renderCpuHandBacks(seat, count) {
      var container = document.getElementById('hand-' + seat);
      if (!container) return;
      container.innerHTML = '';
      var cls = seat === 2 ? 'tile-back-sm' : 'tile-back-side';
      for (var i = 0; i < count; i++) {
        var b = document.createElement('div');
        b.className = cls;
        container.appendChild(b);
      }
    }

    /**
     * CPU手牌の表向き公開（倒牌演出：和了時・荒牌流局テンパイ時）
     */
    function renderCpuHandOpen(seat, info, doraTypeSet) {
      var container = document.getElementById('hand-' + seat);
      if (!container) return;
      container.innerHTML = '';

      var wrap = document.createElement('div');
      wrap.className =
        'cpu-open-hand ' +
        (seat === 2 ? 'cpu-open-hand-top' : 'cpu-open-hand-side') +
        (info.mode === 'tenpai' ? ' is-tenpai-open' : '');

      var badge = document.createElement('span');
      badge.className = 'cpu-open-badge ' + (info.mode === 'win' ? 'badge-win' : 'badge-tenpai');
      badge.textContent = info.mode === 'win'
        ? (info.winType === 'tsumo' ? 'ツモ' : 'ロン')
        : 'テンパイ';
      wrap.appendChild(badge);

      var tiles = Tiles.sortTiles(info.hand || []);
      for (var i = 0; i < tiles.length; i++) {
        wrap.appendChild(createTileElement(tiles[i], {
          size: 'sm',
          extraClass: 'tile-open-mini',
          isDora: Boolean(doraTypeSet[tiles[i].typeId])
        }));
      }

      if (info.mode === 'win' && info.winTile) {
        var winSep = document.createElement('span');
        winSep.className = 'cpu-open-win-sep';
        winSep.appendChild(createTileElement(info.winTile, {
          size: 'sm',
          extraClass: 'tile-open-mini',
          isDora: Boolean(doraTypeSet[info.winTile.typeId]),
          riichiValid: true
        }));
        wrap.appendChild(winSep);
      }

      container.appendChild(wrap);
    }

    /**
     * チュートリアル中の打牌ガード（誤選択時は進行させずヒント表示＆ブザー音）
     */
    function handleHumanTileClick(tileObj) {
      if (currentActivity === 'tutorial' && currentTutorialGuidance && lastSnapshot) {
        var g = currentTutorialGuidance;
        var blocked = false;
        if (typeof g.isTileAllowed === 'function') {
          blocked = !g.isTileAllowed(tileObj, lastSnapshot);
        } else if (Array.isArray(g.allowedTileCodes)) {
          blocked = g.allowedTileCodes.indexOf(tileObj.code) === -1;
        }
        if (blocked) {
          Sound.playError();
          tutorialFeedbackMessage = typeof g.getWrongTileFeedback === 'function'
            ? g.getWrongTileFeedback(tileObj, lastSnapshot)
            : 'それを切ると手牌の形が崩れます。別の牌を選んでください。';
          renderState(lastSnapshot);
          return;
        }
        if (typeof g.isTileAllowed === 'function' || Array.isArray(g.allowedTileCodes)) {
          tutorialFeedbackMessage = null;
          if (!g.highlightTileCode) {
            Sound.playCorrect();
          }
        }
      }
      hideHoverTenpaiPopup();
      controller.humanDiscard(tileObj.id);
    }

    /**
     * チュートリアル中のアクションボタンガード
     */
    function handleHumanActionClick(actionName, execFn) {
      if (currentActivity === 'tutorial' && currentTutorialGuidance && lastSnapshot) {
        var g = currentTutorialGuidance;
        if (Array.isArray(g.allowedActions)) {
          if (g.allowedActions.indexOf(actionName) === -1) {
            Sound.playError();
            tutorialFeedbackMessage = typeof g.getWrongActionFeedback === 'function'
              ? g.getWrongActionFeedback(actionName, lastSnapshot)
              : 'ここでは別の行動を選んでください。上のガイドを確認してください。';
            renderState(lastSnapshot);
            return;
          }
          tutorialFeedbackMessage = null;
          if (actionName === 'pass' || !g.highlightAction) {
            Sound.playCorrect();
          }
        }
      }
      execFn();
    }

    function renderHumanHand(snap, doraTypeSet) {
      var human = snap.players[0];
      var canDiscard = snap.phase === 'WAIT_HUMAN_DISCARD';
      var riichiSelecting = snap.humanActions.riichiSelecting;
      var riichiValidIds = snap.humanActions.riichiDiscardTypeIds || [];
      var forbiddenIds = snap.forbiddenDiscardTypeIds || [];
      var guide = currentTutorialGuidance;
      var tutTileCode = guide && guide.highlightTileCode ? guide.highlightTileCode : null;

      // チュートリアル前半ガイド時のみ、指定牌（ツモ牌優先）にハイライトを付ける
      var tutTargetTileId = null;
      if (tutTileCode) {
        if (human.drawnTile && human.drawnTile.code === tutTileCode) {
          tutTargetTileId = human.drawnTile.id;
        } else {
          for (var ti = 0; ti < human.hand.length; ti++) {
            if (human.hand[ti].code === tutTileCode) {
              tutTargetTileId = human.hand[ti].id;
              break;
            }
          }
        }
      }

      // セット分解ガイド（4セット＋1ペアの色分け配列）
      var allConcealedForGroup = human.drawnTile ? human.hand.concat([human.drawnTile]) : human.hand.slice();
      var groupInfoList = computeHandGrouping(allConcealedForGroup);

      // 自分の打牌番でない、または選択中だった牌が手牌から消えた場合は選択解除
      if (!canDiscard) {
        selectedTouchTileId = null;
      } else if (selectedTouchTileId !== null) {
        var stillExists = allConcealedForGroup.some(function (t) { return t.id === selectedTouchTileId; });
        if (!stillExists) selectedTouchTileId = null;
      }

      function buildHandTileWrap(tileEl, grp) {
        var wrap = document.createElement('div');
        wrap.className = 'hand-tile-wrap';
        wrap.appendChild(tileEl);

        var slot = document.createElement('div');
        slot.className = 'set-bar-slot' + (grp ? (' has-group kind-' + grp.kind + ' seg-' + grp.seg) : '');
        slot.innerHTML =
          '<span class="set-bar-line"></span>' +
          '<span class="set-bar-label">' + escapeHtml(grp ? grp.label : '') + '</span>';
        wrap.appendChild(slot);
        return wrap;
      }

      var isEndWin = (snap.phase === 'ROUND_OVER' || snap.phase === 'MATCH_OVER') &&
        snap.roundResult &&
        (snap.roundResult.type === 'tsumo' || snap.roundResult.type === 'ron');
      var humanIsWinner = Boolean(
        isEndWin &&
        (snap.roundResult.winnerSeat === 0 ||
          (Array.isArray(snap.roundResult.winners) &&
            snap.roundResult.winners.some(function (w) { return w.seat === 0; })))
      );
      var humanWinType = humanIsWinner ? snap.roundResult.type : null;

      els.hand0.classList.toggle('hand-win-celebrate', humanIsWinner);
      els.hand0.innerHTML = '';
      for (var i = 0; i < human.hand.length; i++) {
        var tile = human.hand[i];
        var isDisabled = false;
        var isRiichiValid = false;
        var isTutTarget = canDiscard && tutTargetTileId === tile.id;
        var isSafeGenbutsu = Boolean(
          canDiscard &&
          guide &&
          guide.showSafeBadges &&
          Array.isArray(guide.safeTileCodes) &&
          guide.safeTileCodes.indexOf(tile.code) !== -1
        );
        var tenpaiEntry = canDiscard ? currentTenpaiMap[tile.typeId] : null;

        if (canDiscard) {
          if (riichiSelecting) {
            isRiichiValid = riichiValidIds.indexOf(tile.typeId) !== -1;
            isDisabled = currentActivity === 'tutorial' ? false : !isRiichiValid;
          } else if (forbiddenIds.indexOf(tile.typeId) !== -1) {
            isDisabled = true;
          }
        }

        (function (tObj, disabled, tutTarget, safeFlag, rValid, tEntry, grp) {
          var tileEl = createTileElement(tObj, {
            size: 'lg',
            clickable: canDiscard,
            disabled: disabled,
            riichiValid: currentActivity === 'tutorial' ? false : rValid,
            isDora: Boolean(doraTypeSet[tObj.typeId]),
            doraShimmer: true,
            isTenpaiDiscard: Boolean(tEntry && !disabled),
            showAssistLabel: true,
            hintRecommended: Boolean(activeHint && activeHint.tileId === tObj.id),
            tutorialTarget: tutTarget,
            safeGenbutsu: safeFlag,
            extraClass: (canDiscard && selectedTouchTileId === tObj.id) ? 'tile-touch-selected' : '',
            onClick: function () {
              if (isTouchInteractionMode()) {
                if (selectedTouchTileId === tObj.id) {
                  clearTouchTileSelection();
                  handleHumanTileClick(tObj);
                } else {
                  selectTouchTile(tObj, tileEl, tEntry, doraTypeSet);
                }
                return;
              }
              handleHumanTileClick(tObj);
            },
            onMouseEnter: tEntry ? function () {
              if (!isTouchInteractionMode()) showHoverTenpaiPopup(tEntry, doraTypeSet);
            } : null,
            onMouseLeave: tEntry ? function () {
              if (!isTouchInteractionMode()) hideHoverTenpaiPopup();
            } : null
          });
          els.hand0.appendChild(buildHandTileWrap(tileEl, grp));
        })(tile, isDisabled, isTutTarget, isSafeGenbutsu, isRiichiValid, tenpaiEntry, groupInfoList[i]);
      }

      // ツモ牌（右に隙間を空けて表示）
      els.drawn0.innerHTML = '';
      if (human.drawnTile) {
        var dTile = human.drawnTile;
        var dDisabled = false;
        var dRiichiValid = false;
        var dTutTarget = canDiscard && tutTargetTileId === dTile.id;
        var dSafeGenbutsu = Boolean(
          canDiscard &&
          guide &&
          guide.showSafeBadges &&
          Array.isArray(guide.safeTileCodes) &&
          guide.safeTileCodes.indexOf(dTile.code) !== -1
        );
        var dTenpaiEntry = canDiscard ? currentTenpaiMap[dTile.typeId] : null;
        var dGrp = groupInfoList[human.hand.length] || null;

        if (canDiscard) {
          if (riichiSelecting) {
            dRiichiValid = riichiValidIds.indexOf(dTile.typeId) !== -1;
            dDisabled = currentActivity === 'tutorial' ? false : !dRiichiValid;
          } else if (forbiddenIds.indexOf(dTile.typeId) !== -1) {
            dDisabled = true;
          }
        }

        var tag = document.createElement('span');
        tag.className = 'drawn-tag' + (humanWinType === 'tsumo' ? ' is-win-tag' : '');
        tag.textContent = humanWinType === 'tsumo' ? 'ツモ和了' : 'ツモ';
        els.drawn0.appendChild(tag);

        var dExtraClasses = [];
        if (canDiscard && selectedTouchTileId === dTile.id) dExtraClasses.push('tile-touch-selected');
        if (humanWinType === 'tsumo') dExtraClasses.push('tile-win-glow');

        var dTileEl = createTileElement(dTile, {
          size: 'lg',
          clickable: canDiscard,
          disabled: dDisabled,
          riichiValid: currentActivity === 'tutorial' ? false : dRiichiValid,
          isDora: Boolean(doraTypeSet[dTile.typeId]),
          doraShimmer: true,
          isTenpaiDiscard: Boolean(dTenpaiEntry && !dDisabled),
          showAssistLabel: true,
          hintRecommended: Boolean(activeHint && activeHint.tileId === dTile.id),
          tutorialTarget: dTutTarget,
          safeGenbutsu: dSafeGenbutsu,
          extraClass: dExtraClasses.join(' '),
          onClick: function () {
            if (isTouchInteractionMode()) {
              if (selectedTouchTileId === dTile.id) {
                clearTouchTileSelection();
                handleHumanTileClick(dTile);
              } else {
                selectTouchTile(dTile, dTileEl, dTenpaiEntry, doraTypeSet);
              }
              return;
            }
            handleHumanTileClick(dTile);
          },
          onMouseEnter: dTenpaiEntry ? function () {
            if (!isTouchInteractionMode()) showHoverTenpaiPopup(dTenpaiEntry, doraTypeSet);
          } : null,
          onMouseLeave: dTenpaiEntry ? function () {
            if (!isTouchInteractionMode()) hideHoverTenpaiPopup();
          } : null
        });
        els.drawn0.appendChild(buildHandTileWrap(dTileEl, dGrp));
      } else if (humanWinType === 'ron' && snap.roundResult && snap.roundResult.winTile) {
        // プレイヤー自身がロン和了した時は、アガリ牌を右脇に金色発光で添える
        var ronTile = snap.roundResult.winTile;
        var ronTag = document.createElement('span');
        ronTag.className = 'drawn-tag is-win-tag';
        ronTag.textContent = 'ロン和了';
        els.drawn0.appendChild(ronTag);

        var ronTileEl = createTileElement(ronTile, {
          size: 'lg',
          clickable: false,
          isDora: Boolean(doraTypeSet[ronTile.typeId]),
          doraShimmer: true,
          showAssistLabel: true,
          extraClass: 'tile-win-glow'
        });
        els.drawn0.appendChild(buildHandTileWrap(ronTileEl, null));
      }
    }

    function renderHumanStatusBadges(info) {
      if (!info || info.shanten === null) {
        els.shantenBadge.textContent = '配牌中';
        els.shantenBadge.className = 'shanten-badge';
        els.furitenBadge.classList.add('hidden');
        return;
      }

      if (info.shanten === -1) {
        els.shantenBadge.textContent = 'アガリ形';
        els.shantenBadge.className = 'shanten-badge is-agari';
      } else if (info.shanten === 0) {
        var waitText = info.waitingTiles.length > 0
          ? '（待ち: ' + info.waitingTiles.map(function (c) { return Tiles.getTileType(c).name; }).join('・') + '）'
          : '';
        els.shantenBadge.textContent = 'テンパイ' + waitText;
        els.shantenBadge.className = 'shanten-badge is-tenpai';
      } else {
        els.shantenBadge.textContent = info.shanten + 'シャンテン';
        els.shantenBadge.className = 'shanten-badge';
      }

      els.furitenBadge.classList.toggle('hidden', !info.isFuriten);
    }

    /**
     * リアルタイム状況ガイド・待ち牌＋成立役・ヒント・つまずき防止アラートを描画
     */
    function renderAssistPanel(snap, doraTypeSet) {
      var human = snap.players[0];
      var info = snap.humanInfo || {};
      var isEndPhase = snap.phase === 'ROUND_OVER' || snap.phase === 'MATCH_OVER';

      // ヒントボタンの有効化制御
      if (els.btnHint) {
        els.btnHint.disabled = snap.phase !== 'WAIT_HUMAN_DISCARD';
      }

      var hasHint = false;
      var hasAlerts = false;

      // 1) リアルタイム状況ガイド（左下フローティングカード：シャンテン数＋待ち牌と成立役）
      var waitAnalyses = [];
      var isThirteen = !human.drawnTile && (human.hand.length + human.melds.length * 3 === 13);
      var waits = isThirteen ? (info.waitingTiles || []) : [];

      if (waits.length > 0) {
        for (var w = 0; w < waits.length; w++) {
          var wCode = waits[w];
          var ronEval = Engine.evaluateHand({
            hand: human.hand,
            winTile: wCode,
            melds: human.melds,
            isTsumo: false,
            isRiichi: human.isRiichi,
            isDealer: human.isDealer,
            roundWind: snap.roundWind,
            seatWind: human.seatWind,
            doraIndicators: snap.doraIndicators
          });
          var tsumoEval = Engine.evaluateHand({
            hand: human.hand,
            winTile: wCode,
            melds: human.melds,
            isTsumo: true,
            isRiichi: human.isRiichi,
            isDealer: human.isDealer,
            roundWind: snap.roundWind,
            seatWind: human.seatWind,
            doraIndicators: snap.doraIndicators
          });
          waitAnalyses.push({
            code: wCode,
            def: Tiles.getTileType(wCode),
            ronEval: ronEval,
            tsumoEval: tsumoEval
          });
        }
      }

      if (assistSettings.guide && !isEndPhase && info.shanten !== null) {
        els.assistGuideRow.classList.remove('hidden');

        if (info.shanten === -1) {
          els.assistProgress.textContent = snap.humanActions.canTsumo
            ? 'アガリ形です。「ツモ」でアガれます。'
            : '形は揃っていますが役なしです。';
        } else if (info.shanten === 0) {
          els.assistProgress.textContent = isThirteen
            ? 'テンパイ（あと1枚でアガリ）'
            : 'テンパイ圏内（切る牌を選ぶとテンパイ）';
        } else if (info.shanten === 1) {
          els.assistProgress.textContent = 'イーシャンテン（あと1枚でテンパイ）';
        } else {
          els.assistProgress.textContent = 'あと ' + info.shanten + ' 枚でテンパイ';
        }

        // 待ち牌 + 成立役一覧
        if (waitAnalyses.length > 0) {
          els.assistWaits.classList.remove('hidden');
          els.assistWaits.innerHTML = '';

          for (var i = 0; i < waitAnalyses.length; i++) {
            var wa = waitAnalyses[i];
            var chip = document.createElement('div');
            var yakuSummary;
            var noYaku = false;

            if (wa.ronEval.hasYaku) {
              yakuSummary = wa.ronEval.yakuNames.join('・') + '（' + wa.ronEval.totalHan + '飜）';
            } else if (wa.tsumoEval.hasYaku) {
              yakuSummary = 'ツモのみ：' + wa.tsumoEval.yakuNames.join('・');
            } else {
              yakuSummary = '役なし';
              noYaku = true;
            }

            chip.className = 'wait-chip' + (noYaku ? ' wait-no-yaku' : '');
            chip.appendChild(createTileElement(wa.code, {
              size: 'sm',
              isDora: Boolean(doraTypeSet[wa.def.typeId])
            }));

            var textWrap = document.createElement('div');
            textWrap.className = 'wait-chip-info';
            textWrap.innerHTML =
              '<span class="wait-chip-name">' + escapeHtml(wa.def.name) + '</span>' +
              '<span class="wait-chip-yaku" title="飜（ハン）＝役の強さポイント。増えるほど高得点になります">' + escapeHtml(yakuSummary) + '</span>';
            chip.appendChild(textWrap);
            els.assistWaits.appendChild(chip);
          }
        } else {
          els.assistWaits.classList.add('hidden');
          els.assistWaits.innerHTML = '';
        }
      } else {
        els.assistGuideRow.classList.add('hidden');
      }

      // 2) おすすめ打牌ヒント表示（右上フローティング・閉じるボタン付き）
      if (activeHint && !isEndPhase) {
        hasHint = true;
        els.assistHintBox.classList.remove('hidden');
        els.assistHintBox.innerHTML =
          '<span><strong>ヒント：</strong>' + escapeHtml(activeHint.reason) + '</span>';
        var closeHintBtn = document.createElement('button');
        closeHintBtn.type = 'button';
        closeHintBtn.className = 'mini-close-btn';
        closeHintBtn.textContent = '×';
        closeHintBtn.title = '閉じる';
        closeHintBtn.addEventListener('click', function () {
          activeHint = null;
          if (lastSnapshot) renderState(lastSnapshot);
        });
        els.assistHintBox.appendChild(closeHintBtn);
      } else {
        els.assistHintBox.classList.add('hidden');
        els.assistHintBox.innerHTML = '';
      }

      // 3) つまずき防止アラート（右上フローティング）
      els.assistAlerts.innerHTML = '';
      if (assistSettings.alerts && !isEndPhase) {
        var alerts = [];

        if (waitAnalyses.length > 0) {
          var anyRonYaku = waitAnalyses.some(function (x) { return x.ronEval.hasYaku; });
          var anyTsumoYaku = waitAnalyses.some(function (x) { return x.tsumoEval.hasYaku; });

          if (!anyTsumoYaku) {
            alerts.push({
              level: 'danger',
              text: '役なしテンパイです。断么九（2〜8の牌）や役牌など、役が付く形を目指してください。'
            });
          } else if (!anyRonYaku && !human.isRiichi) {
            alerts.push({
              level: 'warn',
              text: 'ロンできる役がありません。リーチをかけるか、ツモ和了・断么九・役牌を狙います。'
            });
          }
        } else if (snap.phase === 'WAIT_HUMAN_DISCARD' && info.shanten === -1 && !snap.humanActions.canTsumo) {
          alerts.push({
            level: 'danger',
            text: '形は揃っていますが役なしです。役が付く形へ組み替えてください。'
          });
        }

        if (waits.length > 0) {
          var fDetail = Engine.checkFuriten({
            waitingTiles: waits,
            discards: human.discards.map(function (d) { return d.tile; }),
            sameTurnDiscards: human.sameTurnDiscards,
            isRiichi: human.isRiichi,
            riichiMissedTiles: human.riichiMissedTiles
          });
          if (fDetail.isFuriten) {
            var fTileNames = fDetail.furitenTiles.map(function (c) { return Tiles.getTileType(c).name; }).join('・');
            var fMsg;
            if (fDetail.isDiscardFuriten) {
              fMsg = 'フリテン（捨て牌）：待ち牌「' + fTileNames + '」を捨てているためロンできません。ツモならアガれます。';
            } else if (fDetail.isRiichiFuriten) {
              fMsg = 'フリテン（リーチ後見逃し）：ロンできません。自分のツモならアガれます。';
            } else {
              fMsg = 'フリテン（同巡）：次の自分のツモまでロンできません。ツモならアガれます。';
            }
            alerts.push({ level: 'danger', text: fMsg });
          }
        }

        if (snap.phase === 'WAIT_HUMAN_CALL' && (snap.humanActions.canPon || snap.humanActions.canChi || snap.humanActions.canDaiminkan)) {
          var isMenzenNow = human.melds.every(function (m) { return m.open === false; });
          var callNote = isMenzenNow
            ? '注意：鳴くとリーチ・平和・一盃口・門前ツモが使えなくなります。'
            : '鳴き済みです。役牌・断么九・対々和・混一色・清一色など鳴き可能な役を狙います。';
          alerts.push({ level: 'info', text: callNote });
        }

        if (alerts.length > 0) {
          hasAlerts = true;
          els.assistAlerts.classList.remove('hidden');
          for (var a = 0; a < alerts.length; a++) {
            var card = document.createElement('div');
            card.className = 'alert-card alert-' + alerts[a].level;
            card.textContent = alerts[a].text;
            els.assistAlerts.appendChild(card);
          }
        } else {
          els.assistAlerts.classList.add('hidden');
        }
      } else {
        els.assistAlerts.classList.add('hidden');
      }

      // 右上フローティングコンテナはヒント・アラートがある時のみ表示
      els.assistPanel.classList.toggle('hidden', !hasHint && !hasAlerts);
    }

    /**
     * 役図鑑モーダルのカード一覧を描画する（基本10役 / 全標準役 / 役満）
     */
    function renderYakuEncyclopedia(filter) {
      if (!els.yakuCardsGrid) return;
      yakuFilter = filter || 'basic';
      els.yakuCardsGrid.innerHTML = '';

      var filterBtns = document.querySelectorAll('.yaku-filter-btn');
      for (var fb = 0; fb < filterBtns.length; fb++) {
        filterBtns[fb].classList.toggle('active', filterBtns[fb].getAttribute('data-filter') === yakuFilter);
      }

      var list;
      var isYakumanTab = false;
      if (yakuFilter === 'all_standard') {
        list = FULL_STANDARD_YAKU;
      } else if (yakuFilter === 'yakuman') {
        list = YAKUMAN_CATALOG;
        isYakumanTab = true;
      } else {
        list = YAKU_CATALOG.filter(function (y) {
          if (yakuFilter === 'menzen') return y.openType === 'menzen';
          if (yakuFilter === 'open') return y.openType !== 'menzen';
          return true;
        });
      }

      for (var i = 0; i < list.length; i++) {
        var y = list[i];
        var card = document.createElement('article');
        card.className = 'yaku-card';

        var top = document.createElement('div');
        top.className = 'yaku-card-top';
        top.innerHTML =
          '<div class="yaku-card-title-wrap">' +
            '<span class="yaku-card-name">' + escapeHtml(y.name) + '</span>' +
            '<span class="yaku-card-reading">' + escapeHtml(y.reading) + '</span>' +
          '</div>' +
          '<div class="yaku-card-badges">' +
            '<span class="yaku-han-pill' + (isYakumanTab ? ' is-yakuman' : '') + '">' + escapeHtml(y.hanLabel) + '</span>' +
            '<span class="yaku-open-pill type-' + y.openType + '">' + escapeHtml(y.openLabel) + '</span>' +
          '</div>';
        card.appendChild(top);

        var desc = document.createElement('p');
        desc.className = 'yaku-card-desc';
        desc.textContent = y.desc;
        card.appendChild(desc);

        if (y.exampleHand || y.exampleDiscards) {
          var exRow = document.createElement('div');
          exRow.className = 'yaku-example-row';

          if (y.exampleDiscards) {
            var discPrefix = document.createElement('span');
            discPrefix.className = 'yaku-example-prefix';
            discPrefix.textContent = '捨て牌例：';
            exRow.appendChild(discPrefix);

            var discCodes = Tiles.parseCodes(y.exampleDiscards);
            for (var d = 0; d < discCodes.length; d++) {
              exRow.appendChild(createTileElement(discCodes[d], { size: 'sm' }));
            }
          } else {
            var handCodes = Tiles.parseCodes(y.exampleHand);
            for (var h = 0; h < handCodes.length; h++) {
              exRow.appendChild(createTileElement(handCodes[h], { size: 'sm' }));
            }

            if (y.exampleWin) {
              var sep1 = document.createElement('span');
              sep1.className = 'yaku-example-sep';
              exRow.appendChild(sep1);
              exRow.appendChild(createTileElement(y.exampleWin, { size: 'sm', riichiValid: true }));
            }

            if (y.exampleMelds && y.exampleMelds.length > 0) {
              var sep2 = document.createElement('span');
              sep2.className = 'yaku-example-sep';
              exRow.appendChild(sep2);
              for (var m = 0; m < y.exampleMelds.length; m++) {
                var meldSpec = y.exampleMelds[m];
                var isKanMeld = meldSpec.type === 'ankan' || meldSpec.type === 'daiminkan' || meldSpec.type === 'kakan' || meldSpec.tiles.length === 4;
                var mg = document.createElement('div');
                mg.className = 'meld-group yaku-meld-group' + (isKanMeld ? ' is-kan-meld' : '');
                if (meldSpec.label) {
                  var mLbl = document.createElement('span');
                  mLbl.className = 'yaku-meld-label';
                  mLbl.textContent = meldSpec.label;
                  mg.appendChild(mLbl);
                }
                for (var mt = 0; mt < meldSpec.tiles.length; mt++) {
                  mg.appendChild(createTileElement(meldSpec.tiles[mt], { size: 'sm' }));
                }
                exRow.appendChild(mg);
              }
            }
          }

          if (y.exampleNote) {
            var noteTag = document.createElement('span');
            noteTag.className = 'yaku-example-tag';
            noteTag.textContent = y.exampleNote;
            exRow.appendChild(noteTag);
          }

          card.appendChild(exRow);
        }
        els.yakuCardsGrid.appendChild(card);
      }
    }

    function openYakuModal() {
      renderYakuEncyclopedia(yakuFilter);
      els.yakuModal.classList.remove('hidden');
    }

    function closeYakuModal() {
      els.yakuModal.classList.add('hidden');
    }

    // =========================================================================
    // ビジュアル「麻雀辞書」モーダル描画・即時検索・牌クリック詳細
    // =========================================================================

    function syncDictSelectedTiles() {
      if (!els.dictContentRoot) return;
      var items = els.dictContentRoot.querySelectorAll('[data-dict-code]');
      for (var i = 0; i < items.length; i++) {
        items[i].classList.toggle('is-selected', dictSelectedCode !== null && items[i].getAttribute('data-dict-code') === dictSelectedCode);
      }
    }

    function hideDictTileDetail() {
      dictSelectedCode = null;
      syncDictSelectedTiles();
      if (els.dictTileInspector) {
        els.dictTileInspector.innerHTML = '';
        els.dictTileInspector.classList.add('hidden');
      }
    }

    function showDictTileDetail(code) {
      if (!Dictionary || !els.dictTileInspector) return;
      var detail = Dictionary.getTileDetail(code);
      if (!detail) return;

      // 現在選択中の同じ牌をもう一度クリックした場合は詳細パネルを閉じる（トグル動作）
      if (dictSelectedCode === detail.code && !els.dictTileInspector.classList.contains('hidden')) {
        hideDictTileDetail();
        return;
      }

      dictSelectedCode = detail.code;
      syncDictSelectedTiles();

      els.dictTileInspector.innerHTML = '';

      var previewTile = createTileElement(detail.code, { size: 'sm' });
      els.dictTileInspector.appendChild(previewTile);

      var main = document.createElement('div');
      main.className = 'dict-inspector-main';

      var title = document.createElement('div');
      title.className = 'dict-inspector-title';
      title.textContent = detail.name + '（' + detail.reading + '）';
      main.appendChild(title);

      var badges = document.createElement('div');
      badges.className = 'dict-inspector-badges';

      var pill1 = document.createElement('span');
      pill1.className = 'dict-inspector-pill';
      pill1.textContent = detail.suitName;
      badges.appendChild(pill1);

      var pill2 = document.createElement('span');
      pill2.className = 'dict-inspector-pill';
      pill2.textContent = detail.mainGroup;
      badges.appendChild(pill2);

      var pill3 = document.createElement('span');
      pill3.className = 'dict-inspector-pill';
      pill3.textContent = detail.subGroup;
      badges.appendChild(pill3);

      main.appendChild(badges);

      var note = document.createElement('div');
      note.className = 'dict-inspector-note';
      note.textContent = detail.note;
      main.appendChild(note);

      els.dictTileInspector.appendChild(main);

      var doraBox = document.createElement('div');
      doraBox.className = 'dict-inspector-dora';
      var doraLbl = document.createElement('span');
      doraLbl.textContent = 'ドラ表示なら次のドラ：';
      doraBox.appendChild(doraLbl);
      doraBox.appendChild(createTileElement(detail.doraNextCode, { size: 'sm' }));
      var doraName = document.createElement('span');
      doraName.textContent = detail.doraNextName + '（' + detail.doraNextReading + '）';
      doraBox.appendChild(doraName);
      els.dictTileInspector.appendChild(doraBox);

      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.id = 'btn-close-dict-inspector';
      closeBtn.className = 'dict-inspector-close-btn';
      closeBtn.textContent = '×';
      closeBtn.setAttribute('aria-label', '牌の説明を閉じる');
      closeBtn.title = '牌の説明を閉じる';
      closeBtn.addEventListener('click', hideDictTileDetail);
      els.dictTileInspector.appendChild(closeBtn);

      els.dictTileInspector.classList.remove('hidden');
    }

    function createDictInlineTile(code, size) {
      var detail = Dictionary.getTileDetail(code);
      var normCode = detail ? detail.code : code;
      var tileEl = createTileElement(code, { size: size || 'sm' });
      tileEl.setAttribute('role', 'button');
      tileEl.setAttribute('tabindex', '0');
      tileEl.setAttribute('data-dict-code', normCode);
      if (dictSelectedCode === normCode) tileEl.classList.add('is-selected');
      tileEl.addEventListener('click', function () {
        showDictTileDetail(code);
      });
      tileEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          showDictTileDetail(code);
        }
      });
      return tileEl;
    }

    function createDictTileCell(detail) {
      var cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'dict-tile-cell' + (dictSelectedCode === detail.code ? ' is-selected' : '');
      cell.setAttribute('data-dict-code', detail.code);
      cell.appendChild(createTileElement(detail.code, { size: 'sm' }));

      var nameEl = document.createElement('span');
      nameEl.className = 'dict-tile-name';
      nameEl.textContent = detail.name;
      cell.appendChild(nameEl);

      var readEl = document.createElement('span');
      readEl.className = 'dict-tile-read';
      readEl.textContent = detail.reading;
      cell.appendChild(readEl);

      cell.addEventListener('click', function () {
        showDictTileDetail(detail.code);
      });
      return cell;
    }

    function createDictGroupCard(g) {
      var card = document.createElement('div');
      card.className = 'dict-info-card tone-' + (g.tone || 'sky');

      var head = document.createElement('div');
      head.className = 'dict-section-head';
      var title = document.createElement('span');
      title.className = 'dict-section-title';
      title.textContent = g.name;
      var badge = document.createElement('span');
      badge.className = 'dict-section-badge';
      badge.textContent = g.countLabel;
      head.appendChild(title);
      head.appendChild(badge);
      card.appendChild(head);

      var tilesRow = document.createElement('div');
      tilesRow.className = 'dict-tiles-inline';
      for (var i = 0; i < g.tiles.length; i++) {
        tilesRow.appendChild(createDictInlineTile(g.tiles[i], 'xs'));
      }
      card.appendChild(tilesRow);

      var desc = document.createElement('p');
      desc.className = 'dict-section-desc';
      desc.textContent = g.desc;
      card.appendChild(desc);

      var tip = document.createElement('p');
      tip.className = 'dict-section-tip';
      tip.textContent = g.tip;
      card.appendChild(tip);

      return card;
    }

    function createDictMeldCard(s) {
      var card = document.createElement('div');
      card.className = 'dict-info-card tone-' + (s.tone || 'emerald');

      var head = document.createElement('div');
      head.className = 'dict-section-head';
      var title = document.createElement('span');
      title.className = 'dict-section-title';
      title.textContent = s.name;
      var badge = document.createElement('span');
      badge.className = 'dict-section-badge';
      badge.textContent = s.badge;
      head.appendChild(title);
      head.appendChild(badge);
      card.appendChild(head);

      var tilesRow = document.createElement('div');
      tilesRow.className = 'dict-tiles-inline';
      for (var i = 0; i < s.tiles.length; i++) {
        tilesRow.appendChild(createDictInlineTile(s.tiles[i], 'sm'));
      }
      card.appendChild(tilesRow);

      var desc = document.createElement('p');
      desc.className = 'dict-section-desc';
      desc.textContent = s.desc;
      card.appendChild(desc);

      var tip = document.createElement('p');
      tip.className = 'dict-section-tip';
      tip.textContent = s.tip;
      card.appendChild(tip);

      return card;
    }

    function createDictWaitCard(w) {
      var card = document.createElement('div');
      card.className = 'dict-info-card tone-' + (w.tone || 'emerald');

      var head = document.createElement('div');
      head.className = 'dict-section-head';
      var title = document.createElement('span');
      title.className = 'dict-section-title';
      title.textContent = w.name;
      var badge = document.createElement('span');
      badge.className = 'dict-section-badge';
      badge.textContent = w.strength;
      head.appendChild(title);
      head.appendChild(badge);
      card.appendChild(head);

      var tilesRow = document.createElement('div');
      tilesRow.className = 'dict-tiles-inline';
      for (var i = 0; i < w.handTiles.length; i++) {
        tilesRow.appendChild(createDictInlineTile(w.handTiles[i], 'sm'));
      }
      var arrow = document.createElement('span');
      arrow.className = 'dict-wait-arrow';
      arrow.textContent = '→ 待ち：';
      tilesRow.appendChild(arrow);
      for (var j = 0; j < w.waitTiles.length; j++) {
        tilesRow.appendChild(createDictInlineTile(w.waitTiles[j], 'sm'));
      }
      card.appendChild(tilesRow);

      var desc = document.createElement('p');
      desc.className = 'dict-section-desc';
      desc.textContent = w.desc;
      card.appendChild(desc);

      var tip = document.createElement('p');
      tip.className = 'dict-section-tip';
      tip.textContent = w.tip;
      card.appendChild(tip);

      return card;
    }

    function createDictTermCard(tm) {
      var card = document.createElement('div');
      card.className = 'dict-info-card tone-sky';

      var head = document.createElement('div');
      head.className = 'dict-section-head';
      var title = document.createElement('span');
      title.className = 'dict-section-title';
      title.textContent = tm.term + '（' + tm.reading + '）';
      var badge = document.createElement('span');
      badge.className = 'dict-section-badge';
      badge.textContent = tm.category;
      head.appendChild(title);
      head.appendChild(badge);
      card.appendChild(head);

      var desc = document.createElement('p');
      desc.className = 'dict-section-desc';
      desc.textContent = tm.desc;
      card.appendChild(desc);

      if (tm.tip) {
        var tip = document.createElement('p');
        tip.className = 'dict-section-tip';
        tip.textContent = 'ポイント：' + tm.tip;
        card.appendChild(tip);
      }

      return card;
    }

    function renderDictionaryTilesTab(root) {
      var summary = document.createElement('div');
      summary.className = 'dict-summary-banner';
      summary.innerHTML =
        '<strong>麻雀牌の全体像：全34種 × 各4枚 ＝ 合計136枚</strong>（数牌 27種108枚 ＋ 字牌 7種28枚）。各色の5のうち1枚ずつが赤5（赤ドラ）です。';
      root.appendChild(summary);

      // 数字1〜9の読み方早見表
      var numBox = document.createElement('div');
      numBox.className = 'dict-numbers-box';
      var numHead = document.createElement('div');
      numHead.className = 'dict-numbers-head';
      numHead.textContent = '数字（1〜9）の読み方早見表：「数字の読み＋マン／ピン／ソー」で数牌27種をすべて読めます。';
      numBox.appendChild(numHead);

      var numGrid = document.createElement('div');
      numGrid.className = 'dict-numbers-grid';
      for (var n = 0; n < Dictionary.NUMBER_READINGS.length; n++) {
        var nr = Dictionary.NUMBER_READINGS[n];
        var chip = document.createElement('div');
        chip.className = 'dict-num-chip';
        chip.innerHTML =
          '<span class="dict-num-digit">' + nr.num + '（' + nr.kanji + '）</span>' +
          '<span class="dict-num-read">' + nr.reading + '</span>';
        numGrid.appendChild(chip);
      }
      numBox.appendChild(numGrid);
      root.appendChild(numBox);

      // 6カテゴリの実牌SVG一覧
      for (var s = 0; s < Dictionary.TILE_SECTIONS.length; s++) {
        var sec = Dictionary.TILE_SECTIONS[s];
        var card = document.createElement('section');
        card.className = 'dict-section-card';
        card.setAttribute('data-dict-section', sec.id);

        var head = document.createElement('div');
        head.className = 'dict-section-head';
        var title = document.createElement('h3');
        title.className = 'dict-section-title';
        title.textContent = sec.title;
        var badge = document.createElement('span');
        badge.className = 'dict-section-badge';
        badge.textContent = sec.badge;
        head.appendChild(title);
        head.appendChild(badge);
        card.appendChild(head);

        var origin = document.createElement('p');
        origin.className = 'dict-section-desc';
        origin.textContent = sec.origin;
        card.appendChild(origin);

        var grid = document.createElement('div');
        grid.className = 'dict-tile-grid';
        for (var c = 0; c < sec.codes.length; c++) {
          var detail = Dictionary.getTileDetail(sec.codes[c]);
          grid.appendChild(createDictTileCell(detail));
        }
        card.appendChild(grid);

        if (sec.tip) {
          var tip = document.createElement('p');
          tip.className = 'dict-section-tip';
          tip.textContent = sec.tip;
          card.appendChild(tip);
        }

        root.appendChild(card);
      }
    }

    function renderDictionaryGroupsTab(root) {
      var intro = document.createElement('div');
      intro.className = 'dict-summary-banner';
      intro.innerHTML =
        '<strong>牌のグループ分け（5分類）</strong>：役（タンヤオ・チャンタ・国士無双など）や捨て牌の順番を理解するための分類です。';
      root.appendChild(intro);

      var list = document.createElement('div');
      list.className = 'dict-cards-list';
      for (var i = 0; i < Dictionary.GROUP_CLASSIFICATIONS.length; i++) {
        list.appendChild(createDictGroupCard(Dictionary.GROUP_CLASSIFICATIONS[i]));
      }
      root.appendChild(list);
    }

    function renderDictionaryShapesTab(root) {
      var h1 = document.createElement('h3');
      h1.className = 'dict-group-heading';
      h1.textContent = '面子（メンツ）・雀頭・搭子の名前（基本5種）';
      root.appendChild(h1);

      var meldList = document.createElement('div');
      meldList.className = 'dict-cards-list';
      for (var i = 0; i < Dictionary.MELD_SHAPES.length; i++) {
        meldList.appendChild(createDictMeldCard(Dictionary.MELD_SHAPES[i]));
      }
      root.appendChild(meldList);

      var h2 = document.createElement('h3');
      h2.className = 'dict-group-heading';
      h2.textContent = 'テンパイ時の「5つの待ちの形」（広さの比較）';
      root.appendChild(h2);

      var waitList = document.createElement('div');
      waitList.className = 'dict-cards-list';
      for (var j = 0; j < Dictionary.WAIT_SHAPES.length; j++) {
        waitList.appendChild(createDictWaitCard(Dictionary.WAIT_SHAPES[j]));
      }
      root.appendChild(waitList);

      if (Dictionary.COMPLEX_WAIT_SHAPES && Dictionary.COMPLEX_WAIT_SHAPES.length > 0) {
        var h3 = document.createElement('h3');
        h3.className = 'dict-group-heading';
        h3.textContent = 'よく出る複数待ちのコツ（4例）';
        root.appendChild(h3);

        var complexList = document.createElement('div');
        complexList.className = 'dict-cards-list';
        for (var k = 0; k < Dictionary.COMPLEX_WAIT_SHAPES.length; k++) {
          complexList.appendChild(createDictWaitCard(Dictionary.COMPLEX_WAIT_SHAPES[k]));
        }
        root.appendChild(complexList);
      }
    }

    function renderDictionaryTermsTab(root) {
      var intro = document.createElement('div');
      intro.className = 'dict-summary-banner';
      intro.innerHTML =
        '<strong>基本ルール・実戦用語（全' + Dictionary.GLOSSARY_TERMS.length + '語）</strong>：上の検索欄からひらがな・カタカナ・漢字で絞り込めます。';
      root.appendChild(intro);

      var list = document.createElement('div');
      list.className = 'dict-cards-list';
      for (var i = 0; i < Dictionary.GLOSSARY_TERMS.length; i++) {
        list.appendChild(createDictTermCard(Dictionary.GLOSSARY_TERMS[i]));
      }
      root.appendChild(list);
    }

    function renderDictionarySearchResults(root, query) {
      var res = Dictionary.searchAll(query);
      if (!res || res.total === 0) {
        var empty = document.createElement('div');
        empty.className = 'dict-empty-msg';
        empty.textContent = '「' + query + '」に一致する牌や用語が見つかりませんでした。別のキーワード（例：いーそー、りゃんめん、ふりてん、ドラ）でお試しください。';
        root.appendChild(empty);
        return;
      }

      var summary = document.createElement('div');
      summary.className = 'dict-summary-banner';
      summary.appendChild(document.createTextNode('「'));
      var qStrong = document.createElement('strong');
      qStrong.textContent = query;
      summary.appendChild(qStrong);
      summary.appendChild(document.createTextNode('」の検索結果：'));
      var countStrong = document.createElement('strong');
      countStrong.textContent = res.total + '件';
      summary.appendChild(countStrong);
      summary.appendChild(document.createTextNode('が見つかりました。'));
      root.appendChild(summary);

      if (res.tiles.length > 0) {
        var hT = document.createElement('h3');
        hT.className = 'dict-group-heading';
        hT.textContent = '該当する牌（' + res.tiles.length + '件）';
        root.appendChild(hT);
        var tileGrid = document.createElement('div');
        tileGrid.className = 'dict-tile-grid';
        for (var i = 0; i < res.tiles.length; i++) {
          tileGrid.appendChild(createDictTileCell(res.tiles[i]));
        }
        root.appendChild(tileGrid);
      }

      if (res.waits.length > 0) {
        var hW = document.createElement('h3');
        hW.className = 'dict-group-heading';
        hW.textContent = '該当する待ちの形（' + res.waits.length + '件）';
        root.appendChild(hW);
        var wList = document.createElement('div');
        wList.className = 'dict-cards-list';
        for (var j = 0; j < res.waits.length; j++) {
          wList.appendChild(createDictWaitCard(res.waits[j]));
        }
        root.appendChild(wList);
      }

      if (res.shapes.length > 0) {
        var hS = document.createElement('h3');
        hS.className = 'dict-group-heading';
        hS.textContent = '該当する形・面子（' + res.shapes.length + '件）';
        root.appendChild(hS);
        var sList = document.createElement('div');
        sList.className = 'dict-cards-list';
        for (var k = 0; k < res.shapes.length; k++) {
          sList.appendChild(createDictMeldCard(res.shapes[k]));
        }
        root.appendChild(sList);
      }

      if (res.groups.length > 0) {
        var hG = document.createElement('h3');
        hG.className = 'dict-group-heading';
        hG.textContent = '該当する牌の分類（' + res.groups.length + '件）';
        root.appendChild(hG);
        var gList = document.createElement('div');
        gList.className = 'dict-cards-list';
        for (var m = 0; m < res.groups.length; m++) {
          gList.appendChild(createDictGroupCard(res.groups[m]));
        }
        root.appendChild(gList);
      }

      if (res.terms.length > 0) {
        var hTm = document.createElement('h3');
        hTm.className = 'dict-group-heading';
        hTm.textContent = '該当するルール・用語（' + res.terms.length + '件）';
        root.appendChild(hTm);
        var tmList = document.createElement('div');
        tmList.className = 'dict-cards-list';
        for (var n = 0; n < res.terms.length; n++) {
          tmList.appendChild(createDictTermCard(res.terms[n]));
        }
        root.appendChild(tmList);
      }
    }

    function renderDictionary() {
      if (!Dictionary || !els.dictContentRoot) return;
      var query = els.dictSearchInput ? els.dictSearchInput.value.trim() : '';
      if (els.btnDictSearchClear) {
        els.btnDictSearchClear.classList.toggle('hidden', query.length === 0);
      }

      var tabButtons = document.querySelectorAll('.dict-tab-btn');
      for (var i = 0; i < tabButtons.length; i++) {
        var isCur = !query && tabButtons[i].getAttribute('data-tab') === dictActiveTab;
        tabButtons[i].classList.toggle('active', isCur);
      }

      els.dictContentRoot.innerHTML = '';
      els.dictContentRoot.scrollTop = 0;

      if (query) {
        renderDictionarySearchResults(els.dictContentRoot, query);
      } else if (dictActiveTab === 'groups') {
        renderDictionaryGroupsTab(els.dictContentRoot);
      } else if (dictActiveTab === 'shapes') {
        renderDictionaryShapesTab(els.dictContentRoot);
      } else if (dictActiveTab === 'terms') {
        renderDictionaryTermsTab(els.dictContentRoot);
      } else {
        renderDictionaryTilesTab(els.dictContentRoot);
      }
    }

    function openDictionaryModal(initialTab) {
      if (!Dictionary || !els.dictionaryModal) return;
      if (initialTab) dictActiveTab = initialTab;
      renderDictionary();
      els.dictionaryModal.classList.remove('hidden');
    }

    function closeDictionaryModal() {
      if (!els.dictionaryModal) return;
      hideDictTileDetail();
      els.dictionaryModal.classList.add('hidden');
    }

    /**
     * 雀魂風：実行可能なアクションがある瞬間だけ該当ボタン＋スキップを出現させる
     */
    function renderActionButtons(snap) {
      var a = snap.humanActions;
      var guide = currentTutorialGuidance;
      var tutAction = guide && guide.highlightAction ? guide.highlightAction : null;

      var hideForDismissed =
        snap.phase === 'WAIT_HUMAN_DISCARD' &&
        discardPopupDismissed &&
        !a.riichiSelecting;

      var showTsumo = !hideForDismissed && Boolean(a.canTsumo);
      var showRon = Boolean(a.canRon);
      var showRiichi = !hideForDismissed && Boolean(a.canRiichi);
      var showPon = Boolean(a.canPon);
      var showChi = Boolean(a.canChi);
      var showKan = Boolean(a.canDaiminkan || (!hideForDismissed && a.canKan));
      var showKyuushu = !hideForDismissed && Boolean(a.canKyuushu);

      var hasAnyAction = showTsumo || showRon || showRiichi || showPon || showChi || showKan || showKyuushu;

      if (!hasAnyAction) {
        els.actionPopupWrap.classList.add('hidden');
        els.chiChooser.classList.add('hidden');
        if (els.kanChooser) els.kanChooser.classList.add('hidden');
        els.callContextBadge.classList.add('hidden');
        els.btnTsumo.classList.add('hidden');
        els.btnRon.classList.add('hidden');
        els.btnRiichi.classList.add('hidden');
        els.btnPon.classList.add('hidden');
        els.btnChi.classList.add('hidden');
        if (els.btnKan) els.btnKan.classList.add('hidden');
        if (els.btnKyuushu) els.btnKyuushu.classList.add('hidden');
        els.btnPass.classList.add('hidden');
        return;
      }

      els.actionPopupWrap.classList.remove('hidden');

      var btnMap = {
        tsumo: { el: els.btnTsumo, show: showTsumo },
        ron: { el: els.btnRon, show: showRon },
        riichi: { el: els.btnRiichi, show: showRiichi },
        pon: { el: els.btnPon, show: showPon },
        chi: { el: els.btnChi, show: showChi },
        kan: { el: els.btnKan, show: showKan },
        kyuushu: { el: els.btnKyuushu, show: showKyuushu },
        pass: { el: els.btnPass, show: true }
      };

      var keys = Object.keys(btnMap);
      for (var k = 0; k < keys.length; k++) {
        var name = keys[k];
        var item = btnMap[name];
        if (!item.el) continue;
        item.el.classList.toggle('hidden', !item.show);
        item.el.disabled = false;
        item.el.classList.toggle('action-btn-tutorial-target', Boolean(item.show && tutAction === name));
      }

      els.btnRiichi.classList.toggle('selecting', Boolean(a.riichiSelecting));
      els.btnRiichi.textContent = a.riichiSelecting ? 'リーチ解除' : 'リーチ';
      els.btnPass.textContent = a.riichiSelecting ? 'キャンセル' : 'スキップ';

      // 割り込み待機中（ポン・チー・カン・ロン）は反応対象の牌バッジを表示
      if (snap.phase === 'WAIT_HUMAN_CALL' && snap.lastDiscard) {
        var who = snap.players[snap.lastDiscard.seat].name;
        var tileName = snap.lastDiscard.tile.name;
        els.callContextBadge.innerHTML =
          '<span>' + escapeHtml(who) + ' の［' + escapeHtml(tileName) + '］に反応できます</span>' +
          (showChi ? '<span class="call-chi-tip">← 左の人（上家）の牌だけチーできます</span>' : '');
        els.callContextBadge.classList.remove('hidden');
      } else {
        els.callContextBadge.classList.add('hidden');
      }

      // 複数チー候補の選択ポップアップ
      if (showChi && a.chiSelecting && a.chiOptions && a.chiOptions.length > 1) {
        els.chiChooser.classList.remove('hidden');
        els.chiOptionsList.innerHTML = '';

        for (var i = 0; i < a.chiOptions.length; i++) {
          (function (idx, opt) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'chi-option-btn';

            for (var k2 = 0; k2 < opt.useTiles.length; k2++) {
              btn.appendChild(createTileElement(opt.useTiles[k2], { size: 'sm' }));
            }
            var lbl = document.createElement('span');
            lbl.textContent = opt.label;
            btn.appendChild(lbl);

            btn.addEventListener('click', function () {
              handleHumanActionClick('chi', function () {
                controller.humanChi(idx);
              });
            });
            els.chiOptionsList.appendChild(btn);
          })(i, a.chiOptions[i]);
        }
      } else {
        els.chiChooser.classList.add('hidden');
      }

      // 複数カン候補（暗槓・加槓）の選択ポップアップ
      if (els.kanChooser && showKan && a.kanSelecting && a.kanOptions && a.kanOptions.length > 1) {
        els.kanChooser.classList.remove('hidden');
        els.kanOptionsList.innerHTML = '';

        for (var ki = 0; ki < a.kanOptions.length; ki++) {
          (function (idx, opt) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'chi-option-btn';
            btn.appendChild(createTileElement(opt.code, { size: 'sm' }));
            var lbl = document.createElement('span');
            lbl.textContent = opt.label;
            btn.appendChild(lbl);
            btn.addEventListener('click', function () {
              handleHumanActionClick('kan', function () {
                controller.humanKan(idx);
              });
            });
            els.kanOptionsList.appendChild(btn);
          })(ki, a.kanOptions[ki]);
        }
      } else if (els.kanChooser) {
        els.kanChooser.classList.add('hidden');
      }
    }

    function renderResultModal(res, doraTypeSet, withFade) {
      els.resultModal.classList.remove('hidden');
      els.resultModal.classList.toggle('modal-fade-in', Boolean(withFade));
      var modeLabel = res.mode === 'hanchan' ? '（半荘戦）' : (res.mode === 'tonpu' ? '（東風戦）' : '（1局戦）');
      els.resultRoundTag.textContent = res.roundLabel + modeLabel;
      els.resultTitle.textContent = res.title;

      var players = controller.getSnapshot().players;

      if (res.type === 'tsumo' || res.type === 'ron') {
        var winnerName = players[res.winnerSeat].name;
        if (res.type === 'tsumo') {
          els.resultSubtitle.textContent = winnerName + ' のツモ和了';
        } else if (Array.isArray(res.winners) && res.winners.length > 1) {
          var loserNameMulti = players[res.loserSeat].name;
          var allWinnerNames = res.winners.map(function (w) { return players[w.seat].name; }).join('・');
          els.resultSubtitle.textContent = allWinnerNames + ' が ' + loserNameMulti + ' から同時ロン和了';
        } else {
          var loserName = players[res.loserSeat].name;
          els.resultSubtitle.textContent = winnerName + ' が ' + loserName + ' からロン和了';
        }

        // アガリ牌姿表示
        els.resultHandSection.classList.remove('hidden');
        els.resultHandDisplay.innerHTML = '';

        for (var h = 0; h < res.hand.length; h++) {
          els.resultHandDisplay.appendChild(createTileElement(res.hand[h], {
            size: 'md',
            isDora: Boolean(doraTypeSet[res.hand[h].typeId])
          }));
        }

        if (res.winTile) {
          var winWrap = document.createElement('div');
          winWrap.className = 'result-win-tile-wrap';
          var wLabel = document.createElement('span');
          wLabel.className = 'win-tile-label';
          wLabel.textContent = res.type === 'tsumo' ? 'ツモ' : 'ロン';
          winWrap.appendChild(wLabel);
          winWrap.appendChild(createTileElement(res.winTile, {
            size: 'md',
            isDora: Boolean(doraTypeSet[res.winTile.typeId]),
            riichiValid: true
          }));
          els.resultHandDisplay.appendChild(winWrap);
        }

        if (res.melds && res.melds.length > 0) {
          var meldsWrap = document.createElement('div');
          meldsWrap.className = 'result-melds-wrap';
          for (var m = 0; m < res.melds.length; m++) {
            meldsWrap.appendChild(createMeldGroupElement(res.melds[m], 'md', doraTypeSet, false));
          }
          els.resultHandDisplay.appendChild(meldsWrap);
        }

        // 成立役一覧・符計算・裏ドラ・合計点
        els.resultYakuSection.classList.remove('hidden');
        els.resultYakuList.innerHTML = '';
        var ev = res.evalResult;
        for (var y = 0; y < ev.yaku.length; y++) {
          var item = ev.yaku[y];
          var li = document.createElement('li');
          li.className = 'yaku-item';
          var hanText = item.isYakuman
            ? (item.yakumanValue >= 2 ? 'ダブル役満' : '役満')
            : (item.han + '飜');
          li.innerHTML =
            '<span class="yaku-name">' + escapeHtml(item.name) + '</span>' +
            '<span class="yaku-han" title="飜（ハン）＝役の強さポイント">' + escapeHtml(hanText) + '</span>';
          els.resultYakuList.appendChild(li);
        }

        // 表ドラ表示牌（和了時は常時表示・リーチ和了時は裏ドラと並べて視認可能）
        if (els.resultDoraStrip) {
          var omoteInds = Array.isArray(res.doraIndicators) && res.doraIndicators.length > 0
            ? res.doraIndicators
            : (res.doraIndicator ? [res.doraIndicator] : []);
          if (omoteInds.length > 0) {
            els.resultDoraStrip.classList.remove('hidden');
            els.resultDoraStrip.innerHTML = '';
            var omoteGrp = document.createElement('div');
            omoteGrp.className = 'result-dora-group';
            omoteGrp.innerHTML = '<span>表ドラ表示：</span>';
            var oTiles = document.createElement('div');
            oTiles.className = 'ura-dora-tiles';
            for (var oi = 0; oi < omoteInds.length; oi++) {
              oTiles.appendChild(createTileElement(omoteInds[oi], { size: 'sm' }));
            }
            omoteGrp.appendChild(oTiles);
            var oNames = (res.doraTiles || []).map(function (t) { return getShortAssistLabel(t); }).join('・');
            var oTxt = document.createElement('span');
            oTxt.textContent = '→ ドラ：' + oNames;
            omoteGrp.appendChild(oTxt);
            els.resultDoraStrip.appendChild(omoteGrp);
          } else {
            els.resultDoraStrip.classList.add('hidden');
          }
        }

        // 裏ドラ表示（リーチ和了時のみ）
        if (els.resultUraDoraRow) {
          if (Array.isArray(res.uraDoraIndicators) && res.uraDoraIndicators.length > 0) {
            els.resultUraDoraRow.classList.remove('hidden');
            els.resultUraDoraRow.innerHTML = '<span>裏ドラ表示：</span>';
            var uWrap = document.createElement('div');
            uWrap.className = 'ura-dora-tiles';
            for (var ui = 0; ui < res.uraDoraIndicators.length; ui++) {
              uWrap.appendChild(createTileElement(res.uraDoraIndicators[ui], { size: 'sm' }));
            }
            els.resultUraDoraRow.appendChild(uWrap);
            var uNames = (res.uraDoraTiles || []).map(function (t) { return getShortAssistLabel(t); }).join('・');
            var uTxt = document.createElement('span');
            uTxt.textContent = '→ 裏ドラ：' + uNames;
            els.resultUraDoraRow.appendChild(uTxt);
          } else {
            els.resultUraDoraRow.classList.add('hidden');
            els.resultUraDoraRow.innerHTML = '';
          }
        }

        var bonusParts = [];
        if (res.honbaBonus > 0) bonusParts.push('本場 +' + formatScore(res.honbaBonus));
        if (res.riichiBonus > 0) bonusParts.push('供託 +' + formatScore(res.riichiBonus));
        var bonusText = bonusParts.length > 0 ? '（' + bonusParts.join(' / ') + '）' : '';

        var hanFuText = ev.isYakuman
          ? ev.rankName
          : (ev.fu + '符 ' + ev.totalHan + '飜' + (ev.limitName ? '・' + ev.limitName : ''));

        var hanTipLabel = ev.isYakuman ? '（最高ランクの役）' : '（役ポイント合計）';
        els.resultScoreSummary.innerHTML =
          '<span class="summary-han-wrap" title="飜（ハン）＝役の強さポイント。数が増えるほど高得点になります">' +
            '<span class="summary-han">' + escapeHtml(hanFuText) + '</span>' +
            '<span class="summary-han-tip">' + escapeHtml(hanTipLabel) + '</span>' +
          '</span>' +
          '<span class="summary-points">' + formatScore(ev.totalPoints) + '点' + escapeHtml(bonusText) + '</span>';

        // ダブロン・トリロン時の2人目以降サマリー
        if (Array.isArray(res.winners) && res.winners.length > 1) {
          for (var wi = 1; wi < res.winners.length; wi++) {
            var wObj = res.winners[wi];
            var wEv = wObj.evalResult;
            var note = document.createElement('div');
            note.className = 'multi-ron-note';
            var wLabelStr = wEv.isYakuman ? wEv.rankName : (wEv.fu + '符 ' + wEv.totalHan + '飜' + (wEv.limitName ? '・' + wEv.limitName : ''));
            note.textContent = players[wObj.seat].name + '：' + wEv.yakuNames.join('・') + '（' + wLabelStr + ' ' + formatScore(wEv.totalPoints) + '点）';
            els.resultYakuList.appendChild(note);
          }
        }

        els.resultRyukyokuSection.classList.add('hidden');
      } else if (res.type === 'abortive_draw') {
        els.resultSubtitle.textContent = res.detailMessage || '途中流局となりました（親連荘・本場+1）';
        els.resultHandSection.classList.add('hidden');
        els.resultYakuSection.classList.add('hidden');
        els.resultRyukyokuSection.classList.add('hidden');
      } else {
        // 荒牌流局（または流し満貫）
        els.resultSubtitle.textContent = (res.nagashiSeats && res.nagashiSeats.length > 0)
          ? '流し満貫成立！（么九牌のみの捨て牌で鳴かれず終局）'
          : '山牌がなくなったため流局となりました（ノーテン罰符 3,000点）';
        els.resultHandSection.classList.add('hidden');
        els.resultYakuSection.classList.add('hidden');
        els.resultRyukyokuSection.classList.remove('hidden');
        els.resultRyukyokuList.innerHTML = '';

        for (var r = 0; r < 4; r++) {
          var isTenpai = res.tenpaiSeats.indexOf(r) !== -1;
          var card = document.createElement('div');
          card.className = 'ryukyoku-card' + (isTenpai ? ' is-tenpai' : '');
          var waits = res.waitMap[r] || [];
          var waitNames = waits.map(function (c) { return Tiles.getTileType(c).name; }).join('・');
          card.innerHTML =
            '<strong>' + escapeHtml(players[r].name) + '</strong><br>' +
            (isTenpai ? 'テンパイ（待ち: ' + escapeHtml(waitNames) + '）' : 'ノーテン');
          els.resultRyukyokuList.appendChild(card);
        }
      }

      // 点数移動表
      els.resultScoresTbody.innerHTML = '';
      for (var s = 0; s < 4; s++) {
        var tr = document.createElement('tr');
        var d = res.deltas[s];
        var dCls = d > 0 ? 'delta-plus' : (d < 0 ? 'delta-minus' : 'delta-zero');
        tr.innerHTML =
          '<td>' + escapeHtml(players[s].name) + '</td>' +
          '<td>' + formatScore(res.beforeScores[s]) + '</td>' +
          '<td class="' + dCls + '">' + formatDelta(d) + '</td>' +
          '<td><strong>' + formatScore(res.afterScores[s]) + '</strong></td>';
        els.resultScoresTbody.appendChild(tr);
      }

      // 最終順位（東風戦・半荘戦終了時・ウマ込み）
      if (res.isMatchOver && (res.mode === 'tonpu' || res.mode === 'hanchan')) {
        els.resultStandingsSection.classList.remove('hidden');
        els.resultStandingsList.innerHTML = '';
        for (var st = 0; st < res.standings.length; st++) {
          var row = res.standings[st];
          var liS = document.createElement('li');
          if (row.isHuman) liS.className = 'is-human';
          var umaSign = row.umaPoint > 0 ? '+' : '';
          liS.textContent = row.name + '：' + formatScore(row.score) + '点（ウマ込 ' + umaSign + row.umaPoint + 'pt）';
          els.resultStandingsList.appendChild(liS);
        }
      } else {
        els.resultStandingsSection.classList.add('hidden');
      }

      // フッターボタン文言 & チュートリアル／チャレンジクリア判定
      els.resultScenarioBanner.classList.add('hidden');
      els.resultScenarioBanner.className = 'scenario-outcome-banner hidden';
      if (els.resultTakeawaysSection) {
        els.resultTakeawaysSection.classList.add('hidden');
      }

      if (currentActivity === 'tutorial' && currentTutorial) {
        var tutCleared = isTutorialStepCleared(currentTutorial, res);
        if (tutCleared) {
          Scenarios.markTutorialCleared(currentTutorial.id);
          var hasNextStep = currentTutorial.stepNumber < Scenarios.TUTORIAL_STEPS.length;
          els.resultScenarioBanner.className = 'scenario-outcome-banner is-clear';
          els.resultScenarioBanner.textContent = currentTutorial.clearBannerText
            ? currentTutorial.clearBannerText
            : (hasNextStep
              ? currentTutorial.title + ' をクリアしました。次のステップへ進みます。'
              : '全8ステップを完了しました。');

          if (currentTutorial.isGraduationExam) {
            els.btnNextRound.textContent = 'CPU東風戦へ進む';
            els.btnSwitchMode.textContent = 'CPU半荘戦へ進む';
          } else {
            els.btnNextRound.textContent = hasNextStep
              ? '次のステップへ（Step ' + (currentTutorial.stepNumber + 1) + '）'
              : 'ホームへ戻る';
            els.btnSwitchMode.textContent = 'このステップをやり直す';
          }

          // 「このステップで覚えたこと」要点表示
          if (els.resultTakeawaysSection && Array.isArray(currentTutorial.takeaways) && currentTutorial.takeaways.length > 0) {
            els.resultTakeawaysList.innerHTML = '';
            for (var tw = 0; tw < currentTutorial.takeaways.length; tw++) {
              var liT = document.createElement('li');
              liT.textContent = currentTutorial.takeaways[tw];
              els.resultTakeawaysList.appendChild(liT);
            }
            els.resultTakeawaysSection.classList.remove('hidden');
          }
        } else {
          els.resultScenarioBanner.className = 'scenario-outcome-banner is-retry';
          els.resultScenarioBanner.textContent = currentTutorial.title + ' をもう一度やり直してください。';
          els.btnNextRound.textContent = 'もう一度やり直す';
          els.btnSwitchMode.textContent = 'このステップをやり直す';
        }
        els.btnSwitchMode.classList.remove('hidden');
      } else if (currentActivity === 'challenge' && currentChallenge) {
        var chCleared = Scenarios.hasResultYaku(res, currentChallenge.targetYakuId);
        if (chCleared) {
          Scenarios.markChallengeCleared(currentChallenge.id);
          els.resultScenarioBanner.className = 'scenario-outcome-banner is-clear';
          els.resultScenarioBanner.textContent = 'クリア：「' + currentChallenge.name + '」でアガりました。';
        } else {
          els.resultScenarioBanner.className = 'scenario-outcome-banner is-retry';
          els.resultScenarioBanner.textContent = res.winnerSeat === 0
            ? 'アガりましたが「' + currentChallenge.name + '」が含まれていませんでした。もう一度お試しください。'
            : '「' + currentChallenge.name + '」を達成できませんでした。条件を見ながら再度お試しください。';
        }
        els.btnNextRound.textContent = 'もう一度挑戦';
        els.btnSwitchMode.textContent = '別の役を選ぶ';
        els.btnSwitchMode.classList.remove('hidden');
      } else {
        // 通常CPU対戦モード
        if (res.isMatchOver) {
          els.btnNextRound.textContent = res.mode === 'hanchan'
            ? 'もう1戦（半荘戦）'
            : (res.mode === 'tonpu' ? 'もう1戦（東風戦）' : 'もう1局');
        } else {
          els.btnNextRound.textContent = '次の局へ（' + res.nextRoundLabel + '）';
        }
        els.btnSwitchMode.textContent = res.mode === 'one_hand'
          ? '東風戦モードで遊ぶ'
          : (res.mode === 'tonpu' ? '半荘戦モードで遊ぶ' : '1局戦モードで遊ぶ');
        els.btnSwitchMode.classList.remove('hidden');
      }
    }

    /**
     * モードB：基本役チャレンジのリアルタイム成立条件チェックリスト描画
     */
    function renderChallengeChecklist(snap) {
      if (!currentChallenge) return;
      els.challengeTargetName.textContent = currentChallenge.name + '（' + currentChallenge.reading + '）';
      els.challengeTargetHan.textContent = currentChallenge.hanLabel;
      els.challengeChecklist.innerHTML = '';

      var items = currentChallenge.getChecklist(snap);
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var li = document.createElement('li');
        li.className = 'checklist-item' + (it.done ? ' is-done' : (it.warn ? ' is-warn' : ''));
        var mark = it.done ? '☑' : (it.warn ? '⚠' : '☐');
        li.textContent = mark + ' ' + it.label;
        els.challengeChecklist.appendChild(li);
      }
    }

    /**
     * ホーム画面の進捗と全8ステップ（基礎編4＋雀魂移行編4）カリキュラム一覧を描画する
     */
    function renderHomeScreen() {
      var prog = Scenarios.loadProgress();
      var totalSteps = Scenarios.TUTORIAL_STEPS.length;
      var tutCount = 0;
      for (var t = 0; t < totalSteps; t++) {
        if (prog.tutorialCleared[Scenarios.TUTORIAL_STEPS[t].id]) tutCount++;
      }
      var chCount = 0;
      for (var c = 0; c < Scenarios.YAKU_CHALLENGES.length; c++) {
        if (prog.challengeCleared[Scenarios.YAKU_CHALLENGES[c].id]) chCount++;
      }

      els.homeTutorialProgress.textContent = 'チュートリアル：' + tutCount + ' / ' + totalSteps + ' クリア';
      els.homeChallengeProgress.textContent = '基本役チャレンジ：' + chCount + ' / ' + Scenarios.YAKU_CHALLENGES.length + ' クリア';

      if (els.homeTutorialProgressBar) {
        els.homeTutorialProgressBar.style.width = Math.round((tutCount / totalSteps) * 100) + '%';
      }
      if (els.homeGraduationBadge) {
        var graduated = Boolean(prog.tutorialCleared.step8) || tutCount === totalSteps;
        els.homeGraduationBadge.classList.toggle('hidden', !graduated);
      }

      var groups = [
        { key: 'basic', title: '基礎編：アガリの仕組みと基本ルール（Step 1〜4）', isMs: false },
        { key: 'mahjongsoul', title: '実戦編：手牌の整理と守備の基本（Step 5〜8）', isMs: true }
      ];

      els.homeTutorialSteps.innerHTML = '';
      for (var g = 0; g < groups.length; g++) {
        var grp = groups[g];
        var stepsInGroup = Scenarios.TUTORIAL_STEPS.filter(function (s) { return s.category === grp.key; });
        var grpCleared = stepsInGroup.filter(function (s) { return Boolean(prog.tutorialCleared[s.id]); }).length;

        var sec = document.createElement('div');
        sec.className = 'curriculum-group';

        var head = document.createElement('div');
        head.className = 'curriculum-group-head';
        head.innerHTML =
          '<span class="curriculum-group-title' + (grp.isMs ? ' is-ms' : '') + '">' + escapeHtml(grp.title) + '</span>' +
          '<span class="curriculum-group-count">' + grpCleared + ' / ' + stepsInGroup.length + ' クリア</span>';
        sec.appendChild(head);

        var grid = document.createElement('div');
        grid.className = 'curriculum-grid';

        for (var i = 0; i < stepsInGroup.length; i++) {
          (function (step) {
            var cleared = Boolean(prog.tutorialCleared[step.id]);
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tutorial-step-btn' + (grp.isMs ? ' is-ms' : '') + (cleared ? ' is-cleared' : '');
            btn.setAttribute('data-step-id', step.id);
            btn.innerHTML =
              '<div class="step-btn-top">' +
                '<span class="step-num-tag">Step ' + step.stepNumber + '</span>' +
                (step.skillTag ? '<span class="step-skill-tag">' + escapeHtml(step.skillTag) + '</span>' : '') +
                (cleared ? '<span class="clear-badge">✓ クリア</span>' : '') +
              '</div>' +
              '<span class="step-btn-title">' + escapeHtml(step.shortTitle) + '</span>' +
              '<span class="step-btn-sub">' + escapeHtml(step.subtitle) + '</span>';
            btn.addEventListener('click', function () {
              startTutorialStep(step.id);
            });
            grid.appendChild(btn);
          })(stepsInGroup[i]);
        }

        sec.appendChild(grid);
        els.homeTutorialSteps.appendChild(sec);
      }
    }

    /**
     * 基本役チャレンジ選択モーダルを描画・表示する
     */
    function openChallengeModal() {
      var prog = Scenarios.loadProgress();
      els.challengePickerGrid.innerHTML = '';

      for (var i = 0; i < Scenarios.YAKU_CHALLENGES.length; i++) {
        (function (ch) {
          var cleared = Boolean(prog.challengeCleared[ch.id]);
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'challenge-card' + (cleared ? ' is-cleared' : '');
          btn.innerHTML =
            '<div class="challenge-card-head">' +
              '<span class="challenge-card-name">' + escapeHtml(ch.name) + '</span>' +
              (cleared ? '<span class="clear-badge">✓ クリア</span>' : '') +
            '</div>' +
            '<div class="challenge-card-meta">' +
              '<span>' + escapeHtml(ch.hanLabel) + '</span>' +
              '<span>難易度 ' + escapeHtml(ch.difficulty) + '</span>' +
            '</div>' +
            '<p class="challenge-card-desc">' + escapeHtml(ch.summary) + '</p>';
          btn.addEventListener('click', function () {
            closeChallengeModal();
            startYakuChallenge(ch.id);
          });
          els.challengePickerGrid.appendChild(btn);
        })(Scenarios.YAKU_CHALLENGES[i]);
      }

      els.challengeModal.classList.remove('hidden');
    }

    function closeChallengeModal() {
      els.challengeModal.classList.add('hidden');
    }

    // ===== 画面遷移・モード起動 =====
    function showHomeScreen() {
      controller.stop();
      cancelPendingReveal();
      closeBriefingModal();
      if (step3InsightTimer) { clearTimeout(step3InsightTimer); step3InsightTimer = null; }
      closeStep3InsightModal();
      hideHoverTenpaiPopup();
      clearSameTileHighlight();
      currentActivity = 'home';
      currentTutorial = null;
      currentChallenge = null;
      currentTutorialGuidance = null;
      activeHint = null;

      els.resultModal.classList.add('hidden');
      els.challengeModal.classList.add('hidden');
      els.gameScreen.classList.add('hidden');
      els.homeScreen.classList.remove('hidden');
      renderHomeScreen();
    }

    function enterGameScreen(subtitle, showModeSwitch) {
      els.homeScreen.classList.add('hidden');
      els.gameScreen.classList.remove('hidden');
      els.resultModal.classList.add('hidden');
      closeStep3InsightModal();
      els.gameModeSubtitle.textContent = subtitle;
      els.freeModeSwitch.classList.toggle('hidden', !showModeSwitch);
    }

    function startFreeBattle(mode) {
      cancelPendingReveal();
      currentActivity = 'free';
      currentTutorial = null;
      currentChallenge = null;
      currentTutorialGuidance = null;
      activeHint = null;
      enterGameScreen('アシスト付きCPU対戦（4人麻雀）', true);
      controller.startNewMatch(mode || 'one_hand');
    }

    function launchTutorialScenario(step) {
      if (!step) return;
      closeBriefingModal();
      cancelPendingReveal();
      if (step3InsightTimer) { clearTimeout(step3InsightTimer); step3InsightTimer = null; }
      closeStep3InsightModal();
      currentActivity = 'tutorial';
      currentTutorial = step;
      currentChallenge = null;
      tutorialFeedbackMessage = null;
      discardPopupDismissed = false;
      activeHint = null;
      step3Act = 1;
      step3CheckpointSaved = false;
      step3InsightShown = false;
      setSetsGuideEnabled(Boolean(step.enableSetGuide));
      enterGameScreen('ステップ学習チュートリアル：' + step.title, false);
      controller.startScenario(Object.assign({}, step, { kind: 'tutorial' }));
    }

    function startTutorialStep(stepId, opts) {
      var step = Scenarios.getTutorialById(stepId);
      if (!step) return;
      var skipBriefing = Boolean(opts && opts.skipBriefing);
      if (!skipBriefing && step.briefing) {
        controller.stop();
        cancelPendingReveal();
        closeStep3InsightModal();
        openBriefingModal(step);
        return;
      }
      launchTutorialScenario(step);
    }

    function startYakuChallenge(challengeId) {
      var ch = Scenarios.getChallengeById(challengeId);
      if (!ch) return;
      cancelPendingReveal();
      currentActivity = 'challenge';
      currentTutorial = null;
      currentChallenge = ch;
      currentTutorialGuidance = null;
      activeHint = null;
      enterGameScreen('基本役チャレンジ：' + ch.name, false);
      controller.startScenario(Object.assign({}, ch, { kind: 'challenge' }));
    }

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // ===== イベントバインド =====
    // ホーム画面イベント
    els.btnOpenChallenges.addEventListener('click', openChallengeModal);
    els.btnHomeOneHand.addEventListener('click', function () {
      startFreeBattle('one_hand');
    });
    els.btnHomeTonpu.addEventListener('click', function () {
      startFreeBattle('tonpu');
    });
    if (els.btnHomeHanchan) {
      els.btnHomeHanchan.addEventListener('click', function () {
        startFreeBattle('hanchan');
      });
    }
    if (els.btnHomeDictionary) {
      els.btnHomeDictionary.addEventListener('click', function () {
        openDictionaryModal('tiles');
      });
    }
    els.btnHomeYakuGuide.addEventListener('click', openYakuModal);

    // プレイ画面→ホームへ戻る
    els.btnHome.addEventListener('click', showHomeScreen);
    els.btnResultHome.addEventListener('click', showHomeScreen);

    // チャレンジ選択モーダル
    els.btnChangeChallenge.addEventListener('click', openChallengeModal);
    els.btnCloseChallenge.addEventListener('click', closeChallengeModal);
    els.btnCloseChallengeTop.addEventListener('click', closeChallengeModal);
    els.challengeModal.addEventListener('click', function (e) {
      if (e.target === els.challengeModal) closeChallengeModal();
    });

    els.modeOneHand.addEventListener('click', function () {
      startFreeBattle('one_hand');
    });
    els.modeTonpu.addEventListener('click', function () {
      startFreeBattle('tonpu');
    });
    if (els.modeHanchan) {
      els.modeHanchan.addEventListener('click', function () {
        startFreeBattle('hanchan');
      });
    }
    els.btnRestart.addEventListener('click', function () {
      cancelPendingReveal();
      if (currentActivity === 'tutorial' && currentTutorial) {
        startTutorialStep(currentTutorial.id, { skipBriefing: true });
      } else if (currentActivity === 'challenge' && currentChallenge) {
        startYakuChallenge(currentChallenge.id);
      } else {
        controller.startNewMatch(controller.getSnapshot().mode);
      }
    });

    // 1枚図解ブリーフィングモーダル
    if (els.btnBriefingStart) {
      els.btnBriefingStart.addEventListener('click', function () {
        if (pendingBriefingStep) {
          var stepToRun = pendingBriefingStep;
          launchTutorialScenario(stepToRun);
        }
      });
    }
    if (els.btnBriefingHome) {
      els.btnBriefingHome.addEventListener('click', function () {
        closeBriefingModal();
        showHomeScreen();
      });
    }

    // 演出待ち中のクリックでリザルトへ即スキップ
    if (els.revealSkipHint) {
      els.revealSkipHint.addEventListener('click', function (e) {
        e.stopPropagation();
        finishPendingRevealNow();
      });
    }
    if (els.mahjongTable) {
      els.mahjongTable.addEventListener('click', function () {
        if (revealTimer && (Date.now() - revealStartedAt >= 200)) {
          finishPendingRevealNow();
        }
      });
    }

    // 音ON/OFFトグル（ホーム・対局画面の両方で同期）
    var onToggleSound = function () {
      Sound.toggle();
      syncSoundButtons();
      if (Sound.isEnabled()) {
        Sound.playCorrect();
      }
    };
    if (els.btnSoundHome) els.btnSoundHome.addEventListener('click', onToggleSound);
    if (els.btnSoundToggle) els.btnSoundToggle.addEventListener('click', onToggleSound);

    els.btnTsumo.addEventListener('click', function (e) {
      e.stopPropagation();
      handleHumanActionClick('tsumo', function () {
        controller.humanTsumo();
      });
    });
    els.btnRon.addEventListener('click', function (e) {
      e.stopPropagation();
      handleHumanActionClick('ron', function () {
        controller.humanRon();
      });
    });
    els.btnRiichi.addEventListener('click', function () {
      handleHumanActionClick('riichi', function () {
        controller.humanToggleRiichi();
      });
    });
    els.btnPon.addEventListener('click', function () {
      handleHumanActionClick('pon', function () {
        controller.humanPon();
      });
    });
    els.btnChi.addEventListener('click', function () {
      handleHumanActionClick('chi', function () {
        controller.humanChi();
      });
    });
    if (els.btnKan) {
      els.btnKan.addEventListener('click', function () {
        handleHumanActionClick('kan', function () {
          controller.humanKan();
        });
      });
    }
    if (els.btnKyuushu) {
      els.btnKyuushu.addEventListener('click', function () {
        controller.humanKyuushu();
      });
    }
    if (els.toggleNoCall) {
      els.toggleNoCall.addEventListener('change', function () {
        controller.setHumanNoCall(Boolean(els.toggleNoCall.checked));
        if (els.noCallToggleWrap) {
          els.noCallToggleWrap.classList.toggle('is-active', Boolean(els.toggleNoCall.checked));
        }
      });
    }
    if (els.toggleAutoWin) {
      els.toggleAutoWin.addEventListener('change', function () {
        controller.setHumanAutoWin(Boolean(els.toggleAutoWin.checked));
        if (els.autoWinToggleWrap) {
          els.autoWinToggleWrap.classList.toggle('is-active', Boolean(els.toggleAutoWin.checked));
        }
      });
    }
    if (els.toggleAutoTsumogiri) {
      els.toggleAutoTsumogiri.addEventListener('change', function () {
        controller.setHumanAutoTsumogiri(Boolean(els.toggleAutoTsumogiri.checked));
        if (els.autoTsumogiriToggleWrap) {
          els.autoTsumogiriToggleWrap.classList.toggle('is-active', Boolean(els.toggleAutoTsumogiri.checked));
        }
      });
    }
    if (els.toggleAssistSets) {
      els.toggleAssistSets.addEventListener('change', function () {
        setSetsGuideEnabled(Boolean(els.toggleAssistSets.checked));
      });
    }
    if (els.btnInsightRewind) {
      els.btnInsightRewind.addEventListener('click', function () {
        closeStep3InsightModal();
        step3Act = 2;
        tutorialFeedbackMessage = null;
        Sound.playCorrect();
        controller.restoreCheckpoint();
      });
    }

    // タッチ／マウス入力の自動判別（ハイブリッド端末でもシームレスに切替）
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        touchPointerDetected = true;
      } else if (e.pointerType === 'mouse') {
        touchPointerDetected = false;
      }
    }, { passive: true });
    document.addEventListener('touchstart', function () {
      touchPointerDetected = true;
    }, { passive: true });

    // スマホ縦画面推奨オーバーレイの「このまま縦で続ける」ボタン
    if (els.btnDismissPortrait && els.portraitRotateOverlay) {
      els.btnDismissPortrait.addEventListener('click', function () {
        els.portraitRotateOverlay.classList.add('is-dismissed');
      });
    }

    // 盤面全体の「同種牌ハイライト」（PCホバー用）＆タッチ選択の手牌外タップ解除
    if (els.gameScreen) {
      els.gameScreen.addEventListener('mouseover', function (e) {
        if (isTouchInteractionMode()) return;
        var target = e.target && e.target.closest ? e.target.closest('[data-type-id]') : null;
        if (target && els.gameScreen.contains(target)) {
          applySameTileHighlight(target.getAttribute('data-type-id'));
        } else {
          clearSameTileHighlight();
        }
      });
      els.gameScreen.addEventListener('mouseleave', function () {
        if (!isTouchInteractionMode()) clearSameTileHighlight();
      });
      els.gameScreen.addEventListener('click', function (e) {
        if (selectedTouchTileId === null) return;
        var target = e.target;
        if (target && target.closest && target.closest('#hand-0, #drawn-0')) return;
        clearTouchTileSelection();
      });
    }
    els.btnPass.addEventListener('click', function () {
      handleHumanActionClick('pass', function () {
        var snap = controller.getSnapshot();
        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (snap.humanActions.riichiSelecting) {
            controller.humanToggleRiichi();
          } else {
            discardPopupDismissed = true;
            renderState(snap);
          }
          return;
        }
        controller.humanPass();
      });
    });

    els.btnNextRound.addEventListener('click', function () {
      cancelPendingReveal();
      if (currentActivity === 'tutorial' && currentTutorial) {
        var snap = controller.getSnapshot();
        var cleared = isTutorialStepCleared(currentTutorial, snap.roundResult);
        if (cleared && currentTutorial.isGraduationExam) {
          startFreeBattle('tonpu');
          return;
        }
        var nextIdx = currentTutorial.stepNumber; // 0-based index of next step
        if (cleared && Scenarios.TUTORIAL_STEPS[nextIdx]) {
          startTutorialStep(Scenarios.TUTORIAL_STEPS[nextIdx].id);
        } else if (cleared) {
          showHomeScreen();
        } else {
          startTutorialStep(currentTutorial.id, { skipBriefing: true });
        }
      } else if (currentActivity === 'challenge' && currentChallenge) {
        startYakuChallenge(currentChallenge.id);
      } else {
        controller.proceedNext();
      }
    });
    els.btnSwitchMode.addEventListener('click', function () {
      cancelPendingReveal();
      if (currentActivity === 'tutorial' && currentTutorial) {
        var snap2 = controller.getSnapshot();
        if (isTutorialStepCleared(currentTutorial, snap2.roundResult) && currentTutorial.isGraduationExam) {
          startFreeBattle('hanchan');
          return;
        }
        startTutorialStep(currentTutorial.id, { skipBriefing: true });
      } else if (currentActivity === 'challenge' && currentChallenge) {
        openChallengeModal();
      } else {
        var cur = controller.getSnapshot().mode;
        controller.setMode(cur === 'one_hand' ? 'tonpu' : (cur === 'tonpu' ? 'hanchan' : 'one_hand'));
      }
    });

    // アシストON/OFFトグル
    els.toggleAssistLabels.addEventListener('change', function () {
      assistSettings.labels = Boolean(els.toggleAssistLabels.checked);
      document.body.classList.toggle('assist-labels-on', assistSettings.labels);
    });
    els.toggleAssistGuide.addEventListener('change', function () {
      assistSettings.guide = Boolean(els.toggleAssistGuide.checked);
      if (lastSnapshot) renderState(lastSnapshot);
    });
    els.toggleAssistAlerts.addEventListener('change', function () {
      assistSettings.alerts = Boolean(els.toggleAssistAlerts.checked);
      if (lastSnapshot) renderState(lastSnapshot);
    });

    // おすすめ打牌ヒントボタン
    els.btnHint.addEventListener('click', function () {
      if (!lastSnapshot || lastSnapshot.phase !== 'WAIT_HUMAN_DISCARD') return;
      activeHint = computeDiscardHint(lastSnapshot);
      renderState(lastSnapshot);
    });

    // 基本10役 図鑑＆ビジュアル麻雀辞書モーダル開閉・切替・検索
    els.btnYakuGuide.addEventListener('click', openYakuModal);
    els.btnCloseYaku.addEventListener('click', closeYakuModal);
    els.btnCloseYakuTop.addEventListener('click', closeYakuModal);
    els.yakuModal.addEventListener('click', function (e) {
      if (e.target === els.yakuModal) closeYakuModal();
    });
    if (els.btnSwitchToDict) {
      els.btnSwitchToDict.addEventListener('click', function () {
        closeYakuModal();
        openDictionaryModal();
      });
    }

    if (els.btnOpenDictionary) {
      els.btnOpenDictionary.addEventListener('click', function () {
        openDictionaryModal();
      });
    }
    if (els.btnCloseDict) {
      els.btnCloseDict.addEventListener('click', closeDictionaryModal);
    }
    if (els.btnCloseDictTop) {
      els.btnCloseDictTop.addEventListener('click', closeDictionaryModal);
    }
    if (els.dictionaryModal) {
      els.dictionaryModal.addEventListener('click', function (e) {
        if (e.target === els.dictionaryModal) closeDictionaryModal();
      });
    }
    if (els.btnSwitchToYaku) {
      els.btnSwitchToYaku.addEventListener('click', function () {
        closeDictionaryModal();
        openYakuModal();
      });
    }
    if (els.dictSearchInput) {
      els.dictSearchInput.addEventListener('input', function () {
        renderDictionary();
      });
    }
    if (els.btnDictSearchClear) {
      els.btnDictSearchClear.addEventListener('click', function () {
        if (els.dictSearchInput) {
          els.dictSearchInput.value = '';
          els.dictSearchInput.focus();
        }
        renderDictionary();
      });
    }
    var dictTabButtons = document.querySelectorAll('.dict-tab-btn');
    for (var dt = 0; dt < dictTabButtons.length; dt++) {
      dictTabButtons[dt].addEventListener('click', function () {
        dictActiveTab = this.getAttribute('data-tab') || 'tiles';
        if (els.dictSearchInput) els.dictSearchInput.value = '';
        renderDictionary();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!els.yakuModal.classList.contains('hidden')) closeYakuModal();
        if (els.dictionaryModal && !els.dictionaryModal.classList.contains('hidden')) closeDictionaryModal();
        if (!els.challengeModal.classList.contains('hidden')) closeChallengeModal();
      }
    });

    var yakuFilterButtons = document.querySelectorAll('.yaku-filter-btn');
    for (var f = 0; f < yakuFilterButtons.length; f++) {
      yakuFilterButtons[f].addEventListener('click', function () {
        renderYakuEncyclopedia(this.getAttribute('data-filter'));
      });
    }

    // 起動時はホーム画面を表示
    showHomeScreen();
  }

  Mahjong.UI = Object.freeze({
    YAKU_CATALOG: YAKU_CATALOG,
    FULL_STANDARD_YAKU: FULL_STANDARD_YAKU,
    YAKUMAN_CATALOG: YAKUMAN_CATALOG,
    getShortAssistLabel: getShortAssistLabel,
    getTileSvg: getTileSvg,
    createTileElement: createTileElement,
    initApp: initApp
  });

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initApp);
    } else {
      initApp();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
