/**
 * js/game.js
 * 雀魂（四人麻雀）準拠・4人麻雀 対局進行ステートマシン
 * （1局戦 / 東風戦 / 半荘戦・オーラスアガリやめ・西入・トビ・ウマ・裏ドラ・一発・ダブロン・槍槓・途中流局・流し満貫対応）
 *
 * 依存: js/tiles.js, js/engine.js, js/ai.js
 * 名前空間: window.Mahjong.Game
 * ES Modules 不使用（file:// プロトコルでそのまま動作）
 */
(function (root) {
  'use strict';

  var Mahjong = (root.Mahjong = root.Mahjong || {});
  var Tiles = Mahjong.Tiles;
  var Engine = Mahjong.Engine;
  var AI = Mahjong.AI;

  if (!Tiles || !Engine || !AI) {
    throw new Error('Tiles, Engine, and AI must be loaded before js/game.js');
  }

  var WIND_CODES = ['1z', '2z', '3z', '4z'];
  var WIND_LABELS = ['東', '南', '西', '北'];
  var DEFAULT_NAMES = ['あなた', 'CPU1（下家）', 'CPU2（対面）', 'CPU3（上家）'];

  var INITIAL_SCORE = 25000;
  var RETURN_SCORE = 30000;
  var UMA_TABLE = [15, 5, -5, -15];
  var DEAD_WALL_SIZE = 14;

  function getRoundInfo(roundIndex) {
    var windIdx = Math.floor(roundIndex / 4) % 4;
    var kyoku = (roundIndex % 4) + 1;
    return {
      roundWind: WIND_CODES[windIdx],
      roundLabel: WIND_LABELS[windIdx] + kyoku + '局'
    };
  }

  function GameController(options) {
    var opts = options || {};
    this.onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : function () {};
    this.onCallShout = typeof opts.onCallShout === 'function' ? opts.onCallShout : function () {};
    this.onDiscard = typeof opts.onDiscard === 'function' ? opts.onDiscard : function () {};
    this.fixedDelayMs = typeof opts.fixedDelayMs === 'number' ? opts.fixedDelayMs : null;

    this.generationId = 0;
    this.activeTimer = null;
    this.paused = false;
    this.humanNoCall = false;
    this.humanAutoWin = false;
    this.humanAutoTsumogiri = false;
    this.savedCheckpoint = null;
    this.state = this._createEmptyState('one_hand');
  }

  GameController.prototype.setHumanNoCall = function (flag) {
    this.humanNoCall = Boolean(flag);
  };

  GameController.prototype.isHumanNoCall = function () {
    return this.humanNoCall;
  };

  GameController.prototype.setHumanAutoWin = function (flag) {
    this.humanAutoWin = Boolean(flag);
  };

  GameController.prototype.isHumanAutoWin = function () {
    return this.humanAutoWin;
  };

  GameController.prototype.setHumanAutoTsumogiri = function (flag) {
    this.humanAutoTsumogiri = Boolean(flag);
    // すでに自分の打牌待ちでONにされた場合、ツモ和了でなければ即ツモ切り開始
    var s = this.state;
    var isTut = Boolean(s.scenario && s.scenario.kind === 'tutorial');
    if (
      this.humanAutoTsumogiri &&
      !isTut &&
      s.phase === 'WAIT_HUMAN_DISCARD' &&
      !s.humanActions.canTsumo &&
      !s.humanActions.riichiSelecting &&
      s.players[0] &&
      s.players[0].drawnTile
    ) {
      var d = s.players[0].drawnTile;
      this._schedule(function () {
        if (this.humanAutoTsumogiri && this.state.phase === 'WAIT_HUMAN_DISCARD' && this.state.players[0].drawnTile) {
          this._executeDiscard(0, d, false);
        }
      }, this.fixedDelayMs !== null ? this.fixedDelayMs : 220);
    }
  };

  GameController.prototype.isHumanAutoTsumogiri = function () {
    return this.humanAutoTsumogiri;
  };

  GameController.prototype.saveCheckpoint = function () {
    this.savedCheckpoint = JSON.parse(JSON.stringify(this.state));
  };

  GameController.prototype.hasCheckpoint = function () {
    return Boolean(this.savedCheckpoint);
  };

  GameController.prototype.pause = function () {
    this.paused = true;
    this._clearTimer();
    this.generationId++;
  };

  GameController.prototype.restoreCheckpoint = function () {
    if (!this.savedCheckpoint) return false;
    this.paused = false;
    this._clearTimer();
    this.generationId++;
    this.state = JSON.parse(JSON.stringify(this.savedCheckpoint));
    this._emit();
    return true;
  };

  GameController.prototype._createEmptyState = function (mode) {
    return {
      mode: mode || 'one_hand', // 'one_hand' | 'tonpu' | 'hanchan'
      phase: 'IDLE',
      roundIndex: 0,
      roundWind: '1z',
      roundLabel: '東1局',
      dealerSeat: 0,
      honba: 0,
      riichiSticks: 0,
      wall: [],
      deadWall: [],
      doraPool: [],
      uraDoraPool: [],
      rinshanTiles: [],
      deadWallPadding: [],
      kanCount: 0,
      kanOwners: [],
      doraIndicator: null,
      doraTile: null,
      doraIndicators: [],
      doraTiles: [],
      currentTurn: 0,
      turnCount: 0,
      anyCallMade: false,
      firstRoundWinds: [],
      isLastDrawRinshan: false,
      lastDiscard: null,
      forbiddenDiscardTypeIds: [],
      humanActions: this._emptyHumanActions(),
      pendingCallContext: null,
      pendingChankanContext: null,
      statusMessage: '対局を開始してください',
      players: this._createInitialPlayers(0),
      roundResult: null,
      nextRoundPlan: null,
      scenario: null
    };
  };

  GameController.prototype._emptyHumanActions = function () {
    return {
      canTsumo: false,
      canRon: false,
      canRiichi: false,
      riichiDiscardTypeIds: [],
      riichiSelecting: false,
      canPon: false,
      canChi: false,
      chiOptions: [],
      chiSelecting: false,
      canKan: false,
      canDaiminkan: false,
      kanOptions: [],
      kanSelecting: false,
      canKyuushu: false,
      canPass: false
    };
  };

  GameController.prototype._createInitialPlayers = function (dealerSeat, prevScores) {
    var players = [];
    for (var i = 0; i < 4; i++) {
      var windIdx = (i - dealerSeat + 4) % 4;
      players.push({
        seat: i,
        name: DEFAULT_NAMES[i],
        isHuman: i === 0,
        isDealer: i === dealerSeat,
        seatWind: WIND_CODES[windIdx],
        seatWindLabel: WIND_LABELS[windIdx],
        score: Array.isArray(prevScores) ? prevScores[i] : INITIAL_SCORE,
        hand: [],
        drawnTile: null,
        melds: [],
        discards: [],
        isRiichi: false,
        isDoubleRiichi: false,
        ippatsuEligible: false,
        riichiTilePending: false,
        sameTurnDiscards: [],
        riichiMissedTiles: []
      });
    }
    return players;
  };

  GameController.prototype._clearTimer = function () {
    if (this.activeTimer !== null) {
      clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
  };

  GameController.prototype._getCpuDelay = function () {
    if (this.fixedDelayMs !== null) return this.fixedDelayMs;
    return 350 + Math.floor(Math.random() * 201);
  };

  GameController.prototype._schedule = function (fn, delayMs) {
    if (this.paused) return;
    var self = this;
    var gen = this.generationId;
    this._clearTimer();
    var ms = typeof delayMs === 'number' ? delayMs : this._getCpuDelay();

    this.activeTimer = setTimeout(function () {
      self.activeTimer = null;
      if (gen !== self.generationId) return;
      fn.call(self);
    }, ms <= 0 ? 0 : ms);
  };

  GameController.prototype._emit = function () {
    this.onStateChange(this.getSnapshot());
  };

  GameController.prototype._shout = function (seat, type, text, extra) {
    var payload = { seat: seat, type: type, text: text };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) payload[k] = extra[k];
      }
    }
    this.onCallShout(payload);
  };

  GameController.prototype.getSnapshot = function () {
    var s = this.state;
    var human = s.players[0];
    var humanShanten = null;
    var humanWaits = [];
    var humanFuriten = false;

    if (human && (human.hand.length > 0 || human.melds.length > 0)) {
      var allHuman = human.drawnTile ? human.hand.concat([human.drawnTile]) : human.hand;
      humanShanten = Engine.calculateShanten(allHuman, human.melds);
      if (!human.drawnTile && human.hand.length + human.melds.length * 3 === 13) {
        humanWaits = Engine.getWaitingTiles(human.hand, human.melds);
        if (humanWaits.length > 0) {
          humanFuriten = Engine.isFuriten({
            waitingTiles: humanWaits,
            discards: human.discards.map(function (d) { return d.tile; }),
            sameTurnDiscards: human.sameTurnDiscards,
            isRiichi: human.isRiichi,
            riichiMissedTiles: human.riichiMissedTiles
          });
        }
      }
    }

    return {
      mode: s.mode,
      phase: s.phase,
      roundIndex: s.roundIndex,
      roundWind: s.roundWind,
      roundLabel: s.roundLabel,
      dealerSeat: s.dealerSeat,
      honba: s.honba,
      riichiSticks: s.riichiSticks,
      wallRemaining: s.wall.length,
      kanCount: s.kanCount,
      doraIndicator: s.doraIndicator,
      doraTile: s.doraTile,
      doraIndicators: s.doraIndicators.slice(),
      doraTiles: s.doraTiles.slice(),
      humanNoCall: this.humanNoCall,
      humanAutoWin: this.humanAutoWin,
      humanAutoTsumogiri: this.humanAutoTsumogiri,
      currentTurn: s.currentTurn,
      lastDiscard: s.lastDiscard,
      forbiddenDiscardTypeIds: s.forbiddenDiscardTypeIds.slice(),
      humanActions: Object.assign({}, s.humanActions),
      humanInfo: {
        shanten: humanShanten,
        waitingTiles: humanWaits,
        isFuriten: humanFuriten
      },
      statusMessage: s.statusMessage,
      players: s.players,
      roundResult: s.roundResult,
      scenario: s.scenario ? {
        kind: s.scenario.kind,
        id: s.scenario.id,
        title: s.scenario.title,
        targetYakuId: s.scenario.targetYakuId || null,
        stepNumber: s.scenario.stepNumber || null
      } : null,
      turnCount: s.turnCount
    };
  };

  GameController.prototype.stop = function () {
    this._clearTimer();
    this.generationId++;
    this.state.phase = 'IDLE';
  };

  GameController.prototype.startNewMatch = function (mode) {
    this.paused = false;
    this._clearTimer();
    this.generationId++;
    var selectedMode = mode || this.state.mode || 'one_hand';
    this.state = this._createEmptyState(selectedMode);
    this._startRound(0, 0, 0, 0, [INITIAL_SCORE, INITIAL_SCORE, INITIAL_SCORE, INITIAL_SCORE]);
  };

  GameController.prototype.setMode = function (mode) {
    if (mode !== 'one_hand' && mode !== 'tonpu' && mode !== 'hanchan') return;
    this.startNewMatch(mode);
  };

  GameController.prototype.proceedNext = function () {
    var s = this.state;
    if (s.phase === 'MATCH_OVER' || s.mode === 'one_hand' || !s.nextRoundPlan) {
      this.startNewMatch(s.mode);
      return;
    }
    this._clearTimer();
    this.generationId++;

    var plan = s.nextRoundPlan;
    var scores = s.players.map(function (p) { return p.score; });
    this._startRound(plan.roundIndex, plan.dealerSeat, plan.honba, plan.riichiSticks, scores);
  };

  /**
   * 固定配牌・固定ツモ順のシナリオ（チュートリアル／基本役チャレンジ）を開始する
   */
  GameController.prototype.startScenario = function (cfg) {
    this.paused = false;
    this._clearTimer();
    this.generationId++;

    var s = this._createEmptyState('one_hand');
    this.state = s;
    s.phase = 'PLAYING_CPU';
    s.roundIndex = 0;
    s.roundWind = cfg.roundWind || '1z';
    s.roundLabel = cfg.roundLabel || '東1局';
    s.dealerSeat = typeof cfg.dealerSeat === 'number' ? cfg.dealerSeat : 0;
    s.honba = 0;
    s.riichiSticks = 0;
    s.turnCount = 0;

    var pool = Tiles.shuffleTiles(Tiles.createAllTiles());
    function takeCode(code) {
      var tid = Tiles.toTypeId(code);
      var wantRed = Tiles.isRedTile(code);
      if (wantRed) {
        for (var r = 0; r < pool.length; r++) {
          if (pool[r].typeId === tid && pool[r].isRed) {
            return pool.splice(r, 1)[0];
          }
        }
      }
      // 通常コード指定時は非赤を優先（赤しか残っていなければ赤を使用）
      var fallbackIdx = -1;
      for (var i = 0; i < pool.length; i++) {
        if (pool[i].typeId === tid) {
          if (!pool[i].isRed) return pool.splice(i, 1)[0];
          if (fallbackIdx === -1) fallbackIdx = i;
        }
      }
      if (fallbackIdx !== -1) return pool.splice(fallbackIdx, 1)[0];
      return pool.shift();
    }

    var doraInd = cfg.doraIndicator ? takeCode(cfg.doraIndicator) : pool.shift();
    var uraInd = cfg.uraDoraIndicator ? takeCode(cfg.uraDoraIndicator) : null;
    s.players = this._createInitialPlayers(s.dealerSeat, [INITIAL_SCORE, INITIAL_SCORE, INITIAL_SCORE, INITIAL_SCORE]);
    var handSpecs = Array.isArray(cfg.hands) ? cfg.hands : [cfg.playerHand || null, null, null, null];
    var partialHands = [[], [], [], []];

    for (var p = 0; p < 4; p++) {
      var spec = handSpecs[p];
      if (spec) {
        var codes = typeof spec === 'string' ? Tiles.parseCodes(spec) : spec;
        for (var c = 0; c < codes.length && partialHands[p].length < 13; c++) {
          partialHands[p].push(takeCode(codes[c]));
        }
      }
    }

    var frontWall = [];
    if (Array.isArray(cfg.drawQueue)) {
      for (var q = 0; q < cfg.drawQueue.length; q++) {
        frontWall.push(takeCode(cfg.drawQueue[q]));
      }
    }

    var reservedForSeatQueues = [];
    var seatDrawQueues = { 0: [], 1: [], 2: [], 3: [] };
    if (cfg.seatDrawQueues) {
      for (var seatKey = 0; seatKey < 4; seatKey++) {
        var list = cfg.seatDrawQueues[seatKey];
        if (Array.isArray(list)) {
          seatDrawQueues[seatKey] = list.slice();
          for (var sq = 0; sq < list.length; sq++) {
            reservedForSeatQueues.push(takeCode(list[sq]));
          }
        }
      }
    }

    for (var p2 = 0; p2 < 4; p2++) {
      while (partialHands[p2].length < 13) {
        partialHands[p2].push(pool.shift());
      }
      s.players[p2].hand = Tiles.sortTiles(partialHands[p2]);
    }

    var deadNeed = DEAD_WALL_SIZE - 1 - (uraInd ? 1 : 0);
    var deadRest = pool.splice(0, deadNeed);
    if (uraInd) {
      s.deadWall = [doraInd].concat(deadRest.slice(0, 4), [uraInd], deadRest.slice(4));
    } else {
      s.deadWall = [doraInd].concat(deadRest);
    }
    s.doraPool = s.deadWall.slice(0, 5);
    s.uraDoraPool = s.deadWall.slice(5, 10);
    s.rinshanTiles = s.deadWall.slice(10, 14);
    s.deadWallPadding = [];
    s.kanCount = 0;
    s.kanOwners = [];
    s.doraIndicators = [s.doraPool[0]];
    s.doraTiles = [Tiles.getDoraFromIndicator(s.doraPool[0])];
    s.doraIndicator = s.doraIndicators[0];
    s.doraTile = s.doraTiles[0];

    var fullWall = frontWall.concat(Tiles.shuffleTiles(pool.concat(reservedForSeatQueues)));
    if (typeof cfg.wallRemainingCount === 'number' && cfg.wallRemainingCount > 0 && cfg.wallRemainingCount < fullWall.length) {
      var reservedSet = Object.create(null);
      for (var rs = 0; rs < reservedForSeatQueues.length; rs++) {
        reservedSet[reservedForSeatQueues[rs].id] = true;
      }
      var keepWall = frontWall.slice();
      var extras = [];
      var shuffledRest = Tiles.shuffleTiles(pool.concat(reservedForSeatQueues));
      for (var rw = 0; rw < shuffledRest.length; rw++) {
        if (reservedSet[shuffledRest[rw].id]) keepWall.push(shuffledRest[rw]);
        else extras.push(shuffledRest[rw]);
      }
      while (keepWall.length < cfg.wallRemainingCount && extras.length > 0) {
        keepWall.push(extras.shift());
      }
      s.wall = keepWall;
      s.deadWallPadding = extras;
    } else {
      s.wall = fullWall;
    }

    var scriptedCpuDiscards = { 1: [], 2: [], 3: [] };
    if (cfg.scriptedCpuDiscards) {
      for (var sk = 1; sk <= 3; sk++) {
        if (Array.isArray(cfg.scriptedCpuDiscards[sk])) {
          scriptedCpuDiscards[sk] = cfg.scriptedCpuDiscards[sk].slice();
        }
      }
    }

    s.scenario = {
      kind: cfg.kind || 'tutorial',
      id: cfg.id || 'custom',
      title: cfg.title || '',
      targetYakuId: cfg.targetYakuId || null,
      stepNumber: cfg.stepNumber || null,
      disableCpuCalls: Boolean(cfg.disableCpuCalls),
      disableCpuWins: Boolean(cfg.disableCpuWins),
      disableCpuRiichi: Boolean(cfg.disableCpuRiichi),
      seatDrawQueues: seatDrawQueues,
      scriptedCpuDiscards: scriptedCpuDiscards,
      scriptedCpuRiichi: cfg.scriptedCpuRiichi ? Object.assign({}, cfg.scriptedCpuRiichi) : null
    };

    s.currentTurn = s.dealerSeat;
    s.statusMessage = cfg.startMessage || (cfg.title + 'を開始します。');
    this._emit();

    this._beginTurnDraw(s.dealerSeat);
  };

  GameController.prototype._startRound = function (roundIndex, dealerSeat, honba, riichiSticks, scores) {
    var s = this.state;
    var rInfo = getRoundInfo(roundIndex);
    s.phase = 'PLAYING_CPU';
    s.roundIndex = roundIndex;
    s.roundWind = rInfo.roundWind;
    s.roundLabel = rInfo.roundLabel;
    s.dealerSeat = dealerSeat;
    s.honba = honba;
    s.riichiSticks = riichiSticks;
    s.lastDiscard = null;
    s.forbiddenDiscardTypeIds = [];
    s.pendingCallContext = null;
    s.pendingChankanContext = null;
    s.humanActions = this._emptyHumanActions();
    s.roundResult = null;
    s.nextRoundPlan = null;
    s.turnCount = 0;
    s.anyCallMade = false;
    s.firstRoundWinds = [];
    s.isLastDrawRinshan = false;

    // 136枚の山を生成（末尾14枚＝王牌: 表ドラ5 + 裏ドラ5 + 嶺上4）
    var fullWall = Tiles.createWall();
    s.deadWall = fullWall.slice(fullWall.length - DEAD_WALL_SIZE);
    s.wall = fullWall.slice(0, fullWall.length - DEAD_WALL_SIZE);
    s.doraPool = s.deadWall.slice(0, 5);
    s.uraDoraPool = s.deadWall.slice(5, 10);
    s.rinshanTiles = s.deadWall.slice(10, 14);
    s.deadWallPadding = [];
    s.kanCount = 0;
    s.kanOwners = [];
    s.doraIndicators = [s.doraPool[0]];
    s.doraTiles = [Tiles.getDoraFromIndicator(s.doraPool[0])];
    s.doraIndicator = s.doraIndicators[0];
    s.doraTile = s.doraTiles[0];

    s.players = this._createInitialPlayers(dealerSeat, scores);

    for (var p = 0; p < 4; p++) {
      var dealt = s.wall.splice(0, 13);
      s.players[p].hand = Tiles.sortTiles(dealt);
    }

    s.currentTurn = dealerSeat;
    s.statusMessage = s.roundLabel + (honba > 0 ? ' ' + honba + '本場' : '') + 'を開始します。';
    this._emit();

    this._beginTurnDraw(dealerSeat);
  };

  /**
   * プレイヤーの評価用裏ドラ表示牌配列を返す（リーチ和了時のみ有効）
   */
  GameController.prototype._getUraIndicatorsForPlayer = function (player) {
    var s = this.state;
    if (!player.isRiichi && !player.isDoubleRiichi) return [];
    return s.uraDoraPool.slice(0, s.doraIndicators.length);
  };

  /**
   * 指定プレイヤーのツモ処理と行動フェーズ開始（嶺上ツモにも対応）
   */
  GameController.prototype._beginTurnDraw = function (seat, forcedTile, isRinshan) {
    var s = this.state;

    if (!forcedTile && s.wall.length <= 0) {
      this._finishByRyukyoku();
      return;
    }

    var player = s.players[seat];
    var drawn = forcedTile || null;

    if (!drawn && s.scenario && s.scenario.seatDrawQueues && s.scenario.seatDrawQueues[seat] && s.scenario.seatDrawQueues[seat].length > 0) {
      var wantedCode = s.scenario.seatDrawQueues[seat].shift();
      var wantedTid = Tiles.toTypeId(wantedCode);
      for (var wi = 0; wi < s.wall.length; wi++) {
        if (s.wall[wi].typeId === wantedTid) {
          drawn = s.wall.splice(wi, 1)[0];
          break;
        }
      }
    }
    if (!drawn) {
      drawn = s.wall.shift();
    }

    player.drawnTile = drawn;
    s.currentTurn = seat;
    s.turnCount++;
    s.isLastDrawRinshan = Boolean(isRinshan);
    s.forbiddenDiscardTypeIds = [];
    s.humanActions = this._emptyHumanActions();

    var isFirstTurnNoCall = player.discards.length === 0 && !s.anyCallMade;
    var isTenhou = isFirstTurnNoCall && seat === s.dealerSeat && s.turnCount === 1;
    var isChiihou = isFirstTurnNoCall && seat !== s.dealerSeat;
    var isHaitei = !s.isLastDrawRinshan && s.wall.length === 0;

    // ツモ和了判定（裏ドラ・一発・嶺上開花・海底・天和/地和すべて反映）
    var tsumoEval = Engine.evaluateHand({
      hand: player.hand,
      winTile: drawn,
      melds: player.melds,
      isTsumo: true,
      isRiichi: player.isRiichi,
      isDoubleRiichi: player.isDoubleRiichi,
      isIppatsu: player.ippatsuEligible,
      isRinshan: s.isLastDrawRinshan,
      isHaitei: isHaitei,
      isTenhou: isTenhou,
      isChiihou: isChiihou,
      isDealer: player.isDealer,
      roundWind: s.roundWind,
      seatWind: player.seatWind,
      doraIndicators: s.doraIndicators,
      uraDoraIndicators: this._getUraIndicatorsForPlayer(player)
    });
    var canTsumo = tsumoEval.canWin;

    var isMenzen = player.melds.every(function (m) { return m.open === false; });

    // リーチ可能牌判定（門前・未リーチ・1000点以上・残り山4枚以上）
    var riichiDiscardTypeIds = [];
    if (!player.isRiichi && isMenzen && player.score >= 1000 && s.wall.length >= 4) {
      riichiDiscardTypeIds = this._findRiichiDiscardTypeIds(player);
    }

    // 自番カン（暗槓・加槓）判定（リーチ中は待ち＆面子構成不変の暗槓のみ許可）
    var kanOptions = [];
    var canDoKanNow = s.kanCount < 4 && s.rinshanTiles.length > 0 && s.wall.length >= 2;
    if (canDoKanNow) {
      if (player.isRiichi) {
        if (Engine.canAnkanAfterRiichi(player.hand, drawn, player.melds)) {
          kanOptions = [{
            kind: 'ankan',
            typeId: drawn.typeId,
            code: drawn.code,
            label: drawn.name + '（暗槓）'
          }];
        }
      } else {
        kanOptions = this._getSelfKanOptions(player);
      }
    }

    // 九種九牌判定（第1ツモ時・鳴きなし時・シナリオ外）
    var canKyuushu =
      !s.scenario &&
      isFirstTurnNoCall &&
      Engine.isKyuushuKyuuhai(player.hand.concat([drawn]));

    if (player.isHuman) {
      var isTutHuman = Boolean(s.scenario && s.scenario.kind === 'tutorial');
      if (player.isRiichi) {
        if (canTsumo || kanOptions.length > 0) {
          s.phase = 'WAIT_HUMAN_TSUMO_ONLY';
          s.humanActions.canTsumo = canTsumo;
          s.humanActions.canKan = kanOptions.length > 0;
          s.humanActions.kanOptions = kanOptions;
          s.humanActions.canPass = true;
          s.statusMessage = canTsumo
            ? 'ツモ和了できます（' + tsumoEval.yakuNames.join('・') + '）。'
            : 'リーチ後の暗槓が可能です。';
          this._emit();
          if (!isTutHuman && this.humanAutoWin && canTsumo) {
            this._schedule(function () {
              this.humanTsumo();
            }, this.fixedDelayMs !== null ? this.fixedDelayMs : 180);
          }
        } else {
          s.phase = 'PLAYING_CPU';
          s.statusMessage = 'リーチ中：' + drawn.name + ' をツモ切りします...';
          this._emit();
          this._schedule(function () {
            this._executeDiscard(0, drawn, false);
          }, this.fixedDelayMs !== null ? this.fixedDelayMs : 420);
        }
      } else {
        s.phase = 'WAIT_HUMAN_DISCARD';
        s.humanActions.canTsumo = canTsumo;
        s.humanActions.canRiichi = riichiDiscardTypeIds.length > 0;
        s.humanActions.riichiDiscardTypeIds = riichiDiscardTypeIds;
        s.humanActions.canKan = kanOptions.length > 0;
        s.humanActions.kanOptions = kanOptions;
        s.humanActions.canKyuushu = canKyuushu;
        s.statusMessage = canTsumo
          ? 'ツモ和了できます。または切る牌を選んでください。'
          : (riichiDiscardTypeIds.length > 0
            ? 'テンパイです。リーチ宣言または切る牌を選んでください。'
            : (canKyuushu
              ? '九種九牌で途中流局できます（続行も可能です）。'
              : (kanOptions.length > 0
                ? 'カンができます。または切る牌を選んでください。'
                : 'あなたの番です。切る牌を選んでください。')));
        this._emit();
        if (!isTutHuman && this.humanAutoWin && canTsumo) {
          this._schedule(function () {
            this.humanTsumo();
          }, this.fixedDelayMs !== null ? this.fixedDelayMs : 180);
        } else if (!isTutHuman && this.humanAutoTsumogiri && !canTsumo) {
          this._schedule(function () {
            if (this.humanAutoTsumogiri && this.state.phase === 'WAIT_HUMAN_DISCARD' && this.state.players[0].drawnTile) {
              this._executeDiscard(0, drawn, false);
            }
          }, this.fixedDelayMs !== null ? this.fixedDelayMs : 240);
        }
      }
      return;
    }

    // CPUプレイヤーの番
    s.phase = 'PLAYING_CPU';
    s.statusMessage = player.name + ' が思考中...';
    this._emit();

    this._schedule(function () {
      var scen = s.scenario;

      if (scen && scen.scriptedCpuDiscards && scen.scriptedCpuDiscards[seat] && scen.scriptedCpuDiscards[seat].length > 0) {
        var nextCode = scen.scriptedCpuDiscards[seat][0];
        var nextTid = Tiles.toTypeId(nextCode);
        var scriptedTile = null;
        if (player.drawnTile && player.drawnTile.typeId === nextTid) {
          scriptedTile = player.drawnTile;
        } else {
          for (var si = 0; si < player.hand.length; si++) {
            if (player.hand[si].typeId === nextTid) {
              scriptedTile = player.hand[si];
              break;
            }
          }
        }
        if (scriptedTile) {
          scen.scriptedCpuDiscards[seat].shift();
          var doScriptedRiichi = Boolean(
            !player.isRiichi &&
            scen.scriptedCpuRiichi &&
            typeof scen.scriptedCpuRiichi[seat] === 'number' &&
            player.discards.length === scen.scriptedCpuRiichi[seat]
          );
          this._executeDiscard(seat, scriptedTile, doScriptedRiichi);
          return;
        }
      }

      // 1. ツモ和了判定
      if (!(scen && scen.disableCpuWins) && canTsumo && AI.shouldTsumo(player, tsumoEval, s)) {
        this._executeTsumo(seat, tsumoEval);
        return;
      }

      // 2. 九種九牌（シャンテン数3以上のバラバラ手なら流局宣言）
      if (canKyuushu) {
        var sh = Engine.calculateShanten(player.hand.concat([drawn]), player.melds);
        if (sh >= 3) {
          this._finishByAbortiveDraw('kyuushu', '途中流局（九種九牌）', player.name + ' が九種九牌を宣言しました');
          return;
        }
      }

      // 3. リーチ中
      if (player.isRiichi) {
        this._executeDiscard(seat, drawn, false);
        return;
      }

      // 4. 自番カン（暗槓・加槓）
      if (!(scen && scen.disableCpuCalls) && kanOptions.length > 0) {
        var chosenKan = AI.chooseSelfKan(player, kanOptions, s);
        if (chosenKan) {
          if (chosenKan.kind === 'ankan') {
            this._startAnkanWithChankanCheck(seat, chosenKan.typeId);
          } else {
            this._startKakanWithChankanCheck(seat, chosenKan.meldIndex, chosenKan.typeId);
          }
          return;
        }
      }

      // 5. リーチ宣言
      if (!(scen && scen.disableCpuRiichi) && riichiDiscardTypeIds.length > 0) {
        var riichiDecision = AI.decideRiichi(player, s, riichiDiscardTypeIds);
        if (riichiDecision.shouldRiichi && riichiDecision.discardTile) {
          this._executeDiscard(seat, riichiDecision.discardTile, true);
          return;
        }
      }

      // 6. 通常打牌
      var chosen = AI.chooseDiscard(player, s, s.forbiddenDiscardTypeIds);
      this._executeDiscard(seat, chosen || drawn, false);
    });
  };

  GameController.prototype._findRiichiDiscardTypeIds = function (player) {
    var all = player.hand.slice();
    if (player.drawnTile) all.push(player.drawnTile);
    var tried = Object.create(null);
    var valid = [];

    for (var i = 0; i < all.length; i++) {
      var tid = all[i].typeId;
      if (tried[tid]) continue;
      tried[tid] = true;

      var remaining = [];
      var removed = false;
      for (var j = 0; j < all.length; j++) {
        if (!removed && all[j].typeId === tid) {
          removed = true;
          continue;
        }
        remaining.push(all[j]);
      }

      if (Engine.getWaitingTiles(remaining, player.melds).length > 0) {
        valid.push(tid);
      }
    }
    return valid;
  };

  GameController.prototype._clearAllIppatsu = function () {
    for (var i = 0; i < 4; i++) {
      this.state.players[i].ippatsuEligible = false;
    }
  };

  GameController.prototype._executeDiscard = function (seat, tileObj, declareRiichi) {
    var s = this.state;
    var player = s.players[seat];
    var isTsumogiri = Boolean(player.drawnTile && player.drawnTile.id === tileObj.id);
    var isFirstDiscard = player.discards.length === 0;

    if (isTsumogiri) {
      player.drawnTile = null;
    } else {
      var idx = -1;
      for (var i = 0; i < player.hand.length; i++) {
        if (player.hand[i].id === tileObj.id) { idx = i; break; }
      }
      if (idx !== -1) {
        player.hand.splice(idx, 1);
      } else {
        for (var j = 0; j < player.hand.length; j++) {
          if (player.hand[j].typeId === tileObj.typeId) {
            tileObj = player.hand.splice(j, 1)[0];
            break;
          }
        }
      }
      if (player.drawnTile) {
        player.hand.push(player.drawnTile);
        player.drawnTile = null;
      }
      player.hand = Tiles.sortTiles(player.hand);
    }

    // 自分の打牌により、自分の一発権とこの巡の同巡フリテンは終了
    player.sameTurnDiscards = [];
    if (player.isRiichi) {
      player.ippatsuEligible = false;
    }
    s.forbiddenDiscardTypeIds = [];
    s.humanActions = this._emptyHumanActions();
    s.isLastDrawRinshan = false;

    // リーチ / ダブル立直宣言処理
    var isRiichiDeclareTile = false;
    if (declareRiichi && !player.isRiichi) {
      player.isRiichi = true;
      player.isDoubleRiichi = isFirstDiscard && !s.anyCallMade;
      player.ippatsuEligible = true;
      player.score -= 1000;
      s.riichiSticks += 1;
      isRiichiDeclareTile = true;
      this._shout(seat, 'riichi', player.isDoubleRiichi ? 'ダブルリーチ！' : 'リーチ！');
    } else if (player.riichiTilePending) {
      isRiichiDeclareTile = true;
      player.riichiTilePending = false;
    }

    // 四風連打トラッキング（鳴きなし第1巡目の4打牌）
    if (!s.anyCallMade && s.firstRoundWinds.length < 4) {
      s.firstRoundWinds.push(tileObj.typeId);
    }

    player.discards.push({
      tile: tileObj,
      isRiichiDeclare: isRiichiDeclareTile,
      isTsumogiri: isTsumogiri,
      wasCalled: false
    });

    s.lastDiscard = {
      seat: seat,
      tile: tileObj,
      isRiichiDeclare: declareRiichi && isRiichiDeclareTile
    };

    s.statusMessage = player.name + ' が ' + tileObj.name + ' を切りました';
    this.onDiscard({ seat: seat, tile: tileObj, isRiichiDeclare: isRiichiDeclareTile });

    this._evaluateInterrupts(seat, tileObj, declareRiichi);
  };

  /**
   * 捨て牌に対する他家3名のロン・ポン・大明槓・チー評価（優先順位: ロン ＞ ポン・大明槓 ＞ チー）
   */
  GameController.prototype._evaluateInterrupts = function (discarderSeat, tileObj, wasRiichiDeclare) {
    var s = this.state;
    var shimochaSeat = (discarderSeat + 1) % 4;
    var canCallMeld = s.wall.length > 0;
    var canAnyKan = canCallMeld && s.kanCount < 4 && s.rinshanTiles.length > 0 && s.wall.length >= 2;
    var isHoutei = s.wall.length === 0;
    var isTutorial = Boolean(s.scenario && s.scenario.kind === 'tutorial');

    var cpuRonCandidates = [];
    var cpuPonOrKanCandidate = null;
    var cpuChiCandidate = null;

    var humanRonEval = null;
    var humanCanPon = false;
    var humanCanDaiminkan = false;
    var humanChiOptions = [];

    for (var offset = 1; offset <= 3; offset++) {
      var pSeat = (discarderSeat + offset) % 4;
      var p = s.players[pSeat];

      var furiten = Engine.isFuriten({
        hand: p.hand,
        melds: p.melds,
        discards: p.discards.map(function (d) { return d.tile; }),
        sameTurnDiscards: p.sameTurnDiscards,
        isRiichi: p.isRiichi,
        riichiMissedTiles: p.riichiMissedTiles
      });

      var ronEval = null;
      if (!furiten) {
        var ev = Engine.evaluateHand({
          hand: p.hand,
          winTile: tileObj,
          melds: p.melds,
          isTsumo: false,
          isRiichi: p.isRiichi,
          isDoubleRiichi: p.isDoubleRiichi,
          isIppatsu: p.ippatsuEligible,
          isHoutei: isHoutei,
          isDealer: p.isDealer,
          roundWind: s.roundWind,
          seatWind: p.seatWind,
          doraIndicators: s.doraIndicators,
          uraDoraIndicators: this._getUraIndicatorsForPlayer(p)
        });
        if (ev.canWin) {
          ronEval = ev;
        }
      }

      // 雀魂準拠：同種3枚持ち時は大明槓とポン（食い替えにならない場合）を両方正確に判定
      var canPon = canCallMeld && !p.isRiichi && Engine.canPon(p.hand, tileObj);
      var canDaiminkan = canAnyKan && !p.isRiichi && Engine.canDaiminkan(p.hand, tileObj);
      var chiOptions = (canCallMeld && !p.isRiichi && pSeat === shimochaSeat)
        ? this._getChiOptions(p.hand, tileObj)
        : [];

      if (p.isHuman) {
        humanRonEval = ronEval;
        if (this.humanNoCall && !isTutorial) {
          humanCanPon = false;
          humanCanDaiminkan = false;
          humanChiOptions = [];
        } else {
          humanCanPon = canPon;
          humanCanDaiminkan = canDaiminkan;
          humanChiOptions = chiOptions;
        }
      } else {
        var scen = s.scenario;
        if (!(scen && scen.disableCpuWins) && ronEval && AI.shouldRon(p, ronEval, s)) {
          cpuRonCandidates.push({ seat: pSeat, evalResult: ronEval });
        }
        if (!(scen && scen.disableCpuCalls) && !cpuPonOrKanCandidate) {
          if (canDaiminkan && AI.shouldDaiminkan(p, tileObj, s)) {
            cpuPonOrKanCandidate = { seat: pSeat, type: 'daiminkan' };
          } else if (canPon && AI.shouldPon(p, tileObj, s)) {
            cpuPonOrKanCandidate = { seat: pSeat, type: 'pon' };
          }
        }
        if (!(scen && scen.disableCpuCalls) && chiOptions.length > 0 && !cpuChiCandidate) {
          var chosenChi = AI.shouldChi(p, tileObj, chiOptions, s);
          if (chosenChi) {
            cpuChiCandidate = { seat: pSeat, option: chosenChi };
          }
        }
      }
    }

    var bestCpuPriority = 0;
    if (cpuRonCandidates.length > 0) bestCpuPriority = 3;
    else if (cpuPonOrKanCandidate) bestCpuPriority = 2;
    else if (cpuChiCandidate) bestCpuPriority = 1;

    var humanCanRon = Boolean(humanRonEval);
    var humanCanPonOrKan = humanCanPon || humanCanDaiminkan;
    var humanCanChi = humanChiOptions.length > 0;
    var bestHumanPriority = humanCanRon ? 3 : (humanCanPonOrKan ? 2 : (humanCanChi ? 1 : 0));

    if (bestHumanPriority > 0 && bestHumanPriority >= bestCpuPriority) {
      s.phase = 'WAIT_HUMAN_CALL';
      s.humanActions = this._emptyHumanActions();
      s.humanActions.canRon = humanCanRon;
      s.humanActions.canPon = bestCpuPriority < 3 && humanCanPon;
      s.humanActions.canDaiminkan = bestCpuPriority < 3 && humanCanDaiminkan;
      s.humanActions.canKan = s.humanActions.canDaiminkan;
      s.humanActions.canChi = bestCpuPriority < 2 && humanCanChi;
      s.humanActions.chiOptions = s.humanActions.canChi ? humanChiOptions : [];
      s.humanActions.canPass = true;

      s.pendingCallContext = {
        discarderSeat: discarderSeat,
        tileObj: tileObj,
        wasRiichiDeclare: wasRiichiDeclare,
        humanRonEval: humanRonEval,
        humanChiOptions: humanChiOptions,
        cpuRonCandidates: cpuRonCandidates,
        cpuPonOrKanCandidate: cpuPonOrKanCandidate,
        cpuChiCandidate: cpuChiCandidate
      };

      var prompts = [];
      if (s.humanActions.canRon) prompts.push('ロン');
      if (s.humanActions.canPon) prompts.push('ポン');
      if (s.humanActions.canKan) prompts.push('カン');
      if (s.humanActions.canChi) prompts.push('チー');
      s.statusMessage = s.players[discarderSeat].name + ' の ' + tileObj.name + ' に対して ' + prompts.join(' / ') + ' が可能です';
      this._emit();
      if (!isTutorial && this.humanAutoWin && humanCanRon) {
        this._schedule(function () {
          this.humanRon();
        }, this.fixedDelayMs !== null ? this.fixedDelayMs : 180);
      }
      return;
    }

    this._resolveCallDecisions({
      discarderSeat: discarderSeat,
      tileObj: tileObj,
      wasRiichiDeclare: wasRiichiDeclare,
      humanDecision: null,
      cpuRonCandidates: cpuRonCandidates,
      cpuPonOrKanCandidate: cpuPonOrKanCandidate,
      cpuChiCandidate: cpuChiCandidate
    });
  };

  /**
   * 割り込み解決（ダブロン・トリロン対応、途中流局：四風連打・四家立直・四槓散了判定含む）
   */
  GameController.prototype._resolveCallDecisions = function (ctx) {
    var s = this.state;
    var discarderSeat = ctx.discarderSeat;
    var tileObj = ctx.tileObj;
    var humanDec = ctx.humanDecision;

    s.pendingCallContext = null;
    s.humanActions = this._emptyHumanActions();

    // === 優先1: ロン（ダブロン・トリロン対応！）===
    var ronList = ctx.cpuRonCandidates.slice();
    if (humanDec && humanDec.type === 'ron' && ctx.humanRonEval) {
      ronList.push({ seat: 0, evalResult: ctx.humanRonEval });
    }
    if (ronList.length > 0) {
      ronList.sort(function (a, b) {
        return ((a.seat - discarderSeat + 4) % 4) - ((b.seat - discarderSeat + 4) % 4);
      });

      if (ctx.wasRiichiDeclare) {
        var discPlayer = s.players[discarderSeat];
        discPlayer.isRiichi = false;
        discPlayer.isDoubleRiichi = false;
        discPlayer.ippatsuEligible = false;
        discPlayer.score += 1000;
        s.riichiSticks = Math.max(0, s.riichiSticks - 1);
      }

      this._executeMultiRon(ronList, discarderSeat, tileObj, false);
      return;
    }

    // ロン見逃し記録
    for (var offset = 1; offset <= 3; offset++) {
      var pSeat = (discarderSeat + offset) % 4;
      var pl = s.players[pSeat];
      pl.sameTurnDiscards.push(tileObj.code);
      if (pl.isRiichi) {
        pl.riichiMissedTiles.push(tileObj.code);
      }
    }

    // 途中流局チェック（ロン不成立後・鳴き前／後）
    if (!s.scenario) {
      // 四家立直（全員リーチ成立）
      if (ctx.wasRiichiDeclare && s.players.every(function (p) { return p.isRiichi; })) {
        this._finishByAbortiveDraw('suucha_riichi', '途中流局（四家立直）', '4人全員がリーチを宣言したため流局となりました');
        return;
      }
      // 四槓散了（2人以上で計4回のカンが成立し、4回目カン後の打牌にロンがなかった）
      if (s.kanCount >= 4 && s.kanOwners.length >= 2) {
        this._finishByAbortiveDraw('suukaikan', '途中流局（四槓散了）', '2人以上で合計4回のカンが行われたため流局となりました');
        return;
      }
      // 四風連打（鳴きなし第1巡目に4人連続で同じ風牌を捨てた）
      if (!s.anyCallMade && s.firstRoundWinds.length === 4) {
        var w0 = s.firstRoundWinds[0];
        if (w0 >= 27 && w0 <= 30 && s.firstRoundWinds.every(function (w) { return w === w0; })) {
          this._finishByAbortiveDraw('suufon_renda', '途中流局（四風連打）', '1巡目に4人連続で同じ風牌が捨てられたため流局となりました');
          return;
        }
      }
    }

    // === 優先2: ポン・大明槓 ===
    if (humanDec && humanDec.type === 'daiminkan') {
      this._executeDaiminkan(0, discarderSeat, tileObj, ctx.wasRiichiDeclare);
      return;
    }
    if (humanDec && humanDec.type === 'pon') {
      this._executePon(0, discarderSeat, tileObj, ctx.wasRiichiDeclare);
      return;
    }
    if (ctx.cpuPonOrKanCandidate) {
      var callSeat = ctx.cpuPonOrKanCandidate.seat;
      var callType = ctx.cpuPonOrKanCandidate.type;
      s.phase = 'PLAYING_CPU';
      this._emit();
      this._schedule(function () {
        if (callType === 'daiminkan') {
          this._executeDaiminkan(callSeat, discarderSeat, tileObj, ctx.wasRiichiDeclare);
        } else {
          this._executePon(callSeat, discarderSeat, tileObj, ctx.wasRiichiDeclare);
        }
      }, this.fixedDelayMs !== null ? this.fixedDelayMs : 280);
      return;
    }

    // === 優先3: チー ===
    if (humanDec && humanDec.type === 'chi' && humanDec.option) {
      this._executeChi(0, discarderSeat, tileObj, humanDec.option, ctx.wasRiichiDeclare);
      return;
    }
    if (ctx.cpuChiCandidate) {
      var chiSeat = ctx.cpuChiCandidate.seat;
      var chiOpt = ctx.cpuChiCandidate.option;
      s.phase = 'PLAYING_CPU';
      this._emit();
      this._schedule(function () {
        this._executeChi(chiSeat, discarderSeat, tileObj, chiOpt, ctx.wasRiichiDeclare);
      }, this.fixedDelayMs !== null ? this.fixedDelayMs : 280);
      return;
    }

    // === 割り込みなし：次のプレイヤーのツモへ（残り0枚なら流局） ===
    if (s.wall.length <= 0) {
      this._finishByRyukyoku();
      return;
    }

    var nextSeat = (discarderSeat + 1) % 4;
    s.phase = 'PLAYING_CPU';
    this._emit();

    var nextIsHuman = nextSeat === 0;
    this._schedule(function () {
      this._beginTurnDraw(nextSeat);
    }, this.fixedDelayMs !== null ? this.fixedDelayMs : (nextIsHuman ? 260 : 320));
  };

  // =========================================================================
  // カン（大明槓・暗槓・加槓）＆ 槍槓（チャンカン）判定
  // =========================================================================

  GameController.prototype._recordKanOwner = function (seat) {
    if (this.state.kanOwners.indexOf(seat) === -1) {
      this.state.kanOwners.push(seat);
    }
  };

  GameController.prototype._drawRinshanAfterKan = function (seat) {
    var s = this.state;
    s.kanCount++;
    this._recordKanOwner(seat);

    if (s.kanCount < s.doraPool.length) {
      var newInd = s.doraPool[s.kanCount];
      s.doraIndicators.push(newInd);
      s.doraTiles.push(Tiles.getDoraFromIndicator(newInd));
    }

    var rinshan = s.rinshanTiles.shift();
    if (s.wall.length > 0) {
      s.deadWallPadding.push(s.wall.pop());
    }

    if (!rinshan) {
      this._finishByRyukyoku();
      return;
    }

    this._beginTurnDraw(seat, rinshan, true);
  };

  /**
   * 加槓・暗槓に対する槍槓ロン割り込みチェック（暗槓は国士無双のみ槍槓可）
   */
  GameController.prototype._checkChankanBeforeKan = function (kanSeat, kanTile, isAnkan, onNoChankan) {
    var s = this.state;
    var cpuRons = [];
    var humanRonEval = null;

    for (var offset = 1; offset <= 3; offset++) {
      var pSeat = (kanSeat + offset) % 4;
      var p = s.players[pSeat];

      var furiten = Engine.isFuriten({
        hand: p.hand,
        melds: p.melds,
        discards: p.discards.map(function (d) { return d.tile; }),
        sameTurnDiscards: p.sameTurnDiscards,
        isRiichi: p.isRiichi,
        riichiMissedTiles: p.riichiMissedTiles
      });
      if (furiten) continue;

      var ev = Engine.evaluateHand({
        hand: p.hand,
        winTile: kanTile,
        melds: p.melds,
        isTsumo: false,
        isRiichi: p.isRiichi,
        isDoubleRiichi: p.isDoubleRiichi,
        isIppatsu: p.ippatsuEligible,
        isChankan: !isAnkan, // 暗槓への国士槍槓は役満
        isDealer: p.isDealer,
        roundWind: s.roundWind,
        seatWind: p.seatWind,
        doraIndicators: s.doraIndicators,
        uraDoraIndicators: this._getUraIndicatorsForPlayer(p)
      });

      if (!ev.canWin) continue;
      if (isAnkan) {
        var isKokushi = ev.yaku.some(function (y) { return y.id === 'kokushi' || y.id === 'kokushi_13'; });
        if (!isKokushi) continue;
      }

      if (p.isHuman) {
        humanRonEval = ev;
      } else if (!(s.scenario && s.scenario.disableCpuWins) && AI.shouldRon(p, ev, s)) {
        cpuRons.push({ seat: pSeat, evalResult: ev });
      }
    }

    if (humanRonEval) {
      s.phase = 'WAIT_HUMAN_CALL';
      s.humanActions = this._emptyHumanActions();
      s.humanActions.canRon = true;
      s.humanActions.canPass = true;
      s.lastDiscard = { seat: kanSeat, tile: kanTile, isRiichiDeclare: false };
      s.pendingChankanContext = {
        kanSeat: kanSeat,
        kanTile: kanTile,
        humanRonEval: humanRonEval,
        cpuRons: cpuRons,
        onNoChankan: onNoChankan
      };
      s.statusMessage = s.players[kanSeat].name + ' のカン（' + kanTile.name + '）に対して槍槓ロンが可能です。';
      this._emit();
      return;
    }

    if (cpuRons.length > 0) {
      cpuRons.sort(function (a, b) {
        return ((a.seat - kanSeat + 4) % 4) - ((b.seat - kanSeat + 4) % 4);
      });
      this._executeMultiRon(cpuRons, kanSeat, kanTile, true);
      return;
    }

    onNoChankan.call(this);
  };

  GameController.prototype._resolveChankanDecision = function (humanRons) {
    var s = this.state;
    var ctx = s.pendingChankanContext;
    if (!ctx) return;
    s.pendingChankanContext = null;
    s.humanActions = this._emptyHumanActions();

    var ronList = ctx.cpuRons.slice();
    if (humanRons && ctx.humanRonEval) {
      ronList.push({ seat: 0, evalResult: ctx.humanRonEval });
    }
    if (ronList.length > 0) {
      ronList.sort(function (a, b) {
        return ((a.seat - ctx.kanSeat + 4) % 4) - ((b.seat - ctx.kanSeat + 4) % 4);
      });
      this._executeMultiRon(ronList, ctx.kanSeat, ctx.kanTile, true);
      return;
    }

    // 見逃しフリテン記録
    var h = s.players[0];
    h.sameTurnDiscards.push(ctx.kanTile.code);
    if (h.isRiichi) h.riichiMissedTiles.push(ctx.kanTile.code);

    ctx.onNoChankan.call(this);
  };

  GameController.prototype._executeDaiminkan = function (callerSeat, fromSeat, tileObj, wasRiichiDeclare) {
    var s = this.state;
    var caller = s.players[callerSeat];
    var fromPlayer = s.players[fromSeat];

    s.anyCallMade = true;
    this._clearAllIppatsu();

    if (fromPlayer.discards.length > 0) {
      fromPlayer.discards[fromPlayer.discards.length - 1].wasCalled = true;
    }
    if (wasRiichiDeclare) {
      fromPlayer.riichiTilePending = true;
    }

    var taken = [];
    for (var i = caller.hand.length - 1; i >= 0 && taken.length < 3; i--) {
      if (caller.hand[i].typeId === tileObj.typeId) {
        taken.push(caller.hand.splice(i, 1)[0]);
      }
    }

    caller.melds.push({
      type: 'daiminkan',
      tiles: Tiles.sortTiles(taken.concat([tileObj])),
      calledTile: tileObj,
      fromSeat: fromSeat,
      open: true
    });
    caller.sameTurnDiscards = [];
    caller.drawnTile = null;

    s.currentTurn = callerSeat;
    s.statusMessage = caller.name + ' が ' + tileObj.name + ' をカン（大明槓）しました。';
    this._shout(callerSeat, 'kan', 'カン！');

    this._drawRinshanAfterKan(callerSeat);
  };

  GameController.prototype._startAnkanWithChankanCheck = function (seat, typeId) {
    var s = this.state;
    var player = s.players[seat];
    var sampleTile = (player.drawnTile && player.drawnTile.typeId === typeId)
      ? player.drawnTile
      : this._findTileInHand(player.hand, typeId);

    this._checkChankanBeforeKan(seat, sampleTile, true, function () {
      this._executeAnkan(seat, typeId);
    });
  };

  GameController.prototype._executeAnkan = function (seat, typeId) {
    var s = this.state;
    var player = s.players[seat];
    s.anyCallMade = true;
    this._clearAllIppatsu();

    var taken = [];
    if (player.drawnTile && player.drawnTile.typeId === typeId) {
      taken.push(player.drawnTile);
      player.drawnTile = null;
    }
    for (var i = player.hand.length - 1; i >= 0 && taken.length < 4; i--) {
      if (player.hand[i].typeId === typeId) {
        taken.push(player.hand.splice(i, 1)[0]);
      }
    }
    if (player.drawnTile) {
      player.hand.push(player.drawnTile);
      player.drawnTile = null;
    }
    player.hand = Tiles.sortTiles(player.hand);

    player.melds.push({
      type: 'ankan',
      tiles: Tiles.sortTiles(taken),
      open: false
    });
    player.sameTurnDiscards = [];

    s.statusMessage = player.name + ' が ' + Tiles.getTileType(typeId).name + ' を暗槓しました。';
    this._shout(seat, 'kan', 'カン！');

    this._drawRinshanAfterKan(seat);
  };

  GameController.prototype._startKakanWithChankanCheck = function (seat, meldIndex, typeId) {
    var s = this.state;
    var player = s.players[seat];
    var addedTile = (player.drawnTile && player.drawnTile.typeId === typeId)
      ? player.drawnTile
      : this._findTileInHand(player.hand, typeId);

    this._checkChankanBeforeKan(seat, addedTile, false, function () {
      this._executeKakan(seat, meldIndex, typeId);
    });
  };

  GameController.prototype._executeKakan = function (seat, meldIndex, typeId) {
    var s = this.state;
    var player = s.players[seat];
    s.anyCallMade = true;
    this._clearAllIppatsu();

    var addedTile = null;
    if (player.drawnTile && player.drawnTile.typeId === typeId) {
      addedTile = player.drawnTile;
      player.drawnTile = null;
    } else {
      for (var i = player.hand.length - 1; i >= 0; i--) {
        if (player.hand[i].typeId === typeId) {
          addedTile = player.hand.splice(i, 1)[0];
          break;
        }
      }
      if (player.drawnTile) {
        player.hand.push(player.drawnTile);
        player.drawnTile = null;
      }
      player.hand = Tiles.sortTiles(player.hand);
    }

    var targetMeld = player.melds[meldIndex];
    if (targetMeld && addedTile) {
      targetMeld.type = 'kakan';
      targetMeld.kakanTile = addedTile;
      targetMeld.tiles = Tiles.sortTiles(targetMeld.tiles.concat([addedTile]));
      targetMeld.open = true;
    }
    player.sameTurnDiscards = [];

    s.statusMessage = player.name + ' が ' + Tiles.getTileType(typeId).name + ' を加槓しました。';
    this._shout(seat, 'kan', 'カン！');

    this._drawRinshanAfterKan(seat);
  };

  GameController.prototype._executePon = function (callerSeat, fromSeat, tileObj, wasRiichiDeclare) {
    var s = this.state;
    var caller = s.players[callerSeat];
    var fromPlayer = s.players[fromSeat];

    s.anyCallMade = true;
    this._clearAllIppatsu();

    if (fromPlayer.discards.length > 0) {
      fromPlayer.discards[fromPlayer.discards.length - 1].wasCalled = true;
    }
    if (wasRiichiDeclare) {
      fromPlayer.riichiTilePending = true;
    }

    var taken = [];
    for (var i = caller.hand.length - 1; i >= 0 && taken.length < 2; i--) {
      if (caller.hand[i].typeId === tileObj.typeId) {
        taken.push(caller.hand.splice(i, 1)[0]);
      }
    }

    caller.melds.push({
      type: 'pon',
      tiles: Tiles.sortTiles(taken.concat([tileObj])),
      calledTile: tileObj,
      fromSeat: fromSeat,
      open: true
    });
    caller.sameTurnDiscards = [];
    caller.drawnTile = null;

    s.currentTurn = callerSeat;
    s.forbiddenDiscardTypeIds = [tileObj.typeId];
    s.statusMessage = caller.name + ' が ' + tileObj.name + ' をポンしました。';
    this._shout(callerSeat, 'pon', 'ポン！');

    this._afterMeldWaitDiscard(callerSeat);
  };

  GameController.prototype._executeChi = function (callerSeat, fromSeat, tileObj, chiOption, wasRiichiDeclare) {
    var s = this.state;
    var caller = s.players[callerSeat];
    var fromPlayer = s.players[fromSeat];

    s.anyCallMade = true;
    this._clearAllIppatsu();

    if (fromPlayer.discards.length > 0) {
      fromPlayer.discards[fromPlayer.discards.length - 1].wasCalled = true;
    }
    if (wasRiichiDeclare) {
      fromPlayer.riichiTilePending = true;
    }

    var used = [];
    for (var u = 0; u < chiOption.useTiles.length; u++) {
      var targetId = chiOption.useTiles[u].id;
      for (var i = 0; i < caller.hand.length; i++) {
        if (caller.hand[i].id === targetId) {
          used.push(caller.hand.splice(i, 1)[0]);
          break;
        }
      }
    }

    var meldTiles = Tiles.sortTiles(used.concat([tileObj]));
    caller.melds.push({
      type: 'chi',
      tiles: meldTiles,
      calledTile: tileObj,
      fromSeat: fromSeat,
      open: true
    });
    caller.sameTurnDiscards = [];
    caller.drawnTile = null;

    // 現物＋筋食い替え禁止
    var forbidden = [tileObj.typeId];
    var minId = meldTiles[0].typeId;
    var maxId = meldTiles[2].typeId;
    if (tileObj.typeId === minId && (maxId % 9) < 8) {
      forbidden.push(maxId + 1);
    } else if (tileObj.typeId === maxId && (minId % 9) > 0) {
      forbidden.push(minId - 1);
    }

    s.currentTurn = callerSeat;
    s.forbiddenDiscardTypeIds = forbidden;
    s.statusMessage = caller.name + ' が ' + tileObj.name + ' をチーしました。';
    this._shout(callerSeat, 'chi', 'チー！');

    this._afterMeldWaitDiscard(callerSeat);
  };

  GameController.prototype._afterMeldWaitDiscard = function (seat) {
    var s = this.state;
    var player = s.players[seat];

    var hasLegalDiscard = player.hand.some(function (t) {
      return s.forbiddenDiscardTypeIds.indexOf(t.typeId) === -1;
    });
    if (!hasLegalDiscard) {
      s.forbiddenDiscardTypeIds = [];
    }

    if (player.isHuman) {
      s.phase = 'WAIT_HUMAN_DISCARD';
      s.humanActions = this._emptyHumanActions();
      s.statusMessage = '鳴きが完了しました。切る牌を選んでください。';
      this._emit();
      return;
    }

    s.phase = 'PLAYING_CPU';
    this._emit();
    this._schedule(function () {
      var chosen = AI.chooseDiscard(player, s, s.forbiddenDiscardTypeIds);
      this._executeDiscard(seat, chosen || player.hand[0], false);
    });
  };

  // =========================================================================
  // 決着処理（ツモ・単/ダブ/トリロン・流し満貫・荒牌流局・途中流局）
  // =========================================================================

  GameController.prototype._executeTsumo = function (winnerSeat, evalResult) {
    var s = this.state;
    var winner = s.players[winnerSeat];
    var winTile = winner.drawnTile;

    this._shout(winnerSeat, 'tsumo', 'ツモ！');

    var beforeScores = s.players.map(function (p) { return p.score; });
    var deltas = [0, 0, 0, 0];
    var honbaPerPlayer = s.honba * 100;
    var riichiBonus = s.riichiSticks * 1000;
    var collected = 0;

    for (var i = 0; i < 4; i++) {
      if (i === winnerSeat) continue;
      var pay = winner.isDealer
        ? (evalResult.payment.tsumoAll + honbaPerPlayer)
        : ((s.players[i].isDealer ? evalResult.payment.tsumoDealer : evalResult.payment.tsumoChild) + honbaPerPlayer);
      deltas[i] = -pay;
      s.players[i].score -= pay;
      collected += pay;
    }

    deltas[winnerSeat] = collected + riichiBonus;
    winner.score += deltas[winnerSeat];

    var usedRiichiSticks = s.riichiSticks;
    var usedHonba = s.honba;
    s.riichiSticks = 0;

    var uraInds = this._getUraIndicatorsForPlayer(winner);

    var tsumoRank = evalResult.isYakuman
      ? evalResult.rankName
      : (evalResult.limitName || (evalResult.fu + '符' + evalResult.totalHan + '飜'));
    var tsumoBanner = (winnerSeat === 0 ? 'あなたの ツモ！' : (winner.name + ' が ツモ！')) +
      '（' + tsumoRank + ' ' + Number(evalResult.totalPoints).toLocaleString('ja-JP') + '点）';

    this._finalizeRound({
      type: 'tsumo',
      title: 'ツモ和了！',
      statusBanner: tsumoBanner,
      winnerSeat: winnerSeat,
      winners: [{
        seat: winnerSeat,
        hand: winner.hand.slice(),
        melds: winner.melds.slice(),
        evalResult: evalResult
      }],
      loserSeat: null,
      winTile: winTile,
      hand: winner.hand.slice(),
      melds: winner.melds.slice(),
      evalResult: evalResult,
      uraDoraIndicators: uraInds,
      uraDoraTiles: uraInds.map(Tiles.getDoraFromIndicator),
      beforeScores: beforeScores,
      deltas: deltas,
      afterScores: s.players.map(function (p) { return p.score; }),
      riichiBonus: riichiBonus,
      usedRiichiSticks: usedRiichiSticks,
      honbaBonus: usedHonba * 300,
      usedHonba: usedHonba,
      isDealerWin: winner.isDealer
    });
  };

  /**
   * ロン和了（単ロン・ダブロン・トリロン対応：供託＆本場は放銃者からツモ順最寄りの上家取り）
   */
  GameController.prototype._executeMultiRon = function (ronList, loserSeat, winTile, isChankan) {
    var s = this.state;
    var loser = s.players[loserSeat];
    var primary = ronList[0];

    var shoutText = ronList.length === 3 ? 'トリプルロン！' : (ronList.length === 2 ? 'ダブルロン！' : (isChankan ? '槍槓ロン！' : 'ロン！'));
    var ronSeats = ronList.map(function (item) { return item.seat; });
    this._shout(primary.seat, 'ron', shoutText, {
      seats: ronSeats,
      perSeatText: isChankan ? '槍槓ロン！' : 'ロン！'
    });

    var beforeScores = s.players.map(function (p) { return p.score; });
    var deltas = [0, 0, 0, 0];
    var honbaBonus = s.honba * 300;
    var riichiBonus = s.riichiSticks * 1000;
    var winnersPayload = [];
    var isDealerWin = false;
    var anyRiichiWinner = false;

    for (var i = 0; i < ronList.length; i++) {
      var item = ronList[i];
      var wPlayer = s.players[item.seat];
      if (wPlayer.isDealer) isDealerWin = true;
      if (wPlayer.isRiichi || wPlayer.isDoubleRiichi) anyRiichiWinner = true;

      var basePay = item.evalResult.totalPoints;
      var extraHonba = i === 0 ? honbaBonus : 0;
      var extraRiichi = i === 0 ? riichiBonus : 0;

      deltas[loserSeat] -= (basePay + extraHonba);
      loser.score -= (basePay + extraHonba);

      deltas[item.seat] += (basePay + extraHonba + extraRiichi);
      wPlayer.score += (basePay + extraHonba + extraRiichi);

      winnersPayload.push({
        seat: item.seat,
        hand: wPlayer.hand.slice(),
        melds: wPlayer.melds.slice(),
        evalResult: item.evalResult
      });
    }

    var usedRiichiSticks = s.riichiSticks;
    var usedHonba = s.honba;
    s.riichiSticks = 0;

    var primaryWinner = s.players[primary.seat];
    var uraInds = anyRiichiWinner ? s.uraDoraPool.slice(0, s.doraIndicators.length) : [];

    var ronNames = ronList.map(function (it) { return s.players[it.seat].name; }).join('・');
    var pEv = primary.evalResult;
    var pRank = pEv.isYakuman ? pEv.rankName : (pEv.limitName || (pEv.fu + '符' + pEv.totalHan + '飜'));
    var ronBanner = ronList.length > 1
      ? (ronNames + ' が ' + shoutText)
      : ((primary.seat === 0 ? 'あなたの ロン！' : (primaryWinner.name + ' が ロン！')) +
          '（' + pRank + ' ' + Number(pEv.totalPoints).toLocaleString('ja-JP') + '点）');

    this._finalizeRound({
      type: 'ron',
      title: ronList.length === 3 ? 'トリプルロン和了！' : (ronList.length === 2 ? 'ダブルロン和了！' : 'ロン和了！'),
      statusBanner: ronBanner,
      winnerSeat: primary.seat,
      winners: winnersPayload,
      loserSeat: loserSeat,
      winTile: winTile,
      hand: primaryWinner.hand.slice(),
      melds: primaryWinner.melds.slice(),
      evalResult: primary.evalResult,
      uraDoraIndicators: uraInds,
      uraDoraTiles: uraInds.map(Tiles.getDoraFromIndicator),
      beforeScores: beforeScores,
      deltas: deltas,
      afterScores: s.players.map(function (p) { return p.score; }),
      riichiBonus: riichiBonus,
      usedRiichiSticks: usedRiichiSticks,
      honbaBonus: honbaBonus,
      usedHonba: usedHonba,
      isDealerWin: isDealerWin
    });
  };

  /**
   * 途中流局（九種九牌・四風連打・四家立直・四槓散了）
   */
  GameController.prototype._finishByAbortiveDraw = function (abortReason, title, detailMessage) {
    var s = this.state;
    var scores = s.players.map(function (p) { return p.score; });
    var abortShortMap = {
      kyuushu: '九種九牌',
      suufon_renda: '四風連打',
      suucha_riichi: '四家立直',
      suukaikan: '四槓散了'
    };
    this._shout(null, 'abortive', abortShortMap[abortReason] || '途中流局');

    this._finalizeRound({
      type: 'abortive_draw',
      abortReason: abortReason,
      title: title,
      statusBanner: title,
      detailMessage: detailMessage,
      winnerSeat: null,
      loserSeat: null,
      tenpaiSeats: [],
      notenSeats: [0, 1, 2, 3],
      waitMap: {},
      beforeScores: scores.slice(),
      deltas: [0, 0, 0, 0],
      afterScores: scores.slice(),
      dealerTenpai: true, // 途中流局は常に親連荘＋本場+1
      isAbortive: true
    });
  };

  /**
   * 荒牌流局（流し満貫チェック＋ノーテン罰符計算）
   */
  GameController.prototype._finishByRyukyoku = function () {
    var s = this.state;
    var beforeScores = s.players.map(function (p) { return p.score; });
    var deltas = [0, 0, 0, 0];
    var tenpaiSeats = [];
    var notenSeats = [];
    var waitMap = {};
    var nagashiSeats = [];

    for (var i = 0; i < 4; i++) {
      var p = s.players[i];
      var waits = Engine.getWaitingTiles(p.hand, p.melds);
      waitMap[i] = waits;
      if (waits.length > 0) tenpaiSeats.push(i);
      else notenSeats.push(i);

      // 流し満貫判定：自分の捨て牌がすべて么九牌かつ一度も鳴かれていない
      if (p.discards.length > 0 && p.discards.every(function (d) { return d.tile.isYaochu && !d.wasCalled; })) {
        nagashiSeats.push(i);
      }
    }

    if (nagashiSeats.length > 0) {
      // 流し満貫精算（満貫ツモ払い・ノーテン罰符なし）
      for (var ni = 0; ni < nagashiSeats.length; ni++) {
        var nSeat = nagashiSeats[ni];
        var nPlayer = s.players[nSeat];
        var gained = 0;
        for (var o = 0; o < 4; o++) {
          if (o === nSeat) continue;
          var pay = nPlayer.isDealer ? 4000 : (s.players[o].isDealer ? 4000 : 2000);
          deltas[o] -= pay;
          s.players[o].score -= pay;
          gained += pay;
        }
        deltas[nSeat] += gained;
        nPlayer.score += gained;
      }
    } else if (tenpaiSeats.length > 0 && tenpaiSeats.length < 4) {
      var gain = 3000 / tenpaiSeats.length;
      var loss = 3000 / notenSeats.length;
      for (var t = 0; t < tenpaiSeats.length; t++) {
        deltas[tenpaiSeats[t]] = gain;
        s.players[tenpaiSeats[t]].score += gain;
      }
      for (var n = 0; n < notenSeats.length; n++) {
        deltas[notenSeats[n]] = -loss;
        s.players[notenSeats[n]].score -= loss;
      }
    }

    var dealerTenpai = tenpaiSeats.indexOf(s.dealerSeat) !== -1;
    var tenpaiHands = {};
    for (var th = 0; th < tenpaiSeats.length; th++) {
      var ts = tenpaiSeats[th];
      tenpaiHands[ts] = {
        hand: s.players[ts].hand.slice(),
        melds: s.players[ts].melds.slice()
      };
    }

    this._shout(null, 'ryukyoku', nagashiSeats.length > 0 ? '流し満貫！' : '流局');

    var ryuBanner = nagashiSeats.length > 0
      ? '流し満貫成立！'
      : (tenpaiSeats.length > 0
        ? '流局（テンパイ：' + tenpaiSeats.map(function (idx) { return s.players[idx].name; }).join('・') + '）'
        : '流局（全員ノーテン）');

    this._finalizeRound({
      type: 'ryukyoku',
      title: nagashiSeats.length > 0 ? '流局（流し満貫成立！）' : '流局（荒牌流局）',
      statusBanner: ryuBanner,
      nagashiSeats: nagashiSeats,
      winnerSeat: null,
      loserSeat: null,
      tenpaiSeats: tenpaiSeats,
      tenpaiHands: tenpaiHands,
      notenSeats: notenSeats,
      waitMap: waitMap,
      beforeScores: beforeScores,
      deltas: deltas,
      afterScores: s.players.map(function (p) { return p.score; }),
      dealerTenpai: dealerTenpai
    });
  };

  /**
   * 終局処理（1局 / 東風戦 / 半荘戦・オーラスアガリやめ・西入・トビ・ウマ計算）
   */
  GameController.prototype._finalizeRound = function (result) {
    var s = this.state;
    this._clearTimer();
    s.humanActions = this._emptyHumanActions();
    s.pendingCallContext = null;
    s.pendingChankanContext = null;

    var standings = s.players
      .map(function (p) {
        return { seat: p.seat, name: p.name, score: p.score, isHuman: p.isHuman };
      })
      .sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return a.seat - b.seat;
      })
      .map(function (row, rankIdx) {
        var umaPt = Math.round(((row.score - RETURN_SCORE) / 1000 + UMA_TABLE[rankIdx]) * 10) / 10;
        return Object.assign({}, row, { rank: rankIdx + 1, umaPoint: umaPt });
      });

    var hasTobi = s.players.some(function (p) { return p.score < 0; });
    var topScore = standings[0].score;
    var dealerIsTop = standings[0].seat === s.dealerSeat;
    var isMatchOver = false;
    var nextPlan = null;

    if (s.mode === 'one_hand') {
      isMatchOver = true;
    } else {
      // 東風戦: 東4局(3)がオーラス、南入最大南4局(7)
      // 半荘戦: 南4局(7)がオーラス、西入最大西4局(11)
      var allLastIdx = s.mode === 'hanchan' ? 7 : 3;
      var maxExtensionIdx = allLastIdx + 4;

      var nextRoundIndex = s.roundIndex;
      var nextDealer = s.dealerSeat;
      var nextHonba = s.honba;
      var dealerStays = false;

      if (result.type === 'abortive_draw') {
        nextHonba = s.honba + 1;
        dealerStays = true;
      } else if (result.type === 'ryukyoku') {
        nextHonba = s.honba + 1;
        if (result.dealerTenpai) {
          dealerStays = true;
        } else {
          nextRoundIndex = s.roundIndex + 1;
          nextDealer = (s.dealerSeat + 1) % 4;
        }
      } else {
        if (result.isDealerWin) {
          nextHonba = s.honba + 1;
          dealerStays = true;
        } else {
          nextHonba = 0;
          nextRoundIndex = s.roundIndex + 1;
          nextDealer = (s.dealerSeat + 1) % 4;
        }
      }

      if (hasTobi) {
        isMatchOver = true;
      } else if (s.roundIndex >= allLastIdx) {
        // オーラスまたは延長戦（南入・西入）
        if (dealerStays && result.type !== 'abortive_draw' && dealerIsTop && topScore >= RETURN_SCORE) {
          // オーラス親アガリやめ / テンパイやめ
          isMatchOver = true;
        } else if (!dealerStays && topScore >= RETURN_SCORE) {
          // 親流れ＆30,000点以上あり → 終局
          isMatchOver = true;
        } else if (nextRoundIndex > maxExtensionIdx) {
          // 延長戦最終局終了
          isMatchOver = true;
        }
      }

      if (!isMatchOver) {
        nextPlan = {
          roundIndex: nextRoundIndex,
          dealerSeat: nextDealer,
          honba: nextHonba,
          riichiSticks: s.riichiSticks
        };
      }
    }

    var nextInfo = nextPlan ? getRoundInfo(nextPlan.roundIndex) : null;
    result.roundLabel = s.roundLabel;
    result.doraIndicator = s.doraIndicator;
    result.doraTile = s.doraTile;
    result.doraIndicators = s.doraIndicators.slice();
    result.doraTiles = s.doraTiles.slice();
    result.standings = standings;
    result.isMatchOver = isMatchOver;
    result.mode = s.mode;
    result.nextRoundLabel = nextPlan
      ? (nextInfo.roundLabel + (nextPlan.honba > 0 ? ' ' + nextPlan.honba + '本場' : ''))
      : null;

    s.roundResult = result;
    s.nextRoundPlan = nextPlan;
    s.phase = isMatchOver ? 'MATCH_OVER' : 'ROUND_OVER';
    s.statusMessage = (result.statusBanner || result.title) + (isMatchOver ? '（対局終了）' : '');
    this._emit();
  };

  // =========================================================================
  // 人間プレイヤーアクション API
  // =========================================================================

  GameController.prototype.humanDiscard = function (tileId) {
    var s = this.state;
    if (s.phase !== 'WAIT_HUMAN_DISCARD') return false;

    var human = s.players[0];
    var target = null;

    if (human.drawnTile && human.drawnTile.id === tileId) {
      target = human.drawnTile;
    } else {
      for (var i = 0; i < human.hand.length; i++) {
        if (human.hand[i].id === tileId) { target = human.hand[i]; break; }
      }
    }
    if (!target) return false;

    if (s.humanActions.riichiSelecting) {
      if (s.humanActions.riichiDiscardTypeIds.indexOf(target.typeId) === -1) return false;
      this._executeDiscard(0, target, true);
      return true;
    }

    if (s.forbiddenDiscardTypeIds.indexOf(target.typeId) !== -1) {
      s.statusMessage = '食い替えになる牌は切れません。別の牌を選んでください。';
      this._emit();
      return false;
    }

    this._executeDiscard(0, target, false);
    return true;
  };

  GameController.prototype.humanToggleRiichi = function () {
    var s = this.state;
    if (s.phase !== 'WAIT_HUMAN_DISCARD' || !s.humanActions.canRiichi) return;
    s.humanActions.riichiSelecting = !s.humanActions.riichiSelecting;
    s.statusMessage = s.humanActions.riichiSelecting
      ? 'リーチ宣言：ハイライトされた牌から切る牌を選んでください。'
      : 'あなたの番です。切る牌を選んでください。';
    this._emit();
  };

  GameController.prototype.humanTsumo = function () {
    var s = this.state;
    if (
      (s.phase !== 'WAIT_HUMAN_DISCARD' && s.phase !== 'WAIT_HUMAN_TSUMO_ONLY') ||
      !s.humanActions.canTsumo
    ) {
      return;
    }

    var human = s.players[0];
    var isFirstNoCall = human.discards.length === 0 && !s.anyCallMade;
    var evalResult = Engine.evaluateHand({
      hand: human.hand,
      winTile: human.drawnTile,
      melds: human.melds,
      isTsumo: true,
      isRiichi: human.isRiichi,
      isDoubleRiichi: human.isDoubleRiichi,
      isIppatsu: human.ippatsuEligible,
      isRinshan: s.isLastDrawRinshan,
      isHaitei: !s.isLastDrawRinshan && s.wall.length === 0,
      isTenhou: isFirstNoCall && human.isDealer && s.turnCount === 1,
      isChiihou: isFirstNoCall && !human.isDealer,
      isDealer: human.isDealer,
      roundWind: s.roundWind,
      seatWind: human.seatWind,
      doraIndicators: s.doraIndicators,
      uraDoraIndicators: this._getUraIndicatorsForPlayer(human)
    });

    if (evalResult.canWin) {
      this._executeTsumo(0, evalResult);
    }
  };

  GameController.prototype.humanRon = function () {
    var s = this.state;
    if (s.phase !== 'WAIT_HUMAN_CALL' || !s.humanActions.canRon) return;
    if (s.pendingChankanContext) {
      this._resolveChankanDecision(true);
      return;
    }
    if (!s.pendingCallContext) return;
    var ctx = Object.assign({}, s.pendingCallContext, { humanDecision: { type: 'ron' } });
    this._resolveCallDecisions(ctx);
  };

  GameController.prototype.humanPon = function () {
    var s = this.state;
    if (s.phase !== 'WAIT_HUMAN_CALL' || !s.humanActions.canPon || !s.pendingCallContext) return;
    var ctx = Object.assign({}, s.pendingCallContext, { humanDecision: { type: 'pon' } });
    this._resolveCallDecisions(ctx);
  };

  GameController.prototype.humanChi = function (optionIndex) {
    var s = this.state;
    if (s.phase !== 'WAIT_HUMAN_CALL' || !s.humanActions.canChi || !s.pendingCallContext) return;
    var options = s.humanActions.chiOptions;
    if (options.length === 0) return;

    if (typeof optionIndex === 'number' && options[optionIndex]) {
      this._resolveCallDecisions(Object.assign({}, s.pendingCallContext, {
        humanDecision: { type: 'chi', option: options[optionIndex] }
      }));
      return;
    }
    if (options.length === 1) {
      this._resolveCallDecisions(Object.assign({}, s.pendingCallContext, {
        humanDecision: { type: 'chi', option: options[0] }
      }));
      return;
    }

    s.humanActions.chiSelecting = !s.humanActions.chiSelecting;
    s.statusMessage = s.humanActions.chiSelecting
      ? 'チーに使う2枚の組み合わせを選んでください'
      : '鳴きまたはスキップを選択してください';
    this._emit();
  };

  GameController.prototype.humanKan = function (optionIndex) {
    var s = this.state;

    if (s.phase === 'WAIT_HUMAN_CALL' && s.humanActions.canDaiminkan && s.pendingCallContext) {
      this._resolveCallDecisions(Object.assign({}, s.pendingCallContext, {
        humanDecision: { type: 'daiminkan' }
      }));
      return;
    }

    if ((s.phase === 'WAIT_HUMAN_DISCARD' || s.phase === 'WAIT_HUMAN_TSUMO_ONLY') && s.humanActions.canKan) {
      var opts = s.humanActions.kanOptions || [];
      if (opts.length === 0) return;

      var chosen = null;
      if (typeof optionIndex === 'number' && opts[optionIndex]) {
        chosen = opts[optionIndex];
      } else if (opts.length === 1) {
        chosen = opts[0];
      } else {
        s.humanActions.kanSelecting = !s.humanActions.kanSelecting;
        s.statusMessage = s.humanActions.kanSelecting
          ? 'カンする牌を選んでください。'
          : 'あなたの番です。切る牌を選んでください。';
        this._emit();
        return;
      }

      if (chosen.kind === 'ankan') {
        this._startAnkanWithChankanCheck(0, chosen.typeId);
      } else {
        this._startKakanWithChankanCheck(0, chosen.meldIndex, chosen.typeId);
      }
    }
  };

  GameController.prototype.humanKyuushu = function () {
    var s = this.state;
    if (s.phase !== 'WAIT_HUMAN_DISCARD' || !s.humanActions.canKyuushu) return;
    this._finishByAbortiveDraw('kyuushu', '途中流局（九種九牌）', 'あなたが九種九牌を宣言しました');
  };

  GameController.prototype.humanPass = function () {
    var s = this.state;
    if (s.phase === 'WAIT_HUMAN_TSUMO_ONLY') {
      var drawn = s.players[0].drawnTile;
      this._executeDiscard(0, drawn, false);
      return;
    }
    if (s.phase === 'WAIT_HUMAN_CALL') {
      if (s.pendingChankanContext) {
        this._resolveChankanDecision(false);
        return;
      }
      if (s.pendingCallContext) {
        this._resolveCallDecisions(Object.assign({}, s.pendingCallContext, { humanDecision: { type: 'pass' } }));
      }
    }
  };

  GameController.prototype._getSelfKanOptions = function (player) {
    var all = player.hand.slice();
    if (player.drawnTile) all.push(player.drawnTile);
    var options = [];

    var ankanIds = Engine.getAnkanTypeIds(all);
    for (var i = 0; i < ankanIds.length; i++) {
      var tid = ankanIds[i];
      var def = Tiles.getTileType(tid);
      options.push({ kind: 'ankan', typeId: tid, code: def.code, label: def.name + '（暗槓）' });
    }

    var kakanList = Engine.getKakanOptions(all, player.melds);
    for (var k = 0; k < kakanList.length; k++) {
      var item = kakanList[k];
      var kDef = Tiles.getTileType(item.typeId);
      options.push({ kind: 'kakan', meldIndex: item.meldIndex, typeId: item.typeId, code: kDef.code, label: kDef.name + '（加槓）' });
    }

    return options;
  };

  GameController.prototype._findTileInHand = function (hand, typeId) {
    for (var i = 0; i < hand.length; i++) {
      if (hand[i].typeId === typeId) return hand[i];
    }
    return null;
  };

  GameController.prototype._getChiOptions = function (hand, discardTile) {
    var tid = discardTile.typeId;
    if (tid >= 27) return [];

    var num = tid % 9;
    var patterns = [];
    if (num >= 2) patterns.push([tid - 2, tid - 1]);
    if (num >= 1 && num <= 7) patterns.push([tid - 1, tid + 1]);
    if (num <= 6) patterns.push([tid + 1, tid + 2]);

    var options = [];
    for (var p = 0; p < patterns.length; p++) {
      var t1 = this._findTileInHand(hand, patterns[p][0]);
      var t2 = this._findTileInHand(hand, patterns[p][1]);
      if (t1 && t2) {
        options.push({
          useTiles: [t1, t2],
          label: t1.name + '・' + t2.name,
          meldCodes: Tiles.sortTiles([t1, t2, discardTile]).map(function (x) { return x.code; })
        });
      }
    }
    return options;
  };

  Mahjong.Game = Object.freeze({
    GameController: GameController,
    INITIAL_SCORE: INITIAL_SCORE,
    RETURN_SCORE: RETURN_SCORE,
    UMA_TABLE: UMA_TABLE
  });
})(typeof window !== 'undefined' ? window : globalThis);
