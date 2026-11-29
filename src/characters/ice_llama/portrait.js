/* ==== characters/ice_llama/portrait.js — Ice Llama's animated select-card portrait (BROWSER) ====
   An ice-blue medical background (a cross, a calendar page and a heartbeat line). The preview loops: an EMPTY platform for a moment -> a pager buzzes -> he teleports in
   in an ice-blue burst, a syringe in one hand and a clipboard in the other -> he checks his pager and shrugs.
   Pure SVG + CSS, no assets. Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('ice_llama', def => {
    const T = '6s', css = '<style>.icp{width:100%;height:100%;display:block}' +
      '.icp .dr{transform-origin:50px 100px;animation:icIn ' + T + ' ease-out infinite}.icp .bu{transform-origin:50px 60px;animation:icBurst ' + T + ' ease-out infinite}' +
      '.icp .pg{animation:icPager ' + T + ' linear infinite}.icp .hd{transform-origin:50px 60px;animation:icHead ' + T + ' ease-in-out infinite}.icp .hb{stroke-dasharray:120;animation:icBeat 2s linear infinite}' +
      '@keyframes icIn{0%,32%{opacity:0;transform:scale(.4) translateY(6px)}38%{opacity:1;transform:scale(1.08)}44%,100%{opacity:1;transform:scale(1)}}' +
      '@keyframes icBurst{0%,31%{transform:scale(0);opacity:0}36%{transform:scale(1.2);opacity:1}52%,100%{transform:scale(2);opacity:0}}' +
      '@keyframes icPager{0%,18%,100%{opacity:0}20%,22%,24%,26%{opacity:1}21%,23%,25%{opacity:.2}}' +
      '@keyframes icHead{0%,60%{transform:rotate(0)}70%{transform:rotate(-6deg) translateY(1px)}80%,100%{transform:rotate(0)}}' +
      '@keyframes icBeat{from{stroke-dashoffset:120}to{stroke-dashoffset:-120}}</style>';
    return css + '<svg class="icp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="icBg" cx=".5" cy=".3" r=".95"><stop offset="0" stop-color="#cff3ff"/><stop offset=".55" stop-color="#7fd8ff"/><stop offset="1" stop-color="#14465f"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#icBg)"/><path d="M42 8h16v14h14v16H58v14H42V38H28V22h14z" fill="#fff" opacity=".25"/><path class="hb" d="M0 20h20l4-8 6 16 5-12 4 4h61" fill="none" stroke="#fff" stroke-width="1.4" opacity=".6"/>' +
      '<rect x="6" y="6" width="22" height="20" rx="2" fill="#fff" opacity=".85"/><rect x="6" y="6" width="22" height="5" rx="2" fill="#e0525e"/><g fill="#7fd8ff"><rect x="9" y="14" width="3" height="3"/><rect x="14" y="14" width="3" height="3"/><rect x="19" y="14" width="3" height="3"/><rect x="9" y="19" width="3" height="3"/><rect x="14" y="19" width="3" height="3"/></g>' +
      '<ellipse cx="50" cy="90" rx="34" ry="7" fill="#0c2f42" opacity=".55"/><ellipse cx="50" cy="88" rx="32" ry="5.5" fill="#cfe9f5"/>' +
      '<g class="bu"><circle cx="50" cy="62" r="20" fill="#fff"/><circle cx="50" cy="62" r="30" fill="#7fd8ff" opacity=".5"/><circle cx="50" cy="62" r="40" fill="#cff3ff" opacity=".3"/></g>' +
      '<g class="dr"><path d="M26 92q0-28 24-30t24 30z" fill="#f6fafc"/><path d="M42 66l8 20 8-20z" fill="#8fdcf5"/><path d="M44 63q6 10 12 0" fill="none" stroke="#2b2f38" stroke-width="1.6"/><circle cx="50" cy="74" r="2" fill="#2b2f38"/>' +
      '<rect x="43" y="52" width="14" height="14" rx="5" fill="#f3e3d0"/>' +
      '<g class="hd"><ellipse cx="50" cy="38" rx="17" ry="20" fill="#f3e3d0"/><ellipse cx="33" cy="40" rx="3" ry="5" fill="#e0cdb4"/><ellipse cx="67" cy="40" rx="3" ry="5" fill="#e0cdb4"/><path d="M33 28q17-16 34 0l-2 8q-15-8-30 0z" fill="#8fdcf5"/><path d="M35 22q15-10 30 0" fill="none" stroke="#e9f6ff" stroke-width="3" stroke-linecap="round"/>' +
      '<ellipse cx="43" cy="39" rx="4" ry="3.2" fill="#fff"/><ellipse cx="57" cy="39" rx="4" ry="3.2" fill="#fff"/><circle cx="44" cy="39.5" r="1.8" fill="#16303a"/><circle cx="58" cy="39.5" r="1.8" fill="#16303a"/><path d="M38 34q5-3 9 0M53 34q5-3 9 0" stroke="#2a8fc4" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M42 49q8 5 16 0" fill="none" stroke="#6a3a2a" stroke-width="1.8" stroke-linecap="round"/></g>' +
      '<rect x="68" y="56" width="5" height="24" rx="2" fill="#dff4ff" stroke="#aab8c2"/><rect x="69" y="64" width="3" height="14" fill="#7fd8ff"/><rect x="66" y="52" width="9" height="3" fill="#aab8c2"/><rect x="70" y="80" width="1" height="8" fill="#aab8c2"/>' +
      '<rect x="22" y="62" width="14" height="19" rx="1.5" fill="#c9a46a"/><rect x="24" y="64" width="10" height="15" fill="#fff8e6"/><path d="M26 69h6M26 72h6M26 75h4" stroke="#7fd8ff" stroke-width="1"/></g>' +
      '<g class="pg"><rect x="42" y="30" width="16" height="10" rx="2" fill="#24323c" stroke="#59d98e"/><text x="50" y="37.5" font-size="6" fill="#59d98e" text-anchor="middle" font-family="monospace">BEEP</text></g></svg>';
  });
})();
