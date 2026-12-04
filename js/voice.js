/* =========================================================
 *  선택적 AI 음성 재생 및 오디오 덕킹 매니저 (Voice)
 *  - 이벤트 ID 기반 재생 / 대기열 / 중복 방지 / 실패 시 무중단 진행
 *  - 재생 중 BGM 자동 덕킹(Audio Ducking) 및 전체 음소거 연동
 * ========================================================= */
window.Voice = (() => {
  let enabled = true;
  let volume = 0.9;
  let muted = false;
  let current = null;       // { id, audio, priority }
  let queue = [];           // [{ id, url, priority }]
  let playedIds = new Set();
  const BASE = 'assets/audio/voice/';

  function effectiveVol() {
    return (muted || !enabled) ? 0 : Math.max(0, Math.min(1, volume));
  }

  function setDuck(active) {
    if (window.Sound && typeof Sound.setDuck === 'function') {
      Sound.setDuck(active);
    }
  }

  function playClip(id, url, opts = {}) {
    if (!id || !url) return;
    if (!enabled || muted) return;
    const once = opts.once !== false;
    if (once && playedIds.has(id)) return;

    const priority = opts.priority || 1;
    if (current) {
      if (current.id === id) return;
      if (priority > current.priority) {
        stop(false);
      } else {
        if (!queue.some(q => q.id === id)) queue.push({ id, url, priority, once });
        return;
      }
    }

    if (once) playedIds.add(id);
    try {
      const a = new Audio(url);
      a.volume = effectiveVol();
      current = { id, audio: a, priority };
      setDuck(true);

      const cleanup = () => {
        if (current && current.audio === a) {
          current = null;
        }
        if (queue.length > 0 && enabled && !muted) {
          const next = queue.shift();
          playClip(next.id, next.url, { priority: next.priority, once: next.once });
        } else {
          setDuck(false);
        }
      };

      a.addEventListener('ended', cleanup, { once: true });
      a.addEventListener('error', cleanup, { once: true });
      const p = a.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => cleanup());
      }
    } catch (e) {
      current = null;
      setDuck(false);
    }
  }

  function play(id, relPath, opts = {}) {
    if (!id || !relPath) return;
    const url = relPath.startsWith('assets/') ? relPath : BASE + relPath;
    playClip(id, url, opts);
  }

  function stop(clearQueue = true) {
    if (clearQueue) queue = [];
    if (current) {
      const a = current.audio;
      current = null;
      try { a.pause(); a.src = ''; } catch (e) {}
    }
    setDuck(false);
  }

  function resetSession() {
    stop(true);
    playedIds.clear();
  }

  function setEnabled(on) {
    enabled = !!on;
    if (!enabled) stop(true);
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, Number(v)));
    if (current && current.audio) current.audio.volume = effectiveVol();
  }

  function setMuted(m) {
    muted = !!m;
    if (current && current.audio) current.audio.volume = effectiveVol();
    if (muted) setDuck(false);
  }

  return {
    play, stop, resetSession, setEnabled, setVolume, setMuted,
    get enabled() { return enabled; },
    get volume() { return volume; }
  };
})();
