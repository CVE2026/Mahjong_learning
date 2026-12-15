/**
 * js/engine.js
 * 雀魂（四人麻雀）準拠・完全立直麻雀コア判定エンジン（UI非依存・純粋関数群）
 *
 * 依存: js/tiles.js (window.Mahjong.Tiles)
 * 名前空間: window.Mahjong.Engine
 * ES Modules 不使用（file:// プロトコルでそのまま動作）
 *
 * 対応範囲:
 * - アガリ形判定: 通常形（4面子1雀頭）・七対子・国士無双（十三面待ち対応）
 * - シャンテン数・待ち牌: 通常形 / 七対子 / 国士無双の最小値および全待ち牌
 * - 副露: チー・ポン・大明槓・加槓・暗槓（門前維持）＋リーチ後暗槓の厳密判定
 * - 全標準役（1飜〜6飜）＋ 全12役満（ダブル役満・複合役満対応）
 * - 表ドラ・槓ドラ・赤ドラ・裏ドラ（リーチ和了時）
 * - 正確な符計算（平和ツモ20符・七対子25符固定・喰い平和形30符・連風牌雀頭4符等）
 * - 雀魂準拠点数計算（非切り上げ満貫: 30符4飜7700/11600・60符3飜7700/11600）
 */
(function (root) {
  'use strict';

  var Mahjong = (root.Mahjong = root.Mahjong || {});
  var Tiles = Mahjong.Tiles;

  if (!Tiles) {
    throw new Error('Mahjong.Tiles must be loaded before js/engine.js');
  }

  var C = Tiles.CONSTANTS;

  var YAOCHU_IDS = Object.freeze([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]);
  var GREEN_SET = Object.freeze({ 19: true, 20: true, 21: true, 23: true, 25: true, 32: true }); // 2s,3s,4s,6s,8s,發
  var WIND_NAMES = Object.freeze({ 27: '東', 28: '南', 29: '西', 30: '北' });

  function ceil100(val) {
    return Math.ceil(val / 100) * 100;
  }

  /**
   * 鳴き面子・暗槓（副露）を正規化・検証する（チー・ポン・暗槓・大明槓・加槓）
   */
  function normalizeMelds(melds) {
    if (!melds || melds.length === 0) {
      return [];
    }
    var result = [];
    for (var i = 0; i < melds.length; i++) {
      var m = melds[i];
      if (!m || !Array.isArray(m.tiles) || (m.tiles.length !== 3 && m.tiles.length !== 4)) {
        throw new Error('Each meld must have 3 tiles (chi/pon) or 4 tiles (kan)');
      }
      var ids = m.tiles.map(Tiles.toTypeId).sort(function (a, b) {
        return a - b;
      });
      var rawType = m.type || m.kind;

      if (ids.length === 4) {
        if (ids[0] !== ids[1] || ids[1] !== ids[2] || ids[2] !== ids[3]) {
          throw new Error('Invalid kan meld tiles: ' + ids.join(','));
        }
        var isAnkan = rawType === 'ankan' || (rawType !== 'daiminkan' && rawType !== 'kakan' && m.open === false);
        var kanType = rawType === 'ankan'
          ? 'ankan'
          : (rawType === 'kakan' ? 'kakan' : (isAnkan ? 'ankan' : 'daiminkan'));

        result.push({
          type: kanType,
          kind: 'koutsu',
          isKan: true,
          kanType: kanType,
          base: ids[0],
          tiles: ids,
          rawTiles: m.tiles.slice(),
          isOpen: !isAnkan
        });
        continue;
      }

      var kind;
      if (rawType === 'pon' || rawType === 'koutsu') {
        if (ids[0] !== ids[1] || ids[1] !== ids[2]) {
          throw new Error('Invalid pon meld tiles: ' + ids.join(','));
        }
        kind = 'koutsu';
      } else if (rawType === 'chi' || rawType === 'shuntsu') {
        if (
          ids[0] >= 27 ||
          Math.floor(ids[0] / 9) !== Math.floor(ids[2] / 9) ||
          ids[1] !== ids[0] + 1 ||
          ids[2] !== ids[0] + 2
        ) {
          throw new Error('Invalid chi meld tiles: ' + ids.join(','));
        }
        kind = 'shuntsu';
      } else {
        if (ids[0] === ids[1] && ids[1] === ids[2]) {
          kind = 'koutsu';
        } else if (
          ids[0] < 27 &&
          Math.floor(ids[0] / 9) === Math.floor(ids[2] / 9) &&
          ids[1] === ids[0] + 1 &&
          ids[2] === ids[0] + 2
        ) {
          kind = 'shuntsu';
        } else {
          throw new Error('Cannot determine meld type for tiles: ' + ids.join(','));
        }
      }

      result.push({
        type: kind === 'koutsu' ? 'pon' : 'chi',
        kind: kind,
        isKan: false,
        kanType: null,
        base: ids[0],
        tiles: ids,
        rawTiles: m.tiles.slice(),
        isOpen: m.open !== false
      });
    }
    return result;
  }

  function hasValidTileLimits(counts) {
    for (var i = 0; i < 34; i++) {
      if (counts[i] < 0 || counts[i] > 4) {
        return false;
      }
    }
    return true;
  }

  function combineCounts(concealedCounts, normMelds) {
    var total = concealedCounts.slice();
    for (var i = 0; i < normMelds.length; i++) {
      var tids = normMelds[i].tiles;
      for (var j = 0; j < tids.length; j++) {
        total[tids[j]]++;
      }
    }
    return total;
  }

  // =========================================================================
  // アガリ形分解（通常形・七対子・国士無双）
  // =========================================================================

  function findChiitoitsuDecomposition(concealedCounts, normMelds) {
    if (normMelds.length !== 0) {
      return null;
    }
    var pairs = [];
    for (var i = 0; i < 34; i++) {
      if (concealedCounts[i] === 2) {
        pairs.push(i);
      } else if (concealedCounts[i] !== 0) {
        return null;
      }
    }
    if (pairs.length !== 7) {
      return null;
    }
    return {
      form: 'chiitoitsu',
      pairs: pairs,
      pair: null,
      concealedMelds: [],
      openMelds: [],
      allMelds: []
    };
  }

  function findKokushiDecomposition(concealedCounts, normMelds) {
    if (normMelds.length !== 0) {
      return null;
    }
    var pairId = -1;
    var yaochuMap = Object.create(null);
    for (var y = 0; y < YAOCHU_IDS.length; y++) {
      var id = YAOCHU_IDS[y];
      yaochuMap[id] = true;
      if (concealedCounts[id] === 1) {
        continue;
      } else if (concealedCounts[id] === 2 && pairId === -1) {
        pairId = id;
      } else {
        return null;
      }
    }
    if (pairId === -1) {
      return null;
    }
    for (var i = 0; i < 34; i++) {
      if (!yaochuMap[i] && concealedCounts[i] !== 0) {
        return null;
      }
    }
    return {
      form: 'kokushi',
      pair: pairId,
      concealedMelds: [],
      openMelds: [],
      allMelds: []
    };
  }

  function findStandardDecompositions(concealedCounts, normMelds) {
    var neededMelds = 4 - normMelds.length;
    if (neededMelds < 0) {
      return [];
    }

    var results = [];
    var seenKeys = Object.create(null);

    function extractMelds(counts, currentMelds) {
      if (currentMelds.length === neededMelds) {
        for (var k = 0; k < 34; k++) {
          if (counts[k] !== 0) return;
        }
        var sorted = currentMelds.slice().sort(function (a, b) {
          if (a.kind !== b.kind) return a.kind < b.kind ? -1 : 1;
          return a.base - b.base;
        });
        var key = pairId + '|' + sorted.map(function (m) {
          return (m.kind === 'koutsu' ? 'K' : 'S') + m.base;
        }).join(',');

        if (!seenKeys[key]) {
          seenKeys[key] = true;
          results.push({
            form: 'standard',
            pair: pairId,
            concealedMelds: sorted,
            openMelds: normMelds.slice(),
            allMelds: sorted.concat(normMelds)
          });
        }
        return;
      }

      var first = -1;
      for (var i = 0; i < 34; i++) {
        if (counts[i] > 0) {
          first = i;
          break;
        }
      }
      if (first === -1) return;

      if (counts[first] >= 3) {
        counts[first] -= 3;
        currentMelds.push({
          kind: 'koutsu',
          isKan: false,
          kanType: null,
          base: first,
          tiles: [first, first, first],
          isOpen: false
        });
        extractMelds(counts, currentMelds);
        currentMelds.pop();
        counts[first] += 3;
      }

      if (first < 27 && first % 9 <= 6 && counts[first + 1] >= 1 && counts[first + 2] >= 1) {
        counts[first]--;
        counts[first + 1]--;
        counts[first + 2]--;
        currentMelds.push({
          kind: 'shuntsu',
          isKan: false,
          kanType: null,
          base: first,
          tiles: [first, first + 1, first + 2],
          isOpen: false
        });
        extractMelds(counts, currentMelds);
        currentMelds.pop();
        counts[first]++;
        counts[first + 1]++;
        counts[first + 2]++;
      }
    }

    var workingCounts = concealedCounts.slice();
    var pairId;
    for (pairId = 0; pairId < 34; pairId++) {
      if (workingCounts[pairId] >= 2) {
        workingCounts[pairId] -= 2;
        extractMelds(workingCounts, []);
        workingCounts[pairId] += 2;
      }
    }

    return results;
  }

  function findAgariDecompositions(hand, melds) {
    var normMelds = normalizeMelds(melds);
    if (normMelds.length > 4) return [];
    var expectedConcealed = 14 - normMelds.length * 3;
    if (!Array.isArray(hand) || hand.length !== expectedConcealed) return [];

    var concealedCounts = Tiles.toCounts(hand);
    var totalCounts = combineCounts(concealedCounts, normMelds);
    if (!hasValidTileLimits(totalCounts)) return [];

    var decompositions = findStandardDecompositions(concealedCounts, normMelds);
    var chiitoi = findChiitoitsuDecomposition(concealedCounts, normMelds);
    if (chiitoi) decompositions.push(chiitoi);
    var kokushi = findKokushiDecomposition(concealedCounts, normMelds);
    if (kokushi) decompositions.push(kokushi);
    return decompositions;
  }

  function isAgari(hand, melds) {
    return findAgariDecompositions(hand, melds).length > 0;
  }

  // =========================================================================
  // シャンテン数計算（通常形・七対子・国士無双）
  // =========================================================================

  function calcNumberSuitBestTaatsu(c) {
    var best = [-1, -1, -1, -1, -1];

    function searchTaatsu(idx, m, t) {
      while (idx < 9 && c[idx] === 0) idx++;
      if (idx === 9) {
        if (t > best[m]) best[m] = t;
        return;
      }
      if (c[idx] >= 2) {
        c[idx] -= 2;
        searchTaatsu(idx, m, t + 1);
        c[idx] += 2;
      }
      if (idx <= 7 && c[idx + 1] >= 1) {
        c[idx]--; c[idx + 1]--;
        searchTaatsu(idx, m, t + 1);
        c[idx]++; c[idx + 1]++;
      }
      if (idx <= 6 && c[idx + 2] >= 1) {
        c[idx]--; c[idx + 2]--;
        searchTaatsu(idx, m, t + 1);
        c[idx]++; c[idx + 2]++;
      }
      var saved = c[idx];
      c[idx] = 0;
      searchTaatsu(idx + 1, m, t);
      c[idx] = saved;
    }

    function searchMelds(idx, m) {
      while (idx < 9 && c[idx] === 0) idx++;
      if (idx === 9) {
        searchTaatsu(0, m, 0);
        return;
      }
      if (c[idx] >= 3) {
        c[idx] -= 3;
        searchMelds(idx, m + 1);
        c[idx] += 3;
      }
      if (idx <= 6 && c[idx + 1] >= 1 && c[idx + 2] >= 1) {
        c[idx]--; c[idx + 1]--; c[idx + 2]--;
        searchMelds(idx, m + 1);
        c[idx]++; c[idx + 1]++; c[idx + 2]++;
      }
      searchMelds(idx + 1, m);
    }

    searchMelds(0, 0);
    return best;
  }

  function calcHonorMeldsAndTaatsu(c) {
    var melds = 0;
    var taatsu = 0;
    for (var i = 0; i < 7; i++) {
      if (c[i] >= 3) melds++;
      else if (c[i] === 2) taatsu++;
    }
    return { melds: melds, taatsu: taatsu };
  }

  function combineSuitShanten(bestM, bestP, bestS, honorInfo, openMeldsCount, hasPair) {
    var minShanten = 8;
    var baseM = openMeldsCount + honorInfo.melds;
    var baseT = honorInfo.taatsu;

    for (var mm = 0; mm <= 4; mm++) {
      var tm = bestM[mm];
      if (tm < 0) continue;
      for (var mp = 0; mp <= 4 - mm; mp++) {
        var tp = bestP[mp];
        if (tp < 0) continue;
        for (var ms = 0; ms <= 4 - mm - mp; ms++) {
          var ts = bestS[ms];
          if (ts < 0) continue;

          var totalM = baseM + mm + mp + ms;
          if (totalM > 4) continue;
          var totalT = baseT + tm + tp + ts;
          var cappedT = Math.min(4 - totalM, totalT);
          var shanten = 8 - 2 * totalM - cappedT - hasPair;
          if (shanten < minShanten) minShanten = shanten;
        }
      }
    }
    return minShanten;
  }

  function calculateStandardShanten(concealedCounts, openMeldsCount) {
    var suitM = concealedCounts.slice(0, 9);
    var suitP = concealedCounts.slice(9, 18);
    var suitS = concealedCounts.slice(18, 27);
    var suitZ = concealedCounts.slice(27, 34);

    var baseBestM = calcNumberSuitBestTaatsu(suitM);
    var baseBestP = calcNumberSuitBestTaatsu(suitP);
    var baseBestS = calcNumberSuitBestTaatsu(suitS);
    var baseHonor = calcHonorMeldsAndTaatsu(suitZ);

    var minShanten = combineSuitShanten(baseBestM, baseBestP, baseBestS, baseHonor, openMeldsCount, 0);

    for (var p = 0; p < 34; p++) {
      if (concealedCounts[p] < 2) continue;
      var curM = baseBestM;
      var curP = baseBestP;
      var curS = baseBestS;
      var curZ = baseHonor;

      if (p < 9) {
        suitM[p] -= 2; curM = calcNumberSuitBestTaatsu(suitM); suitM[p] += 2;
      } else if (p < 18) {
        suitP[p - 9] -= 2; curP = calcNumberSuitBestTaatsu(suitP); suitP[p - 9] += 2;
      } else if (p < 27) {
        suitS[p - 18] -= 2; curS = calcNumberSuitBestTaatsu(suitS); suitS[p - 18] += 2;
      } else {
        suitZ[p - 27] -= 2; curZ = calcHonorMeldsAndTaatsu(suitZ); suitZ[p - 27] += 2;
      }

      var shanten = combineSuitShanten(curM, curP, curS, curZ, openMeldsCount, 1);
      if (shanten < minShanten) minShanten = shanten;
    }

    return minShanten;
  }

  function calculateChiitoitsuShanten(concealedCounts, openMeldsCount) {
    if (openMeldsCount > 0) return Infinity;
    var pairs = 0;
    var kinds = 0;
    for (var i = 0; i < 34; i++) {
      if (concealedCounts[i] >= 1) kinds++;
      if (concealedCounts[i] >= 2) pairs++;
    }
    return 6 - pairs + Math.max(0, 7 - kinds);
  }

  function calculateKokushiShanten(concealedCounts, openMeldsCount) {
    if (openMeldsCount > 0) return Infinity;
    var kinds = 0;
    var hasPair = 0;
    for (var i = 0; i < YAOCHU_IDS.length; i++) {
      var id = YAOCHU_IDS[i];
      if (concealedCounts[id] >= 1) kinds++;
      if (concealedCounts[id] >= 2) hasPair = 1;
    }
    return 13 - kinds - hasPair;
  }

  function calculateShantenDetail(hand, melds) {
    var normMelds = normalizeMelds(melds);
    var concealedCounts = Tiles.toCounts(hand);
    var standardShanten = calculateStandardShanten(concealedCounts, normMelds.length);
    var chiitoiShanten = calculateChiitoitsuShanten(concealedCounts, normMelds.length);
    var kokushiShanten = calculateKokushiShanten(concealedCounts, normMelds.length);
    return {
      shanten: Math.min(standardShanten, chiitoiShanten, kokushiShanten),
      standardShanten: standardShanten,
      chiitoiShanten: chiitoiShanten,
      kokushiShanten: kokushiShanten
    };
  }

  function calculateShanten(hand, melds) {
    return calculateShantenDetail(hand, melds).shanten;
  }

  function getWaitingTiles(hand, melds) {
    var normMelds = normalizeMelds(melds);
    var expectedConcealed = 13 - normMelds.length * 3;
    if (!Array.isArray(hand) || hand.length !== expectedConcealed) return [];

    var concealedCounts = Tiles.toCounts(hand);
    var totalCounts = combineCounts(concealedCounts, normMelds);
    if (!hasValidTileLimits(totalCounts)) return [];

    var waits = [];
    for (var tid = 0; tid < 34; tid++) {
      if (totalCounts[tid] >= 4) continue;
      concealedCounts[tid]++;
      var isWin =
        findStandardDecompositions(concealedCounts, normMelds).length > 0 ||
        findChiitoitsuDecomposition(concealedCounts, normMelds) !== null ||
        findKokushiDecomposition(concealedCounts, normMelds) !== null;
      concealedCounts[tid]--;

      if (isWin) waits.push(Tiles.TILE_TYPES[tid].code);
    }
    return waits;
  }

  // =========================================================================
  // 待ち解釈列挙（符計算・三暗刻・四暗刻・平和の正確な評価用）
  // =========================================================================

  /**
   * 通常形の面子分解に対して、アガリ牌がどの門前グループを完成させたかの全パターンを返す
   * @returns {Array<{ waitType: string, targetMeldIndex: number }>}
   *   targetMeldIndex === -1 は雀頭（単騎待ち）、0..n-1 は decomp.concealedMelds[idx]
   */
  function enumerateWaitAssignments(decomp, winTypeId) {
    var list = [];
    var seen = Object.create(null);

    if (decomp.pair === winTypeId) {
      list.push({ waitType: 'tanki', targetMeldIndex: -1 });
    }

    for (var i = 0; i < decomp.concealedMelds.length; i++) {
      var m = decomp.concealedMelds[i];
      var wt = null;
      if (m.kind === 'koutsu') {
        if (m.base === winTypeId) wt = 'shanpon';
      } else if (m.kind === 'shuntsu') {
        var b = m.base;
        var num = (b % 9) + 1;
        if (winTypeId === b + 1) wt = 'kanchan';
        else if (winTypeId === b) wt = num === 7 ? 'penchan' : 'ryanmen';
        else if (winTypeId === b + 2) wt = num === 1 ? 'penchan' : 'ryanmen';
      }
      if (wt) {
        var key = wt + '|' + m.kind + '|' + m.base;
        if (!seen[key]) {
          seen[key] = true;
          list.push({ waitType: wt, targetMeldIndex: i });
        }
      }
    }

    if (list.length === 0) {
      list.push({ waitType: null, targetMeldIndex: -1 });
    }
    return list;
  }

  function isYakuhaiTile(tid, roundWindId, seatWindId) {
    return (
      tid === C.DRAGON_HAKU ||
      tid === C.DRAGON_HATSU ||
      tid === C.DRAGON_CHUN ||
      tid === roundWindId ||
      tid === seatWindId
    );
  }

  function countDoraFromIndicators(totalCounts, indicators) {
    if (!Array.isArray(indicators) || indicators.length === 0) return 0;
    var count = 0;
    for (var i = 0; i < indicators.length; i++) {
      if (indicators[i] !== null && indicators[i] !== undefined) {
        count += totalCounts[Tiles.getDoraTypeId(indicators[i])];
      }
    }
    return count;
  }

  function countRedDora(fullConcealed, normMelds) {
    var count = 0;
    for (var i = 0; i < fullConcealed.length; i++) {
      if (Tiles.isRedTile(fullConcealed[i])) count++;
    }
    for (var m = 0; m < normMelds.length; m++) {
      var raw = normMelds[m].rawTiles || [];
      for (var k = 0; k < raw.length; k++) {
        if (Tiles.isRedTile(raw[k])) count++;
      }
    }
    return count;
  }

  // =========================================================================
  // 役満判定（12種・ダブル役満・複合対応）
  // =========================================================================

  function judgeYakuman(decomp, assignment, totalCounts, concealedCounts, ctx) {
    var yakuman = [];
    var isMenzen = ctx.isMenzen;

    // 1. 天和（親の配牌ツモ和了）
    if (ctx.isTenhou && ctx.isDealer && ctx.isTsumo && isMenzen) {
      yakuman.push({ id: 'tenhou', name: '天和', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
    }
    // 2. 地和（子の第1ツモ和了・鳴きなし）
    if (ctx.isChiihou && !ctx.isDealer && ctx.isTsumo && isMenzen) {
      yakuman.push({ id: 'chiihou', name: '地和', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
    }

    // 3. 国士無双 / 国士無双十三面待ち
    if (decomp.form === 'kokushi') {
      var isThirteenWait = concealedCounts[ctx.winTypeId] === 2;
      yakuman.push(isThirteenWait
        ? { id: 'kokushi_13', name: '国士無双十三面待ち', han: 26, yakumanValue: 2, isYakuman: true, isDora: false }
        : { id: 'kokushi', name: '国士無双', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
      return yakuman;
    }

    // 6. 字一色（すべて字牌・七対子でも成立）
    var allHonors = true;
    for (var h = 0; h < 27; h++) {
      if (totalCounts[h] > 0) { allHonors = false; break; }
    }
    if (allHonors) {
      yakuman.push({ id: 'tsuuiisou', name: '字一色', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
    }

    if (decomp.form !== 'standard') {
      return yakuman;
    }

    // 4. 四暗刻 / 四暗刻単騎
    if (isMenzen) {
      var concealedTripletCount = 0;
      for (var ci = 0; ci < decomp.concealedMelds.length; ci++) {
        var cm = decomp.concealedMelds[ci];
        if (cm.kind === 'koutsu') {
          // ロンで完成した刻子は明刻扱い
          if (!ctx.isTsumo && assignment.waitType === 'shanpon' && assignment.targetMeldIndex === ci) {
            continue;
          }
          concealedTripletCount++;
        }
      }
      for (var oi = 0; oi < decomp.openMelds.length; oi++) {
        if (decomp.openMelds[oi].type === 'ankan') concealedTripletCount++;
      }
      if (concealedTripletCount === 4) {
        if (assignment.waitType === 'tanki') {
          yakuman.push({ id: 'suuankou_tanki', name: '四暗刻単騎', han: 26, yakumanValue: 2, isYakuman: true, isDora: false });
        } else {
          yakuman.push({ id: 'suuankou', name: '四暗刻', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
        }
      }
    }

    // 三元牌・風牌の刻子/槓子カウント＆槓子総数カウント
    var dragonKoutsu = 0;
    var windKoutsu = 0;
    var kanCount = 0;
    for (var mi = 0; mi < decomp.allMelds.length; mi++) {
      var meld = decomp.allMelds[mi];
      if (meld.isKan) kanCount++;
      if (meld.kind === 'koutsu') {
        if (meld.base >= 31 && meld.base <= 33) dragonKoutsu++;
        if (meld.base >= 27 && meld.base <= 30) windKoutsu++;
      }
    }

    // 5. 大三元
    if (dragonKoutsu === 3) {
      yakuman.push({ id: 'daisangen', name: '大三元', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
    }

    // 7. 大四喜（ダブル役満） / 8. 小四喜
    if (windKoutsu === 4) {
      yakuman.push({ id: 'daisuushii', name: '大四喜', han: 26, yakumanValue: 2, isYakuman: true, isDora: false });
    } else if (windKoutsu === 3 && decomp.pair >= 27 && decomp.pair <= 30) {
      yakuman.push({ id: 'shousuushii', name: '小四喜', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
    }

    // 9. 緑一色（2s,3s,4s,6s,8s,發のみ）
    var allGreen = true;
    for (var g = 0; g < 34; g++) {
      if (totalCounts[g] > 0 && !GREEN_SET[g]) { allGreen = false; break; }
    }
    if (allGreen) {
      yakuman.push({ id: 'ryuuiisou', name: '緑一色', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
    }

    // 10. 清老頭（1・9の数牌のみ、字牌なし）
    var allTerminals = true;
    for (var t = 0; t < 34; t++) {
      if (totalCounts[t] > 0 && !Tiles.TILE_TYPES[t].isTerminal) { allTerminals = false; break; }
    }
    if (allTerminals) {
      yakuman.push({ id: 'chinroutou', name: '清老頭', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
    }

    // 11. 九蓮宝燈 / 純正九蓮宝燈（門前・副露0・1スート数牌・1112345678999+任意1枚）
    if (isMenzen && decomp.openMelds.length === 0) {
      var suitsUsed = [];
      for (var s = 0; s < 3; s++) {
        var hasS = false;
        for (var n = 0; n < 9; n++) {
          if (totalCounts[s * 9 + n] > 0) { hasS = true; break; }
        }
        if (hasS) suitsUsed.push(s);
      }
      var hasAnyHonor = false;
      for (var hz = 27; hz < 34; hz++) {
        if (totalCounts[hz] > 0) { hasAnyHonor = true; break; }
      }
      if (suitsUsed.length === 1 && !hasAnyHonor) {
        var base = suitsUsed[0] * 9;
        var req = [3, 1, 1, 1, 1, 1, 1, 1, 3];
        var isChuuren = true;
        for (var r = 0; r < 9; r++) {
          if (totalCounts[base + r] < req[r]) { isChuuren = false; break; }
        }
        if (isChuuren) {
          var isPure9 = true;
          for (var r2 = 0; r2 < 9; r2++) {
            var expectedAfterRemove = req[r2];
            var actualBeforeWin = totalCounts[base + r2] - (ctx.winTypeId === base + r2 ? 1 : 0);
            if (actualBeforeWin !== expectedAfterRemove) { isPure9 = false; break; }
          }
          yakuman.push(isPure9
            ? { id: 'chuuren_9', name: '純正九蓮宝燈', han: 26, yakumanValue: 2, isYakuman: true, isDora: false }
            : { id: 'chuuren', name: '九蓮宝燈', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
        }
      }
    }

    // 12. 四槓子
    if (kanCount === 4) {
      yakuman.push({ id: 'suukantsu', name: '四槓子', han: 13, yakumanValue: 1, isYakuman: true, isDora: false });
    }

    return yakuman;
  }

  // =========================================================================
  // 正確な符計算（雀魂準拠）
  // =========================================================================

  function calculateFu(decomp, assignment, ctx, isPinfu) {
    if (decomp.form === 'chiitoitsu') {
      return { fu: 25, rawFu: 25, detail: ['七対子固定 25符'] };
    }
    if (decomp.form === 'kokushi') {
      return { fu: 0, rawFu: 0, detail: ['国士無双'] };
    }
    // 平和ツモは例外で20符固定
    if (isPinfu && ctx.isTsumo) {
      return { fu: 20, rawFu: 20, detail: ['平和ツモ 20符固定'] };
    }

    var raw = 20;
    var detail = ['副底 20符'];

    // 和了方符
    if (ctx.isMenzen && !ctx.isTsumo) {
      raw += 10;
      detail.push('門前ロン +10符');
    } else if (ctx.isTsumo) {
      raw += 2;
      detail.push('ツモ +2符');
    }

    // 門前面子符
    for (var ci = 0; ci < decomp.concealedMelds.length; ci++) {
      var cm = decomp.concealedMelds[ci];
      if (cm.kind === 'koutsu') {
        var isYaoC = Tiles.TILE_TYPES[cm.base].isYaochu;
        // ロンで完成した双碰刻子は明刻扱い
        var completedByRon = !ctx.isTsumo && assignment.waitType === 'shanpon' && assignment.targetMeldIndex === ci;
        var ptsC = completedByRon ? (isYaoC ? 4 : 2) : (isYaoC ? 8 : 4);
        raw += ptsC;
        detail.push((completedByRon ? '明刻' : '暗刻') + '(' + Tiles.TILE_TYPES[cm.base].name + ') +' + ptsC + '符');
      }
    }

    // 副露・暗槓の面子符
    for (var oi = 0; oi < decomp.openMelds.length; oi++) {
      var om = decomp.openMelds[oi];
      if (om.kind === 'koutsu') {
        var isYaoO = Tiles.TILE_TYPES[om.base].isYaochu;
        var ptsO;
        var labelO;
        if (om.isKan) {
          if (!om.isOpen) {
            ptsO = isYaoO ? 32 : 16;
            labelO = '暗槓';
          } else {
            ptsO = isYaoO ? 16 : 8;
            labelO = '明槓';
          }
        } else {
          ptsO = isYaoO ? 4 : 2;
          labelO = '明刻';
        }
        raw += ptsO;
        detail.push(labelO + '(' + Tiles.TILE_TYPES[om.base].name + ') +' + ptsO + '符');
      }
    }

    // 雀頭符（三元牌+2・場風+2・自風+2 → 連風牌は雀魂準拠で4符）
    var pair = decomp.pair;
    if (pair === C.DRAGON_HAKU || pair === C.DRAGON_HATSU || pair === C.DRAGON_CHUN) {
      raw += 2;
      detail.push('役牌雀頭 +2符');
    } else {
      if (pair === ctx.roundWindId) {
        raw += 2;
        detail.push('場風雀頭 +2符');
      }
      if (pair === ctx.seatWindId) {
        raw += 2;
        detail.push('自風雀頭 +2符');
      }
    }

    // 待ち符（嵌張・辺張・単騎 +2符）
    if (assignment.waitType === 'kanchan' || assignment.waitType === 'penchan' || assignment.waitType === 'tanki') {
      raw += 2;
      detail.push('待ち符(' + assignment.waitType + ') +2符');
    }

    // 喰い平和形（鳴きロンで合計20符の時は30符に引き上げ）
    var rounded;
    if (!ctx.isMenzen && !ctx.isTsumo && raw === 20) {
      rounded = 30;
      detail.push('喰い平和形 → 30符');
    } else {
      rounded = Math.ceil(raw / 10) * 10;
    }

    return { fu: rounded, rawFu: raw, detail: detail };
  }

  // =========================================================================
  // 点数計算（雀魂準拠・非切り上げ満貫）
  // =========================================================================

  function computePointsFromHanFu(totalHan, fu, yakumanMultiplier, isDealer, isTsumo) {
    var basicPoints;
    var rankName;
    var limitName = '';

    if (yakumanMultiplier > 0) {
      basicPoints = 8000 * yakumanMultiplier;
      rankName = yakumanMultiplier === 1
        ? '役満'
        : (yakumanMultiplier === 2 ? 'ダブル役満' : yakumanMultiplier + '倍役満');
      limitName = rankName;
    } else if (totalHan >= 13) {
      basicPoints = 8000;
      rankName = '数え役満';
      limitName = '数え役満';
    } else if (totalHan >= 11) {
      basicPoints = 6000;
      rankName = '三倍満';
      limitName = '三倍満';
    } else if (totalHan >= 8) {
      basicPoints = 4000;
      rankName = '倍満';
      limitName = '倍満';
    } else if (totalHan >= 6) {
      basicPoints = 3000;
      rankName = '跳満';
      limitName = '跳満';
    } else if (totalHan >= 5) {
      basicPoints = 2000;
      rankName = '満貫';
      limitName = '満貫';
    } else {
      var rawBasic = fu * Math.pow(2, 2 + totalHan);
      // 雀魂準拠：非切り上げ満貫（30符4飜=1920 < 2000, 60符3飜=1920 < 2000）
      if (rawBasic >= 2000) {
        basicPoints = 2000;
        rankName = '満貫';
        limitName = '満貫';
      } else {
        basicPoints = rawBasic;
        rankName = fu + '符' + totalHan + '飜';
      }
    }

    var payment;
    var totalPoints;
    if (isDealer) {
      var dRon = ceil100(basicPoints * 6);
      var dTsumoAll = ceil100(basicPoints * 2);
      payment = { ron: dRon, tsumoAll: dTsumoAll };
      totalPoints = isTsumo ? (dTsumoAll * 3) : dRon;
    } else {
      var cRon = ceil100(basicPoints * 4);
      var cTsumoChild = ceil100(basicPoints);
      var cTsumoDealer = ceil100(basicPoints * 2);
      payment = { ron: cRon, tsumoChild: cTsumoChild, tsumoDealer: cTsumoDealer };
      totalPoints = isTsumo ? (cTsumoChild * 2 + cTsumoDealer) : cRon;
    }

    return {
      basicPoints: basicPoints,
      rankName: rankName,
      limitName: limitName,
      totalPoints: totalPoints,
      payment: payment
    };
  }

  // =========================================================================
  // 1つの (分解, 待ち割り当て) に対する全役＆符＆点数評価
  // =========================================================================

  function evaluateCandidate(decomp, assignment, totalCounts, concealedCounts, ctx) {
    var isMenzen = ctx.isMenzen;

    // まず役満判定（1つ以上成立時は通常役・ドラを合算しない）
    var yakumanList = judgeYakuman(decomp, assignment, totalCounts, concealedCounts, ctx);
    if (yakumanList.length > 0) {
      var yMult = 0;
      var yHanTotal = 0;
      for (var ym = 0; ym < yakumanList.length; ym++) {
        yMult += yakumanList[ym].yakumanValue;
        yHanTotal += yakumanList[ym].han;
      }
      var ymScore = computePointsFromHanFu(yHanTotal, 0, yMult, ctx.isDealer, ctx.isTsumo);
      return {
        isAgari: true,
        hasYaku: true,
        canWin: true,
        isYakuman: true,
        yakumanMultiplier: yMult,
        isMenzen: isMenzen,
        yaku: yakumanList,
        yakuNames: yakumanList.map(function (x) { return x.name; }),
        yakuHan: yHanTotal,
        doraCount: 0,
        omoteDoraCount: 0,
        redDoraCount: 0,
        uraDoraCount: 0,
        totalHan: yHanTotal,
        fu: 0,
        fuDetail: ['役満'],
        rankName: ymScore.rankName,
        limitName: ymScore.limitName,
        totalPoints: ymScore.totalPoints,
        payment: ymScore.payment,
        waitType: assignment.waitType,
        decomposition: decomp
      };
    }

    // 国士無双以外の通常役判定
    var yaku = [];
    var isPinfu = false;

    // --- 状況役 ---
    // ダブル立直 (2飜) vs 立直 (1飜)
    if (ctx.isDoubleRiichi && isMenzen) {
      yaku.push({ id: 'double_riichi', name: 'ダブル立直', han: 2, isDora: false });
    } else if (ctx.isRiichi && isMenzen) {
      yaku.push({ id: 'riichi', name: '立直', han: 1, isDora: false });
    }

    // 一発 (1飜)
    if (ctx.isIppatsu && (ctx.isRiichi || ctx.isDoubleRiichi) && isMenzen) {
      yaku.push({ id: 'ippatsu', name: '一発', han: 1, isDora: false });
    }

    // 門前清自摸和 (1飜)
    if (ctx.isTsumo && isMenzen) {
      yaku.push({ id: 'menzen_tsumo', name: '門前清自摸和', han: 1, isDora: false });
    }

    // 嶺上開花 (1飜) / 海底摸月 (1飜) / 河底撈魚 (1飜) / 槍槓 (1飜)
    if (ctx.isRinshan && ctx.isTsumo) {
      yaku.push({ id: 'rinshan', name: '嶺上開花', han: 1, isDora: false });
    } else if (ctx.isHaitei && ctx.isTsumo) {
      yaku.push({ id: 'haitei', name: '海底摸月', han: 1, isDora: false });
    }
    if (ctx.isChankan && !ctx.isTsumo) {
      yaku.push({ id: 'chankan', name: '槍槓', han: 1, isDora: false });
    }
    if (ctx.isHoutei && !ctx.isTsumo) {
      yaku.push({ id: 'houtei', name: '河底撈魚', han: 1, isDora: false });
    }

    // --- 牌全体で決まる役（断么九・混老頭・混一色・清一色）---
    var hasSimple = false;
    var hasTerminal = false;
    var hasHonor = false;
    var hasSuit = { m: false, p: false, s: false };

    for (var t = 0; t < 34; t++) {
      if (totalCounts[t] > 0) {
        var def = Tiles.TILE_TYPES[t];
        if (def.isSimple) hasSimple = true;
        if (def.isTerminal) hasTerminal = true;
        if (def.isHonor) hasHonor = true;
        else hasSuit[def.suit] = true;
      }
    }
    var suitCount = (hasSuit.m ? 1 : 0) + (hasSuit.p ? 1 : 0) + (hasSuit.s ? 1 : 0);

    // 断么九 (1飜・喰いタンあり)
    if (!hasTerminal && !hasHonor) {
      yaku.push({ id: 'tanyao', name: '断么九', han: 1, isDora: false });
    }

    // 混老頭 (2飜・1/9と字牌のみ・チャンタとは非複合)
    var isHonroutou = !hasSimple && hasTerminal && hasHonor;
    if (isHonroutou) {
      yaku.push({ id: 'honroutou', name: '混老頭', han: 2, isDora: false });
    }

    // --- 形ごとの役 ---
    if (decomp.form === 'chiitoitsu') {
      if (isMenzen) {
        yaku.push({ id: 'chiitoitsu', name: '七対子', han: 2, isDora: false });
      }
    } else if (decomp.form === 'standard') {
      var allShuntsu = true;
      var allKoutsu = true;
      var shuntsuFreq = Object.create(null);
      var shuntsuBySuitNum = { m: {}, p: {}, s: {} };
      var koutsuByNum = {};
      var kanCount = 0;
      var concealedTriplets = 0;
      var dragonKoutsu = 0;

      // チャンタ・ジュンチャン用フラグ
      var everyGroupHasYaochu = Tiles.TILE_TYPES[decomp.pair].isYaochu;
      var everyGroupHasTerminal = Tiles.TILE_TYPES[decomp.pair].isTerminal;
      var hasAnySequence = false;

      // 門前面子の解析
      for (var ci = 0; ci < decomp.concealedMelds.length; ci++) {
        var cm = decomp.concealedMelds[ci];
        if (cm.kind === 'koutsu') {
          allShuntsu = false;
          var completedByRon = !ctx.isTsumo && assignment.waitType === 'shanpon' && assignment.targetMeldIndex === ci;
          if (!completedByRon) concealedTriplets++;
        } else {
          allKoutsu = false;
          hasAnySequence = true;
          shuntsuFreq[cm.base] = (shuntsuFreq[cm.base] || 0) + 1;
        }
      }

      // 全4面子の解析
      for (var mi = 0; mi < decomp.allMelds.length; mi++) {
        var meld = decomp.allMelds[mi];
        if (meld.isKan) {
          kanCount++;
          if (!meld.isOpen) concealedTriplets++;
        }

        if (meld.kind === 'koutsu') {
          allShuntsu = false;
          var bDef = Tiles.TILE_TYPES[meld.base];
          if (!bDef.isYaochu) everyGroupHasYaochu = false;
          if (!bDef.isTerminal) everyGroupHasTerminal = false;

          if (!bDef.isHonor) {
            if (!koutsuByNum[bDef.number]) koutsuByNum[bDef.number] = {};
            koutsuByNum[bDef.number][bDef.suit] = true;
          }

          // 役牌
          if (meld.base === C.DRAGON_HAKU) {
            dragonKoutsu++;
            yaku.push({ id: 'yakuhai_haku', name: '役牌（白）', han: 1, isDora: false });
          } else if (meld.base === C.DRAGON_HATSU) {
            dragonKoutsu++;
            yaku.push({ id: 'yakuhai_hatsu', name: '役牌（發）', han: 1, isDora: false });
          } else if (meld.base === C.DRAGON_CHUN) {
            dragonKoutsu++;
            yaku.push({ id: 'yakuhai_chun', name: '役牌（中）', han: 1, isDora: false });
          }
          if (meld.base === ctx.roundWindId) {
            yaku.push({ id: 'yakuhai_round_wind', name: '役牌（場風・' + WIND_NAMES[ctx.roundWindId] + '）', han: 1, isDora: false });
          }
          if (meld.base === ctx.seatWindId) {
            yaku.push({ id: 'yakuhai_seat_wind', name: '役牌（自風・' + WIND_NAMES[ctx.seatWindId] + '）', han: 1, isDora: false });
          }
        } else {
          allKoutsu = false;
          hasAnySequence = true;
          var sDef = Tiles.TILE_TYPES[meld.base];
          shuntsuBySuitNum[sDef.suit][sDef.number] = true;
          var seqHasTerminal = sDef.number === 1 || sDef.number === 7;
          if (!seqHasTerminal) {
            everyGroupHasYaochu = false;
            everyGroupHasTerminal = false;
          }
        }
      }

      // 平和 (門前1飜)
      if (
        isMenzen &&
        allShuntsu &&
        !isYakuhaiTile(decomp.pair, ctx.roundWindId, ctx.seatWindId) &&
        assignment.waitType === 'ryanmen'
      ) {
        isPinfu = true;
        yaku.push({ id: 'pinfu', name: '平和', han: 1, isDora: false });
      }

      // 二盃口 (門前3飜) vs 一盃口 (門前1飜)
      if (isMenzen) {
        var pairOfSeqCount = 0;
        var sKeys = Object.keys(shuntsuFreq);
        for (var sk = 0; sk < sKeys.length; sk++) {
          pairOfSeqCount += Math.floor(shuntsuFreq[sKeys[sk]] / 2);
        }
        if (pairOfSeqCount >= 2) {
          yaku.push({ id: 'ryanpeikou', name: '二盃口', han: 3, isDora: false });
        } else if (pairOfSeqCount === 1) {
          yaku.push({ id: 'iipeikou', name: '一盃口', han: 1, isDora: false });
        }
      }

      // 対々和 (2飜)
      if (allKoutsu) {
        yaku.push({ id: 'toitoi', name: '対々和', han: 2, isDora: false });
      }

      // 三暗刻 (2飜)
      if (concealedTriplets === 3) {
        yaku.push({ id: 'sanankou', name: '三暗刻', han: 2, isDora: false });
      }

      // 三槓子 (2飜)
      if (kanCount === 3) {
        yaku.push({ id: 'sankantsu', name: '三槓子', han: 2, isDora: false });
      }

      // 三色同順 (門前2飜 / 鳴き1飜)
      for (var numS = 1; numS <= 7; numS++) {
        if (shuntsuBySuitNum.m[numS] && shuntsuBySuitNum.p[numS] && shuntsuBySuitNum.s[numS]) {
          yaku.push({ id: 'sanshoku_doujun', name: '三色同順', han: isMenzen ? 2 : 1, isDora: false });
          break;
        }
      }

      // 三色同刻 (2飜)
      for (var numK = 1; numK <= 9; numK++) {
        if (koutsuByNum[numK] && koutsuByNum[numK].m && koutsuByNum[numK].p && koutsuByNum[numK].s) {
          yaku.push({ id: 'sanshoku_doukou', name: '三色同刻', han: 2, isDora: false });
          break;
        }
      }

      // 一気通貫 (門前2飜 / 鳴き1飜)
      var suitsArr = ['m', 'p', 's'];
      for (var si = 0; si < 3; si++) {
        var su = suitsArr[si];
        if (shuntsuBySuitNum[su][1] && shuntsuBySuitNum[su][4] && shuntsuBySuitNum[su][7]) {
          yaku.push({ id: 'ittsu', name: '一気通貫', han: isMenzen ? 2 : 1, isDora: false });
          break;
        }
      }

      // 純全帯么九 (門前3飜 / 鳴き2飜) vs 混全帯么九 (門前2飜 / 鳴き1飜)
      if (!isHonroutou && hasAnySequence) {
        if (everyGroupHasTerminal && !hasHonor) {
          yaku.push({ id: 'junchan', name: '純全帯么九', han: isMenzen ? 3 : 2, isDora: false });
        } else if (everyGroupHasYaochu && hasHonor) {
          yaku.push({ id: 'chanta', name: '混全帯么九', han: isMenzen ? 2 : 1, isDora: false });
        }
      }

      // 小三元 (2飜: 三元牌2刻子+1雀頭)
      if (dragonKoutsu === 2 && decomp.pair >= 31 && decomp.pair <= 33) {
        yaku.push({ id: 'shousangen', name: '小三元', han: 2, isDora: false });
      }
    }

    // 清一色 (門前6飜 / 鳴き5飜) vs 混一色 (門前3飜 / 鳴き2飜)
    if (suitCount === 1 && !hasHonor) {
      yaku.push({ id: 'chinitsu', name: '清一色', han: isMenzen ? 6 : 5, isDora: false });
    } else if (suitCount === 1 && hasHonor) {
      yaku.push({ id: 'honitsu', name: '混一色', han: isMenzen ? 3 : 2, isDora: false });
    }

    var yakuHan = 0;
    for (var yi = 0; yi < yaku.length; yi++) {
      yakuHan += yaku[yi].han;
    }

    var hasYaku = yakuHan > 0;
    var finalYaku = yaku.slice();
    var totalDora = ctx.omoteDoraCount + ctx.redDoraCount + ctx.uraDoraCount;
    var totalHan = 0;

    if (hasYaku) {
      if (ctx.omoteDoraCount > 0) {
        finalYaku.push({ id: 'dora', name: 'ドラ', han: ctx.omoteDoraCount, isDora: true });
      }
      if (ctx.redDoraCount > 0) {
        finalYaku.push({ id: 'red_dora', name: '赤ドラ', han: ctx.redDoraCount, isDora: true });
      }
      if (ctx.uraDoraCount > 0) {
        finalYaku.push({ id: 'ura_dora', name: '裏ドラ', han: ctx.uraDoraCount, isDora: true });
      }
      totalHan = yakuHan + totalDora;
    }

    var fuInfo = calculateFu(decomp, assignment, ctx, isPinfu);
    var scoreInfo = hasYaku
      ? computePointsFromHanFu(totalHan, fuInfo.fu, 0, ctx.isDealer, ctx.isTsumo)
      : { rankName: '役なし', limitName: '', totalPoints: 0, payment: null };

    return {
      isAgari: true,
      hasYaku: hasYaku,
      canWin: hasYaku,
      isYakuman: false,
      yakumanMultiplier: 0,
      isMenzen: isMenzen,
      yaku: finalYaku,
      yakuNames: finalYaku.map(function (item) { return item.name; }),
      yakuHan: yakuHan,
      doraCount: totalDora,
      omoteDoraCount: ctx.omoteDoraCount,
      redDoraCount: ctx.redDoraCount,
      uraDoraCount: ctx.uraDoraCount,
      totalHan: totalHan,
      fu: fuInfo.fu,
      fuDetail: fuInfo.detail,
      rankName: scoreInfo.rankName,
      limitName: scoreInfo.limitName,
      totalPoints: scoreInfo.totalPoints,
      payment: scoreInfo.payment,
      waitType: assignment.waitType,
      decomposition: decomp
    };
  }

  function compareEvaluations(a, b) {
    if (a.hasYaku !== b.hasYaku) return a.hasYaku ? 1 : -1;
    if (a.totalPoints !== b.totalPoints) return a.totalPoints - b.totalPoints;
    if (a.totalHan !== b.totalHan) return a.totalHan - b.totalHan;
    if (a.fu !== b.fu) return a.fu - b.fu;
    if (a.yakuHan !== b.yakuHan) return a.yakuHan - b.yakuHan;
    return a.yaku.length - b.yaku.length;
  }

  function invalidHandResult(isMenzen, doraCount) {
    return {
      isAgari: false,
      hasYaku: false,
      canWin: false,
      isYakuman: false,
      yakumanMultiplier: 0,
      isMenzen: isMenzen,
      yaku: [],
      yakuNames: [],
      yakuHan: 0,
      doraCount: doraCount || 0,
      omoteDoraCount: 0,
      redDoraCount: 0,
      uraDoraCount: 0,
      totalHan: 0,
      fu: 0,
      fuDetail: [],
      rankName: 'アガリ形不成立',
      limitName: '',
      totalPoints: 0,
      payment: null,
      waitType: null,
      decomposition: null
    };
  }

  /**
   * 手牌＋アガリ牌＋状況からアガリ判定・全役判定・符計算・点数計算を一括実行する
   * 全パターンの分解×待ち解釈を探索し、最も高得点（飜・符最大）な解釈を採用する
   */
  function evaluateHand(options) {
    var opts = options || {};
    var normMelds = normalizeMelds(opts.melds);
    var isMenzen = normMelds.every(function (m) { return !m.isOpen; });
    var rawHand = Array.isArray(opts.hand) ? opts.hand.slice() : [];
    var expectedWithWin = 14 - normMelds.length * 3;
    var expectedWithoutWin = 13 - normMelds.length * 3;

    var fullConcealed;
    var winTypeId;

    if (opts.winTile !== undefined && opts.winTile !== null) {
      winTypeId = Tiles.toTypeId(opts.winTile);
      if (rawHand.length === expectedWithoutWin) {
        fullConcealed = rawHand.concat([opts.winTile]);
      } else if (rawHand.length === expectedWithWin) {
        fullConcealed = rawHand;
        if (Tiles.toCounts(fullConcealed)[winTypeId] <= 0) {
          return invalidHandResult(isMenzen, 0);
        }
      } else {
        return invalidHandResult(isMenzen, 0);
      }
    } else {
      if (rawHand.length !== expectedWithWin) {
        return invalidHandResult(isMenzen, 0);
      }
      fullConcealed = rawHand;
      winTypeId = Tiles.toTypeId(fullConcealed[fullConcealed.length - 1]);
    }

    var concealedCounts = Tiles.toCounts(fullConcealed);
    var totalCounts = combineCounts(concealedCounts, normMelds);
    if (!hasValidTileLimits(totalCounts)) {
      return invalidHandResult(isMenzen, 0);
    }

    var omoteIndicators = Array.isArray(opts.doraIndicators)
      ? opts.doraIndicators
      : (opts.doraIndicator !== undefined && opts.doraIndicator !== null ? [opts.doraIndicator] : []);
    var omoteDoraCount = countDoraFromIndicators(totalCounts, omoteIndicators);
    var redDoraCount = countRedDora(fullConcealed, normMelds);
    var isAnyRiichi = Boolean(opts.isRiichi || opts.isDoubleRiichi);
    var uraIndicators = (isAnyRiichi && isMenzen && Array.isArray(opts.uraDoraIndicators))
      ? opts.uraDoraIndicators
      : [];
    var uraDoraCount = countDoraFromIndicators(totalCounts, uraIndicators);

    var decompositions = findStandardDecompositions(concealedCounts, normMelds);
    var chiitoi = findChiitoitsuDecomposition(concealedCounts, normMelds);
    if (chiitoi) decompositions.push(chiitoi);
    var kokushi = findKokushiDecomposition(concealedCounts, normMelds);
    if (kokushi) decompositions.push(kokushi);

    if (decompositions.length === 0) {
      return invalidHandResult(isMenzen, omoteDoraCount + redDoraCount + uraDoraCount);
    }

    var isDealer = Boolean(opts.isDealer);
    var roundWindId = opts.roundWind !== undefined && opts.roundWind !== null
      ? Tiles.toTypeId(opts.roundWind)
      : C.WIND_EAST;
    var seatWindId = opts.seatWind !== undefined && opts.seatWind !== null
      ? Tiles.toTypeId(opts.seatWind)
      : (isDealer ? C.WIND_EAST : C.WIND_SOUTH);

    var ctx = {
      isMenzen: isMenzen,
      isTsumo: Boolean(opts.isTsumo),
      isRiichi: Boolean(opts.isRiichi),
      isDoubleRiichi: Boolean(opts.isDoubleRiichi),
      isIppatsu: Boolean(opts.isIppatsu),
      isRinshan: Boolean(opts.isRinshan),
      isChankan: Boolean(opts.isChankan),
      isHaitei: Boolean(opts.isHaitei),
      isHoutei: Boolean(opts.isHoutei),
      isTenhou: Boolean(opts.isTenhou),
      isChiihou: Boolean(opts.isChiihou),
      isDealer: isDealer,
      roundWindId: roundWindId,
      seatWindId: seatWindId,
      winTypeId: winTypeId,
      omoteDoraCount: omoteDoraCount,
      redDoraCount: redDoraCount,
      uraDoraCount: uraDoraCount
    };

    var best = null;
    for (var i = 0; i < decompositions.length; i++) {
      var decomp = decompositions[i];
      var assignments = decomp.form === 'standard'
        ? enumerateWaitAssignments(decomp, winTypeId)
        : [{ waitType: decomp.form === 'chiitoitsu' ? 'tanki' : 'kokushi', targetMeldIndex: -1 }];

      for (var a = 0; a < assignments.length; a++) {
        var candidate = evaluateCandidate(decomp, assignments[a], totalCounts, concealedCounts, ctx);
        if (!best || compareEvaluations(candidate, best) > 0) {
          best = candidate;
        }
      }
    }

    return best;
  }

  function judgeYaku(options) {
    return evaluateHand(options);
  }

  function calculateScore(options) {
    return evaluateHand(options);
  }

  // =========================================================================
  // フリテン判定・鳴き可否・リーチ後暗槓・九種九牌
  // =========================================================================

  function checkFuriten(options) {
    var opts = options || {};
    var waitingCodes;

    if (Array.isArray(opts.waitingTiles)) {
      waitingCodes = opts.waitingTiles.map(Tiles.toCode);
    } else if (Array.isArray(opts.hand)) {
      waitingCodes = getWaitingTiles(opts.hand, opts.melds);
    } else {
      waitingCodes = [];
    }

    if (waitingCodes.length === 0) {
      return {
        isFuriten: false,
        isDiscardFuriten: false,
        isSameTurnFuriten: false,
        isRiichiFuriten: false,
        furitenTiles: [],
        waitingTiles: []
      };
    }

    var waitSet = Object.create(null);
    for (var i = 0; i < waitingCodes.length; i++) {
      waitSet[Tiles.toTypeId(waitingCodes[i])] = waitingCodes[i];
    }

    var furitenMap = Object.create(null);
    var isDiscardFuriten = false;
    var isSameTurnFuriten = false;
    var isRiichiFuriten = false;

    var discards = Array.isArray(opts.discards) ? opts.discards : [];
    for (var d = 0; d < discards.length; d++) {
      var dId = Tiles.toTypeId(discards[d]);
      if (waitSet[dId]) {
        isDiscardFuriten = true;
        furitenMap[dId] = waitSet[dId];
      }
    }

    var sameTurn = Array.isArray(opts.sameTurnDiscards) ? opts.sameTurnDiscards : [];
    for (var s = 0; s < sameTurn.length; s++) {
      var sId = Tiles.toTypeId(sameTurn[s]);
      if (waitSet[sId]) {
        isSameTurnFuriten = true;
        furitenMap[sId] = waitSet[sId];
      }
    }

    if (opts.isRiichi && Array.isArray(opts.riichiMissedTiles)) {
      for (var r = 0; r < opts.riichiMissedTiles.length; r++) {
        var rId = Tiles.toTypeId(opts.riichiMissedTiles[r]);
        if (waitSet[rId]) {
          isRiichiFuriten = true;
          furitenMap[rId] = waitSet[rId];
        }
      }
    }

    var furitenTiles = Object.keys(furitenMap)
      .map(Number)
      .sort(function (a, b) { return a - b; })
      .map(function (id) { return furitenMap[id]; });

    return {
      isFuriten: isDiscardFuriten || isSameTurnFuriten || isRiichiFuriten,
      isDiscardFuriten: isDiscardFuriten,
      isSameTurnFuriten: isSameTurnFuriten,
      isRiichiFuriten: isRiichiFuriten,
      furitenTiles: furitenTiles,
      waitingTiles: waitingCodes
    };
  }

  function isFuriten(options) {
    return checkFuriten(options).isFuriten;
  }

  /**
   * ポン可否判定（雀魂準拠：同種2〜3枚持ちかつ、ポン後に食い替えにならず切れる別牌が存在すること）
   */
  function canPon(hand, discardTile) {
    if (!Array.isArray(hand)) return false;
    var tid = Tiles.toTypeId(discardTile);
    var matchCount = 0;
    var otherCount = 0;
    for (var i = 0; i < hand.length; i++) {
      if (Tiles.toTypeId(hand[i]) === tid) matchCount++;
      else otherCount++;
    }
    return matchCount >= 2 && otherCount >= 1;
  }

  /**
   * 大明槓可否判定（手牌に同じ牌がちょうど3枚あること）
   */
  function canDaiminkan(hand, discardTile) {
    if (!Array.isArray(hand)) return false;
    var tid = Tiles.toTypeId(discardTile);
    var count = 0;
    for (var i = 0; i < hand.length; i++) {
      if (Tiles.toTypeId(hand[i]) === tid) count++;
    }
    return count === 3;
  }

  function getAnkanTypeIds(concealedTiles) {
    var counts = Tiles.toCounts(concealedTiles);
    var out = [];
    for (var i = 0; i < 34; i++) {
      if (counts[i] === 4) out.push(i);
    }
    return out;
  }

  function getKakanOptions(concealedTiles, melds) {
    if (!Array.isArray(melds) || melds.length === 0) return [];
    var counts = Tiles.toCounts(concealedTiles);
    var out = [];
    for (var i = 0; i < melds.length; i++) {
      var m = melds[i];
      if (m && m.type === 'pon' && Array.isArray(m.tiles) && m.tiles.length === 3) {
        var tid = Tiles.toTypeId(m.tiles[0]);
        if (counts[tid] >= 1) {
          out.push({ meldIndex: i, typeId: tid });
        }
      }
    }
    return out;
  }

  /**
   * リーチ後の暗槓可否判定（待ちが変わらず、かつ全ての待ち牌における面子構成で対象牌が常に暗刻であること）
   * @param {Array} hand リーチ中の13-3k枚手牌（drawnTile含まない）
   * @param {number|string|Object} drawnTile 今ツモった4枚目の牌
   * @param {Array<Object>} [melds=[]]
   * @returns {boolean}
   */
  function canAnkanAfterRiichi(hand, drawnTile, melds) {
    if (!Array.isArray(hand) || drawnTile === null || drawnTile === undefined) return false;
    var tid = Tiles.toTypeId(drawnTile);
    var counts = Tiles.toCounts(hand);
    if (counts[tid] !== 3) return false;

    var normMelds = normalizeMelds(melds);
    var beforeWaits = getWaitingTiles(hand, normMelds);
    if (beforeWaits.length === 0) return false;

    // 暗槓後の手牌・副露で待ち牌を比較
    var remHand = hand.filter(function (t) { return Tiles.toTypeId(t) !== tid; });
    var nextMelds = normMelds.concat([{ type: 'ankan', tiles: [tid, tid, tid, tid], open: false }]);
    var afterWaits = getWaitingTiles(remHand, nextMelds);

    if (beforeWaits.join(',') !== afterWaits.join(',')) {
      return false;
    }

    // 面子構成不変チェック：全ての待ち牌の全ての通常分解で tid が必ず暗刻として使われること
    for (var w = 0; w < beforeWaits.length; w++) {
      var wId = Tiles.toTypeId(beforeWaits[w]);
      var testHand = hand.concat([wId]);
      var decomps = findAgariDecompositions(testHand, normMelds);
      for (var d = 0; d < decomps.length; d++) {
        if (decomps[d].form !== 'standard') return false;
        var hasTriplet = decomps[d].concealedMelds.some(function (m) {
          return m.kind === 'koutsu' && m.base === tid;
        });
        if (!hasTriplet) return false;
      }
    }

    return true;
  }

  /**
   * 九種九牌判定（1・9・字牌が9種類以上あるか）
   */
  function isKyuushuKyuuhai(tiles14) {
    if (!Array.isArray(tiles14)) return false;
    var counts = Tiles.toCounts(tiles14);
    var kinds = 0;
    for (var i = 0; i < YAOCHU_IDS.length; i++) {
      if (counts[YAOCHU_IDS[i]] > 0) kinds++;
    }
    return kinds >= 9;
  }

  Mahjong.Engine = Object.freeze({
    findAgariDecompositions: findAgariDecompositions,
    isAgari: isAgari,
    calculateShanten: calculateShanten,
    calculateShantenDetail: calculateShantenDetail,
    getWaitingTiles: getWaitingTiles,
    evaluateHand: evaluateHand,
    judgeYaku: judgeYaku,
    calculateScore: calculateScore,
    checkFuriten: checkFuriten,
    isFuriten: isFuriten,
    canPon: canPon,
    canDaiminkan: canDaiminkan,
    getAnkanTypeIds: getAnkanTypeIds,
    getKakanOptions: getKakanOptions,
    canAnkanAfterRiichi: canAnkanAfterRiichi,
    isKyuushuKyuuhai: isKyuushuKyuuhai
  });
})(typeof window !== 'undefined' ? window : globalThis);
