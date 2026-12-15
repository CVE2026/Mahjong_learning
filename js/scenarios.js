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
      title: 'Step 1：ゴールを知ろう「4セット＋1ペア」',
      shortTitle: '4セット＋1ペアの完成形',
      subtitle: '色分けガイドを見ながら「階段・同じ牌3枚・2枚ペア」で14枚を揃える',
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
        headline: '麻雀のゴールは「3枚組×4 ＋ 2枚組×1 ＝ 合計14枚」を作ること！',
        points: [
          '3枚組（面子）は「連続する階段（例：二三四萬）」か「同じ牌3枚（例：五筒×3）」の2種類。',
          '手牌下の色分け（緑＝完成3枚組、青＝2枚ペア、黄＝あと1枚で組、灰＝孤立）を見ながら不要な牌を切りましょう。'
        ],
        diagrams: [
          { label: '階段の3枚組（順子）', tiles: ['2m', '3m', '4m'], tone: 'good', note: '緑バー' },
          { label: '同じ牌3枚（刻子）', tiles: ['5p', '5p', '5p'], tone: 'good', note: '緑バー' },
          { label: '同じ牌2枚（雀頭）', tiles: ['6m', '6m'], tone: 'safe', note: '青バー' }
        ]
      },
      takeaways: [
        'アガリの基本形は「3枚組（順子／刻子）×4 ＋ 2枚組（雀頭）×1」の合計14枚。',
        '色分けガイド（緑＝3枚組、青＝ペア、黄＝あと1枚、灰＝孤立）を意識すると手牌全体が見渡せる。',
        'アガると成立した役ごとに強さポイント（飜＝ハン）がもらえ、合計が多いほど点数が大きく跳ね上がる！'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        var wrongTileFeedbackStep1 = function (tileObj) {
          var code = tileObj.code;
          if (code === '6m') return '「六萬」は青バーの2枚組（雀頭）です！崩さずに灰バーの孤立牌を探してみよう。';
          if (code === '2m' || code === '3m' || code === '4m') return '「' + tileObj.name + '」は緑バーの完成3枚組（二三四萬）です！灰バーの孤立牌を選ぼう。';
          if (code === '5p') return '「五筒」は緑バーの完成3枚組（刻子）です！崩さずに孤立牌を探してみよう。';
          if (code === '6s' || code === '7s' || code === '8s' || code === '3s' || code === '4s') {
            return '「' + tileObj.name + '」は索子のセット／待ちパーツなので残そう！灰バーの孤立牌を探してみて。';
          }
          return '「' + tileObj.name + '」を切ると形が崩れてしまいます。下の灰バー（孤立）の牌を探してみよう！';
        };

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (snap.humanActions.canTsumo) {
            return {
              phaseLabel: '仕上げ・ツモ和了',
              turnProgress: '5 / 5 巡目',
              message: '五索を引いて「3枚組×4＋2枚組×1」が完成！緑と青だけになりました。赤い「ツモ」ボタンを押してアガりましょう！',
              highlightTileCode: null,
              highlightAction: 'tsumo',
              allowedTileCodes: [],
              allowedActions: ['tsumo'],
              getWrongTileFeedback: function () { return 'すでにアガリ形が完成しています！赤い「ツモ」ボタンを押そう！'; },
              getWrongActionFeedback: function () { return 'せっかくの完成です！赤い「ツモ」ボタンを押してアガりを体験しよう。'; }
            };
          }
          if (dCount === 0) {
            return {
              phaseLabel: 'ガイド練習（前半）',
              turnProgress: '1 / 5 巡目',
              message: '下の色分けを見てみよう！緑＝完成3枚組、青＝2枚ペア、黄＝あと1枚で組です。まずは灰バーの孤立字牌「西」を切りましょう。',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: [],
              getWrongTileFeedback: wrongTileFeedbackStep1,
              getWrongActionFeedback: function () { return 'まずはハイライトされた「西」をクリックして切ってみよう！'; }
            };
          }
          if (dCount === 1) {
            return {
              phaseLabel: 'ガイド練習（前半）',
              turnProgress: '2 / 5 巡目',
              message: '八索を引いて「七八索」も黄色パーツになりました！もう1枚の孤立字牌「北」を切って手を進めましょう。',
              highlightTileCode: '4z',
              highlightAction: null,
              allowedTileCodes: ['4z'],
              allowedActions: [],
              getWrongTileFeedback: wrongTileFeedbackStep1,
              getWrongActionFeedback: function () { return 'ハイライトされた「北」をクリックして切ってみよう！'; }
            };
          }
          if (dCount === 2) {
            return {
              phaseLabel: '自力チャレンジ（後半）',
              turnProgress: '3 / 5 巡目',
              message: '【自力チャレンジ】六索を引いて3つ目の3枚組（六七八索）が緑に変わりました！ハイライトなしで、灰バーの孤立牌を自分で選んでテンパイにしよう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['9p'],
              allowedActions: [],
              getWrongTileFeedback: wrongTileFeedbackStep1,
              getWrongActionFeedback: function () { return 'Step 1では自力で孤立牌を選んでテンパイを作ってみよう！'; }
            };
          }
          return {
            phaseLabel: '自力チャレンジ（後半）',
            turnProgress: '4 / 5 巡目',
            message: '【自力チャレンジ】テンパイ中（待ち：二索・五索）です！引いた牌はアガリ牌ではないので、テンパイを崩さない灰バーの牌を切りましょう！',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: ['1p'],
            allowedActions: [],
            getWrongTileFeedback: wrongTileFeedbackStep1,
            getWrongActionFeedback: function (act) {
              if (act === 'riichi') return 'リーチの練習は Step 2 で行います！ここでは今引いた不要牌を切ってテンパイを保とう。';
              return 'テンパイを崩さない灰バーの牌を選んで切ろう！';
            }
          };
        }

        return {
          phaseLabel: dCount < 2 ? 'ガイド練習（前半）' : '自力チャレンジ（後半）',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: dCount >= 3 ? 'テンパイ完成！二索・五索を待ちましょう...' : '他のプレイヤーの番です...',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 2：迷わない捨て牌の型「字牌 → 端牌 → 真ん中」とリーチ
    {
      id: 'step2',
      stepNumber: 2,
      category: 'basic',
      categoryLabel: '基礎編',
      skillTag: '捨て牌の順＆リーチ',
      title: 'Step 2：捨て牌の型「字牌→端牌」とリーチ',
      shortTitle: '捨て牌の型「字牌→端牌」とリーチ',
      subtitle: '孤立牌を切る基本順を覚え、ホバー待ち牌を見て広い両面待ちでリーチ！',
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
        headline: '切る順番の基本は「①オタ風字牌 → ②1・9の端牌 → ③真ん中の数牌」！',
        points: [
          '字牌は階段（順子）を作れず、1・9牌は片側しか繋がらないため、孤立していたら先に切るのが鉄則。',
          'テンパイ時は▲マークにカーソルを合わせて待ち枚数を比べ、広い両面待ち（2種8枚）でリーチをかけよう！',
          '役には強さポイント「飜（ハン）」があり、立直・平和・裏ドラなどを重ねるほど点数が一気に高くなります。'
        ],
        diagrams: [
          { label: '① 最初に切る（孤立字牌）', tiles: ['3z'], tone: 'warn', note: '階段不可' },
          { label: '② 次に切る（孤立端牌）', tiles: ['1s'], tone: 'warn', note: '繋がりにくい' },
          { label: '広い両面待ち（5・8萬）', tiles: ['6m', '7m'], tone: 'good', note: '2種8枚◎' }
        ]
      },
      takeaways: [
        '孤立牌の切り順は「役にならない字牌 → 1・9の端牌 → 真ん中の数牌」が迷わない基本の型。',
        '▲マークにホバーすると待ち牌と残り枚数が見える。「カンチャン（1種4枚）」より「両面待ち（2種8枚）」を選ぼう。',
        '門前リーチでアガると裏ドラがめくれ、当たれば一気に高得点になる！'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        if (snap.phase === 'WAIT_HUMAN_CALL' && snap.humanActions.canRon) {
          return {
            phaseLabel: '仕上げ・ロン和了',
            turnProgress: '5 / 5 巡目',
            message: '対面（CPU2）が待ち牌の「八萬」を切りました！赤い「ロン」ボタンを押して、裏ドラめくり＆符・飜の点数計算を体験しましょう！',
            highlightTileCode: null,
            highlightAction: 'ron',
            allowedTileCodes: [],
            allowedActions: ['ron'],
            getWrongActionFeedback: function () { return '見逃すとリーチ後フリテンになります！赤い「ロン」ボタンでアガりましょう！'; }
          };
        }

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (dCount === 0) {
            return {
              phaseLabel: 'ガイド練習（切り順①）',
              turnProgress: '1 / 5 巡目',
              message: '孤立牌が「西（字牌）」と「一索（端牌）」の2枚あります。まずは階段を作れない字牌の「西」から先に切りましょう！',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.code === '1s') return '一索（端牌）より先に、階段を作れない字牌の「西」から切るのが基本の型です！';
                return 'まずは孤立した字牌の「西」から切ってみよう！';
              },
              getWrongActionFeedback: function () { return 'まずはハイライトされた「西」を切りましょう。'; }
            };
          }

          if (dCount === 1) {
            return {
              phaseLabel: 'ガイド練習（切り順②）',
              turnProgress: '2 / 5 巡目',
              message: '九索を引いて「七八九索」が完成！次は2番目の優先順位、孤立した端牌の「一索」を切ってイーシャンテンにしましょう！',
              highlightTileCode: '1s',
              highlightAction: null,
              allowedTileCodes: ['1s'],
              allowedActions: [],
              getWrongTileFeedback: function () {
                return '端牌の「一索」は孤立していて繋がりにくい牌です！ハイライトされた「一索」を切ろう！';
              },
              getWrongActionFeedback: function () { return 'ハイライトされた端牌「一索」を切りましょう。'; }
            };
          }

          if (dCount === 2) {
            if (snap.humanActions.riichiSelecting) {
              return {
                phaseLabel: '自力チャレンジ（広い待ち）',
                turnProgress: '3 / 5 巡目',
                message: '【自力チャレンジ】▲マークの「四萬」と「七萬」にカーソルを合わせて残り枚数を比べ、広い両面待ち（2種8枚＋平和）になる牌を切ろう！',
                highlightTileCode: null,
                highlightAction: null,
                allowedTileCodes: ['4m'],
                allowedActions: ['riichi'],
                getWrongTileFeedback: function (t) {
                  if (t.code === '7m') return '七萬切りはカンチャン待ち（五萬1種・4枚）です！四萬にホバーして残り枚数8枚の両面待ちと比べてみよう！';
                  return '▲マークの四萬・七萬をホバーして、より広い待ちになる牌を選ぼう！';
                },
                getWrongActionFeedback: function () { return '広い待ちになる牌を選んでリーチを完了しよう！'; }
              };
            }
            return {
              phaseLabel: '自力チャレンジ（リーチ）',
              turnProgress: '3 / 5 巡目',
              message: '七萬を引いてテンパイチャンス！▲マークの「四萬」と「七萬」の待ち枚数をホバーで見比べたら、橙色の「リーチ」ボタンを押そう！',
              highlightTileCode: null,
              highlightAction: 'riichi',
              allowedTileCodes: [],
              allowedActions: ['riichi'],
              getWrongTileFeedback: function () { return 'まず橙色の「リーチ」ボタンを押してから広い待ちになる牌を切ろう！'; },
              getWrongActionFeedback: function () { return '門前テンパイなので橙色の「リーチ」ボタンを押そう！'; }
            };
          }
        }

        if (h.isRiichi) {
          return {
            phaseLabel: 'リーチ中・自動ツモ切り',
            turnProgress: '4 / 5 巡目',
            message: 'リーチ成立（待ち：五萬・八萬の8枚待ち＋平和）！自動でツモ切りしながらアガリ牌を待ちましょう...',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: null,
            allowedActions: null
          };
        }

        return {
          phaseLabel: '進行中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: '他のプレイヤーの番です。次のツモを待ちましょう...',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 3：【超重要体験】むやみに鳴くと「役なし」で詰む！（失敗→巻き戻し→リベンジ）
    {
      id: 'step3',
      stepNumber: 3,
      category: 'basic',
      categoryLabel: '基礎編',
      skillTag: '役なし回避',
      title: 'Step 3：むやみに鳴くと「役なし」で詰む！',
      shortTitle: 'むやみに鳴くと役なしで詰む！',
      subtitle: 'あえて鳴いて「ロンできない！」を体感→巻き戻して門前リーチでリベンジ',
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
        headline: '初心者が一番やりがちな失敗「とりあえず鳴く → 役なしでアガれない」を体感しよう！',
        points: [
          '麻雀は4セット1ペアが揃っても「役」が1つもないと絶対にアガれません。',
          '第1幕であえてチーをして失敗を体感し、そのまま鳴く前に巻き戻して門前リーチでリベンジします！'
        ],
        diagrams: [
          { label: '鳴くと消える門前役', tiles: ['7s', '8s', '9s'], tone: 'warn', note: '立直・門前ツモ・平和が消滅' },
          { label: '鳴かずに門前キープ', tiles: ['2s', '3s'], tone: 'good', note: '立直で確実に役がつく◎' }
        ]
      },
      takeaways: [
        '4セット＋1ペアが揃っても、「役」が1つもなければロンもツモも絶対にできない！',
        '鳴く（チー・ポン・大明槓）と「立直」「門前ツモ」「平和」などの門前役がすべて消える。',
        '鳴いた後に残る役（役牌・タンヤオ等）が決まっていない時は、スキップして門前を守ろう！'
      ],
      getGuidance: function (snap, extra) {
        var act = (extra && extra.step3Act) || 1;
        var h = snap.players[0];
        var dCount = h.discards.length;
        var hasCalled = h.melds.length > 0;

        if (act === 1) {
          if (snap.phase === 'WAIT_HUMAN_CALL' && snap.humanActions.canChi) {
            return {
              phaseLabel: '第1幕・実験（あえて鳴く）',
              turnProgress: '実験 1 / 3',
              saveCheckpointHere: true,
              message: '【実験】左の人（上家）から九索が出て「チー」できます（チーは左の人の捨て牌からだけ可能）！まだ役がありませんが、試しに「チー」を押してどうなるか体験してみましょう！',
              highlightTileCode: null,
              highlightAction: 'chi',
              allowedTileCodes: [],
              allowedActions: ['chi'],
              getWrongActionFeedback: function () {
                return '第1幕では失敗を体感するため、あえて「チー」を押してみよう！（あとで巻き戻してリベンジできます）';
              }
            };
          }
          if (snap.phase === 'WAIT_HUMAN_DISCARD') {
            if (dCount === 0) {
              return {
                phaseLabel: '第1幕・実験スタート',
                turnProgress: '準備',
                message: '手牌には一萬・九萬がありタンヤオにならず、役牌もありません。まずは孤立字牌の「北」を切って様子を見ましょう。',
                highlightTileCode: '4z',
                highlightAction: null,
                allowedTileCodes: ['4z'],
                allowedActions: [],
                getWrongTileFeedback: function () { return 'まずは孤立している字牌の「北」を切ってみよう！'; },
                getWrongActionFeedback: function () { return 'まず「北」を切りましょう。'; }
              };
            }
            if (hasCalled && dCount === 1) {
              return {
                phaseLabel: '第1幕・リーチ消滅！',
                turnProgress: '実験 2 / 3',
                message: '注目！鳴いたせいで「リーチ」ボタンが出なくなりました！「西」にホバーすると赤く「役なし」と出ていますが、試しに「西」を切ってテンパイにしてみよう！',
                highlightTileCode: '3z',
                highlightAction: null,
                allowedTileCodes: ['3z'],
                allowedActions: [],
                getWrongTileFeedback: function () { return 'ここでは孤立している「西」を切ってテンパイにしてみよう！'; },
                getWrongActionFeedback: function () { return '「西」を切ってテンパイにしてみよう。'; }
              };
            }
            if (hasCalled && dCount >= 2) {
              return {
                phaseLabel: '第1幕・役なしテンパイ',
                turnProgress: '実験 3 / 3',
                message: '4セット1ペアのテンパイなのに左下に「役なし」警告が出ています！引いた九索を切って、他家から四索が出たらどうなるか見てみよう！',
                highlightTileCode: '9s',
                highlightAction: null,
                allowedTileCodes: ['9s'],
                allowedActions: [],
                getWrongTileFeedback: function () { return '実験のため、今引いた「九索」を切ってみよう！'; },
                getWrongActionFeedback: function () { return '今引いた「九索」を切ってみよう！'; }
              };
            }
          }
          return {
            phaseLabel: '第1幕・実験中',
            turnProgress: hasCalled ? '実験中...' : '準備中',
            message: hasCalled ? '役なしテンパイで待機中... CPU1の捨て牌に注目！' : '上家（CPU3）の捨て牌に注目！',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: null,
            allowedActions: null
          };
        }

        // 第2幕：巻き戻してリベンジ
        if (snap.phase === 'WAIT_HUMAN_CALL') {
          if (snap.humanActions.canRon) {
            return {
              phaseLabel: '第2幕・リベンジ成功！',
              turnProgress: 'リベンジ完了！',
              message: 'さっきはスルーされた同じ「四索」で、今度は赤い「ロン」が出ました！門前リーチの力を実感しながら「ロン」でアガりましょう！',
              highlightTileCode: null,
              highlightAction: 'ron',
              allowedTileCodes: [],
              allowedActions: ['ron'],
              getWrongActionFeedback: function () { return '赤い「ロン」ボタンを押してリベンジを果たそう！'; }
            };
          }
          if (snap.humanActions.canChi) {
            return {
              phaseLabel: '第2幕・巻き戻しリベンジ',
              turnProgress: 'リベンジ 1 / 2',
              message: '【リベンジ】鳴く前に戻りました！今度は「スキップ」を押して門前（鳴きなし）を守りましょう！',
              highlightTileCode: null,
              highlightAction: 'pass',
              allowedTileCodes: [],
              allowedActions: ['pass'],
              getWrongActionFeedback: function () { return 'ここでチーするとまた役なしで詰んでしまいます！「スキップ」を押そう！'; }
            };
          }
        }
        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (snap.humanActions.riichiSelecting) {
            return {
              phaseLabel: '第2幕・リーチ宣言！',
              turnProgress: 'リベンジ 2 / 2',
              message: '孤立牌の「西」を切ってリーチを宣言しましょう！これで立直＋平和が確定します！',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: ['riichi'],
              getWrongTileFeedback: function () { return '「西」を切れば一索・四索待ち＋平和でリーチできます！'; },
              getWrongActionFeedback: function () { return '「西」をクリックしてリーチ宣言を完了させよう！'; }
            };
          }
          if (snap.humanActions.canRiichi) {
            return {
              phaseLabel: '第2幕・リーチ復活！',
              turnProgress: 'リベンジ 2 / 2',
              message: '九索を自力で引いて門前テンパイ！我慢したおかげで橙色の「リーチ」ボタンが出ました！「リーチ」を押して西を切りましょう！',
              highlightTileCode: null,
              highlightAction: 'riichi',
              allowedTileCodes: [],
              allowedActions: ['riichi'],
              getWrongTileFeedback: function () { return 'まず橙色の「リーチ」ボタンを押して役を確定させましょう！'; },
              getWrongActionFeedback: function () { return '橙色の「リーチ」ボタンを押そう！'; }
            };
          }
        }
        return {
          phaseLabel: '第2幕・リベンジ中',
          turnProgress: 'リベンジ進行中',
          message: h.isRiichi ? '門前リーチ成立！次に来るCPU1の捨て牌に注目！' : 'スキップ成功！次のツモを待ちましょう...',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 4：勝てる鳴きの型「役牌ポン」と「タンヤオ」
    {
      id: 'step4',
      stepNumber: 4,
      category: 'basic',
      categoryLabel: '基礎編',
      skillTag: '勝てる鳴きの型',
      title: 'Step 4：勝てる鳴きの型「役牌ポン」',
      shortTitle: '勝てる鳴きの型「役牌ポン」',
      subtitle: '役が消える危険なチーを見送り、白ポンで役を確定させてアガる',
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
        headline: '鳴いていいのは「役牌が3枚確定する時」と「タンヤオ（2〜8のみ）が確実な時」！',
        points: [
          '白・發・中・場風（東）・自風をポンすれば、その瞬間に1飜の「役牌」が確定するので安全に鳴けます。',
          '逆に、まだ役が決まっていないうちに「1・9牌」を鳴くと、タンヤオもリーチも消える危険なワナになります！'
        ],
        diagrams: [
          { label: '鳴いてOK！（役牌が即確定）', tiles: ['5z', '5z', '5z'], tone: 'good', note: '役牌1飜確定◎' },
          { label: '危険なワナ（1・9絡みチー）', tiles: ['1p', '2p', '3p'], tone: 'warn', note: '役なしリスク大✗' }
        ]
      },
      takeaways: [
        '鳴いていいのは「役牌が3枚確定する時」または「すべて2〜8でタンヤオが確実な時」。',
        '役牌がまだ2枚だけのうちに1・9牌を絡めてチーするのは危険なワナ。落ち着いてスキップしよう。',
        '白をポンして役が確定すれば、リーチできなくても堂々とロン・ツモでアガれる！'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;
        var hasPon = h.melds.length > 0;

        if (snap.phase === 'WAIT_HUMAN_CALL') {
          if (snap.humanActions.canRon) {
            return {
              phaseLabel: '仕上げ・ロン和了',
              turnProgress: '5 / 5 巡目',
              message: '対面（CPU2）から待ち牌の「七索」が出ました！白ポンで役牌が確定しているので「ロン」でアガりましょう！',
              highlightTileCode: null,
              highlightAction: 'ron',
              allowedTileCodes: [],
              allowedActions: ['ron'],
              getWrongActionFeedback: function () { return '役牌（白）が確定しているのでアガれます！赤い「ロン」ボタンを押そう！'; }
            };
          }
          if (snap.humanActions.canChi && snap.lastDiscard && snap.lastDiscard.tile.code === '1p') {
            return {
              phaseLabel: '自力判断（ワナを見破ろう）',
              turnProgress: '2 / 5 巡目',
              message: '【ワナを見破ろう】左の人（上家）の一筒を「チー」できます（チーは左の人の牌からだけ可能）が、まだ白が2枚しかなく1の牌を鳴くとタンヤオもリーチも消えます！鳴くべき？見送るべき？',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: [],
              allowedActions: ['pass'],
              getWrongActionFeedback: function () {
                return 'ストップ！役が確定する前に「1の牌」をチーすると役なしで詰む危険大です！ここは「スキップ」で見送ろう！';
              }
            };
          }
          if (snap.humanActions.canPon && snap.lastDiscard && snap.lastDiscard.tile.code === '5z') {
            return {
              phaseLabel: '正しい鳴き（役牌確定！）',
              turnProgress: '3 / 5 巡目',
              message: '下家から「白」が出ました！これをポンすれば「役牌（白・1飜）」が100%確定します。自信を持って「ポン」を押しましょう！',
              highlightTileCode: null,
              highlightAction: 'pon',
              allowedTileCodes: [],
              allowedActions: ['pon'],
              getWrongActionFeedback: function () { return '白をポンすると役牌が即確定します！ここは「ポン」を選ぼう！'; }
            };
          }
        }

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (dCount === 0) {
            return {
              phaseLabel: 'ガイド練習（前半）',
              turnProgress: '1 / 5 巡目',
              message: '白が2枚ある手牌です。まずは孤立した字牌の「西」を切り、これから出る他家の捨て牌をよく観察しましょう。',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: [],
              getWrongTileFeedback: function () { return 'まずは孤立した「西」を切ってみよう！'; },
              getWrongActionFeedback: function () { return 'まず「西」を切りましょう。'; }
            };
          }
          if (!hasPon && dCount === 1) {
            return {
              phaseLabel: '自力チャレンジ',
              turnProgress: '2 / 5 巡目',
              message: 'ワナを見送った直後に四筒を自力で引けました！不要な端牌の「九索」を切って手を進めましょう。',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['9s'],
              allowedActions: [],
              getWrongTileFeedback: function () { return '仲間がいない端牌の「九索」を切ると綺麗に整います！'; },
              getWrongActionFeedback: function () { return '不要な端牌「九索」を切ろう！'; }
            };
          }
          if (hasPon && dCount === 2) {
            return {
              phaseLabel: '自力チャレンジ（鳴き後）',
              turnProgress: '4 / 5 巡目',
              message: '白のポン成功（役牌確定）！▲マークの牌にホバーして、両面待ち（四索・七索）テンパイになる不要牌を自分で選んで切ろう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['8m'],
              allowedActions: [],
              getWrongTileFeedback: function () { return '孤立している「八萬（▲マーク）」を切ると四索・七索待ちテンパイになります！'; },
              getWrongActionFeedback: function () { return 'テンパイになる不要牌「八萬」を切ろう！'; }
            };
          }
          return {
            phaseLabel: '自力チャレンジ（テンパイ維持）',
            turnProgress: '5 / 5 巡目',
            message: '役牌（白）確定のテンパイ中！引いた不要牌を切ってアガリを待ちましょう！',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: ['2m'],
            allowedActions: [],
            getWrongTileFeedback: function () { return '今のテンパイを崩さないように、今引いた「二萬」を切ろう！'; },
            getWrongActionFeedback: function () { return '今引いた「二萬」を切ろう！'; }
          };
        }

        return {
          phaseLabel: hasPon ? '役牌確定・テンパイ中' : '観察中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: hasPon ? '四索・七索待ちテンパイ！他家の捨て牌を待ちましょう...' : '他のプレイヤーの番です...',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // =======================================================================
    // 【雀魂移行編】実戦で勝つ・負けないための基本の型（Step 5〜8）
    // =======================================================================

    // Step 5：手牌づくりの最強の型「5ブロック理論（入門）」
    {
      id: 'step5',
      stepNumber: 5,
      category: 'mahjongsoul',
      categoryLabel: '雀魂移行編',
      skillTag: '5ブロック理論',
      title: 'Step 5：最強の型「5ブロック理論（入門）」',
      shortTitle: '手牌づくりの型「5ブロック理論」',
      subtitle: '6ブロックから弱い端待ちを落として5ブロックに絞り、強い両面待ちを作る',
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
        headline: '「4セット＋1ペア＝合計5ブロック」だけ残せば、最強の待ちが作れる！',
        points: [
          'ブロック（完成組＋あと1枚の組＋ペア）が「6つ」ある時は1つ多すぎ！一番弱いブロックを思い切って落とします。',
          '「ペンチャン（1・2）」や「カンチャン（7・9）」は1種4枚しか待てない弱い組。両面（2種8枚）を優先して残そう！'
        ],
        diagrams: [
          { label: '弱い組（落とす候補）', tiles: ['1m', '2m'], tone: 'warn', note: 'ペンチャン：3萬のみ4枚' },
          { label: '弱い組（落とす候補）', tiles: ['7p', '9p'], tone: 'warn', note: 'カンチャン：8筒のみ4枚' },
          { label: '強い組（残す！）', tiles: ['3s', '4s'], tone: 'good', note: '両面：2・5索の8枚◎' }
        ]
      },
      takeaways: [
        'アガリに必要なブロックは「合計5つ（4セット＋1ペア）」だけ。6ブロックできたら1つ落とすのが実戦の最強の型！',
        'ブロックの強さ順は「両面（2種8枚） ＞ カンチャン・ペンチャン（1種4枚）」。弱い端の組から切り払おう。',
        '弱い端の組（1・2や7・9）を落とすと、結果的に断么九（タンヤオ）や平和もつきやすくなり打点も上がる！'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (snap.humanActions.canTsumo) {
            return {
              phaseLabel: '仕上げ・5ブロック完成ツモ！',
              turnProgress: '5 / 5 巡目',
              message: '強い両面待ち（一・四筒）で四筒をツモ和了！弱い端ブロックを落としたおかげで断么九＋平和＋ドラの満貫級です。「ツモ」を押しましょう！',
              highlightTileCode: null,
              highlightAction: 'tsumo',
              allowedTileCodes: [],
              allowedActions: ['tsumo'],
              getWrongTileFeedback: function () { return 'すでにツモ和了できます！赤い「ツモ」ボタンを押そう！'; },
              getWrongActionFeedback: function () { return '赤い「ツモ」ボタンを押して5ブロック理論の威力を体感しよう！'; }
            };
          }

          if (dCount === 0) {
            return {
              phaseLabel: 'ガイド練習（6→5ブロック）',
              turnProgress: '1 / 5 巡目',
              message: '上のブロック数を見て！「完成2＋あと1枚3＋ペア1＝6ブロック」で1つ多すぎます。まずは一番弱い端のペンチャン（一二萬）を落とすため「一萬」を切りましょう！',
              highlightTileCode: '1m',
              highlightAction: null,
              allowedTileCodes: ['1m'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.code === '3s' || t.code === '4s') return '「三四索」は2種8枚＋ドラ絡みの超強い両面！弱い端の「一萬」を切ろう！';
                return '6ブロックあるので一番弱いペンチャン（一二萬）から落とします。ハイライトされた「一萬」を切ろう！';
              },
              getWrongActionFeedback: function () { return 'ハイライトされた「一萬」を切って5ブロックに絞ろう！'; }
            };
          }

          if (dCount === 1) {
            return {
              phaseLabel: 'ガイド練習（ブロック整理）',
              turnProgress: '2 / 5 巡目',
              message: '一萬を切って5ブロックに絞れました！残った孤立牌の「二萬」を切って、手牌をすっきりさせましょう。',
              highlightTileCode: '2m',
              highlightAction: null,
              allowedTileCodes: ['2m'],
              allowedActions: [],
              getWrongTileFeedback: function () { return 'さっき一萬を落として孤立した「二萬」をそのまま切りましょう！'; },
              getWrongActionFeedback: function () { return 'ハイライトされた「二萬」を切ろう！'; }
            };
          }

          if (dCount === 2) {
            return {
              phaseLabel: '自力チャレンジ（後半）',
              turnProgress: '3 / 5 巡目',
              message: '【自力チャレンジ】三筒を引いて強い両面（二三筒）ができ、また【6ブロック】になりました！ハイライトなしです。弱いカンチャン（七九筒）を落とす1枚を自分で選ぼう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['9p'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.code === '2p' || t.code === '3p' || t.code === '3s' || t.code === '4s') {
                  return '「' + t.name + '」は2種8枚待てる強い両面です！1種4枚しか待てない弱いカンチャン（七九筒）の端牌「九筒」を切ろう！';
                }
                if (t.code === '7p') return '七九筒を落とす時は、より使い道の少ない外側の「九筒」から切るのがセオリーです！';
                return '強い両面（二三筒・三四索）を残し、弱いカンチャン（七九筒）の端牌「九筒」を切ろう！';
              },
              getWrongActionFeedback: function () { return '弱いカンチャン（七九筒）から「九筒」を切ろう！'; }
            };
          }

          return {
            phaseLabel: '自力チャレンジ（テンパイ！）',
            turnProgress: '4 / 5 巡目',
            message: '【自力チャレンジ】五索を引いて「三四五索」が完成！余った孤立牌を自分で選んで、広い両面待ち（一・四筒）のテンパイにしよう！',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: ['7p'],
            allowedActions: [],
            getWrongTileFeedback: function () {
              return 'さっき九筒を落として余った「七筒（▲マーク）」を切ると、一・四筒待ちの強いテンパイになります！';
            },
            getWrongActionFeedback: function (act) {
              if (act === 'riichi') return 'まずはそのまま余った「七筒」を切ってテンパイ＆次巡ツモを体験しよう！';
              return '余った「七筒」を切ろう！';
            }
          };
        }

        return {
          phaseLabel: dCount < 2 ? 'ガイド練習（前半）' : '自力チャレンジ（後半）',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: dCount >= 4 ? '5ブロック完成＆両面テンパイ！次のツモを待ちましょう...' : '他のプレイヤーの番です...',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 6：実戦の落とし穴「フリテン」と「ドラ・赤ドラ」の活かし方
    {
      id: 'step6',
      stepNumber: 6,
      category: 'mahjongsoul',
      categoryLabel: '雀魂移行編',
      skillTag: 'フリテン＆ドラ',
      title: 'Step 6：フリテンとドラ・赤ドラの活用',
      shortTitle: 'フリテンとドラ・赤ドラ活用',
      subtitle: '赤5を残して打点アップ＆「フリテンはロン不可でもツモならOK」を体感！',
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
        headline: 'ドラは+1飜のお宝！そして「フリテン」でもツモならアガれる！',
        points: [
          '赤5（赤5萬・赤5筒・赤5索）や表ドラは持っているだけで点数アップ。同じ5が2枚ある時は必ず赤5を残そう。',
          '待ち牌のうち1種でも自分の河にあると【フリテン】になり一切ロンできないが、自分のツモなら和了できる！'
        ],
        diagrams: [
          { label: '赤5を残して通常5を切る', tiles: ['4p', '0p', '6p'], tone: 'good', note: '赤ドラ+1飜◎' },
          { label: '1mが河にあると23m待ちはフリテン', tiles: ['1m', '4m'], tone: 'warn', note: 'ロン不可・ツモOK' }
        ]
      },
      takeaways: [
        '赤ドラや表ドラは持っているだけで+1飜！同じ5なら必ず赤5を手牌に残して打点を伸ばそう。',
        '待ち牌のうち「1種類でも」自分の捨て牌にあると【フリテン】になり、別の方の待ち牌でもロンできなくなる。',
        'フリテンでも「自分のツモ」なら問題なくアガれる（または待ちを変えれば解消できる）！'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (snap.humanActions.canTsumo) {
            return {
              phaseLabel: '仕上げ・フリテンツモ和了！',
              turnProgress: '5 / 5 巡目',
              message: '表ドラの「四萬」を自力でツモりました！フリテンでもツモならバッチリ和了できます。表ドラ＋赤5筒を活かして赤い「ツモ」を押そう！',
              highlightTileCode: null,
              highlightAction: 'tsumo',
              allowedTileCodes: [],
              allowedActions: ['tsumo'],
              getWrongTileFeedback: function () { return 'フリテンでもツモ和了できます！赤い「ツモ」ボタンを押そう！'; },
              getWrongActionFeedback: function () { return '赤い「ツモ」ボタンを押そう！'; }
            };
          }
          if (dCount === 0) {
            return {
              phaseLabel: 'ドラ活用（赤5を残そう）',
              turnProgress: '1 / 5 巡目',
              message: '手牌に「赤5筒（ドラ+1飜）」があり、今「通常の五筒」を引きました！赤5筒を残して、通常の「五筒（赤くない方）」を切りましょう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['5p'],
              isTileAllowed: function (tileObj) { return tileObj.code === '5p' && !tileObj.isRed; },
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.isRed) return 'もったいない！「赤5筒」は+1飜の赤ドラです！右端で引いた赤くない方の「五筒」を切ろう！';
                return '「四・赤5・六筒」は完成しています！余った赤くない方の「五筒」を切ろう！';
              },
              getWrongActionFeedback: function () { return '通常の五筒（赤くない方）を選んで切ろう！'; }
            };
          }
          if (dCount === 1) {
            return {
              phaseLabel: 'ガイド練習',
              turnProgress: '2 / 5 巡目',
              message: '三索の刻子が完成！端牌の「一萬」を切って手を進めましょう。（※今切る一萬を少し覚えておいてください！）',
              highlightTileCode: '1m',
              highlightAction: null,
              allowedTileCodes: ['1m'],
              allowedActions: [],
              getWrongTileFeedback: function () { return 'ハイライトされた端牌の「一萬」を切ってみよう！'; },
              getWrongActionFeedback: function () { return 'ハイライトされた「一萬」を切ろう！'; }
            };
          }
          if (dCount === 2) {
            return {
              phaseLabel: '自力チャレンジ（フリテン発生）',
              turnProgress: '3 / 5 巡目',
              message: '【注目】二萬を引いてテンパイチャンス！「北（▲マーク）」にホバーすると、一萬を捨てているため【フリテン】警告が出ます！まず「北」を切ってテンパイにしよう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['4z'],
              allowedActions: [],
              getWrongTileFeedback: function () { return '孤立した字牌の「北（▲マーク）」を切ってテンパイにしてみよう！'; },
              getWrongActionFeedback: function (act) {
                if (act === 'riichi') return 'まずはそのまま「北」を切って、フリテンで四萬が出た時の挙動を体験しよう！';
                return '孤立した「北」を切ろう！';
              }
            };
          }
          return {
            phaseLabel: 'フリテン体験→ツモ狙い！',
            turnProgress: '4 / 5 巡目',
            message: 'さっきCPU1が待ち牌の「四萬」を切ったのにロンできませんでしたね！片方の待ち「一萬」が河にあるフリテンだからです。ツモ和了を狙うため「九筒」を切ろう！',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: ['9p'],
            allowedActions: [],
            getWrongTileFeedback: function () { return 'テンパイを崩さずツモを狙うため、今引いた「九筒」を切りましょう！'; },
            getWrongActionFeedback: function () { return '今引いた「九筒」を切ろう！'; }
          };
        }

        return {
          phaseLabel: dCount >= 3 ? 'フリテン中（ツモ待ち）' : '進行中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: dCount === 3 ? 'フリテンテンパイ中！CPU1の捨て牌に注目...' : '他のプレイヤーの番です...',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 7：【実戦必須】相手がリーチ！絶対にロンされない「ベタオリ（現物切り）」の型
    {
      id: 'step7',
      stepNumber: 7,
      category: 'mahjongsoul',
      categoryLabel: '雀魂移行編',
      skillTag: 'ベタオリ守備',
      title: 'Step 7：相手のリーチに「ベタオリ（現物切り）」',
      shortTitle: '守備の型「ベタオリ（現物切り）」',
      subtitle: '自分の手が遠い時は無理せず撤退！相手の河にある安全牌（現物）で放銃ゼロで逃げ切る',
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
        headline: '雀魂で負けない最大の秘訣は「相手リーチに突っ込まず、現物でベタオリ」すること！',
        points: [
          '自分の手がバラバラの時に相手からリーチが来たら、アガリを諦めて守備（ベタオリ）に切り替えます。',
          'リーチした人の河（捨て牌）にある牌＝【現物】はフリテンのルール上、絶対にロンされない100%安全牌です！',
          '後半は安全バッジなしで、ホバーの【同種牌ハイライト】を使って対面の河と照らし合わせ、流局まで逃げ切ろう！'
        ],
        diagrams: [
          { label: 'リーチ者（対面）の河にある牌', tiles: ['9p', '3z', '8s'], tone: 'safe', note: '＝現物（100%安全！）' },
          { label: '河にない真ん中の牌', tiles: ['4m', '5p'], tone: 'warn', note: 'ロンされる危険大✗' }
        ]
      },
      isCleared: function (res) {
        if (!res) return false;
        if (res.type === 'ryukyoku' || res.type === 'abortive_draw') return true;
        if (res.type === 'ron' && res.loserSeat !== 0) return true;
        return res.winnerSeat === 0;
      },
      clearBannerText: '🛡 ベタオリ成功！放銃を完全に回避して点数消費を最小限に抑えました！',
      takeaways: [
        '自分の手が遠い（2〜3シャンテン）時に他家からリーチされたら、無理に進まず【ベタオリ】が雀魂で勝つ鉄則！',
        'リーチ者の河にある牌（現物）は100%ロンされない。手牌にホバーすると同じ牌が光るので素早く安全牌を探せる。',
        '放銃（数千〜12,000点失点）を防ぐだけで、実戦の順位と勝率は劇的に安定する！'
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
              phaseLabel: '序盤（手牌バラバラ）',
              turnProgress: '1 / 5 巡目',
              message: '配牌がバラバラでアガリまで遠い状態です。まずは孤立した字牌の「南」を切って、相手の動きを見ましょう。',
              highlightTileCode: '2z',
              highlightAction: null,
              allowedTileCodes: ['2z'],
              allowedActions: [],
              getWrongTileFeedback: function () { return 'まずはハイライトされた「南」を切って1巡目を進めよう！'; },
              getWrongActionFeedback: function () { return 'まず「南」を切りましょう。'; }
            };
          }

          // 2巡目（ガイド前半・🛡安全バッジON：9p）
          if (dCount === 1) {
            return {
              phaseLabel: 'ベタオリ練習（安全バッジON）',
              turnProgress: '2 / 5 巡目',
              showSafeBadges: true,
              safeTileCodes: genbutsuCodes,
              message: '🚨 対面（CPU2）がリーチ！自分の手はバラバラなので無理せず【ベタオリ】しましょう！対面の河にある「九筒（🛡安全）」は絶対にロンされない現物です！',
              highlightTileCode: '9p',
              highlightAction: null,
              allowedTileCodes: genbutsuCodes,
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                return '危険！「' + t.name + '」はリーチした対面（CPU2）の河にないのでロンされる危険があります！🛡安全バッジのついた現物（九筒）を切ろう！';
              },
              getWrongActionFeedback: function () { return '🛡安全バッジのついた現物を切って安全に凌ごう！'; }
            };
          }

          // 3巡目（ガイド前半・🛡安全バッジON：3z）
          if (dCount === 2) {
            return {
              phaseLabel: 'ベタオリ練習（安全バッジON）',
              turnProgress: '3 / 5 巡目',
              showSafeBadges: true,
              safeTileCodes: genbutsuCodes,
              message: '対面が新たに「西」を捨てました！リーチ者の河に増えた牌はすべて安全（現物）になります。「西（🛡安全）」を切って放銃を防ぎましょう！',
              highlightTileCode: '3z',
              highlightAction: null,
              allowedTileCodes: genbutsuCodes,
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                return '危険！「' + t.name + '」はリーチした対面の河にありません！🛡安全バッジのついた「西」を切ろう！';
              },
              getWrongActionFeedback: function () { return '🛡安全バッジのついた現物「西」を切ろう！'; }
            };
          }

          // 4巡目（後半・安全バッジOFF！自力で現物8sを探す）
          if (dCount === 3) {
            return {
              phaseLabel: '自力ベタオリ（バッジOFF）',
              turnProgress: '4 / 5 巡目',
              showSafeBadges: false,
              safeTileCodes: genbutsuCodes,
              message: '【自力ベタオリ】ここからは安全バッジなし！対面（CPU2）の河を見るか、手牌にカーソルを合わせて【同種牌ハイライト】で対面の河に同じ牌が光る安全牌を探して切ろう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: genbutsuCodes,
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                return '危険！「' + t.name + '」はリーチした対面（CPU2）の河にないのでロンされる危険があります！手牌にホバーして、対面の河の牌と光って一致する現物を探そう！';
              },
              getWrongActionFeedback: function () { return '対面（CPU2）の河にある現物を自力で探して切ろう！'; }
            };
          }

          // 5巡目（ラスト・自力で現物1sを切って流局まで逃げ切り！）
          return {
            phaseLabel: '自力ベタオリ（最終巡！）',
            turnProgress: '5 / 5 巡目',
            showSafeBadges: false,
            safeTileCodes: genbutsuCodes,
            message: '【最終巡】あと1枚安全に切れば流局まで逃げ切れます！対面（CPU2）の河と手牌を見比べて、絶対にロンされない現物を自力で選んで切ろう！',
            highlightTileCode: null,
            highlightAction: null,
            allowedTileCodes: genbutsuCodes,
            allowedActions: [],
            getWrongTileFeedback: function (t) {
              return '惜しい！「' + t.name + '」はリーチした対面の河にない危険牌です！対面の河に新しく出た現物をホバーで探してみよう！';
            },
            getWrongActionFeedback: function () { return '対面の河にある現物を切って流局まで逃げ切ろう！'; }
          };
        }

        return {
          phaseLabel: cpu2Riichi ? 'ベタオリ中（対面リーチ）' : '進行中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: cpu2Riichi
            ? '対面（CPU2）がリーチ中！対面の河にどんな牌が増えるかよく見ておこう...'
            : '他のプレイヤーの番です...',
          highlightTileCode: null,
          highlightAction: null,
          allowedTileCodes: null,
          allowedActions: null
        };
      }
    },

    // Step 8：雀魂デビュー直前「実戦総合テスト」（ハイライトなし・全判断自力！）
    {
      id: 'step8',
      stepNumber: 8,
      category: 'mahjongsoul',
      categoryLabel: '雀魂移行編',
      skillTag: '卒業テスト',
      title: 'Step 8：雀魂デビュー直前「実戦総合テスト」',
      shortTitle: '雀魂デビュー直前「実戦総合テスト」',
      subtitle: 'ハイライトなし！孤立牌切り・不要チー見送り・5ブロック選択・ドラ活用リーチを自力で完遂',
      roundLabel: 'チュートリアル Step 8（卒業テスト）',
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
        headline: 'いよいよ仕上げ！これまで覚えた「基本の型」をハイライトなしで自力実践しよう！',
        points: [
          '配牌に「赤5筒」と表ドラの「六索」がある高打点チャンス手。目指す方針は「門前リーチ＋タンヤオ＋平和」！',
          '①孤立牌切り（字牌→端牌）、②ワナのチーをスキップ、③6→5ブロック選択（弱いペンチャン落とし）、④ドラを活かしてリーチ→ロン和了を自力でやり切ろう！'
        ],
        diagrams: [
          { label: '宝のドラ2枚（表ドラ6s＋赤5p）', tiles: ['0p', '6s'], tone: 'good', note: '切らずに活かす◎' },
          { label: '総合チェック4項目', tiles: ['3z', '9p', '1m', '2m'], tone: 'neutral', note: 'すべて自力判断！' }
        ]
      },
      clearBannerText: '🎓 雀魂デビュー準備OK！全8ステップの「基本の型」を完全マスターしました！',
      takeaways: [
        '「字牌→端牌の切り順」「不要な鳴きの見送り」「5ブロック理論で強い両面残し」「ドラ温存＆門前リーチ」の4大基本型を完全実践！',
        'この基本の型が身についていれば、雀魂（じゃんたま）の対人戦でも堂々と戦えます。',
        '次は「アシスト付きCPU対戦（東風戦・半荘戦）」で実戦の勘を磨きましょう！'
      ],
      getGuidance: function (snap) {
        var h = snap.players[0];
        var dCount = h.discards.length;

        if (snap.phase === 'WAIT_HUMAN_CALL') {
          if (snap.humanActions.canRon) {
            return {
              phaseLabel: '卒業テスト・仕上げ！',
              turnProgress: '最終局面',
              message: '待ち牌が出ました！卒業テストの締めくくりを「ロン」で決めましょう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: [],
              allowedActions: ['ron'],
              getWrongActionFeedback: function () { return '高打点のアガリ牌です！迷わず「ロン」を押そう！'; }
            };
          }
          if (snap.humanActions.canChi && snap.lastDiscard && snap.lastDiscard.tile.code === '3m') {
            return {
              phaseLabel: '卒業テスト・自力判断②',
              turnProgress: '鳴き判断',
              message: '【実戦テスト】上家から三萬が出て「チー」できます。手牌には赤5筒とドラ六索があります。鳴くべき？門前を守るべき？自分で判断しよう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: [],
              allowedActions: ['pass'],
              getWrongActionFeedback: function () {
                return 'ヒント：一二三萬でチーすると門前（リーチ・平和）もタンヤオも消えて役なしリスク大です！「スキップ」して門前を守ろう！';
              }
            };
          }
        }

        if (snap.phase === 'WAIT_HUMAN_DISCARD') {
          if (dCount === 0) {
            return {
              phaseLabel: '卒業テスト・自力判断①',
              turnProgress: '1 / 5 巡目',
              message: '【実戦テスト】ハイライトなしの総合試験です！赤5筒とドラ六索があるチャンス手。まずは捨て牌の基本順にそって1枚目を自力で切ろう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['3z'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.isRed || t.code === '6s') return 'ヒント：赤5筒や表ドラの六索は高得点のお宝です！まず孤立した字牌を探そう。';
                return 'ヒント：切り順の基本は「字牌 → 端牌 → 真ん中」でした。孤立している字牌を探してみよう！';
              },
              getWrongActionFeedback: function () { return 'まずは孤立した字牌を切りましょう。'; }
            };
          }

          if (dCount === 1) {
            return {
              phaseLabel: '卒業テスト・自力判断②',
              turnProgress: '2 / 5 巡目',
              message: '【実戦テスト】ナイススキップ！二筒を引きました。次に不要な孤立牌（端牌）を自力で選んで切ろう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['9p'],
              allowedActions: [],
              getWrongTileFeedback: function () {
                return 'ヒント：字牌の次は孤立した端牌（1・9）から切りましょう！';
              },
              getWrongActionFeedback: function () { return '孤立した端牌を選んで切ろう！'; }
            };
          }

          if (dCount === 2) {
            return {
              phaseLabel: '卒業テスト・自力判断③',
              turnProgress: '3 / 5 巡目',
              message: '【実戦テスト】三筒を引いて強い両面（二三筒）ができ、ブロックが6つになりました！5ブロック理論で一番弱い組を自力で落とそう！',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: ['1m'],
              allowedActions: [],
              getWrongTileFeedback: function (t) {
                if (t.code === '2m') return 'ヒント：一二萬（ペンチャン）を落とす時は、外側の「一萬」から切るのが基本です！';
                return 'ヒント：5ブロック理論を思い出そう！強い両面（二三筒・六七索）を残し、一番弱い端のペンチャン（一二萬）から落とします！';
              },
              getWrongActionFeedback: function () { return '弱い端の組（一二萬）から切ろう！'; }
            };
          }

          if (dCount === 3) {
            if (snap.humanActions.riichiSelecting) {
              return {
                phaseLabel: '卒業テスト・リーチ仕上げ！',
                turnProgress: '4 / 5 巡目',
                message: '余った不要牌を切って、ドラ2枚＋両面待ちの勝負リーチを宣言しよう！',
                highlightTileCode: null,
                highlightAction: null,
                allowedTileCodes: ['2m'],
                allowedActions: ['riichi'],
                getWrongTileFeedback: function () { return 'ヒント：さっき一萬を落として余った「二萬」を切れば、一・四筒待ちの広いリーチになります！'; },
                getWrongActionFeedback: function () { return '余った「二萬」を切ってリーチを宣言しよう！'; }
              };
            }
            return {
              phaseLabel: '卒業テスト・自力判断④',
              turnProgress: '4 / 5 巡目',
              message: '【実戦テスト】五索を引いてドラ六索入りの「五六七索」が完成＆テンパイチャンス！ここで取るべき最強のアクションは？',
              highlightTileCode: null,
              highlightAction: null,
              allowedTileCodes: [],
              allowedActions: ['riichi'],
              getWrongTileFeedback: function () {
                return 'ヒント：門前＋両面待ち＋ドラ2枚の大チャンス！そのまま切らずに「リーチ」を宣言して勝負しよう！';
              },
              getWrongActionFeedback: function () { return '高打点の門前テンパイです！「リーチ」を押して勝負に出よう！'; }
            };
          }
        }

        return {
          phaseLabel: h.isRiichi ? '卒業テスト・リーチ中！' : '卒業テスト進行中',
          turnProgress: Math.min(5, dCount + 1) + ' / 5 巡目',
          message: h.isRiichi
            ? '勝負リーチ成立（待ち：一筒・四筒）！アガリ牌を待ちましょう...'
            : '他のプレイヤーの番です...',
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
      summary: '鳴かずにテンパイして「リーチ」を宣言し、アガりましょう！',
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
      summary: '鳴かずに手を進め、自分のツモでアガりましょう！（ロンせずツモを狙うのもアリ）',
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
      summary: '1・9・字牌をすべて切り、「2〜8の数牌」だけで揃えてアガりましょう！',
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
      summary: '白や發などの役牌を3枚揃えて（ポンでもOK！）アガりましょう！',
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
      summary: '門前で「4順子＋数牌（またはオタ風）の雀頭＋両面待ち」を作ってアガりましょう！',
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
      summary: '門前で、まったく同じ順子（例：二三四萬×2組）を揃えてアガりましょう！',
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
      summary: '鳴かずに異なる種類の「対子（2枚ペア）」を7組揃えてアガりましょう！',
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
      summary: 'ポンも活用して、4面子すべてを「同じ牌3枚（刻子）」で揃えてアガりましょう！',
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
      summary: '「萬子＋字牌」だけに絞り込んで高打点の混一色でアガりましょう！',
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
      summary: '字牌も混ぜず「筒子（ピンズ）だけ」で14枚すべて揃えて跳満以上を狙いましょう！',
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
