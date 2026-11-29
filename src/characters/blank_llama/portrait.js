/* ==== characters/blank_llama/portrait.js — Clear Llama's animated select-card portrait (BROWSER) ====
   A desk scene: a spreadsheet on the monitor and an RPG-stats window, a crooked floating shelf on the wall, floating cells; the preview loops: Clear types, a cell turns green, a formula floats up, he glares at the shelf.
   A neutral grey llama (placeholder colour). Pure SVG + CSS, no extra assets. Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('blank_llama', def => {
    const T = '6s', css = '<style>.blp{width:100%;height:100%;display:block}' +
      '.blp .arm{transform-origin:46px 74px;animation:blType .5s ease-in-out infinite alternate}.blp .arm2{transform-origin:62px 74px;animation:blType .5s ease-in-out infinite alternate-reverse}' +
      '.blp .cell{animation:blCell ' + T + ' ease-in-out infinite}.blp .fm{animation:blForm ' + T + ' ease-out infinite}.blp .sh{transform-origin:84px 58px;animation:blShelf ' + T + ' ease-in-out infinite}.blp .hd{transform-origin:54px 52px;animation:blHead 3s ease-in-out infinite}' +
      '@keyframes blType{0%{transform:translateY(0)}100%{transform:translateY(2.5px)}}@keyframes blCell{0%,30%{fill:#f4f7f2}40%,100%{fill:#3fd16a}}' +
      '@keyframes blForm{0%,40%{opacity:0;transform:translateY(0)}50%{opacity:1}80%,100%{opacity:0;transform:translateY(-14px)}}' +
      '@keyframes blShelf{0%,60%{transform:rotate(-3deg) translateY(0)}70%,80%{transform:rotate(-6deg) translateY(-1.5px)}90%,100%{transform:rotate(-3deg)}}@keyframes blHead{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}</style>';
    let grid = ''; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) grid += '<rect class="' + ((r + c) % 4 === 1 ? 'cell' : '') + '" x="' + (14 + c * 10) + '" y="' + (16 + r * 8) + '" width="9" height="7" fill="#f4f7f2" stroke="#9fb3a4" stroke-width=".5"/>';
    return css + '<svg class="blp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="blBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe9e2"/><stop offset="1" stop-color="#9fb8a8"/></linearGradient></defs>' +
      '<rect width="100" height="100" fill="url(#blBg)"/><rect x="8" y="10" width="62" height="40" rx="3" fill="#2a3138"/><rect x="11" y="13" width="56" height="34" fill="#f4f7f2"/>' + grid +
      '<rect x="68" y="14" width="22" height="26" rx="2" fill="#3a2a1a"/><rect x="70" y="16" width="18" height="4" fill="#c9a24a"/><rect x="70" y="22" width="14" height="2.4" fill="#8bc34a"/><rect x="70" y="27" width="16" height="2.4" fill="#e0a03a"/><rect x="70" y="32" width="10" height="2.4" fill="#7ad6ff"/>' +
      '<rect x="0" y="76" width="100" height="24" fill="#8a5f34"/><rect x="0" y="76" width="100" height="3" fill="#6b4423"/>' +
      '<g transform="translate(34 48)"><path d="M0 40q0-20 12-22t12 22z" fill="#5b6b7a"/><rect x="6" y="6" width="12" height="13" rx="4" fill="#d8d4cc"/>' +
      '<g class="hd"><ellipse cx="12" cy="4" rx="12" ry="13" fill="#c7ccd1"/><circle cx="7" cy="3" r="1.4" fill="#111"/><circle cx="17" cy="3" r="1.4" fill="#111"/><path d="M4 -1l6 1.2M20 -1l-6 1.2" stroke="#2b1d1d" stroke-width="1.2"/><path d="M8 9h8" stroke="#2b1d1d" stroke-width="1"/><ellipse cx="3" cy="-9" rx="3" ry="6" fill="#c7ccd1"/><ellipse cx="21" cy="-9" rx="3" ry="6" fill="#c7ccd1"/></g>' +
      '<rect class="arm" x="-2" y="26" width="30" height="5" rx="2.5" fill="#d8d4cc"/><rect class="arm2" x="8" y="31" width="26" height="5" rx="2.5" fill="#d8d4cc"/></g>' +
      '<rect x="22" y="70" width="48" height="6" rx="2" fill="#454b52"/><rect x="26" y="66" width="40" height="5" rx="1" fill="#2a3138"/>' +
      '<g class="sh"><rect x="72" y="56" width="24" height="3.5" rx=".8" fill="#9a6a3a"/><rect x="72" y="59.2" width="24" height="1.4" fill="#6b4423"/><rect x="75" y="60" width="1.6" height="4" fill="#cfd8dc"/><rect x="91" y="60" width="1.6" height="4" fill="#cfd8dc"/><ellipse cx="84" cy="66" rx="10" ry="1.2" fill="#7ad6ff" opacity=".35"/></g>' +
      '<text class="fm" x="14" y="12" font-family="monospace" font-size="6" fill="#12301a" font-weight="bold">=SUM(PAIN)</text></svg>';
  });
})();
