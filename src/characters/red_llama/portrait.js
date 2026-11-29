/* ==== characters/red_llama/portrait.js — Red Llama's animated select-card portrait (BROWSER) ====
   A red stadium-light background. The preview loops: he throws a football -> catches it -> cracks open a beer and grins.
   Pure SVG + CSS, no assets. Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('red_llama', def => {
    const T = '7s', css = '<style>.rp{width:100%;height:100%;display:block}' +
      '.rp .fb{animation:rpBall ' + T + ' ease-in-out infinite}.rp .ar{transform-origin:70px 76px;animation:rpArm ' + T + ' ease-in-out infinite}' +
      '.rp .bc{animation:rpBeer ' + T + ' ease-in-out infinite}.rp .fm{animation:rpFoam ' + T + ' ease-out infinite;opacity:0}' +
      '.rp .hd{transform-origin:50px 60px;animation:rpHead ' + T + ' ease-in-out infinite}.rp .ls{animation:rpLight 3s ease-in-out infinite}' +
      '@keyframes rpBall{0%,8%{transform:translate(0,0) rotate(0);opacity:0}10%{transform:translate(0,0) rotate(0);opacity:1}30%{transform:translate(-34px,-30px) rotate(-420deg);opacity:1}38%{transform:translate(-40px,-12px) rotate(-520deg);opacity:0}44%{transform:translate(-40px,-12px);opacity:0}52%{transform:translate(-28px,-24px) rotate(-720deg);opacity:1}60%,100%{transform:translate(0,0) rotate(-780deg);opacity:0}}' +
      '@keyframes rpArm{0%,6%{transform:rotate(0)}12%{transform:rotate(-70deg)}20%,100%{transform:rotate(0)}}' +
      '@keyframes rpBeer{0%,64%{transform:translate(0,30px)}72%,92%{transform:translate(-8px,-10px)}100%{transform:translate(0,30px)}}' +
      '@keyframes rpFoam{0%,74%{opacity:0;transform:translateY(0) scale(.4)}78%{opacity:1;transform:translateY(-4px) scale(1)}92%,100%{opacity:0;transform:translateY(-12px) scale(1.3)}}' +
      '@keyframes rpHead{0%,60%,100%{transform:rotate(0)}74%,90%{transform:rotate(-8deg)}}@keyframes rpLight{0%,100%{opacity:.35}50%{opacity:.7}}</style>';
    return css + '<svg class="rp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs>' +
      '<radialGradient id="rpBg" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#ff6a6a"/><stop offset=".55" stop-color="#b8181f"/><stop offset="1" stop-color="#3a0610"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#rpBg)"/><g class="ls" fill="#fff6d0"><path d="M8 0l8 0-3 46z" opacity=".5"/><path d="M92 0l-8 0 3 46z" opacity=".5"/></g>' +
      '<path d="M0 86q30-8 50-2t50-4v20H0z" fill="#2a8a3a" opacity=".85"/><path d="M0 94h100" stroke="#fff" stroke-width="1.2" opacity=".6"/>' +
      /* long neck, torso in a number-12 jersey */
      '<rect x="44" y="52" width="12" height="20" rx="5" fill="#e8b890"/><path d="M26 100q0-26 24-28t24 28z" fill="#d8262e"/><path d="M26 100q0-26 24-28t24 28" fill="none" stroke="#ffd24a" stroke-width="2"/>' +
      '<text x="50" y="94" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-size="17" fill="#fff" stroke="#ffd24a" stroke-width=".8">12</text>' +
      /* head: headband, wide grin, big eyebrows (tall, lanky, loud) */
      '<g class="hd"><ellipse cx="50" cy="38" rx="17" ry="21" fill="#e8b890"/><ellipse cx="33" cy="40" rx="3" ry="5" fill="#d6a886"/><ellipse cx="67" cy="40" rx="3" ry="5" fill="#d6a886"/>' +
      '<path d="M32 28q18-8 36 0l-1 6q-17-7-34 0z" fill="#d8262e"/><path d="M33 22q17-14 34 0q-17-6-34 0z" fill="#3a1c10"/>' +
      '<ellipse cx="43" cy="37" rx="4" ry="4.4" fill="#fff"/><ellipse cx="57" cy="37" rx="4" ry="4.4" fill="#fff"/><circle cx="44" cy="38" r="2" fill="#2a1a10"/><circle cx="58" cy="38" r="2" fill="#2a1a10"/>' +
      '<path d="M37 31l9 2M63 31l-9 2" stroke="#3a1c10" stroke-width="2.4" stroke-linecap="round"/><path d="M40 48q10 9 20 0q-10 3-20 0z" fill="#fff" stroke="#6a2a2a" stroke-width="1.4"/></g>' +
      /* throwing arm + football */
      '<g class="ar"><rect x="64" y="70" width="6" height="22" rx="3" fill="#e8b890"/><circle cx="67" cy="94" r="4" fill="#e8b890"/></g>' +
      '<g class="fb"><ellipse cx="68" cy="68" rx="7" ry="4" fill="#a0522d" transform="rotate(-30 68 68)"/><path d="M64 70l8-5" stroke="#fff" stroke-width="1"/></g>' +
      /* beer + foam */
      '<g class="bc"><rect x="30" y="66" width="9" height="14" rx="2" fill="#e8a317"/><rect x="30" y="66" width="9" height="3" rx="1.5" fill="#fff6dc"/><circle cx="34.5" cy="82" r="4" fill="#e8b890"/></g>' +
      '<g class="fm" fill="#fff6dc"><circle cx="32" cy="62" r="2.4"/><circle cx="37" cy="60" r="2"/><circle cx="35" cy="56" r="1.6"/></g></svg>';
  });
})();
