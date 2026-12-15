/**
 * js/sound.js
 * Web Audio API による合成効果音・通知音エンジン（外部音声ファイル不使用）
 *
 * 名前空間: window.Mahjong.Sound
 * ES Modules 不使用（file:// プロトコルでそのまま動作）
 */
(function (root) {
  'use strict';

  var Mahjong = (root.Mahjong = root.Mahjong || {});
  var STORAGE_KEY = 'mahjong_learning_sound_v1';

  var ctx = null;
  var enabled = true;
  var unlocked = false;

  // ミュート設定の読み込み
  (function initEnabled() {
    try {
      if (typeof root.localStorage !== 'undefined') {
        var saved = root.localStorage.getItem(STORAGE_KEY);
        if (saved === '0' || saved === 'false') {
          enabled = false;
        }
      }
    } catch (e) {
      // ignore storage errors
    }
  })();

  function getAudioContext() {
    if (ctx) return ctx;
    var AudioCtx = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch (e) {
      return null;
    }
    return ctx;
  }

  /**
   * ブラウザの自動再生ポリシー対策：初回ユーザー操作時に AudioContext を復帰
   */
  function unlock() {
    var ac = getAudioContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      try {
        ac.resume();
      } catch (e) {
        // ignore
      }
    }
    unlocked = true;
  }

  // 初回クリック／タップ／キー入力で自動復帰を登録
  if (typeof document !== 'undefined') {
    var onFirstGesture = function () {
      unlock();
      if (unlocked) {
        document.removeEventListener('pointerdown', onFirstGesture);
        document.removeEventListener('keydown', onFirstGesture);
      }
    };
    document.addEventListener('pointerdown', onFirstGesture, { passive: true });
    document.addEventListener('keydown', onFirstGesture, { passive: true });
  }

  function isEnabled() {
    return enabled;
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
    try {
      if (typeof root.localStorage !== 'undefined') {
        root.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
      }
    } catch (e) {
      // ignore
    }
    if (enabled) {
      unlock();
    }
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  /**
   * 単音トーン再生ヘルパー
   */
  function playTone(ac, opts) {
    var now = opts.startTime || ac.currentTime;
    var osc = ac.createOscillator();
    var gain = ac.createGain();

    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + opts.duration);
    }

    var vol = typeof opts.volume === 'number' ? opts.volume : 0.16;
    var attack = typeof opts.attack === 'number' ? opts.attack : 0.008;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    osc.connect(gain);
    gain.connect(ac.destination);

    osc.start(now);
    osc.stop(now + opts.duration + 0.02);
  }

  /**
   * 短いフィルタ付きノイズバースト（打牌の乾いたアタック用）
   */
  function playNoiseClick(ac, startTime, duration, freq, volume) {
    var sampleRate = ac.sampleRate;
    var length = Math.max(1, Math.floor(sampleRate * duration));
    var buffer = ac.createBuffer(1, length, sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      // 指数減衰ホワイトノイズ
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.25));
    }

    var src = ac.createBufferSource();
    src.buffer = buffer;

    var filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq || 2400, startTime);
    filter.Q.setValueAtTime(1.8, startTime);

    var gain = ac.createGain();
    gain.gain.setValueAtTime(volume || 0.22, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);

    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  function readyContext() {
    if (!enabled) return null;
    var ac = getAudioContext();
    if (!ac) return null;
    if (ac.state === 'suspended') {
      try {
        ac.resume();
      } catch (e) {
        return null;
      }
    }
    return ac;
  }

  /**
   * 1. 打牌音：牌を切った時の短く乾いた「コツッ／パチッ」
   */
  function playDiscard() {
    var ac = readyContext();
    if (!ac) return;
    var t = ac.currentTime;
    playNoiseClick(ac, t, 0.038, 2500, 0.2);
    playTone(ac, {
      startTime: t,
      type: 'triangle',
      freq: 920,
      endFreq: 310,
      duration: 0.042,
      attack: 0.002,
      volume: 0.16
    });
  }

  /**
   * 2. 割り込み待機通知音（操作待ちであることが耳で即座に分かる明瞭な通知音）
   * @param {'call'|'win'|'riichi'} [kind='call']
   */
  function playPrompt(kind) {
    var ac = readyContext();
    if (!ac) return;
    var t = ac.currentTime;

    if (kind === 'win') {
      // ツモ・ロン可能時：華やかで明瞭な「キラン♪」（3音上昇チャイム）
      playTone(ac, { startTime: t, type: 'triangle', freq: 1174.66, duration: 0.14, volume: 0.18 });        // D6
      playTone(ac, { startTime: t + 0.07, type: 'triangle', freq: 1479.98, duration: 0.16, volume: 0.2 });  // F#6
      playTone(ac, { startTime: t + 0.14, type: 'sine', freq: 1760.0, duration: 0.32, volume: 0.22 });      // A6
    } else if (kind === 'riichi') {
      // リーチ可能時：凛とした「キラン」
      playTone(ac, { startTime: t, type: 'sine', freq: 880.0, duration: 0.14, volume: 0.16 });              // A5
      playTone(ac, { startTime: t + 0.075, type: 'triangle', freq: 1318.51, duration: 0.28, volume: 0.2 }); // E6
    } else {
      // ポン・チー割り込み待機時：明瞭な「ピロン♪」
      playTone(ac, { startTime: t, type: 'sine', freq: 1046.5, duration: 0.11, volume: 0.17 });             // C6
      playTone(ac, { startTime: t + 0.08, type: 'triangle', freq: 1567.98, duration: 0.26, volume: 0.2 });  // G6
    }
  }

  /**
   * 3. アクション実行音（ポン・チー・リーチ・ロン・ツモ）
   * @param {'pon'|'chi'|'riichi'|'ron'|'tsumo'} type
   */
  function playAction(type) {
    var ac = readyContext();
    if (!ac) return;
    var t = ac.currentTime;

    if (type === 'riichi') {
      // リーチ：少し重めの低音インパクト＋澄んだ高音
      playTone(ac, { startTime: t, type: 'triangle', freq: 175, endFreq: 72, duration: 0.22, attack: 0.004, volume: 0.28 });
      playTone(ac, { startTime: t + 0.03, type: 'sine', freq: 987.77, duration: 0.28, volume: 0.16 });
      playTone(ac, { startTime: t + 0.09, type: 'triangle', freq: 1479.98, duration: 0.34, volume: 0.18 });
    } else if (type === 'ron' || type === 'tsumo') {
      // ロン・ツモ：華やかな上昇和音
      var notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      for (var i = 0; i < notes.length; i++) {
        playTone(ac, {
          startTime: t + i * 0.055,
          type: i === 3 ? 'triangle' : 'sine',
          freq: notes[i],
          duration: 0.32,
          volume: 0.17
        });
      }
    } else if (type === 'kan') {
      // カン：力強い3音アクセント
      playNoiseClick(ac, t, 0.036, 1700, 0.18);
      playTone(ac, { startTime: t, type: 'triangle', freq: 440.0, duration: 0.1, volume: 0.2 });          // A4
      playTone(ac, { startTime: t + 0.055, type: 'triangle', freq: 659.25, duration: 0.12, volume: 0.2 }); // E5
      playTone(ac, { startTime: t + 0.11, type: 'triangle', freq: 880.0, duration: 0.22, volume: 0.22 }); // A5
    } else {
      // ポン・チー：キレの良い2音アクセント
      playNoiseClick(ac, t, 0.03, 1900, 0.14);
      playTone(ac, { startTime: t, type: 'triangle', freq: 587.33, duration: 0.09, volume: 0.18 });         // D5
      playTone(ac, { startTime: t + 0.06, type: 'triangle', freq: 880.0, duration: 0.16, volume: 0.2 });    // A5
    }
  }

  /**
   * 4-A. チュートリアル正解音
   */
  function playCorrect() {
    var ac = readyContext();
    if (!ac) return;
    var t = ac.currentTime;
    playTone(ac, { startTime: t, type: 'sine', freq: 783.99, duration: 0.1, volume: 0.15 });                // G5
    playTone(ac, { startTime: t + 0.075, type: 'sine', freq: 1174.66, duration: 0.2, volume: 0.18 });       // D6
  }

  /**
   * 4-B. 誤選択時の柔らかいブザー音
   */
  function playError() {
    var ac = readyContext();
    if (!ac) return;
    var t = ac.currentTime;
    playTone(ac, { startTime: t, type: 'triangle', freq: 230, endFreq: 195, duration: 0.11, volume: 0.14 });
    playTone(ac, { startTime: t + 0.12, type: 'triangle', freq: 195, endFreq: 165, duration: 0.14, volume: 0.14 });
  }

  /**
   * 4-C. 和了／クリア時の短いファンファーレ音
   */
  function playFanfare() {
    var ac = readyContext();
    if (!ac) return;
    var t = ac.currentTime;
    var melody = [
      { f: 523.25, at: 0.00, d: 0.14 }, // C5
      { f: 659.25, at: 0.10, d: 0.14 }, // E5
      { f: 783.99, at: 0.20, d: 0.14 }, // G5
      { f: 1046.5, at: 0.31, d: 0.48 }  // C6
    ];
    for (var i = 0; i < melody.length; i++) {
      playTone(ac, {
        startTime: t + melody[i].at,
        type: 'triangle',
        freq: melody[i].f,
        duration: melody[i].d,
        volume: 0.17
      });
    }
    // 最後の和音サポート
    playTone(ac, { startTime: t + 0.31, type: 'sine', freq: 659.25, duration: 0.45, volume: 0.11 });
    playTone(ac, { startTime: t + 0.31, type: 'sine', freq: 783.99, duration: 0.45, volume: 0.11 });
  }

  Mahjong.Sound = Object.freeze({
    unlock: unlock,
    isEnabled: isEnabled,
    setEnabled: setEnabled,
    toggle: toggle,
    playDiscard: playDiscard,
    playPrompt: playPrompt,
    playAction: playAction,
    playCorrect: playCorrect,
    playError: playError,
    playFanfare: playFanfare
  });
})(typeof window !== 'undefined' ? window : globalThis);
