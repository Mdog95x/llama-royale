/* ==== characters/aqua_llama/portrait.js — Aqua Llama's animated select-card portrait (BROWSER) ====
   An aqua background. The preview loops: he rolls in inside a big tire -> hops out with a flip -> a stick of dynamite goes off behind him while he grins.
   Pure SVG + CSS, no assets. Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('aqua_llama', def => {
    const T = '5s', css = '<style>.aqp{width:100%;height:100%;display:block}' +
      '.aqp .tr{transform-origin:50px 78px;animation:aqRoll ' + T + ' ease-in-out infinite}.aqp .hd{transform-origin:50px 60px;animation:aqHead ' + T + ' ease-in-out infinite}' +
      '.aqp .bm{transform-origin:78px 40px;animation:aqBoom ' + T + ' ease-out infinite}.aqp .fl{transform-origin:50px 50px;animation:aqFlip ' + T + ' ease-in-out infinite}' +
      '@keyframes aqRoll{0%{transform:translateX(-70px) rotate(-360deg);opacity:1}30%{transform:translateX(0) rotate(0)}38%,100%{transform:translateX(0) rotate(0);opacity:0}}' +
      '@keyframes aqHead{0%,40%{transform:translateY(0)}50%{transform:translateY(-3px) rotate(-3deg)}60%,100%{transform:translateY(0) rotate(0)}}' +
      '@keyframes aqFlip{0%,34%{transform:translateY(8px) scale(.9);opacity:0}38%{transform:translateY(0);opacity:1}48%{transform:translateY(-14px) rotate(-180deg)}58%,100%{transform:translateY(0) rotate(-360deg);opacity:1}}' +
      '@keyframes aqBoom{0%,64%{transform:scale(0);opacity:0}68%{transform:scale(1.2);opacity:1}82%,100%{transform:scale(1.8);opacity:0}}</style>';
    return css + '<svg class="aqp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="aqBg" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#8afff2"/><stop offset=".55" stop-color="#2fd6d0"/><stop offset="1" stop-color="#0a3a40"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#aqBg)"/><path d="M0 100L0 76l100 6v18z" fill="#0a2a30" opacity=".5"/><g class="bm"><circle cx="78" cy="40" r="10" fill="#fff6dc"/><circle cx="78" cy="40" r="16" fill="#ff8a1f" opacity=".5"/><circle cx="78" cy="40" r="22" fill="#8afff2" opacity=".3"/></g>' +
      '<g class="fl"><path d="M24 100q0-24 26-26t26 26z" fill="#2fd6d0"/><rect x="43" y="54" width="14" height="18" rx="5" fill="#e9d8c0"/><rect x="38" y="82" width="16" height="6" rx="2" fill="#16303a"/><circle cx="46" cy="85" r="2" fill="#8afff2"/><circle cx="62" cy="90" r="3.5" fill="#1c1c20" opacity=".6"/>' +
      '<g class="hd"><ellipse cx="50" cy="38" rx="17" ry="20" fill="#e9d8c0"/><ellipse cx="33" cy="40" rx="3" ry="5" fill="#d6c4a8"/><ellipse cx="67" cy="40" rx="3" ry="5" fill="#d6c4a8"/><path d="M33 26q17-14 34 0l-3 6q-14-6-28 0z" fill="#16303a"/><rect x="28" y="28" width="26" height="4" rx="2" fill="#16303a"/>' +
      '<ellipse cx="43" cy="38" rx="4" ry="3.2" fill="#fff"/><ellipse cx="57" cy="38" rx="4" ry="3.2" fill="#fff"/><circle cx="44" cy="38.5" r="1.8" fill="#2a1a10"/><circle cx="58" cy="38.5" r="1.8" fill="#2a1a10"/><path d="M38 34q5-2 9 0M53 34q5-2 9 0" stroke="#16303a" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M41 48q9 8 18 0" fill="none" stroke="#6a3a2a" stroke-width="2" stroke-linecap="round"/><rect x="52" y="47" width="10" height="2" rx="1" fill="#fff6dc" transform="rotate(-15 57 48)"/></g></g>' +
      '<g class="tr"><circle cx="50" cy="78" r="20" fill="none" stroke="#1b1b1e" stroke-width="9"/><circle cx="50" cy="78" r="20" fill="none" stroke="#2fd6d0" stroke-width="1.5" stroke-dasharray="4 6"/><circle cx="50" cy="78" r="7" fill="#c8d4d8"/></g></svg>';
  });
})();
