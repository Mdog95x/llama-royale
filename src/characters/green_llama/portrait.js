/* ==== characters/green_llama/portrait.js — Green Llama's animated select-card portrait (BROWSER) ====
   A green background. The preview loops: relaxed grin -> checks an empty hand -> the shakes -> a puff of green gas -> a tiny relieved shrug.
   Pure SVG + CSS, no assets. Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('green_llama', def => {
    const T = '6s', css = '<style>.gp{width:100%;height:100%;display:block}' +
      '.gp .hd{transform-origin:50px 60px;animation:gpHead ' + T + ' ease-in-out infinite}.gp .sh{animation:gpShake ' + T + ' linear infinite}' +
      '.gp .gs{animation:gpGas ' + T + ' ease-out infinite;opacity:0;transform-origin:50px 90px}.gp .bl{animation:gpBolt 1.2s steps(2) infinite}' +
      '@keyframes gpHead{0%,30%{transform:rotate(0)}45%,60%{transform:rotate(-4deg)}75%,100%{transform:rotate(0)}}' +
      '@keyframes gpShake{0%,35%{transform:translate(0,0)}40%{transform:translate(-1.2px,.6px)}45%{transform:translate(1.2px,-.6px)}50%{transform:translate(-1.4px,0)}55%{transform:translate(1.4px,.6px)}60%{transform:translate(-1px,-.6px)}65%,100%{transform:translate(0,0)}}' +
      '@keyframes gpGas{0%,62%{opacity:0;transform:scale(.3)}72%{opacity:.85;transform:scale(1)}95%,100%{opacity:0;transform:scale(1.9) translate(-8px,-4px)}}@keyframes gpBolt{0%{opacity:.2}100%{opacity:.8}}</style>';
    return css + '<svg class="gp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs>' +
      '<radialGradient id="gpBg" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#8affa0"/><stop offset=".55" stop-color="#2f9a4c"/><stop offset="1" stop-color="#06260f"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#gpBg)"/><g class="bl" stroke="#d8ff5a" stroke-width="1.6" fill="none"><path d="M12 6l-5 14 6-1-4 16"/><path d="M90 10l4 12-6-1 3 14"/></g>' +
      '<g class="sh"><rect x="43" y="54" width="14" height="18" rx="5" fill="#e8c8a0"/><path d="M24 100q0-26 26-28t26 28z" fill="#2f8f4a"/><circle cx="50" cy="86" r="4" fill="#f2e03a"/>' +
      '<g class="hd"><ellipse cx="50" cy="38" rx="17" ry="20" fill="#e8c8a0"/><ellipse cx="33" cy="40" rx="3" ry="5" fill="#d6b890"/><ellipse cx="67" cy="40" rx="3" ry="5" fill="#d6b890"/>' +
      '<path d="M32 28q18-12 36 0l-2 5q-16-6-32 0z" fill="#3aa85a"/><rect x="62" y="26" width="10" height="5" rx="2" fill="#3aa85a"/>' +
      '<ellipse cx="43" cy="37" rx="4" ry="4.4" fill="#fff"/><ellipse cx="57" cy="37" rx="4" ry="4.4" fill="#fff"/><circle cx="44" cy="38" r="2" fill="#2a1a10"/><circle cx="58" cy="38" r="2" fill="#2a1a10"/>' +
      '<path d="M37 31l9 1M63 31l-9 1" stroke="#2a4a1e" stroke-width="2.2" stroke-linecap="round"/><path d="M41 47q9 7 18 0" fill="none" stroke="#6a2a2a" stroke-width="2" stroke-linecap="round"/></g></g>' +
      '<g class="gs" fill="#c8f23a"><circle cx="42" cy="90" r="7"/><circle cx="52" cy="86" r="9"/><circle cx="62" cy="91" r="6"/></g></svg>';
  });
})();
