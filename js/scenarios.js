/**
 * js/scenarios.js
 * 雀魂へそのまま移行できる「基本の型」全8ステップチュートリアル（基礎編4＋雀魂移行編4）
 * ＆ 基本役チャレンジ（10役）シナリオ定義
 * 進捗の localStorage 保存ユーティリティ含む
 *
 * 依存: js/tiles.js, js/engine.js
 * 名前空間: window.Mahjong.Scenarios
 * ES Modules 不使用（file:// プロトコルでそのまま動作）
 */
(function (root) {
  'use strict';

  var Mahjong = (root.Mahjong = root.Mahjong || {});
  var Tiles = Mahjong.Tiles;
  var Engine = Mahjong.Engine;

  if (!Tiles || !Engine) {
    throw new Error('Tiles and Engine must be loaded before js/scenarios.js');
  }

  var C = Tiles.CONSTANTS;
  var STORAGE_KEY = 'mahjong_learning_progress_v1';

  // =========================================================================
  // 進捗保存（localStorage・file:// 環境でも安全にフォールバック）
  // =========================================================================
  var memoryFallbackProgress = {
    tutorialCleared: {},
    challengeCleared: {}
  };

  function sanitizeFlagMap(obj) {
    var clean = {};
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return clean;
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (obj[k] === true) clean[k] = true;
    }
    return clean;
  }

  function loadProgress() {
    try {
      if (typeof root.localStorage !== 'undefined') {
        var raw = root.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return {
              tutorialCleared: sanitizeFlagMap(parsed.tutorialCleared),
              challengeCleared: sanitizeFlagMap(parsed.challengeCleared)
            };
          }
        }
      }
    } catch (e) {
      // ignore storage errors
    }
    return {
      tutorialCleared: sanitizeFlagMap(memoryFallbackProgress.tutorialCleared),
      challengeCleared: sanitizeFlagMap(memoryFallbackProgress.challengeCleared)
    };
  }

  function saveProgress(prog) {
    memoryFallbackProgress = {
      tutorialCleared: Object.assign({}, prog.tutorialCleared),
      challengeCleared: Object.assign({}, prog.challengeCleared)
    };
    try {
      if (typeof root.localStorage !== 'undefined') {
        root.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryFallbackProgress));
      }
    } catch (e) {
      // ignore storage errors
    }
  }

  function markTutorialCleared(stepId) {
    var prog = loadProgress();
    prog.tutorialCleared[stepId] = true;
    saveProgress(prog);
    return prog;
  }

  function markChallengeCleared(challengeId) {
    var prog = loadProgress();
    prog.challengeCleared[challengeId] = true;
    saveProgress(prog);
    return prog;
  }

  // =========================================================================
  // モードA：ステップ学習チュートリアル（全8ステップ：基礎編1〜4＋雀魂移行編5〜8）
  // =========================================================================
  var TUTORIAL_STEPS = [
    // =======================================================================
    // 【基礎編】アガリの仕組みと基本ルール（Step 1〜4）
    // =======================================================================

    // Step 1：ゴールを知ろう「4セット＋1ペア」
    {
      id: 'step1',
      stepNumber: 1,
      category: 'basic',
      categoryLabel: '基礎編',
      skillTag: '4セット1ペア',
      title: 'Step 1：基本の形（4セット＋1ペア）',
      shortTitle: '基本の形（4セット＋1ペア）',
      subtitle: '色分けガイドを見ながら、3枚組×4と2枚組×1で14枚を揃えます。',
      roundLabel: 'チュートリアル Step 1',
      enableSetGuide: true,
      doraIndicator: '1m',
      dealerSeat: 0,
      playerHand: '234m 555p 66m 3s 7s 3z 4z 9p',
      seatDrawQueues: {
        0: ['4s', '8s', '6s', '1p', '5s', '2s'],
        1: ['1z', '9m', '2z', '8p', '6z'],
        2: ['2z', '1s', '9s', '8p', '7z'],
        3: ['1z', '6z', '7z', '9m', '2z']
      },
      scriptedCpuDiscards: {
        1: ['1z', '9m', '2z', '8p', '6z'],
        2: ['2z', '1s', '9s', '8p', '7z'],
        3: ['1z', '6z', '7z', '9m', '2z']
      },
      disableCpuCalls: true,
      disableCpuWins: true,
      disableCpuRiichi: true,
      briefing: {
        headline: '麻雀のアガリ形は「3枚組×4 ＋ 2枚組×1 ＝ 14枚」です。',
        points: [
          '3枚組（面子）は「連続した3枚（順子）」または「同じ牌3枚（刻子）」の2種類です。',
          '手牌下の色分け（緑＝完成3枚組、青＝2枚ペア、黄＝あと1枚、灰＝孤立）を見て不要な牌を切ります。'
        ],
        diagrams: [
          { label: '連続3枚（順子）', tiles: ['2m', '3m', '4m'], tone: 'good', note: '緑バー' },
          { label: '同じ牌3枚（刻子）', tiles: ['5p', '5p', '5p'], tone: 'good', note: '緑バー' },
          { label: '同じ牌2枚（雀頭）', tiles: ['6m', '6m'], tone: 'safe', note: '青バー' }
        ]
      },
      takeaways: [
        'アガリの基本形は「3枚組（順子・刻子）×4 ＋ 2枚組（雀頭）×1」の14枚です。',
        '仲間がいない孤立牌（灰バー）から切っていくと、テンパイに近づきます。',
        'アガると役ごとに強さポイント（飜＝ハン）が加算され、合計が多いほど高得点になります。'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        var wrongTileFeedbackStep1 = function (tileObj) {
          var code = tileObj.code;
          if (code === '6m') return '「六萬」は青バーの2枚組（雀頭）です。灰バーの孤立牌を選んでください。';
          if (code === '2m' || code === '3m' || code === '4m') return '「' + tileObj.name + '」は完成した3枚組（二三四萬）です。灰バーの孤立牌を選んでください。';
          if (code === '5p') return '「五筒」は完成した3枚組（刻子）です。灰バーの孤立牌を選んでください。';
          if (code === '6s' || code === '7s' || code === '8s' || code === '3s' || code === '4s') {
            return '「' + tileObj.name + '」は索子の組に使う牌です。灰バーの孤立牌を選んでください。';
          }
          return '「' + tileObj.name + '」を切ると形が崩れます。下の灰バー（孤立）の牌を選んでください。';
        };

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (snap.humanActions.canTsumo) {
            return {
              phaseLabel: 'ツモ和了',
              turnProgress: '5 / 5 巡目',
              message: '五索を引いて「3枚組×4＋2枚組×1」が完成しました。「ツモ」ボタンを押してアガります。',
              highlightTileCode: null,
              highlightAction: 'tsumo',
              allowedTileCodes: [],
              allowedActions: ['tsumo'],
              getWrongTileFeedback: function () { return 'アガリ形が完成しています。「ツモ」ボタンを押してください。'; },
              getWrongActionFeedback: function () { return '「ツモ」ボタンを押してアガリを完了してください。'; }
            };
          }
          if (dCount === 0) {
            return {
              phaseLabel: 'ガイド付き（前半）',
              turnProgress: '1 / 5 巡目',
              message: '緑＝3枚組、青＝ペア、黄＝あと1枚、灰＝孤立です。まず灰バーの字牌「西」を切ります。',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: [],
              getWrongTileFeedback: wrongTileFeedbackStep1,
              getWrongActionFeedback: function () { return 'ハイライトされた「西」を選んで切ってください。'; }
            };
          }
          if (dCount === 1) {
            return {
              phaseLabel: 'ガイド付き（前半）',
              turnProgress: '2 / 5 巡目',
              message: '八索を引いて「七八索」が黄バーになりました。もう1枚の孤立字牌「北」を切ります。',
              highlightTileCode: '4z',
              highlightAction: null,
              allowedTileCodes: ['4z'],
              allowedActions: [],
              getWrongTileFeedback: wrongTileFeedbackStep1,
              getWrongActionFeedback: function () { return 'ハイライトされた「北」を選んで切ってください。'; }
            };
          }
          if (dCount === 2) {
            return {
              phaseLabel: '自力選択（後半）',
              turnProgress: '3 / 5 巡目',
              message: '「六七八索」が完成しました。ここからはハイライトなしで、灰バーの孤立牌を選んで切ってください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['9p'],
              allowedActions: [],
              getWrongTileFeedback: wrongTileFeedbackStep1,
              getWrongActionFeedback: function () { return '灰バーの孤立牌を選んでテンパイにしてください。'; }
            };
          }
          return {
            phaseLabel: '自力選択（後半）',
            turnProgress: '4 / 5 巡目',
            message: 'テンパイ（待ち：二索・五索）です。テンパイを崩さない灰バーの牌を選んで切ってください。',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: ['1p'],
            allowedActions: [],
            getWrongTileFeedback: wrongTileFeedbackStep1,
            getWrongActionFeedback: function (act) {
              if (act === 'riichi') return 'リーチは Step 2 で練習します。今は不要な灰バーの牌を切ってください。';
              return 'テンパイを崩さない灰バーの牌を選んで切ってください。';
            }
          };
        }

        return {
          phaseLabel: dCount < 2 ? 'ガイド付き（前半）' : '自力選択（後半）',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: dCount >= 3 ? 'テンパイです。二索・五索を待ちます。' : '他家の手番です。',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 2：捨て牌の順番とリーチ
    {
      id: 'step2',
      stepNumber: 2,
      category: 'basic',
      categoryLabel: '基礎編',
      skillTag: '捨て牌の順・リーチ',
      title: 'Step 2：捨て牌の順番とリーチ',
      shortTitle: '捨て牌の順番とリーチ',
      subtitle: '孤立牌を切る順番を覚え、待ちが広い両面待ちでリーチを宣言します。',
      roundLabel: 'チュートリアル Step 2',
      enableSetGuide: true,
      doraIndicator: '2p',
      uraDoraIndicator: '8p',
      dealerSeat: 0,
      playerHand: '123m 45p 78s 99p 46m 3z 1s',
      seatDrawQueues: {
        0: ['6p', '9s', '7m', '1p', '2p'],
        1: ['2z', '4z', '1p', '4z'],
        2: ['1z', '2s', '1z', '8m'],
        3: ['3s', '2z', '3s', '9m']
      },
      scriptedCpuDiscards: {
        1: ['2z', '4z', '1p', '4z'],
        2: ['1z', '2s', '1z', '8m'],
        3: ['3s', '2z', '3s', '9m']
      },
      disableCpuCalls: true,
      disableCpuWins: true,
      disableCpuRiichi: true,
      briefing: {
        headline: '孤立牌は「①字牌 → ②1・9の端牌 → ③真ん中の数牌」の順に切ります。',
        points: [
          '字牌は順子を作れず、1・9牌は片側しか繋がらないため、孤立していれば先に切ります。',
          'テンパイ時は▲マークの牌で待ち枚数を比べ、広い両面待ち（2種8枚）でリーチします。',
          '役には強さポイント「飜（ハン）」があり、立直・平和・裏ドラが重なるほど高得点になります。'
        ],
        diagrams: [
          { label: '① 先に切る（孤立字牌）', tiles: ['3z'], tone: 'warn', note: '順子不可' },
          { label: '② 次に切る（孤立端牌）', tiles: ['1s'], tone: 'warn', note: '繋がりにくい' },
          { label: '広い両面待ち（5・8萬）', tiles: ['6m', '7m'], tone: 'good', note: '2種8枚' }
        ]
      },
      takeaways: [
        '孤立牌は「役にならない字牌 → 1・9の端牌 → 真ん中の数牌」の順で切ります。',
        '▲マークの牌を確認し、嵌張（1種4枚）より広い両面待ち（2種8枚）を選びます。',
        '門前リーチでアガると裏ドラがめくられ、得点が伸びやすくなります。'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        if (snap.phase === 'WAIT_HUMAN_CALL' && snap.humanActions.canRon) {
          return {
            phaseLabel: 'ロン和了',
            turnProgress: '5 / 5 巡目',
            message: '対面（CPU2）が待ち牌の「八萬」を切りました。「ロン」ボタンを押してアガります。',
            highlightTileCode: null,
            highlightAction: 'ron',
            allowedTileCodes: [],
            allowedActions: ['ron'],
            getWrongActionFeedback: function () { return '見逃すとリーチ後フリテンになります。「ロン」ボタンを押してください。'; }
          };
        }

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (dCount === 0) {
            return {
              phaseLabel: 'ガイド付き（切り順①）',
              turnProgress: '1 / 5 巡目',
              message: '「西（字牌）」と「一索（端牌）」が孤立しています。先に順子を作れない字牌の「西」を切ります。',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.code === '1s') return '端牌の一索より先に、順子を作れない字牌の「西」を切ります。';
                return 'まずは孤立した字牌の「西」を選んで切ってください。';
              },
              getWrongActionFeedback: function () { return 'ハイライトされた「西」を切ってください。'; }
            };
          }

          if (dCount === 1) {
            return {
              phaseLabel: 'ガイド付き（切り順②）',
              turnProgress: '2 / 5 巡目',
              message: '「七八九索」が完成しました。次に孤立した端牌の「一索」を切ります。',
              highlightTileCode: '1s',
              highlightAction: null,
              allowedTileCodes: ['1s'],
              allowedActions: [],
              getWrongTileFeedback: function () {
                return '端牌の「一索」は孤立していて繋がりにくい牌です。「一索」を選んで切ってください。';
              },
              getWrongActionFeedback: function () { return 'ハイライトされた端牌「一索」を切ってください。'; }
            };
          }

          if (dCount === 2) {
            if (snap.humanActions.riichiSelecting) {
              return {
                phaseLabel: '自力選択（広い待ち）',
                turnProgress: '3 / 5 巡目',
                message: '▲マークの「四萬」と「七萬」の待ち枚数を比べ、広い両面待ち（2種8枚）になる牌を切ってください。',
                highlightTileCode: null,
                highlightAction: null,
                allowedTileCodes: ['4m'],
                allowedActions: ['riichi'],
                getWrongTileFeedback: function (t) {
                  if (t.code === '7m') return '七萬切りは嵌張待ち（五萬のみ4枚）です。四萬切りの両面待ち（8枚）と比べて選んでください。';
                  return '▲マークの四萬・七萬を確認し、待ちが広い方の牌を選んでください。';
                },
                getWrongActionFeedback: function () { return '待ちが広い牌を選んでリーチを完了してください。'; }
              };
            }
            return {
              phaseLabel: '自力選択（リーチ）',
              turnProgress: '3 / 5 巡目',
              message: 'テンパイです。▲マークの待ち枚数を比べたら、「リーチ」ボタンを押してください。',
              highlightTileCode: null,
              highlightAction: 'riichi',
              allowedTileCodes: [],
              allowedActions: ['riichi'],
              getWrongTileFeedback: function () { return '先に「リーチ」ボタンを押してから、広い待ちになる牌を切ってください。'; },
              getWrongActionFeedback: function () { return '門前テンパイのため「リーチ」ボタンを押してください。'; }
            };
          }
        }

        if (h.isRiichi) {
          return {
            phaseLabel: 'リーチ中・自動ツモ切り',
            turnProgress: '4 / 5 巡目',
            message: 'リーチ成立（待ち：五萬・八萬）です。自動でツモ切りしながらアガリ牌を待ちます。',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: null,
            allowedActions: null
          };
        }

        return {
          phaseLabel: '進行中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: '他家の手番です。次のツモを待ちます。',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 3：鳴きと役なしのリスク（失敗確認→巻き戻し→門前リーチ）
    {
      id: 'step3',
      stepNumber: 3,
      category: 'basic',
      categoryLabel: '基礎編',
      skillTag: '役なし回避',
      title: 'Step 3：鳴きと役なしのリスク',
      shortTitle: '鳴きと役なしのリスク',
      subtitle: '鳴くと役なしでアガれない場面を確認し、鳴かずに門前リーチでアガります。',
      roundLabel: 'チュートリアル Step 3',
      supportsRewind: true,
      doraIndicator: '1p',
      dealerSeat: 0,
      playerHand: '123m 456p 78s 23s 99m 3z',
      seatDrawQueues: {
        0: ['4z', '9s', '1p', '6p'],
        1: ['1z', '2z', '4s', '2p'],
        2: ['2z', '8p', '1z', '6z'],
        3: ['9s', '1z', '2z', '7z']
      },
      scriptedCpuDiscards: {
        1: ['1z', '2z', '4s', '2p'],
        2: ['2z', '8p', '1z', '6z'],
        3: ['9s', '1z', '2z', '7z']
      },
      disableCpuCalls: true,
      disableCpuWins: true,
      disableCpuRiichi: true,
      briefing: {
        headline: '形が揃っても「役」が1つもなければアガれません。',
        points: [
          '鳴く（チー・ポン・大明槓）と「立直」「門前ツモ」「平和」などの門前役が使えなくなります。',
          'まずチーをして役なしでアガれない状況を確認し、鳴く前に戻って門前リーチでやり直します。'
        ],
        diagrams: [
          { label: '鳴くと消える門前役', tiles: ['7s', '8s', '9s'], tone: 'warn', note: '立直・門前ツモ・平和が不可' },
          { label: '鳴かずに門前を維持', tiles: ['2s', '3s'], tone: 'good', note: '立直で役が付く' }
        ]
      },
      takeaways: [
        '4セット＋1ペアが揃っても、役が1つもなければロンもツモもできません。',
        '鳴くと「立直」「門前ツモ」「平和」などの門前役が消えます。',
        '鳴いても残る役（役牌・タンヤオ等）がない時は、スキップして門前を保ちます。'
      ],
      getGuidance: function (snap, extra) {
        var act = (extra && extra.step3Act) || 1;
        var h = snap.players[0];
        var dCount = h.discards.length;
        var hasCalled = h.melds.length > 0;

        if (act === 1) {
          if (snap.phase === 'WAIT_HUMAN_CALL' && snap.humanActions.canChi) {
            return {
              phaseLabel: '確認（あえて鳴く）',
              turnProgress: '確認 1 / 3',
              saveCheckpointHere: true,
              message: '左の人（上家）の九索をチーできます（チーは左の人の牌からだけ可能です）。確認のため「チー」を押してください。',
              highlightTileCode: null,
              highlightAction: 'chi',
              allowedTileCodes: [],
              allowedActions: ['chi'],
              getWrongActionFeedback: function () {
                return '鳴いた時の変化を確認するため、まず「チー」を押してください（あとで鳴く前に戻れます）。';
              }
            };
          }
          if (snap.phase === 'WAIT_HUMAN_DISCARD') {
            if (dCount === 0) {
              return {
                phaseLabel: '確認スタート',
                turnProgress: '準備',
                message: '一萬・九萬がありタンヤオにならず、役牌もありません。まず孤立字牌の「北」を切ります。',
                highlightTileCode: '4z',
                highlightAction: null,
                allowedTileCodes: ['4z'],
                allowedActions: [],
                getWrongTileFeedback: function () { return 'まず孤立している字牌の「北」を切ってください。'; },
                getWrongActionFeedback: function () { return 'まず「北」を切ってください。'; }
              };
            }
            if (hasCalled && dCount === 1) {
              return {
                phaseLabel: '確認（リーチ不可）',
                turnProgress: '確認 2 / 3',
                message: '鳴いたため「リーチ」が出なくなりました。確認のため「西」を切ってテンパイにします。',
                highlightTileCode: '3z',
                highlightAction: null,
                allowedTileCodes: ['3z'],
                allowedActions: [],
                getWrongTileFeedback: function () { return '孤立している「西」を切ってテンパイにしてください。'; },
                getWrongActionFeedback: function () { return '「西」を切ってテンパイにしてください。'; }
              };
            }
            if (hasCalled && dCount >= 2) {
              return {
                phaseLabel: '確認（役なしテンパイ）',
                turnProgress: '確認 3 / 3',
                message: 'テンパイですが左下に「役なし」と出ています。引いた九索を切り、待ち牌が出た時の動きを見ます。',
                highlightTileCode: '9s',
                highlightAction: null,
                allowedTileCodes: ['9s'],
                allowedActions: [],
                getWrongTileFeedback: function () { return '今引いた「九索」を切ってください。'; },
                getWrongActionFeedback: function () { return '今引いた「九索」を切ってください。'; }
              };
            }
          }
          return {
            phaseLabel: '確認中',
            turnProgress: hasCalled ? '確認中' : '準備中',
            message: hasCalled ? '役なしテンパイで待機中です。CPU1の捨て牌を見てください。' : '上家（CPU3）の捨て牌を見てください。',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: null,
            allowedActions: null
          };
        }

        // 第2幕：鳴く前に戻ってやり直し
        if (snap.phase === 'WAIT_HUMAN_CALL') {
          if (snap.humanActions.canRon) {
            return {
              phaseLabel: 'やり直し・ロン和了',
              turnProgress: '完了',
              message: '同じ「四索」ですが、門前リーチの役があるため「ロン」が出ました。「ロン」を押してアガります。',
              highlightTileCode: null,
              highlightAction: 'ron',
              allowedTileCodes: [],
              allowedActions: ['ron'],
              getWrongActionFeedback: function () { return '「ロン」ボタンを押してアガってください。'; }
            };
          }
          if (snap.humanActions.canChi) {
            return {
              phaseLabel: 'やり直し（門前を守る）',
              turnProgress: 'やり直し 1 / 2',
              message: '鳴く前に戻りました。今度は「スキップ」を押して門前（鳴きなし）を保ちます。',
              highlightTileCode: null,
              highlightAction: 'pass',
              allowedTileCodes: [],
              allowedActions: ['pass'],
              getWrongActionFeedback: function () { return 'チーすると再び役なしになります。「スキップ」を押してください。'; }
            };
          }
        }
        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (snap.humanActions.riichiSelecting) {
            return {
              phaseLabel: 'やり直し（リーチ宣言）',
              turnProgress: 'やり直し 2 / 2',
              message: '孤立牌の「西」を切ってリーチを宣言します。これで立直と平和が付きます。',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: ['riichi'],
              getWrongTileFeedback: function () { return '「西」を切ると一索・四索待ちでリーチできます。'; },
              getWrongActionFeedback: function () { return '「西」を選んでリーチを完了してください。'; }
            };
          }
          if (snap.humanActions.canRiichi) {
            return {
              phaseLabel: 'やり直し（リーチ可能）',
              turnProgress: 'やり直し 2 / 2',
              message: '九索を引いて門前テンパイです。「リーチ」ボタンを押して「西」を切ります。',
              highlightTileCode: null,
              highlightAction: 'riichi',
              allowedTileCodes: [],
              allowedActions: ['riichi'],
              getWrongTileFeedback: function () { return 'まず「リーチ」ボタンを押して役を確定させてください。'; },
              getWrongActionFeedback: function () { return '「リーチ」ボタンを押してください。'; }
            };
          }
        }
        return {
          phaseLabel: 'やり直し中',
          turnProgress: '進行中',
          message: h.isRiichi ? '門前リーチが成立しました。CPU1の捨て牌を待ちます。' : 'スキップしました。次のツモを待ちます。',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 4：役が確定する鳴き（役牌ポン）
    {
      id: 'step4',
      stepNumber: 4,
      category: 'basic',
      categoryLabel: '基礎編',
      skillTag: '役牌ポン',
      title: 'Step 4：役が確定する鳴き（役牌ポン）',
      shortTitle: '役が確定する鳴き（役牌ポン）',
      subtitle: '役が消えるチーを見送り、白をポンして役を確定させてアガります。',
      roundLabel: 'チュートリアル Step 4',
      doraIndicator: '2s',
      dealerSeat: 0,
      playerHand: '234m 23p 56s 55z 77p 8m 9s',
      seatDrawQueues: {
        0: ['3z', '4p', '2m', '1m', '4s'],
        1: ['1z', '5z', '2z', '9p'],
        2: ['2z', '1z', '7s', '9m'],
        3: ['1p', '4z', '6z', '8p']
      },
      scriptedCpuDiscards: {
        1: ['1z', '5z', '2z', '9p'],
        2: ['2z', '1z', '7s', '9m'],
        3: ['1p', '4z', '6z', '8p']
      },
      disableCpuCalls: true,
      disableCpuWins: true,
      disableCpuRiichi: true,
      briefing: {
        headline: '鳴いてよいのは「役牌が3枚揃う時」または「2〜8のみでタンヤオが確実な時」です。',
        points: [
          '白・發・中・場風（東）・自風をポンすると、その時点で1飜の「役牌」が確定します。',
          '役が確定する前に1・9牌を絡めて鳴くと、タンヤオもリーチも使えなくなり役なしになりやすいです。'
        ],
        diagrams: [
          { label: '鳴いてよい例（役牌が確定）', tiles: ['5z', '5z', '5z'], tone: 'good', note: '役牌1飜確定' },
          { label: '避ける例（役未確定の1・9チー）', tiles: ['1p', '2p', '3p'], tone: 'warn', note: '役なしのリスク大' }
        ]
      },
      takeaways: [
        '鳴いてよいのは「役牌が3枚確定する時」か「2〜8の牌だけでタンヤオが確実な時」です。',
        '役牌が2枚だけのうちに1・9牌を絡めてチーするのは避け、スキップで見送ります。',
        '白をポンして役牌が確定すれば、リーチできなくてもロン・ツモでアガれます。'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;
        var hasPon = h.melds.length > 0;

        if (snap.phase === 'WAIT_HUMAN_CALL') {
          if (snap.humanActions.canRon) {
            return {
              phaseLabel: 'ロン和了',
              turnProgress: '5 / 5 巡目',
              message: '対面（CPU2）から待ち牌の「七索」が出ました。白の役牌があるため「ロン」でアガります。',
              highlightTileCode: null,
              highlightAction: 'ron',
              allowedTileCodes: [],
              allowedActions: ['ron'],
              getWrongActionFeedback: function () { return '役牌（白）が確定しています。「ロン」ボタンを押してください。'; }
            };
          }
          if (snap.humanActions.canChi && snap.lastDiscard && snap.lastDiscard.tile.code === '1p') {
            return {
              phaseLabel: '自力判断（鳴き判断）',
              turnProgress: '2 / 5 巡目',
              message: '左の人（上家）の一筒をチーできます（チーは左の人の牌からだけ可能）。白がまだ2枚で1の牌を鳴く場面です。鳴くか見送るか選んでください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: [],
              allowedActions: ['pass'],
              getWrongActionFeedback: function () {
                return '役が確定する前に1の牌をチーすると、タンヤオもリーチも消えて役なしになりやすいです。「スキップ」を選んでください。';
              }
            };
          }
          if (snap.humanActions.canPon && snap.lastDiscard && snap.lastDiscard.tile.code === '5z') {
            return {
              phaseLabel: '役牌ポン',
              turnProgress: '3 / 5 巡目',
              message: '下家から「白」が出ました。ポンすると役牌（1飜）が確定します。「ポン」を押してください。',
              highlightTileCode: null,
              highlightAction: 'pon',
              allowedTileCodes: [],
              allowedActions: ['pon'],
              getWrongActionFeedback: function () { return '白をポンすると役牌が確定します。「ポン」を選んでください。'; }
            };
          }
        }

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (dCount === 0) {
            return {
              phaseLabel: 'ガイド付き（前半）',
              turnProgress: '1 / 5 巡目',
              message: '白が2枚ある手牌です。まず孤立した字牌の「西」を切ります。',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: [],
              getWrongTileFeedback: function () { return 'まず孤立している「西」を切ってください。'; },
              getWrongActionFeedback: function () { return 'まず「西」を切ってください。'; }
            };
          }
          if (!hasPon && dCount === 1) {
            return {
              phaseLabel: '自力選択',
              turnProgress: '2 / 5 巡目',
              message: '四筒を引きました。孤立した端牌の「九索」を選んで切ってください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['9s'],
              allowedActions: [],
              getWrongTileFeedback: function () { return '孤立している端牌の「九索」を選んで切ってください。'; },
              getWrongActionFeedback: function () { return '不要な端牌「九索」を切ってください。'; }
            };
          }
          if (hasPon && dCount === 2) {
            return {
              phaseLabel: '自力選択（鳴き後）',
              turnProgress: '4 / 5 巡目',
              message: '白のポンで役牌が確定しました。▲マークを確認し、両面待ちテンパイになる牌を切ってください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['8m'],
              allowedActions: [],
              getWrongTileFeedback: function () { return '孤立している「八萬（▲マーク）」を切ると四索・七索待ちのテンパイになります。'; },
              getWrongActionFeedback: function () { return 'テンパイになる「八萬」を切ってください。'; }
            };
          }
          return {
            phaseLabel: '自力選択（テンパイ維持）',
            turnProgress: '5 / 5 巡目',
            message: '役牌（白）確定のテンパイです。今引いた不要牌を切ってアガリを待ちます。',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: ['2m'],
            allowedActions: [],
            getWrongTileFeedback: function () { return 'テンパイを崩さないよう、今引いた「二萬」を切ってください。'; },
            getWrongActionFeedback: function () { return '今引いた「二萬」を切ってください。'; }
          };
        }

        return {
          phaseLabel: hasPon ? '役牌確定・テンパイ中' : '進行中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: hasPon ? '四索・七索待ちのテンパイです。他家の捨て牌を待ちます。' : '他家の手番です。',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // =======================================================================
    // 【実戦編】手牌整理と守備の基本（Step 5〜8）
    // =======================================================================

    // Step 5：5ブロックで手牌を整理する
    {
      id: 'step5',
      stepNumber: 5,
      category: 'mahjongsoul',
      categoryLabel: '実戦編',
      skillTag: '5ブロック理論',
      title: 'Step 5：5ブロックで手牌を整理する',
      shortTitle: '5ブロックで手牌を整理する',
      subtitle: '6ブロックから狭い端待ちを切って5ブロックに絞り、広い両面待ちを残します。',
      roundLabel: 'チュートリアル Step 5',
      enableSetGuide: true,
      showBlockCounter: true,
      doraIndicator: '2s',
      dealerSeat: 0,
      playerHand: '12m 45m 567p 79p 34s 88s',
      seatDrawQueues: {
        0: ['6m', '2p', '3p', '5s', '4p'],
        1: ['1z', '2z', '4z', '1z', '6z'],
        2: ['2z', '6z', '7z', '4z', '1z'],
        3: ['7z', '4z', '1z', '6z', '2z']
      },
      scriptedCpuDiscards: {
        1: ['1z', '2z', '4z', '1z', '6z'],
        2: ['2z', '6z', '7z', '4z', '1z'],
        3: ['7z', '4z', '1z', '6z', '2z']
      },
      disableCpuCalls: true,
      disableCpuWins: true,
      disableCpuRiichi: true,
      briefing: {
        headline: '「4セット＋1ペア＝5ブロック」に絞ると、広い待ちを残せます。',
        points: [
          'ブロック（完成組・あと1枚の組・ペア）が6つある時は1つ多いため、最も狭いブロックを先に切ります。',
          '辺張（1・2）や嵌張（7・9）は1種4枚のみのため、両面（2種8枚）を優先して残します。'
        ],
        diagrams: [
          { label: '狭い組（切る候補）', tiles: ['1m', '2m'], tone: 'warn', note: '辺張：3萬のみ4枚' },
          { label: '狭い組（切る候補）', tiles: ['7p', '9p'], tone: 'warn', note: '嵌張：8筒のみ4枚' },
          { label: '広い組（残す）', tiles: ['3s', '4s'], tone: 'good', note: '両面：2・5索の8枚' }
        ]
      },
      takeaways: [
        'アガリに必要なブロックは合計5つ（4セット＋1ペア）です。6ブロックできたら1つ切ります。',
        '待ちの広さは「両面（2種8枚） ＞ 嵌張・辺張（1種4枚）」です。狭い端の組から整理します。',
        '端の組（1・2や7・9）を整理すると、断么九（タンヤオ）や平和も成立しやすくなります。'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (snap.humanActions.canTsumo) {
            return {
              phaseLabel: 'ツモ和了',
              turnProgress: '5 / 5 巡目',
              message: '広い両面待ち（一・四筒）で四筒をツモりました。「ツモ」ボタンを押してアガります。',
              highlightTileCode: null,
              highlightAction: 'tsumo',
              allowedTileCodes: [],
              allowedActions: ['tsumo'],
              getWrongTileFeedback: function () { return 'ツモ和了できます。「ツモ」ボタンを押してください。'; },
              getWrongActionFeedback: function () { return '「ツモ」ボタンを押してアガリを完了してください。'; }
            };
          }

          if (dCount === 0) {
            return {
              phaseLabel: 'ガイド付き（6→5ブロック）',
              turnProgress: '1 / 5 巡目',
              message: 'ブロックが6つあり1つ多い状態です。狭い端の辺張（一二萬）から「一萬」を切ります。',
              highlightTileCode: '1m',
              highlightAction: null,
              allowedTileCodes: ['1m'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.code === '3s' || t.code === '4s') return '「三四索」は2種8枚の広い両面です。狭い端の「一萬」を切ってください。';
                return '6ブロックあるため狭い辺張（一二萬）を整理します。ハイライトされた「一萬」を切ってください。';
              },
              getWrongActionFeedback: function () { return 'ハイライトされた「一萬」を切ってください。'; }
            };
          }

          if (dCount === 1) {
            return {
              phaseLabel: 'ガイド付き（ブロック整理）',
              turnProgress: '2 / 5 巡目',
              message: '5ブロックに絞れました。孤立した「二萬」を切って手牌を整理します。',
              highlightTileCode: '2m',
              highlightAction: null,
              allowedTileCodes: ['2m'],
              allowedActions: [],
              getWrongTileFeedback: function () { return '一萬を切って孤立した「二萬」を切ってください。'; },
              getWrongActionFeedback: function () { return 'ハイライトされた「二萬」を切ってください。'; }
            };
          }

          if (dCount === 2) {
            return {
              phaseLabel: '自力選択（後半）',
              turnProgress: '3 / 5 巡目',
              message: '三筒を引いて両面（二三筒）ができ、再び6ブロックです。狭い嵌張（七九筒）から1枚選んで切ってください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['9p'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.code === '2p' || t.code === '3p' || t.code === '3s' || t.code === '4s') {
                  return '「' + t.name + '」は2種8枚の広い両面です。狭い嵌張（七九筒）の端牌「九筒」を切ってください。';
                }
                if (t.code === '7p') return '七九筒を切る時は、外側の端牌「九筒」から切るのが基本です。';
                return '広い両面（二三筒・三四索）を残し、狭い嵌張（七九筒）の「九筒」を切ってください。';
              },
              getWrongActionFeedback: function () { return '狭い嵌張（七九筒）から「九筒」を切ってください。'; }
            };
          }

          return {
            phaseLabel: '自力選択（テンパイ）',
            turnProgress: '4 / 5 巡目',
            message: '「三四五索」が完成しました。余った孤立牌を選んで、広い両面待ち（一・四筒）のテンパイにしてください。',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: ['7p'],
            allowedActions: [],
            getWrongTileFeedback: function () {
              return '余った「七筒（▲マーク）」を切ると、一・四筒待ちのテンパイになります。';
            },
            getWrongActionFeedback: function (act) {
              if (act === 'riichi') return 'ここではリーチせず、余った「七筒」を切ってテンパイにしてください。';
              return '余った「七筒」を切ってください。';
            }
          };
        }

        return {
          phaseLabel: dCount < 2 ? 'ガイド付き（前半）' : '自力選択（後半）',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: dCount >= 4 ? '5ブロックの両面テンパイです。次のツモを待ちます。' : '他家の手番です。',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 6：フリテンとドラの扱い方
    {
      id: 'step6',
      stepNumber: 6,
      category: 'mahjongsoul',
      categoryLabel: '実戦編',
      skillTag: 'フリテン・ドラ',
      title: 'Step 6：フリテンとドラの扱い方',
      shortTitle: 'フリテンとドラの扱い方',
      subtitle: '赤5を残して点数を伸ばし、フリテン時のルール（ロン不可・ツモ可）を確認します。',
      roundLabel: 'チュートリアル Step 6',
      doraIndicator: '3m',
      dealerSeat: 0,
      playerHand: '1m 3m 406p 789s 66p 33s 4z',
      seatDrawQueues: {
        0: ['5p', '3s', '2m', '9p', '4m'],
        1: ['1z', '2z', '4m', '2z'],
        2: ['2z', '1z', '6z', '1z'],
        3: ['6z', '7z', '7z', '8p']
      },
      scriptedCpuDiscards: {
        1: ['1z', '2z', '4m', '2z'],
        2: ['2z', '1z', '6z', '1z'],
        3: ['6z', '7z', '7z', '8p']
      },
      disableCpuCalls: true,
      disableCpuWins: true,
      disableCpuRiichi: true,
      briefing: {
        headline: 'ドラは1枚＋1飜です。フリテンでも自分のツモならアガれます。',
        points: [
          '赤5（赤5萬・赤5筒・赤5索）や表ドラは持っているだけで＋1飜になります。同じ5が2枚あれば赤5を残します。',
          '待ち牌のうち1種でも自分の河にあるとフリテンになりロンできませんが、自分のツモならアガれます。'
        ],
        diagrams: [
          { label: '赤5を残して通常5を切る', tiles: ['4p', '0p', '6p'], tone: 'good', note: '赤ドラ＋1飜' },
          { label: '1mが河にあると23m待ちはフリテン', tiles: ['1m', '4m'], tone: 'warn', note: 'ロン不可・ツモ可' }
        ]
      },
      takeaways: [
        '赤ドラや表ドラは手牌にあるだけで＋1飜になります。同じ5なら赤5を残します。',
        '待ち牌のうち1種類でも自分の捨て牌にあるとフリテンになり、他家からロンできません。',
        'フリテンでも自分のツモならアガれます。待ち牌を変えればフリテンは解消できます。'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (snap.humanActions.canTsumo) {
            return {
              phaseLabel: 'フリテンツモ和了',
              turnProgress: '5 / 5 巡目',
              message: '表ドラの「四萬」をツモりました。フリテンでもツモならアガれます。「ツモ」を押してください。',
              highlightTileCode: null,
              highlightAction: 'tsumo',
              allowedTileCodes: [],
              allowedActions: ['tsumo'],
              getWrongTileFeedback: function () { return 'フリテンでもツモ和了できます。「ツモ」ボタンを押してください。'; },
              getWrongActionFeedback: function () { return '「ツモ」ボタンを押してください。'; }
            };
          }
          if (dCount === 0) {
            return {
              phaseLabel: 'ドラの扱い（赤5を残す）',
              turnProgress: '1 / 5 巡目',
              message: '手牌に「赤5筒（＋1飜）」があり、通常の五筒を引きました。赤5筒を残して通常の五筒を切ります。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['5p'],
              isTileAllowed: function (tileObj) { return tileObj.code === '5p' && !tileObj.isRed; },
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.isRed) return '赤5筒は＋1飜の赤ドラです。赤くない方の通常の「五筒」を切ってください。';
                return '「四・赤5・六筒」は完成しています。赤くない方の「五筒」を切ってください。';
              },
              getWrongActionFeedback: function () { return '通常の五筒（赤くない方）を選んで切ってください。'; }
            };
          }
          if (dCount === 1) {
            return {
              phaseLabel: 'ガイド付き',
              turnProgress: '2 / 5 巡目',
              message: '三索の刻子が完成しました。孤立した端牌の「一萬」を切ります（捨てた一萬を覚えておいてください）。',
              highlightTileCode: '1m',
              highlightAction: null,
              allowedTileCodes: ['1m'],
              allowedActions: [],
              getWrongTileFeedback: function () { return 'ハイライトされた端牌の「一萬」を切ってください。'; },
              getWrongActionFeedback: function () { return 'ハイライトされた「一萬」を切ってください。'; }
            };
          }
          if (dCount === 2) {
            return {
              phaseLabel: '自力選択（フリテン確認）',
              turnProgress: '3 / 5 巡目',
              message: '二萬を引きました。「北（▲マーク）」は一萬を捨てているためフリテンになります。まず「北」を切ります。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['4z'],
              allowedActions: [],
              getWrongTileFeedback: function () { return '孤立した字牌の「北（▲マーク）」を切ってテンパイにしてください。'; },
              getWrongActionFeedback: function (act) {
                if (act === 'riichi') return 'ここではリーチせず「北」を切り、フリテン時の動きを確認してください。';
                return '孤立した「北」を切ってください。';
              }
            };
          }
          return {
            phaseLabel: 'フリテン確認→ツモ狙い',
            turnProgress: '4 / 5 巡目',
            message: 'CPU1の「四萬」は一萬を捨てているフリテンのためロンできませんでした。ツモを狙って「九筒」を切ります。',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: ['9p'],
            allowedActions: [],
            getWrongTileFeedback: function () { return 'テンパイを崩さずツモを狙うため、今引いた「九筒」を切ってください。'; },
            getWrongActionFeedback: function () { return '今引いた「九筒」を切ってください。'; }
          };
        }

        return {
          phaseLabel: dCount >= 3 ? 'フリテン中（ツモ待ち）' : '進行中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: dCount === 3 ? 'フリテンでテンパイ中です。CPU1の捨て牌を確認してください。' : '他家の手番です。',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 7：相手リーチへの守り（現物切り）
    {
      id: 'step7',
      stepNumber: 7,
      category: 'mahjongsoul',
      categoryLabel: '実戦編',
      skillTag: '守備・現物切り',
      title: 'Step 7：相手リーチへの守り（現物切り）',
      shortTitle: '相手リーチへの守り（現物切り）',
      subtitle: '自分の手が遠い時は無理に進まず、相手の河にある現物を切って放銃を防ぎます。',
      roundLabel: 'チュートリアル Step 7',
      clearCondition: 'survive',
      wallRemainingCount: 20,
      doraIndicator: '4m',
      dealerSeat: 0,
      hands: [
        '4m 5m 2p 6p 9p 1s 4s 8s 1z 3z 4z 6z 7z',
        null,
        '23m 456p 789s 234s 55z',
        null
      ],
      seatDrawQueues: {
        0: ['2z', '5p', '7m', '3p', '8m'],
        1: ['4z', '6z', '7z', '2z', '3p'],
        2: ['9p', '3z', '8s', '1s', '6p'],
        3: ['7z', '1z', '4z', '6z', '2z']
      },
      scriptedCpuDiscards: {
        1: ['4z', '6z', '7z', '2z', '3p'],
        2: ['9p', '3z', '8s', '1s', '6p'],
        3: ['7z', '1z', '4z', '6z', '2z']
      },
      scriptedCpuRiichi: { 2: 0 },
      disableCpuCalls: true,
      disableCpuWins: true,
      disableCpuRiichi: true,
      briefing: {
        headline: '自分の手が遠い時に相手からリーチが来たら、現物を切って守ります。',
        points: [
          'アガリを諦めて守備に専念する打ち方を「ベタオリ」と呼びます。',
          'リーチした相手の河（捨て牌）にある牌＝「現物」は、フリテンのルールによりロンされない安全牌です。',
          '後半は安全バッジなしで、対面の河と同種牌ハイライトを見ながら流局まで凌ぎます。'
        ],
        diagrams: [
          { label: 'リーチ者（対面）の河にある牌', tiles: ['9p', '3z', '8s'], tone: 'safe', note: '現物（安全）' },
          { label: '河にない真ん中の牌', tiles: ['4m', '5p'], tone: 'warn', note: 'ロンされる恐れあり' }
        ]
      },
      isCleared: function (res) {
        if (!res) return false;
        if (res.type === 'ryukyoku' || res.type === 'abortive_draw') return true;
        if (res.type === 'ron' && res.loserSeat !== 0) return true;
        return res.winnerSeat === 0;
      },
      clearBannerText: '守備成功です。放銃を防ぎ、失点を抑えて流局まで凌ぎました。',
      takeaways: [
        '自分の手が遠い（2〜3シャンテン）時に相手からリーチが来たら、無理に進まず守備（ベタオリ）を選びます。',
        'リーチした相手の河にある牌（現物）はロンされません。手牌ホバーの同種牌ハイライトで探せます。',
        '不要な放銃を減らすことで、対局全体の点数が安定します。'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var cpu2 = snap.players[2];
        var dCount = h.discards.length;
        var cpu2Riichi = Boolean(cpu2 && cpu2.isRiichi);

        // リーチ者（CPU2）の河にある現物コード一覧
        var genbutsuMap = Object.create(null);
        var genbutsuCodes = [];
        if (cpu2 && Array.isArray(cpu2.discards)) {
          for (var i = 0; i < cpu2.discards.length; i++) {
            var code = cpu2.discards[i].tile.code;
            if (!genbutsuMap[code]) {
              genbutsuMap[code] = true;
              genbutsuCodes.push(code);
            }
          }
        }

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          // 1巡目：リーチ前（まずは孤立字牌2z切り）
          if (dCount === 0) {
            return {
              phaseLabel: '序盤（手牌が遠い状態）',
              turnProgress: '1 / 5 巡目',
              message: '手牌がバラバラでアガリまで遠い状態です。まず孤立字牌の「南」を切ります。',
              highlightTileCode: '2z',
              highlightAction: null,
              allowedTileCodes: ['2z'],
              allowedActions: [],
              getWrongTileFeedback: function () { return 'まずハイライトされた「南」を切ってください。'; },
              getWrongActionFeedback: function () { return 'まず「南」を切ってください。'; }
            };
          }

          // 2巡目（ガイド前半・🛡安全バッジON：9p）
          if (dCount === 1) {
            return {
              phaseLabel: '守備練習（安全バッジON）',
              turnProgress: '2 / 5 巡目',
              showSafeBadges: true,
              safeTileCodes: genbutsuCodes,
              message: '対面（CPU2）がリーチしました。対面の河にある「九筒（安全）」は現物です。九筒を切って守ります。',
              highlightTileCode: '9p',
              highlightAction: null,
              allowedTileCodes: genbutsuCodes,
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                return '「' + t.name + '」は対面（CPU2）の河にないためロンされる恐れがあります。安全バッジの現物（九筒）を切ってください。';
              },
              getWrongActionFeedback: function () { return '安全バッジの付いた現物を切ってください。'; }
            };
          }

          // 3巡目（ガイド前半・🛡安全バッジON：3z）
          if (dCount === 2) {
            return {
              phaseLabel: '守備練習（安全バッジON）',
              turnProgress: '3 / 5 巡目',
              showSafeBadges: true,
              safeTileCodes: genbutsuCodes,
              message: '対面が「西」を捨てました。リーチ者の河に増えた牌も現物です。「西（安全）」を切ります。',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: genbutsuCodes,
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                return '「' + t.name + '」は対面の河にありません。安全バッジの現物「西」を切ってください。';
              },
              getWrongActionFeedback: function () { return '安全バッジの付いた現物「西」を切ってください。'; }
            };
          }

          // 4巡目（後半・安全バッジOFF！自力で現物8sを探す）
          if (dCount === 3) {
            return {
              phaseLabel: '自力守備（バッジOFF）',
              turnProgress: '4 / 5 巡目',
              showSafeBadges: false,
              safeTileCodes: genbutsuCodes,
              message: 'ここからは安全バッジなしです。対面の河と手牌を見比べ、同じ牌（現物）を探して切ってください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: genbutsuCodes,
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                return '「' + t.name + '」は対面（CPU2）の河にない牌です。手牌のホバー機能も使い、対面の河にある現物を選んでください。';
              },
              getWrongActionFeedback: function () { return '対面（CPU2）の河にある現物を探して切ってください。'; }
            };
          }

          // 5巡目（ラスト・自力で現物1sを切って流局まで逃げ切り）
          return {
            phaseLabel: '自力守備（最終巡）',
            turnProgress: '5 / 5 巡目',
            showSafeBadges: false,
            safeTileCodes: genbutsuCodes,
            message: '最後の1巡です。対面（CPU2）の河にある現物を自力で選んで切ってください。',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: genbutsuCodes,
            allowedActions: [],
            getWrongTileFeedback: function (t) {
              return '「' + t.name + '」は対面の河にない牌です。対面の河に新しく増えた現物を探してください。';
            },
            getWrongActionFeedback: function () { return '対面の河にある現物を切ってください。'; }
          };
        }

        return {
          phaseLabel: cpu2Riichi ? '守備中（対面リーチ）' : '進行中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: cpu2Riichi
            ? '対面（CPU2）がリーチ中です。対面の河に増える牌を確認してください。'
            : '他家の手番です。',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 8：実戦まとめテスト（ハイライトなし・自力判断）
    {
      id: 'step8',
      stepNumber: 8,
      category: 'mahjongsoul',
      categoryLabel: '実戦編',
      skillTag: '総合確認',
      title: 'Step 8：実戦まとめテスト',
      shortTitle: '実戦まとめテスト',
      subtitle: 'ハイライトなしで、切り順・鳴き見送り・5ブロック整理・リーチまでを自力で判断します。',
      roundLabel: 'チュートリアル Step 8（まとめ）',
      isGraduationExam: true,
      doraIndicator: '5s',
      uraDoraIndicator: '7s',
      dealerSeat: 0,
      playerHand: '12m 45m 406p 67s 88s 3z 9p',
      seatDrawQueues: {
        0: ['6m', '2p', '3p', '5s', '9m', '1p'],
        1: ['1z', '2z', '4z', '1z', '7z'],
        2: ['2z', '7z', '6z', '9s', '4p'],
        3: ['3m', '6z', '1z', '4z', '2z']
      },
      scriptedCpuDiscards: {
        1: ['1z', '2z', '4z', '1z', '7z'],
        2: ['2z', '7z', '6z', '9s', '4p'],
        3: ['3m', '6z', '1z', '4z', '2z']
      },
      disableCpuCalls: true,
      disableCpuWins: true,
      disableCpuRiichi: true,
      briefing: {
        headline: 'これまで学んだ基本をハイライトなしで順番に実践します。',
        points: [
          '配牌に赤5筒と表ドラの六索があります。門前リーチ・断么九・平和を目指します。',
          '①字牌→端牌の切り順、②不要なチーの見送り、③5ブロック整理、④リーチとロン和了を自力で進めます。'
        ],
        diagrams: [
          { label: '手牌のドラ2枚（表ドラ6s＋赤5p）', tiles: ['0p', '6s'], tone: 'good', note: '切らずに残す' },
          { label: '整理する候補牌', tiles: ['3z', '9p', '1m', '2m'], tone: 'neutral', note: '順番に自力判断' }
        ]
      },
      clearBannerText: '全8ステップを完了しました。基本の進め方と守備を確認できました。',
      takeaways: [
        '「字牌→端牌の切り順」「不要な鳴きの見送り」「5ブロック整理」「ドラを活かした門前リーチ」を一通り実践しました。',
        'この基本手順を押さえておくと、実戦でも迷わず手牌を進められます。',
        '次は「アシスト付きCPU対戦（東風戦・半荘戦）」で対局の流れに慣れてみてください。'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        if (snap.phase === 'WAIT_HUMAN_CALL') {
          if (snap.humanActions.canRon) {
            return {
              phaseLabel: 'まとめ・ロン和了',
              turnProgress: '最終局面',
              message: '待ち牌が出ました。「ロン」ボタンを押してアガってください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: [],
              allowedActions: ['ron'],
              getWrongActionFeedback: function () { return '待ち牌です。「ロン」ボタンを押してください。'; }
            };
          }
          if (snap.humanActions.canChi && snap.lastDiscard && snap.lastDiscard.tile.code === '3m') {
            return {
              phaseLabel: 'まとめ・判断②',
              turnProgress: '鳴き判断',
              message: '左の人（上家）の三萬をチーできます。赤5筒とドラ六索がある手牌です。鳴くか見送るか選んでください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: [],
              allowedActions: ['pass'],
              getWrongActionFeedback: function () {
                return '一二三萬でチーすると門前役（立直・平和）もタンヤオも消えます。「スキップ」して門前を保ってください。';
              }
            };
          }
        }

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (dCount === 0) {
            return {
              phaseLabel: 'まとめ・判断①',
              turnProgress: '1 / 5 巡目',
              message: 'ハイライトなしのまとめです。切り順の基本にそって、1枚目を自力で選んで切ってください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.isRed || t.code === '6s') return '赤5筒や表ドラの六索は残します。まず孤立した字牌を探してください。';
                return '切り順の基本は「字牌 → 端牌 → 真ん中」です。孤立している字牌を選んでください。';
              },
              getWrongActionFeedback: function () { return 'まず孤立した字牌を切ってください。'; }
            };
          }

          if (dCount === 1) {
            return {
              phaseLabel: 'まとめ・判断②',
              turnProgress: '2 / 5 巡目',
              message: '二筒を引きました。次に孤立している端牌を選んで切ってください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['9p'],
              allowedActions: [],
              getWrongTileFeedback: function () {
                return '字牌の次は、孤立している1・9の端牌を切ります。';
              },
              getWrongActionFeedback: function () { return '孤立した端牌を選んで切ってください。'; }
            };
          }

          if (dCount === 2) {
            return {
              phaseLabel: 'まとめ・判断③',
              turnProgress: '3 / 5 巡目',
              message: '三筒を引いて両面（二三筒）ができ、6ブロックになりました。最も狭い組から1枚切ってください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['1m'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.code === '2m') return '一二萬（辺張）を整理する時は、外側の「一萬」から切ります。';
                return '広い両面（二三筒・六七索）を残し、狭い端の辺張（一二萬）から切ってください。';
              },
              getWrongActionFeedback: function () { return '狭い端の組（一二萬）から切ってください。'; }
            };
          }

          if (dCount === 3) {
            if (snap.humanActions.riichiSelecting) {
              return {
                phaseLabel: 'まとめ・リーチ宣言',
                turnProgress: '4 / 5 巡目',
                message: '余った不要牌を切って、両面待ちのリーチを宣言してください。',
                highlightTileCode: null,
                highlightAction: null,
                allowedTileCodes: ['2m'],
                allowedActions: ['riichi'],
                getWrongTileFeedback: function () { return '余った「二萬」を切ると、一・四筒待ちでリーチできます。'; },
                getWrongActionFeedback: function () { return '余った「二萬」を切ってリーチを完了してください。'; }
              };
            }
            return {
              phaseLabel: 'まとめ・判断④',
              turnProgress: '4 / 5 巡目',
              message: '五索を引いてテンパイです。門前で両面待ち＋ドラ2枚の場面です。次の行動を選んでください。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: [],
              allowedActions: ['riichi'],
              getWrongTileFeedback: function () {
                return '門前テンパイのため、そのまま切らずに「リーチ」を宣言してください。';
              },
              getWrongActionFeedback: function () { return '門前テンパイです。「リーチ」ボタンを押してください。'; }
            };
          }
        }

        return {
          phaseLabel: h.isRiichi ? 'まとめ・リーチ中' : 'まとめ進行中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: h.isRiichi
            ? 'リーチ成立（待ち：一筒・四筒）です。アガリ牌を待ちます。'
            : '他家の手番です。',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    }
  ];

  // =========================================================================
  // モードB：基本役チャレンジ（基本10役）
  // =========================================================================

  function getAllHumanTiles(snap) {
    var h = snap.players[0];
    var list = h.hand.slice();
    if (h.drawnTile) list.push(h.drawnTile);
    for (var i = 0; i < h.melds.length; i++) {
      list = list.concat(h.melds[i].tiles);
    }
    return list;
  }

  function hasResultYaku(roundResult, targetId) {
    if (!roundResult || roundResult.winnerSeat !== 0 || !roundResult.evalResult) {
      return false;
    }
    return roundResult.evalResult.yaku.some(function (y) {
      if (targetId === 'yakuhai') {
        return y.id.indexOf('yakuhai_') === 0;
      }
      return y.id === targetId;
    });
  }

  function countDistinctPairs(hand) {
    var counts = Tiles.toCounts(hand);
    var p = 0;
    for (var i = 0; i < 34; i++) {
      if (counts[i] >= 2) p++;
    }
    return p;
  }

  function countTripletsAndPons(player) {
    var total = 0;
    for (var m = 0; m < player.melds.length; m++) {
      if (player.melds[m].type === 'pon') total++;
    }
    var list = player.hand.slice();
    if (player.drawnTile) list.push(player.drawnTile);
    var counts = Tiles.toCounts(list);
    for (var i = 0; i < 34; i++) {
      if (counts[i] >= 3) total++;
    }
    return total;
  }

  function hasIdenticalSequenceInHand(player) {
    if (player.melds.length > 0) return false;
    var list = player.hand.slice();
    if (player.drawnTile) list.push(player.drawnTile);
    var c = Tiles.toCounts(list);
    for (var s = 0; s < 3; s++) {
      var base = s * 9;
      for (var n = 0; n <= 6; n++) {
        if (c[base + n] >= 2 && c[base + n + 1] >= 2 && c[base + n + 2] >= 2) {
          return true;
        }
      }
    }
    return false;
  }

  function hasYakuhaiTriplet(player, roundWind) {
    var rId = Tiles.toTypeId(roundWind || '1z');
    var sId = Tiles.toTypeId(player.seatWind || '1z');
    var checkId = function (tid) {
      return tid === C.DRAGON_HAKU || tid === C.DRAGON_HATSU || tid === C.DRAGON_CHUN || tid === rId || tid === sId;
    };
    for (var m = 0; m < player.melds.length; m++) {
      if (player.melds[m].type === 'pon' && checkId(player.melds[m].tiles[0].typeId)) {
        return true;
      }
    }
    var list = player.hand.slice();
    if (player.drawnTile) list.push(player.drawnTile);
    var c = Tiles.toCounts(list);
    for (var i = 27; i < 34; i++) {
      if (c[i] >= 3 && checkId(i)) return true;
    }
    return false;
  }

  var YAKU_CHALLENGES = [
    {
      id: 'riichi',
      targetYakuId: 'riichi',
      name: '立直',
      reading: 'リーチ',
      hanLabel: '1飜・門前限定',
      difficulty: '★☆☆',
      summary: '鳴かずにテンパイしてリーチを宣言し、アガります。',
      roundLabel: '役チャレンジ：立直',
      doraIndicator: '3p',
      dealerSeat: 0,
      playerHand: '123m 456p 789s 23m 9s 3z',
      seatDrawQueues: { 0: ['9s', '4m', '1m', '5p'], 1: ['4m'], 2: ['1m'] },
      disableCpuCalls: false,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var h = snap.players[0];
        var sh = snap.humanInfo.shanten;
        var won = hasResultYaku(snap.roundResult, 'riichi');
        return [
          { label: '門前（鳴きなし）をキープ', done: h.melds.length === 0, warn: h.melds.length > 0 },
          { label: 'テンパイ（あと1枚でアガリ）にする', done: sh !== null && sh <= 0 },
          { label: '「リーチ」を宣言してアガる', done: h.isRiichi || won }
        ];
      }
    },
    {
      id: 'menzen_tsumo',
      targetYakuId: 'menzen_tsumo',
      name: '門前清自摸和',
      reading: 'メンゼンツモ',
      hanLabel: '1飜・門前限定',
      difficulty: '★☆☆',
      summary: '鳴かずに手を進め、自分のツモでアガります。',
      roundLabel: '役チャレンジ：門前清自摸和',
      doraIndicator: '2s',
      dealerSeat: 0,
      playerHand: '123m 456p 789s 45m 8p 4z',
      seatDrawQueues: { 0: ['8p', '6m', '3m', '8p'] },
      disableCpuCalls: true,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var h = snap.players[0];
        var sh = snap.humanInfo.shanten;
        var won = hasResultYaku(snap.roundResult, 'menzen_tsumo');
        return [
          { label: '門前（鳴きなし）をキープ', done: h.melds.length === 0, warn: h.melds.length > 0 },
          { label: 'テンパイにする', done: sh !== null && sh <= 0 },
          { label: '自分のツモでアガる', done: won }
        ];
      }
    },
    {
      id: 'tanyao',
      targetYakuId: 'tanyao',
      name: '断么九',
      reading: 'タンヤオ',
      hanLabel: '1飜・鳴きOK',
      difficulty: '★☆☆',
      summary: '1・9・字牌をすべて切り、2〜8の牌だけで揃えてアガります。',
      roundLabel: '役チャレンジ：断么九',
      doraIndicator: '4m',
      dealerSeat: 0,
      playerHand: '234m 456p 678s 35m 5p 1z',
      seatDrawQueues: { 0: ['5p', '4m', '6m', '7p'], 1: ['4m'], 3: ['4m'] },
      disableCpuCalls: false,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var all = getAllHumanTiles(snap);
        var yaochuCount = all.filter(function (t) { return t.isYaochu; }).length;
        var sh = snap.humanInfo.shanten;
        var won = hasResultYaku(snap.roundResult, 'tanyao');
        return [
          { label: '1・9・字牌をすべて切る（残り ' + yaochuCount + '枚）', done: yaochuCount === 0 },
          { label: '2〜8だけでテンパイ・アガリ', done: (yaochuCount === 0 && sh !== null && sh <= 0) || won }
        ];
      }
    },
    {
      id: 'yakuhai',
      targetYakuId: 'yakuhai',
      name: '役牌',
      reading: 'ヤクハイ（白・發・中・自風・場風）',
      hanLabel: '1飜・鳴きOK',
      difficulty: '★☆☆',
      summary: '白や發などの役牌を3枚揃えて（ポン可）アガります。',
      roundLabel: '役チャレンジ：役牌',
      doraIndicator: '1s',
      dealerSeat: 0,
      playerHand: '234m 456p 78s 55z 66z 9p',
      seatDrawQueues: { 0: ['9s', '5z', '6z', '6s'], 1: ['5z'], 2: ['6z'] },
      scriptedCpuDiscards: { 1: ['5z'], 2: ['6z'] },
      disableCpuCalls: false,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var h = snap.players[0];
        var hasY = hasYakuhaiTriplet(h, snap.roundWind);
        var sh = snap.humanInfo.shanten;
        var won = hasResultYaku(snap.roundResult, 'yakuhai');
        return [
          { label: '役牌（白・發・中・東）を3枚揃える（ポン可）', done: hasY || won },
          { label: '残りの形を揃えてテンパイ・アガリ', done: (hasY && sh !== null && sh <= 0) || won }
        ];
      }
    },
    {
      id: 'pinfu',
      targetYakuId: 'pinfu',
      name: '平和',
      reading: 'ピンフ',
      hanLabel: '1飜・門前限定',
      difficulty: '★★☆',
      summary: '門前で「4順子＋役牌以外の雀頭＋両面待ち」を作ってアガります。',
      roundLabel: '役チャレンジ：平和',
      doraIndicator: '6s',
      dealerSeat: 0,
      playerHand: '234m 456p 789s 23p 8m 5z',
      seatDrawQueues: { 0: ['8m', '4p', '1p', '5m'], 1: ['4p'], 2: ['1p'] },
      disableCpuCalls: false,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var h = snap.players[0];
        var sh = snap.humanInfo.shanten;
        var won = hasResultYaku(snap.roundResult, 'pinfu');
        var waits = snap.humanInfo.waitingTiles || [];
        var pinfuTenpai = false;
        for (var i = 0; i < waits.length; i++) {
          var ev = Engine.evaluateHand({
            hand: h.hand, winTile: waits[i], melds: h.melds,
            isTsumo: false, isRiichi: h.isRiichi, isDealer: h.isDealer,
            roundWind: snap.roundWind, seatWind: h.seatWind
          });
          if (ev.yaku.some(function (y) { return y.id === 'pinfu'; })) {
            pinfuTenpai = true;
            break;
          }
        }
        return [
          { label: '門前（鳴きなし）をキープ', done: h.melds.length === 0, warn: h.melds.length > 0 },
          { label: '役牌（白など）を切って4順子＋非役牌雀頭にする', done: pinfuTenpai || won },
          { label: '両面待ち（例：2・3筒待ちの1・4筒）でアガる', done: (sh !== null && sh <= 0 && pinfuTenpai) || won }
        ];
      }
    },
    {
      id: 'iipeikou',
      targetYakuId: 'iipeikou',
      name: '一盃口',
      reading: 'イーペーコー',
      hanLabel: '1飜・門前限定',
      difficulty: '★★☆',
      summary: '門前で同じ順子（例：二三四萬×2組）を揃えてアガります。',
      roundLabel: '役チャレンジ：一盃口',
      doraIndicator: '7p',
      dealerSeat: 0,
      playerHand: '234m 23m 456p 789s 9p 2z',
      seatDrawQueues: { 0: ['9p', '4m', '4m', '1m'], 1: ['4m'], 2: ['9p'] },
      disableCpuCalls: false,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var h = snap.players[0];
        var hasPairSeq = hasIdenticalSequenceInHand(h);
        var sh = snap.humanInfo.shanten;
        var won = hasResultYaku(snap.roundResult, 'iipeikou');
        return [
          { label: '門前（鳴きなし）をキープ', done: h.melds.length === 0, warn: h.melds.length > 0 },
          { label: '同じ順子を2組揃える（例：234m×2）', done: hasPairSeq || won },
          { label: 'テンパイしてアガる', done: (sh !== null && sh <= 0) || won }
        ];
      }
    },
    {
      id: 'chiitoitsu',
      targetYakuId: 'chiitoitsu',
      name: '七対子',
      reading: 'チートイツ',
      hanLabel: '2飜・門前限定',
      difficulty: '★★☆',
      summary: '鳴かずに異なる種類の対子（2枚ペア）を7組揃えてアガります。',
      roundLabel: '役チャレンジ：七対子',
      doraIndicator: '5m',
      dealerSeat: 0,
      playerHand: '11m 44m 22p 66p 33s 8s 7z 2z',
      seatDrawQueues: { 0: ['8s', '7z', '2z', '5p'], 1: ['7z'], 2: ['2z'] },
      disableCpuCalls: false,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var h = snap.players[0];
        var list = h.hand.slice();
        if (h.drawnTile) list.push(h.drawnTile);
        var pairCount = countDistinctPairs(list);
        var won = hasResultYaku(snap.roundResult, 'chiitoitsu');
        return [
          { label: '門前（鳴きなし）をキープ', done: h.melds.length === 0, warn: h.melds.length > 0 },
          { label: '異なる種類の対子（ペア）を7組揃える（現在 ' + Math.min(7, pairCount) + '/7組）', done: pairCount >= 7 || won }
        ];
      }
    },
    {
      id: 'toitoi',
      targetYakuId: 'toitoi',
      name: '対々和',
      reading: 'トイトイ',
      hanLabel: '2飜・鳴きOK',
      difficulty: '★★☆',
      summary: 'ポンも使い、4面子すべてを同じ牌3枚（刻子）で揃えてアガります。',
      roundLabel: '役チャレンジ：対々和',
      doraIndicator: '9s',
      dealerSeat: 0,
      playerHand: '222m 88p 55s 11m 66z 3p 7s',
      seatDrawQueues: { 0: ['8p', '6z', '1m', '5s'], 1: ['6z', '1m'], 2: ['8p', '5s'] },
      scriptedCpuDiscards: { 1: ['6z', '1m'], 2: ['8p', '5s'] },
      disableCpuCalls: false,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var h = snap.players[0];
        var triCount = countTripletsAndPons(h);
        var won = hasResultYaku(snap.roundResult, 'toitoi');
        return [
          { label: '刻子（3枚同じ牌・ポン可）を4組揃える（現在 ' + Math.min(4, triCount) + '/4組）', done: triCount >= 4 || won },
          { label: '雀頭（ペア）を作ってアガる', done: won }
        ];
      }
    },
    {
      id: 'honitsu',
      targetYakuId: 'honitsu',
      name: '混一色',
      reading: 'ホンイツ',
      hanLabel: '門前3飜 / 鳴き2飜',
      difficulty: '★★★',
      summary: '萬子と字牌だけに絞って混一色でアガります。',
      roundLabel: '役チャレンジ：混一色',
      doraIndicator: '4z',
      dealerSeat: 0,
      playerHand: '123m 456m 78m 555z 1z 3p',
      seatDrawQueues: { 0: ['1z', '9m', '6m', '5m'], 1: ['9m'], 2: ['6m'] },
      disableCpuCalls: false,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var all = getAllHumanTiles(snap);
        var offSuit = all.filter(function (t) { return t.suit !== 'm' && t.suit !== 'z'; }).length;
        var hasHonor = all.some(function (t) { return t.isHonor; });
        var won = hasResultYaku(snap.roundResult, 'honitsu');
        return [
          { label: '筒子・索子をすべて切る（残り他スート ' + offSuit + '枚）', done: offSuit === 0 },
          { label: '字牌を残したまま萬子＋字牌でアガる', done: (offSuit === 0 && hasHonor && snap.humanInfo.shanten !== null && snap.humanInfo.shanten <= 0) || won }
        ];
      }
    },
    {
      id: 'chinitsu',
      targetYakuId: 'chinitsu',
      name: '清一色',
      reading: 'チンイツ',
      hanLabel: '門前6飜 / 鳴き5飜',
      difficulty: '★★★',
      summary: '字牌を含めず筒子だけで14枚すべてを揃えてアガります。',
      roundLabel: '役チャレンジ：清一色',
      doraIndicator: '9p',
      dealerSeat: 0,
      playerHand: '123p 345p 567p 78p 2p 4z',
      seatDrawQueues: { 0: ['2p', '9p', '6p', '3p'], 1: ['9p'], 2: ['6p'] },
      disableCpuCalls: false,
      disableCpuWins: false,
      getChecklist: function (snap) {
        var all = getAllHumanTiles(snap);
        var nonPin = all.filter(function (t) { return t.suit !== 'p'; }).length;
        var won = hasResultYaku(snap.roundResult, 'chinitsu');
        return [
          { label: '筒子以外の牌をすべて切る（残り ' + nonPin + '枚）', done: nonPin === 0 },
          { label: '筒子だけで14枚を揃えてアガる', done: (nonPin === 0 && snap.humanInfo.shanten !== null && snap.humanInfo.shanten <= 0) || won }
        ];
      }
    }
  ];

  function getTutorialById(id) {
    for (var i = 0; i < TUTORIAL_STEPS.length; i++) {
      if (TUTORIAL_STEPS[i].id === id) return TUTORIAL_STEPS[i];
    }
    return null;
  }

  function getChallengeById(id) {
    for (var i = 0; i < YAKU_CHALLENGES.length; i++) {
      if (YAKU_CHALLENGES[i].id === id) return YAKU_CHALLENGES[i];
    }
    return null;
  }

  Mahjong.Scenarios = Object.freeze({
    TUTORIAL_STEPS: TUTORIAL_STEPS,
    YAKU_CHALLENGES: YAKU_CHALLENGES,
    getTutorialById: getTutorialById,
    getChallengeById: getChallengeById,
    hasResultYaku: hasResultYaku,
    loadProgress: loadProgress,
    markTutorialCleared: markTutorialCleared,
    markChallengeCleared: markChallengeCleared
  });
})(typeof window !== 'undefined' ? window : globalThis);
