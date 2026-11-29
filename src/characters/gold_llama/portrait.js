/* ==== characters/gold_llama/portrait.js — Gold Llama's animated select-card portrait (BROWSER) ====
   Gold-themed background with dunes and a queue barrier. The preview loops what the spec asks for:
   checks his phone -> takes a hit from his vape (cloud) -> raises his weapon (muzzle flash). Pure SVG + CSS, no assets.
   Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('gold_llama', def => {
    const T = '9s', css = '<style>.gp{width:100%;height:100%;display:block}' +
      '.gp .hd{transform-origin:50px 62px;animation:gpHead ' + T + ' ease-in-out infinite}.gp .ph{animation:gpPhone ' + T + ' ease-in-out infinite}' +
      '.gp .vp{animation:gpVape ' + T + ' ease-in-out infinite}.gp .cl{transform-origin:55px 52px;animation:gpCloud ' + T + ' ease-out infinite;opacity:0}' +
      '.gp .rf{transform-origin:50px 90px;animation:gpRifle ' + T + ' ease-in-out infinite}.gp .mf{transform-origin:94px 59px;animation:gpFlash ' + T + ' linear infinite;opacity:0}' +
      '.gp .sg circle{animation:gpGrain 5s linear infinite}.gp .sg circle:nth-child(2){animation-delay:1.3s}.gp .sg circle:nth-child(3){animation-delay:2.6s}.gp .sg circle:nth-child(4){animation-delay:3.4s}' +
      '.gp .lid{transform-origin:50px 43px;animation:gpBlink 4.5s ease-in-out infinite}.gp .qb{animation:gpRope 3s ease-in-out infinite}' +
      '@keyframes gpHead{0%,4%{transform:rotate(0)}10%,28%{transform:rotate(6deg) translateY(1px)}36%,40%{transform:rotate(0)}46%,60%{transform:rotate(-7deg)}68%,100%{transform:rotate(0)}}' +
      '@keyframes gpPhone{0%,4%{transform:translate(0,24px)}12%,28%{transform:translate(-2px,-8px)}34%,100%{transform:translate(0,24px)}}' +
      '@keyframes gpVape{0%,38%{transform:translate(0,26px)}46%,58%{transform:translate(-13px,-17px)}66%,100%{transform:translate(0,26px)}}' +
      '@keyframes gpCloud{0%,52%{opacity:0;transform:scale(.3) translate(0,0)}56%{opacity:.85;transform:scale(1) translate(2px,-3px)}68%{opacity:.5;transform:scale(2.2) translate(4px,-12px)}78%,100%{opacity:0;transform:scale(3) translate(6px,-20px)}}' +
      '@keyframes gpRifle{0%,66%{transform:translate(8px,56px) rotate(-8deg)}76%,90%{transform:translate(0,0) rotate(0)}98%,100%{transform:translate(8px,56px) rotate(-8deg)}}' +
      '@keyframes gpFlash{0%,79%{opacity:0;transform:scale(.4)}80%{opacity:1;transform:scale(1.3)}81.5%{opacity:0}83%{opacity:1;transform:scale(1)}84.5%,100%{opacity:0}}' +
      '@keyframes gpGrain{0%{transform:translate(0,0);opacity:0}15%{opacity:.8}100%{transform:translate(-60px,18px);opacity:0}}' +
      '@keyframes gpBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(1.5)}}@keyframes gpRope{0%,100%{transform:translateY(0)}50%{transform:translateY(1.2px)}}</style>';
    return css + '<svg class="gp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs>' +
      '<radialGradient id="gpBg" cx=".5" cy=".38" r=".85"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#e0a321"/><stop offset="1" stop-color="#4a3008"/></radialGradient>' +
      '<linearGradient id="gpJ" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd24a"/><stop offset="1" stop-color="#b98412"/></linearGradient></defs>' +
      '<rect width="100" height="100" fill="url(#gpBg)"/>' +
      '<path d="M0 74q18-10 36-2t38-4q16-4 26 2v30H0z" fill="#c99338" opacity=".7"/><path d="M0 84q24-12 46-2t54-6v24H0z" fill="#a8731f" opacity=".85"/>' +
      '<g class="qb"><rect x="6" y="52" width="3" height="26" fill="#2b2a30"/><rect x="90" y="52" width="3" height="26" fill="#2b2a30"/><circle cx="7.5" cy="52" r="2.6" fill="#f2b632"/><circle cx="91.5" cy="52" r="2.6" fill="#f2b632"/>' +
      '<path d="M8 56q42 8 84 0" stroke="#1c1a1e" stroke-width="2" fill="none"/><path d="M8 62q42 8 84 0" stroke="#f2b632" stroke-width="1.6" fill="none"/></g>' +
      '<g class="sg" fill="#fff0c0"><circle cx="94" cy="30" r="1.2"/><circle cx="98" cy="52" r="1"/><circle cx="90" cy="70" r="1.3"/><circle cx="96" cy="14" r="1"/></g>' +
      /* torso: gold jacket, black harness, gold buckle */
      '<path d="M22 100q0-30 28-34t28 34z" fill="url(#gpJ)"/><path d="M36 68l8 32h-8zM64 68l-8 32h8z" fill="#1c1a1e" opacity=".92"/><rect x="45" y="82" width="10" height="7" rx="1.5" fill="#f2b632"/>' +
      '<rect x="30" y="86" width="9" height="8" rx="1.5" fill="#2b2a30"/><rect x="61" y="86" width="9" height="8" rx="1.5" fill="#2b2a30"/><rect x="43" y="60" width="14" height="10" rx="4" fill="#e6b896"/>' +
      /* head: tactical cap, half-lidded eyes, smirk */
      '<g class="hd"><ellipse cx="50" cy="44" rx="19" ry="21" fill="#e6b896"/><ellipse cx="31" cy="46" rx="3" ry="5" fill="#d6a886"/><ellipse cx="69" cy="46" rx="3" ry="5" fill="#d6a886"/>' +
      '<path d="M30 38q0-24 20-24t20 24q-8-9-20-9t-20 9z" fill="#1c1a1e"/><path d="M28 37q22-6 44 0l-2 4q-20-5-40 0z" fill="#1c1a1e"/><ellipse cx="50" cy="22" rx="5.5" ry="4" fill="#f2b632"/><path d="M47 22h6" stroke="#1c1a1e" stroke-width="1.4"/>' +
      '<ellipse cx="42" cy="44" rx="3.6" ry="3.4" fill="#fff"/><ellipse cx="58" cy="44" rx="3.6" ry="3.4" fill="#fff"/><circle cx="43" cy="45" r="1.7" fill="#4a3008"/><circle cx="59" cy="45" r="1.7" fill="#4a3008"/>' +
      '<g class="lid"><path d="M37.5 40.5h9v3.2q-4.5 1.4-9 0z" fill="#e6b896" stroke="#8a5a3a" stroke-width=".7"/><path d="M53.5 40.5h9v3.2q-4.5 1.4-9 0z" fill="#e6b896" stroke="#8a5a3a" stroke-width=".7"/></g>' +
      '<path d="M37 37.5l9 1.4M63 37.5l-9 1.4" stroke="#24201c" stroke-width="2.2" stroke-linecap="round"/><path d="M44 55q7 4.5 14-1.5" stroke="#6a2a2a" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
      '<rect x="27" y="40" width="4" height="12" rx="2" fill="#2b2a30"/><rect x="69" y="40" width="4" height="12" rx="2" fill="#2b2a30"/></g>' +
      /* phone */
      '<g class="ph"><circle cx="30" cy="80" r="5" fill="#e6b896"/><rect x="26" y="68" width="11" height="17" rx="2" fill="#1c1a1e"/><rect x="27.5" y="70" width="8" height="12" rx="1" fill="#9fd8ff"/><path d="M29 73h5M29 76h4" stroke="#fff" stroke-width=".8"/></g>' +
      /* vape + cloud */
      '<g class="vp"><circle cx="72" cy="78" r="5" fill="#e6b896"/><rect x="68.5" y="66" width="7" height="15" rx="2" fill="#2b2a30"/><rect x="70" y="62" width="4" height="5" rx="1" fill="#f2b632"/><circle cx="72" cy="72" r="1.2" fill="#ff7a2a"/></g>' +
      '<g class="cl" fill="#f3f0fa"><circle cx="56" cy="54" r="5"/><circle cx="62" cy="50" r="4"/><circle cx="52" cy="48" r="3.4"/></g>' +
      /* rifle (barrel to the right), gold accents, muzzle flash */
      '<g class="rf"><rect x="22" y="58" width="22" height="5" rx="2" fill="#5a341a"/><rect x="40" y="55" width="26" height="8" rx="1.5" fill="#2b2a30"/><rect x="42" y="53.5" width="22" height="2.4" fill="#f2b632"/>' +
      '<rect x="64" y="58" width="26" height="3.4" fill="#8a8f99"/><rect x="62" y="56" width="16" height="7" rx="1.5" fill="#5a341a"/><rect x="88" y="57.4" width="5" height="4.6" fill="#f2b632"/>' +
      '<path d="M50 62l-3 14l6 1l3-15z" fill="#2b2a30"/><rect x="43" y="62" width="5" height="10" rx="1.5" fill="#1c1a1e"/><rect x="19" y="57" width="3.5" height="7" fill="#f2b632"/></g>' +
      '<g class="mf"><path d="M92 59.5l9-6-3.4 6 3.4 6z" fill="#ffe27a"/><circle cx="94" cy="59.5" r="3" fill="#fff"/></g></svg>';
  });
})();
