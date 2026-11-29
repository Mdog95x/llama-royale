/* ==== ui/nowplaying.js — the "NOW PLAYING" notification (BROWSER) ====
   LR.ui.createNowPlaying(el) -> { show(title), hide(), pending() }
   A small card that slides in at the top right, stays about four seconds and slides out:
        ♫ NOW PLAYING
        The Great Journey
        Llama Royale — Original Soundtrack
   Driven by LR.audio.music.onChange('track') (main.js); optional (Settings > Audio > Now Playing notification); suppressed during the studio logos and the
   opening cinematic (the title shows it once). Reduced motion removes the slide. Never intercepts the mouse. */
(function () {
  const LR = globalThis.LR; LR.ui = LR.ui || {};
  LR.ui.createNowPlaying = function (el) {
    let timer = null, out = null;
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    function hide() { if (!el) return; try { el.classList.remove('on'); } catch (e) { /* ignore */ } if (timer) { clearTimeout(timer); timer = null; } }
    function show(title) {
      if (!el || !title) return;
      el.innerHTML = '<div class="npc"><b>♫ NOW PLAYING</b><h4>' + esc(title) + '</h4><small>' + esc(LR.soundtrack ? LR.soundtrack.album.subtitle : 'Llama Royale — Original Soundtrack') + '</small></div>';
      try { el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); } catch (e) { /* ignore */ }
      if (timer) clearTimeout(timer); timer = setTimeout(hide, 4200);
    }
    return { show, hide, visible: () => !!(el && el.classList && el.classList.contains('on')) };
  };
})();
