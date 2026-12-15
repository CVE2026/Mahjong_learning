/**
 * js/ai.js
 * CPUのルールベース思考ロジック
 *
 * 依存: js/tiles.js, js/engine.js
 * 名前空間: window.Mahjong.AI
 * ES Modules 不使用（file:// プロトコルでそのまま動作）
 */
(function (root) {
  'use strict';

  var Mahjong = (root.Mahjong = root.Mahjong || {});
  var Tiles = Mahjong.Tiles;
  var Engine = Mahjong.Engine;

  if (!Tiles || !Engine) {
    throw new Error('Mahjong.Tiles and Mahjong.Engine must be loaded before js/ai.js');
  }

  var C = Tiles.CONSTANTS;

  /**
   * 場に見えている各牌の枚数を集計する（自分の手牌・全副露・全捨て牌・ドラ表示牌）
   * @param {Object} player
   * @param {Object} state
   * @returns {Array<number>} 長さ34の枚数配列
   */
  function countVisibleTiles(player, state) {
    var vis = new Array(34);
    for (var i = 0; i < 34; i++) {
      vis[i] = 0;
    }

    var addTile = function (t) {
      if (t !== null && t !== undefined) {
        vis[Tiles.toTypeId(t)]++;
      }
    };

    if (player) {
      for (var h = 0; h < player.hand.length; h++) {
        addTile(player.hand[h]);
      }
      if (player.drawnTile) {
        addTile(player.drawnTile);
      }
    }

    if (state && Array.isArray(state.players)) {
      for (var p = 0; p < state.players.length; p++) {
        var pl = state.players[p];
        if (Array.isArray(pl.melds)) {
          for (var m = 0; m < pl.melds.length; m++) {
            var mt = pl.melds[m].tiles;
            for (var k = 0; k < mt.length; k++) {
              addTile(mt[k]);
            }
          }
        }
        if (Array.isArray(pl.discards)) {
          for (var d = 0; d < pl.discards.length; d++) {
            var disc = pl.discards[d];
            // 鳴かれた牌は副露側で既にカウント済みなので二重計上しない
            if (disc && !disc.wasCalled) {
              addTile(disc.tile || disc);
            }
          }
        }
      }
    }

    if (state && Array.isArray(state.doraIndicators)) {
      for (var di = 0; di < state.doraIndicators.length; di++) {
        addTile(state.doraIndicators[di]);
      }
    } else if (state && state.doraIndicator) {
      addTile(state.doraIndicator);
    }

    return vis;
  }

  /**
   * 孤立度・価値スコア（低いほど切りやすい）
   * 孤立したオタ風や端牌を優先して切り、中張牌・役牌・ドラを温存する
   * @param {number} typeId
   * @param {Array<number>} handCounts 対象牌を含む手牌の枚数配列
   * @param {Object} player
   * @param {Object} state
   * @returns {number} 残す価値スコア（高いほど残したい）
   */
  function evaluateTileKeepValue(typeId, handCounts, player, state) {
    var def = Tiles.TILE_TYPES[typeId];
    var score = 0;

    // ドラボーナス（複数ドラ表示牌対応）
    if (state) {
      var inds = Array.isArray(state.doraIndicators)
        ? state.doraIndicators
        : (state.doraIndicator ? [state.doraIndicator] : []);
      for (var d = 0; d < inds.length; d++) {
        if (inds[d] && typeId === Tiles.getDoraTypeId(inds[d])) {
          score += 14;
        }
      }
    }

    // 同じ牌が複数ある（対子・暗刻候補）
    if (handCounts[typeId] >= 3) {
      score += 20;
    } else if (handCounts[typeId] === 2) {
      score += 10;
    }

    if (def.isHonor) {
      var isYakuhai =
        typeId === C.DRAGON_HAKU ||
        typeId === C.DRAGON_HATSU ||
        typeId === C.DRAGON_CHUN ||
        (state && state.roundWind && typeId === Tiles.toTypeId(state.roundWind)) ||
        (player && player.seatWind && typeId === Tiles.toTypeId(player.seatWind));

      // 孤立オタ風は最優先で切る
      if (isYakuhai) {
        score += 6;
      } else {
        score -= 8;
      }
      return score;
    }

    // 数牌の隣接・嵌張つながり
    var num = def.number; // 1..9
    var base = Math.floor(typeId / 9) * 9;
    var hasPrev1 = num >= 2 && handCounts[base + num - 2] > 0;
    var hasNext1 = num <= 8 && handCounts[base + num] > 0;
    var hasPrev2 = num >= 3 && handCounts[base + num - 3] > 0;
    var hasNext2 = num <= 7 && handCounts[base + num + 1] > 0;

    if (hasPrev1) score += 9;
    if (hasNext1) score += 9;
    if (hasPrev2) score += 4;
    if (hasNext2) score += 4;

    // 中張牌（3〜7）を優先して残し、1・9端牌は切りやすい
    if (num === 1 || num === 9) {
      score -= 5;
    } else if (num === 2 || num === 8) {
      score += 1;
    } else {
      score += 4;
    }

    return score;
  }

  /**
   * 13枚相当の残り手牌に対して有効牌（シャンテンが進む牌）の残り総枚数を計算する
   * @param {Array} remainingHand
   * @param {Array<Object>} melds
   * @param {number} currentShanten
   * @param {Array<number>} visibleCounts
   * @returns {number}
   */
  function countUkeire(remainingHand, melds, currentShanten, visibleCounts) {
    if (currentShanten === 0) {
      var waits = Engine.getWaitingTiles(remainingHand, melds);
      var total = 0;
      for (var w = 0; w < waits.length; w++) {
        var wid = Tiles.toTypeId(waits[w]);
        var left = Math.max(0, 4 - visibleCounts[wid]);
        total += left;
      }
      return total;
    }

    // シャンテン数1以上: 候補牌（手牌中の牌とその±2近傍）をテストして高速に受入枚数を算出
    var counts = Tiles.toCounts(remainingHand);
    var candidates = new Array(34);
    for (var i = 0; i < 34; i++) {
      candidates[i] = false;
    }

    for (var t = 0; t < 34; t++) {
      if (counts[t] === 0) continue;
      candidates[t] = true;
      if (t < 27) {
        var base = Math.floor(t / 9) * 9;
        var idx = t % 9;
        if (idx >= 1) candidates[base + idx - 1] = true;
        if (idx >= 2) candidates[base + idx - 2] = true;
        if (idx <= 7) candidates[base + idx + 1] = true;
        if (idx <= 6) candidates[base + idx + 2] = true;
      }
    }

    var ukeire = 0;
    for (var c = 0; c < 34; c++) {
      if (!candidates[c]) continue;
      var rem = 4 - visibleCounts[c];
      if (rem <= 0) continue;

      var nextHand = remainingHand.concat([c]);
      var nextShanten = Engine.calculateShanten(nextHand, melds);
      if (nextShanten < currentShanten) {
        ukeire += rem;
      }
    }
    return ukeire;
  }

  /**
   * 配列から最初の1枚（指定 typeId）を除いた新しい配列を返す
   * @param {Array} tiles
   * @param {number} removeTypeId
   * @returns {Array}
   */
  function removeOneByTypeId(tiles, removeTypeId) {
    var removed = false;
    var out = [];
    for (var i = 0; i < tiles.length; i++) {
      if (!removed && Tiles.toTypeId(tiles[i]) === removeTypeId) {
        removed = true;
        continue;
      }
      out.push(tiles[i]);
    }
    return out;
  }

  /**
   * プレイヤーの全門前牌（手牌 + ツモ牌）の配列を取得する
   * @param {Object} player
   * @returns {Array<Object>}
   */
  function getAllConcealedTiles(player) {
    var all = player.hand.slice();
    if (player.drawnTile) {
      all.push(player.drawnTile);
    }
    return all;
  }

  /**
   * CPUの打牌選択（シャンテン数最小 → 有効牌枚数最大 → 孤立牌優先で切る）
   * @param {Object} player
   * @param {Object} state
   * @param {Array<number>} [forbiddenTypeIds] 食い替え禁止などの除外牌種
   * @returns {Object} 切る牌オブジェクト
   */
  function chooseDiscard(player, state, forbiddenTypeIds) {
    // リーチ中は必ずツモ切り
    if (player.isRiichi && player.drawnTile) {
      return player.drawnTile;
    }

    var allTiles = getAllConcealedTiles(player);
    if (allTiles.length === 0) {
      return null;
    }

    var forbidden = Object.create(null);
    if (Array.isArray(forbiddenTypeIds)) {
      for (var f = 0; f < forbiddenTypeIds.length; f++) {
        forbidden[forbiddenTypeIds[f]] = true;
      }
    }

    var handCounts = Tiles.toCounts(allTiles);
    var visibleCounts = countVisibleTiles(player, state);

    // ユニークな候補牌種を抽出
    var tried = Object.create(null);
    var bestCandidate = null;

    var discardCodes = Array.isArray(player.discards)
      ? player.discards.map(function (d) { return d.tile ? d.tile.code : Tiles.toCode(d); })
      : [];

    for (var i = 0; i < allTiles.length; i++) {
      var tile = allTiles[i];
      var tid = Tiles.toTypeId(tile);
      if (tried[tid]) continue;
      if (forbidden[tid] && allTiles.length > 1) continue;
      tried[tid] = true;

      var remaining = removeOneByTypeId(allTiles, tid);
      var shanten = Engine.calculateShanten(remaining, player.melds);
      var ukeire = countUkeire(remaining, player.melds, shanten, visibleCounts);
      var keepValue = evaluateTileKeepValue(tid, handCounts, player, state);

      // テンパイ時にフリテンになる打牌にはペナルティ
      var furitenPenalty = 0;
      if (shanten === 0) {
        var furitenCheck = Engine.checkFuriten({
          hand: remaining,
          melds: player.melds,
          discards: discardCodes.concat([tile.code])
        });
        if (furitenCheck.isFuriten) {
          furitenPenalty = 1;
        }
      }

      var candidate = {
        tile: tile,
        typeId: tid,
        shanten: shanten,
        ukeire: ukeire,
        keepValue: keepValue,
        furitenPenalty: furitenPenalty
      };

      if (!bestCandidate || isBetterDiscard(candidate, bestCandidate)) {
        bestCandidate = candidate;
      }
    }

    // 万が一すべて禁止牌だった場合のフォールバック
    if (!bestCandidate) {
      return allTiles[allTiles.length - 1];
    }

    // 同じ牌種を切る場合、赤ドラ以外の通常5を優先して切る（赤ドラ温存）
    var bestTid = bestCandidate.typeId;
    var nonRedMatch = null;
    if (player.drawnTile && Tiles.toTypeId(player.drawnTile) === bestTid && !Tiles.isRedTile(player.drawnTile)) {
      return player.drawnTile;
    }
    for (var m = 0; m < allTiles.length; m++) {
      if (Tiles.toTypeId(allTiles[m]) === bestTid && !Tiles.isRedTile(allTiles[m])) {
        nonRedMatch = allTiles[m];
        break;
      }
    }
    if (nonRedMatch) {
      return nonRedMatch;
    }
    if (player.drawnTile && Tiles.toTypeId(player.drawnTile) === bestTid) {
      return player.drawnTile;
    }
    return bestCandidate.tile;
  }

  /**
   * 打牌候補の比較（a の方が良い打牌なら true）
   */
  function isBetterDiscard(a, b) {
    // 1. シャンテン数が小さい方を最優先
    if (a.shanten !== b.shanten) {
      return a.shanten < b.shanten;
    }
    // 2. テンパイ時の非フリテンを優先
    if (a.furitenPenalty !== b.furitenPenalty) {
      return a.furitenPenalty < b.furitenPenalty;
    }
    // 3. 有効牌の残り枚数が多い方を優先
    if (a.ukeire !== b.ukeire) {
      return a.ukeire > b.ukeire;
    }
    // 4. 残す価値（keepValue）が低い牌（孤立字牌・端牌）を優先して切る
    if (a.keepValue !== b.keepValue) {
      return a.keepValue < b.keepValue;
    }
    return false;
  }

  /**
   * CPUのリーチ判定
   * @param {Object} player
   * @param {Object} state
   * @param {Array<number>} riichiDiscardTypeIds リーチ可能な打牌 typeId 一覧
   * @returns {{ shouldRiichi: boolean, discardTile: Object|null }}
   */
  function decideRiichi(player, state, riichiDiscardTypeIds) {
    if (!Array.isArray(riichiDiscardTypeIds) || riichiDiscardTypeIds.length === 0) {
      return { shouldRiichi: false, discardTile: null };
    }

    var allTiles = getAllConcealedTiles(player);
    var visibleCounts = countVisibleTiles(player, state);
    var discardCodes = Array.isArray(player.discards)
      ? player.discards.map(function (d) { return d.tile ? d.tile.code : Tiles.toCode(d); })
      : [];

    var best = null;
    for (var i = 0; i < riichiDiscardTypeIds.length; i++) {
      var tid = riichiDiscardTypeIds[i];
      var remaining = removeOneByTypeId(allTiles, tid);
      var waits = Engine.getWaitingTiles(remaining, player.melds);
      if (waits.length === 0) continue;

      var waitCount = 0;
      for (var w = 0; w < waits.length; w++) {
        waitCount += Math.max(0, 4 - visibleCounts[Tiles.toTypeId(waits[w])]);
      }

      var furiten = Engine.checkFuriten({
        hand: remaining,
        melds: player.melds,
        waitingTiles: waits,
        discards: discardCodes.concat([Tiles.toCode(tid)])
      }).isFuriten;

      // フリテンリーチや残り待ち枚数0の空テンは避ける
      if (furiten || waitCount <= 0) {
        continue;
      }

      if (!best || waitCount > best.waitCount) {
        best = { typeId: tid, waitCount: waitCount };
      }
    }

    if (!best) {
      return { shouldRiichi: false, discardTile: null };
    }

    // 該当する牌オブジェクトを取得（ツモ牌優先）
    var targetTile = null;
    if (player.drawnTile && Tiles.toTypeId(player.drawnTile) === best.typeId) {
      targetTile = player.drawnTile;
    } else {
      for (var j = 0; j < allTiles.length; j++) {
        if (Tiles.toTypeId(allTiles[j]) === best.typeId) {
          targetTile = allTiles[j];
          break;
        }
      }
    }

    return { shouldRiichi: Boolean(targetTile), discardTile: targetTile };
  }

  /**
   * ツモ和了するか判定する
   */
  function shouldTsumo(player, evalResult) {
    return Boolean(evalResult && evalResult.canWin);
  }

  /**
   * ロン和了するか判定する
   */
  function shouldRon(player, evalResult) {
    return Boolean(evalResult && evalResult.canWin);
  }

  /**
   * 鳴き後に役（役牌・断么九・混一色・清一色・対々和）が見込めるか簡易チェック
   */
  function hasOpenYakuPlan(tilesAfterMeld, meldsAfter, player, state) {
    // 既に役牌の刻子があるか
    var roundId = state && state.roundWind ? Tiles.toTypeId(state.roundWind) : C.WIND_EAST;
    var seatId = player && player.seatWind ? Tiles.toTypeId(player.seatWind) : C.WIND_SOUTH;

    for (var i = 0; i < meldsAfter.length; i++) {
      var m = meldsAfter[i];
      if (m.type === 'pon' || m.type === 'ankan' || m.type === 'daiminkan' || m.type === 'kakan' || m.kind === 'koutsu') {
        var bid = Tiles.toTypeId(m.tiles[0]);
        if (
          bid === C.DRAGON_HAKU ||
          bid === C.DRAGON_HATSU ||
          bid === C.DRAGON_CHUN ||
          bid === roundId ||
          bid === seatId
        ) {
          return true;
        }
      }
    }

    // 全牌が断么九（中張牌のみ）か
    var allTiles = tilesAfterMeld.slice();
    for (var j = 0; j < meldsAfter.length; j++) {
      allTiles = allTiles.concat(meldsAfter[j].tiles);
    }
    var allSimple = true;
    var suits = Object.create(null);
    for (var k = 0; k < allTiles.length; k++) {
      var def = Tiles.getTileType(allTiles[k]);
      if (!def.isSimple) allSimple = false;
      if (!def.isHonor) suits[def.suit] = true;
    }
    if (allSimple) return true;

    // 混一色・清一色（数牌が1スート以下）
    if (Object.keys(suits).length <= 1) return true;

    return false;
  }

  /**
   * CPUのポン判定
   * @param {Object} player
   * @param {Object} discardTile
   * @param {Object} state
   * @returns {boolean}
   */
  function shouldPon(player, discardTile, state) {
    if (player.isRiichi) return false;

    var tid = Tiles.toTypeId(discardTile);
    var roundId = state && state.roundWind ? Tiles.toTypeId(state.roundWind) : C.WIND_EAST;
    var seatId = player.seatWind ? Tiles.toTypeId(player.seatWind) : C.WIND_SOUTH;

    var isYakuhai =
      tid === C.DRAGON_HAKU ||
      tid === C.DRAGON_HATSU ||
      tid === C.DRAGON_CHUN ||
      tid === roundId ||
      tid === seatId;

    var beforeShanten = Engine.calculateShanten(player.hand, player.melds);

    // ポン後の仮想手牌・副露を作成
    var rem1 = removeOneByTypeId(player.hand, tid);
    var rem2 = removeOneByTypeId(rem1, tid);
    var nextMelds = player.melds.concat([{ type: 'pon', tiles: [tid, tid, tid], open: true }]);

    // ポン後に1枚切ったときの最良シャンテン数を計算
    var bestAfter = 8;
    var tried = Object.create(null);
    for (var i = 0; i < rem2.length; i++) {
      var dt = Tiles.toTypeId(rem2[i]);
      if (tried[dt] || dt === tid) continue;
      tried[dt] = true;
      var sh = Engine.calculateShanten(removeOneByTypeId(rem2, dt), nextMelds);
      if (sh < bestAfter) bestAfter = sh;
    }

    // 役牌ポンはシャンテン数が悪化しなければ積極的に鳴く
    if (isYakuhai && bestAfter <= beforeShanten) {
      return true;
    }

    // それ以外は役の見込みがあり、かつテンパイまたは1シャンテンへ前進する場合のみ鳴く
    if (bestAfter < beforeShanten && bestAfter <= 1 && hasOpenYakuPlan(rem2, nextMelds, player, state)) {
      return true;
    }

    return false;
  }

  /**
   * CPUのチー判定
   * @param {Object} player
   * @param {Object} discardTile
   * @param {Array<Object>} chiOptions [{ tiles: [tileObj1, tileObj2], meldCodes: [...] }]
   * @param {Object} state
   * @returns {Object|null} 実行する chiOption、鳴かない場合は null
   */
  function shouldChi(player, discardTile, chiOptions, state) {
    if (player.isRiichi || !Array.isArray(chiOptions) || chiOptions.length === 0) {
      return null;
    }

    var beforeShanten = Engine.calculateShanten(player.hand, player.melds);
    var bestChoice = null;
    var bestShanten = beforeShanten;

    for (var i = 0; i < chiOptions.length; i++) {
      var opt = chiOptions[i];
      var t1 = Tiles.toTypeId(opt.useTiles[0]);
      var t2 = Tiles.toTypeId(opt.useTiles[1]);
      var rem = removeOneByTypeId(removeOneByTypeId(player.hand, t1), t2);
      var nextMelds = player.melds.concat([{
        type: 'chi',
        tiles: [t1, t2, Tiles.toTypeId(discardTile)],
        open: true
      }]);

      if (!hasOpenYakuPlan(rem, nextMelds, player, state)) {
        continue;
      }

      var optBest = 8;
      var tried = Object.create(null);
      for (var j = 0; j < rem.length; j++) {
        var dt = Tiles.toTypeId(rem[j]);
        if (tried[dt]) continue;
        tried[dt] = true;
        var sh = Engine.calculateShanten(removeOneByTypeId(rem, dt), nextMelds);
        if (sh < optBest) optBest = sh;
      }

      if (optBest < bestShanten && optBest <= 1) {
        bestShanten = optBest;
        bestChoice = opt;
      }
    }

    return bestChoice;
  }

  /**
   * CPUの大明槓判定（安全条件：役牌または既に鳴いておりシャンテン悪化しない場合）
   */
  function shouldDaiminkan(player, discardTile, state) {
    if (player.isRiichi) return false;
    var tid = Tiles.toTypeId(discardTile);
    var roundId = state && state.roundWind ? Tiles.toTypeId(state.roundWind) : C.WIND_EAST;
    var seatId = player.seatWind ? Tiles.toTypeId(player.seatWind) : C.WIND_SOUTH;

    var isYakuhai =
      tid === C.DRAGON_HAKU ||
      tid === C.DRAGON_HATSU ||
      tid === C.DRAGON_CHUN ||
      tid === roundId ||
      tid === seatId;

    var beforeShanten = Engine.calculateShanten(player.hand, player.melds);
    var rem = removeOneByTypeId(removeOneByTypeId(removeOneByTypeId(player.hand, tid), tid), tid);
    var nextMelds = player.melds.concat([{ type: 'daiminkan', tiles: [tid, tid, tid, tid], open: true }]);
    var afterShanten = Engine.calculateShanten(rem, nextMelds);

    if (afterShanten > beforeShanten) {
      return false;
    }
    if (isYakuhai) {
      return true;
    }
    // すでに鳴いており役の見込みがあり、シャンテン悪化しない場合
    var isAlreadyOpen = player.melds.some(function (m) { return m.open !== false; });
    if (isAlreadyOpen && hasOpenYakuPlan(rem, nextMelds, player, state)) {
      return true;
    }
    return false;
  }

  /**
   * CPUの自番カン（暗槓・加槓）判定
   * @param {Object} player
   * @param {Array<Object>} kanOptions
   * @param {Object} state
   * @returns {Object|null}
   */
  function chooseSelfKan(player, kanOptions, state) {
    if (player.isRiichi || !Array.isArray(kanOptions) || kanOptions.length === 0) {
      return null;
    }
    var allTiles = getAllConcealedTiles(player);
    var beforeShanten = Engine.calculateShanten(allTiles, player.melds);

    for (var i = 0; i < kanOptions.length; i++) {
      var opt = kanOptions[i];
      var tid = opt.typeId;

      if (opt.kind === 'ankan') {
        var rem = allTiles.filter(function (t) { return Tiles.toTypeId(t) !== tid; });
        var nextMelds = player.melds.concat([{ type: 'ankan', tiles: [tid, tid, tid, tid], open: false }]);
        var afterShanten = Engine.calculateShanten(rem, nextMelds);
        // シャンテンが悪化せず、七対子狙い中でもない場合に暗槓
        if (afterShanten <= beforeShanten) {
          return opt;
        }
      } else if (opt.kind === 'kakan') {
        var remK = removeOneByTypeId(allTiles, tid);
        var nextMeldsK = player.melds.slice();
        nextMeldsK[opt.meldIndex] = { type: 'kakan', tiles: [tid, tid, tid, tid], open: true };
        var afterShantenK = Engine.calculateShanten(remK, nextMeldsK);
        if (afterShantenK <= beforeShanten) {
          return opt;
        }
      }
    }
    return null;
  }

  Mahjong.AI = Object.freeze({
    chooseDiscard: chooseDiscard,
    decideRiichi: decideRiichi,
    shouldTsumo: shouldTsumo,
    shouldRon: shouldRon,
    shouldPon: shouldPon,
    shouldChi: shouldChi,
    shouldDaiminkan: shouldDaiminkan,
    chooseSelfKan: chooseSelfKan
  });
})(typeof window !== 'undefined' ? window : globalThis);
