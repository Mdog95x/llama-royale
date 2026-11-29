/* ==== characters/neon_llama/portrait.js — Neon Llama's animated select-card portrait (BROWSER) ====
   A neon-green background with equaliser bars and a glowing grille. The preview loops: a neon P.T. Cruiser rolls in, Neon steps out with the guitar, a power-chord pulse, and a lettuce wedge gets swatted away.
   Uses the reference-photo face texture (`neon_face`, shared with the 3D model) as the head when it is available; otherwise a drawn face. Pure SVG + CSS, no extra assets.
   Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('neon_llama', def => {
    const photo = LR.assets && LR.assets.faces && LR.assets.faces.neon_face, T = '6s', css = '<style>.nlp{width:100%;height:100%;display:block}' +
      '.nlp .car{animation:nlCar ' + T + ' ease-out infinite}.nlp .nl{transform-origin:56px 80px;animation:nlOut ' + T + ' ease-out infinite}' +
      '.nlp .pw{transform-origin:62px 58px;animation:nlPulse ' + T + ' ease-out infinite}.nlp .lt{transform-origin:92px 60px;animation:nlLet ' + T + ' ease-in infinite}' +
      '.nlp .bar{animation:nlBar .8s ease-in-out infinite alternate;transform-origin:bottom}.nlp .hd{transform-origin:50px 52px;animation:nlHead 1.2s ease-in-out infinite}' +
      '@keyframes nlCar{0%{transform:translateX(-70px)}18%,100%{transform:translateX(0)}}' +
      '@keyframes nlOut{0%,22%{opacity:0;transform:translateX(-14px)}34%,100%{opacity:1;transform:none}}' +
      '@keyframes nlPulse{0%,46%{opacity:0;transform:scale(.3)}52%{opacity:.9;transform:scale(1)}72%,100%{opacity:0;transform:scale(2.6)}}' +
      '@keyframes nlLet{0%,56%{opacity:0;transform:translateX(18px)}62%{opacity:1;transform:translateX(0)}76%{opacity:1;transform:translateX(-4px)}86%,100%{opacity:0;transform:translateX(34px) rotate(160deg)}}' +
      '@keyframes nlBar{0%{transform:scaleY(.3)}100%{transform:scaleY(1)}}@keyframes nlHead{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}</style>';
    const bars = [0, 1, 2, 3, 4, 5, 6, 7].map(i => '<rect class="bar" x="' + (6 + i * 12) + '" y="8" width="8" height="' + (22 + (i * 37) % 24) + '" fill="#b6ff4a" opacity=".35" style="animation-delay:-' + (i * .13).toFixed(2) + 's"/>').join('');
    return css + '<svg class="nlp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="nlBg" cx=".5" cy=".35" r=".95"><stop offset="0" stop-color="#9dff6a"/><stop offset=".55" stop-color="#39ff14"/><stop offset="1" stop-color="#0a3a06"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#nlBg)"/>' + bars + '<rect x="0" y="88" width="100" height="12" fill="#07140a" opacity=".8"/><path d="M0 88h100" stroke="#b6ff4a" stroke-width="1.2" opacity=".7"/>' +
      '<g class="car"><rect x="8" y="64" width="46" height="18" rx="6" fill="#0f5a08"/><path d="M16 64q4-14 18-14t16 14z" fill="#39ff14"/><rect x="20" y="54" width="12" height="9" rx="2" fill="#183a22" opacity=".9"/><rect x="34" y="54" width="12" height="9" rx="2" fill="#183a22" opacity=".9"/>' +
      '<circle cx="20" cy="83" r="6" fill="#15171a"/><circle cx="20" cy="83" r="2.5" fill="#cfd8dc"/><circle cx="44" cy="83" r="6" fill="#15171a"/><circle cx="44" cy="83" r="2.5" fill="#cfd8dc"/><rect x="50" y="68" width="5" height="4" rx="1" fill="#fffbd0"/></g>' +
      '<g class="nl"><path d="M52 92q0-24 14-26t14 26z" fill="#1b1f21"/><path d="M58 70l12 20" stroke="#39ff14" stroke-width="2"/><rect x="60" y="56" width="12" height="12" rx="4" fill="#ddd2c0"/>' +
      '<g class="hd">' + (photo ? '<clipPath id="nlClip"><ellipse cx="66" cy="46" rx="15" ry="17"/></clipPath><ellipse cx="66" cy="46" rx="15" ry="17" fill="#e0d6c4"/><image href="' + photo + '" x="48" y="26" width="36" height="40" preserveAspectRatio="xMidYMid slice" clip-path="url(#nlClip)"/><ellipse cx="66" cy="46" rx="15" ry="17" fill="none" stroke="#39ff14" stroke-width="1.2"/>' : '<ellipse cx="66" cy="46" rx="15" ry="17" fill="#e0d6c4"/><ellipse cx="53" cy="50" rx="3" ry="5" fill="#cfc4b0"/><ellipse cx="79" cy="50" rx="3" ry="5" fill="#cfc4b0"/><circle cx="60" cy="46" r="2" fill="#1b1f21"/><circle cx="72" cy="46" r="2" fill="#1b1f21"/><path d="M58 40h6M68 40h6" stroke="#1b1f21" stroke-width="1.2"/><path d="M61 56q5 4 10 0" stroke="#7a2a2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>') +
      '<path d="M55 36q11-14 22 0l-1 4q-10-7-20 0z" fill="#39ff14"/></g>' +
      '<g transform="rotate(-24 62 78)"><ellipse cx="60" cy="78" rx="9" ry="6" fill="#ff2d95"/><ellipse cx="72" cy="76" rx="6" ry="4.4" fill="#ff2d95"/><rect x="74" y="75" width="22" height="2.4" fill="#2a1c12"/><rect x="94" y="73.6" width="6" height="4.6" fill="#111"/></g></g>' +
      '<circle class="pw" cx="66" cy="60" r="12" fill="none" stroke="#fff" stroke-width="2.2"/><circle class="pw" cx="66" cy="60" r="8" fill="none" stroke="#b6ff4a" stroke-width="2"/>' +
      '<g class="lt"><ellipse cx="92" cy="60" rx="7" ry="5" fill="#9bdc5a"/><ellipse cx="92" cy="60" rx="4.4" ry="3" fill="#c8ef8a"/><path d="M89 58l6 4" stroke="#e8f5c0" stroke-width="1.4"/></g></svg>';
  });
})();
