/* ==== characters/fall_llama/portrait.js — Fall Llama's animated select-card portrait (BROWSER) ====
   An autumn cabin wall of surveillance monitors; Fall holds a clipboard, a camera pans, a RULE VIOLATION stamp thumps, leaves drift.
   Pure SVG + CSS, no extra assets. Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('fall_llama', def => {
    const T = '5s', css = '<style>.flp{width:100%;height:100%;display:block}' +
      '.flp .cam{transform-origin:14px 14px;animation:flPan 3s ease-in-out infinite alternate}.flp .led{animation:flLed 1s steps(2) infinite}.flp .hd{transform-origin:54px 52px;animation:flHead 2.5s ease-in-out infinite}' +
      '.flp .arm{transform-origin:62px 76px;animation:flPoint ' + T + ' ease-in-out infinite}.flp .stamp{transform-origin:84px 24px;animation:flStamp ' + T + ' ease-in infinite}.flp .lf{animation:flLeaf 6s linear infinite}.flp .lf2{animation:flLeaf 8s linear infinite 2s}.flp .scr{animation:flScr 2s steps(3) infinite}' +
      '@keyframes flPan{0%{transform:rotate(-25deg)}100%{transform:rotate(25deg)}}@keyframes flLed{0%{opacity:1}100%{opacity:.15}}@keyframes flHead{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}' +
      '@keyframes flPoint{0%,55%{transform:rotate(0)}65%,85%{transform:rotate(-40deg)}100%{transform:rotate(0)}}@keyframes flStamp{0%,60%{transform:translateY(-14px);opacity:0}70%{transform:translateY(0);opacity:1}90%{opacity:1}100%{opacity:0}}' +
      '@keyframes flLeaf{0%{transform:translate(0,-10px) rotate(0)}100%{transform:translate(-14px,110px) rotate(260deg)}}@keyframes flScr{0%{fill:#10281a}50%{fill:#1b4a2c}100%{fill:#10281a}}</style>';
    let scr = ''; for (let i = 0; i < 6; i++) scr += '<rect class="scr" x="' + (6 + (i % 3) * 20) + '" y="' + (26 + Math.floor(i / 3) * 14) + '" width="18" height="12" rx="1" fill="#10281a" stroke="#30343a" stroke-width="1.5"/><rect x="' + (12 + (i % 3) * 20) + '" y="' + (30 + Math.floor(i / 3) * 14) + '" width="6" height="5" fill="#bbb"/>';
    return css + '<svg class="flp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="flBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8a05a"/><stop offset="1" stop-color="#7a3a1a"/></linearGradient></defs>' +
      '<rect width="100" height="100" fill="url(#flBg)"/><rect x="2" y="20" width="66" height="34" fill="#3a2410"/>' + scr +
      '<g class="cam"><rect x="6" y="6" width="16" height="9" rx="2" fill="#30343a"/><circle cx="21" cy="10" r="3" fill="#111"/><circle class="led" cx="9" cy="8" r="1.4" fill="#e0313a"/></g><rect x="13" y="14" width="3" height="8" fill="#9aa0a6"/>' +
      '<rect x="0" y="82" width="100" height="18" fill="#4a2c17"/>' +
      '<g transform="translate(36 40)"><path d="M0 44q0-22 14-24t14 24z" fill="#d9742b"/><rect x="11" y="20" width="6" height="20" fill="#7a1f2e"/><rect x="8" y="8" width="12" height="13" rx="4" fill="#f6efe0"/>' +
      '<g class="hd"><ellipse cx="14" cy="4" rx="12" ry="13" fill="#f6efe0"/><path d="M6 -8q8-8 16 0z" fill="#7a1f2e"/><circle cx="9" cy="3" r="1.4" fill="#111"/><circle cx="19" cy="3" r="1.4" fill="#111"/><path d="M5 -1l8 2.4M23 -1l-8 2.4" stroke="#2b1d1d" stroke-width="1.5"/><path d="M10 10h8" stroke="#2b1d1d" stroke-width="1.2"/></g>' +
      '<rect x="-12" y="24" width="12" height="16" rx="1" fill="#6b4423"/><rect x="-10.5" y="26" width="9" height="12" fill="#f6efe0"/>' +
      '<g class="arm"><rect x="22" y="26" width="26" height="5" rx="2.5" fill="#f6efe0"/><rect x="46" y="27" width="14" height="2" fill="#9aa0a6"/></g></g>' +
      '<g class="stamp"><rect x="64" y="14" width="30" height="14" fill="none" stroke="#e0313a" stroke-width="2"/><text x="79" y="24" text-anchor="middle" font-family="sans-serif" font-size="5" font-weight="bold" fill="#e0313a">RULE VIOLATION</text></g>' +
      '<ellipse class="lf" cx="80" cy="0" rx="3" ry="1.6" fill="#b8321f"/><ellipse class="lf2" cx="60" cy="0" rx="3" ry="1.6" fill="#e8b23a"/><ellipse class="lf" cx="92" cy="0" rx="3" ry="1.6" fill="#d9742b"/></svg>';
  });
})();
