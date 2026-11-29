/* ==== characters/white_llama/portrait.js — White Llama's animated select-card portrait (BROWSER) ====
   A dirty-white background. The preview loops: a calm nod over a can of IPA -> the can is crushed -> a glass table slams down -> flies buzz around the fingers.
   Pure SVG + CSS, no assets. Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('white_llama', def => {
    const T = '5s', css = '<style>.wp{width:100%;height:100%;display:block}' +
      '.wp .hd{transform-origin:50px 60px;animation:wpHead ' + T + ' ease-in-out infinite}.wp .tb{animation:wpTable ' + T + ' ease-in infinite;transform-origin:50px 90px}' +
      '.wp .fl{animation:wpFly 1.4s linear infinite;transform-origin:50px 80px}.wp .cn{animation:wpCan ' + T + ' ease-in-out infinite;transform-origin:70px 76px}' +
      '@keyframes wpHead{0%,20%{transform:rotate(0)}30%,40%{transform:rotate(-3deg)}60%,100%{transform:rotate(0)}}' +
      '@keyframes wpTable{0%,55%{transform:translateY(-40px);opacity:0}60%{transform:translateY(0);opacity:1}64%{transform:translateY(2px)}70%,100%{transform:translateY(0);opacity:1}}' +
      '@keyframes wpFly{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}@keyframes wpCan{0%,45%{transform:scaleY(1)}55%,100%{transform:scaleY(.45)}}</style>';
    return css + '<svg class="wp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="wpBg" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#f4f0e6"/><stop offset=".6" stop-color="#b8ae98"/><stop offset="1" stop-color="#3a342a"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#wpBg)"/><path d="M0 100L0 70l100 6v24z" fill="#4a3018" opacity=".35"/>' +
      '<rect x="43" y="54" width="14" height="18" rx="5" fill="#e9d8c0"/><path d="M22 100q0-26 28-28t28 28z" fill="#d8d2c2"/><circle cx="38" cy="86" r="3.5" fill="#9a7a4a" opacity=".6"/><circle cx="58" cy="92" r="4" fill="#9a7a4a" opacity=".5"/>' +
      '<g class="hd"><ellipse cx="50" cy="38" rx="17" ry="20" fill="#e9d8c0"/><ellipse cx="33" cy="40" rx="3" ry="5" fill="#d6c4a8"/><ellipse cx="67" cy="40" rx="3" ry="5" fill="#d6c4a8"/>' +
      '<path d="M33 48q17 24 34 0q-4 10-17 13q-13-3-17-13z" fill="#cfc6b2"/><ellipse cx="43" cy="37" rx="4" ry="4.4" fill="#fff"/><ellipse cx="57" cy="37" rx="4" ry="4.4" fill="#fff"/><circle cx="44" cy="38" r="2" fill="#2a1a10"/><circle cx="58" cy="38" r="2" fill="#2a1a10"/>' +
      '<path d="M37 30l9 2M63 30l-9 2" stroke="#4a3a2a" stroke-width="2.4" stroke-linecap="round"/><path d="M42 49q8 3 16 0" fill="none" stroke="#6a3a2a" stroke-width="2" stroke-linecap="round"/></g>' +
      '<g class="cn"><rect x="66" y="64" width="9" height="14" rx="2" fill="#d2a22a"/><rect x="66" y="68" width="9" height="4" fill="#fff6dc"/></g><circle cx="60" cy="78" r="4.5" fill="#e9d8c0"/><circle cx="60" cy="78" r="2.6" fill="#7a4a1a" opacity=".7"/>' +
      '<g class="tb"><rect x="14" y="80" width="72" height="5" rx="1" fill="#bfe8f4" fill-opacity=".55" stroke="#86c6da" stroke-width=".8"/><rect x="18" y="81" width="20" height="1.2" fill="#ffffff" fill-opacity=".8"/><rect x="21" y="85" width="2.5" height="13" fill="#9aa3ad"/><rect x="76.5" y="85" width="2.5" height="13" fill="#9aa3ad"/></g>' +
      '<g class="fl" fill="#222"><circle cx="30" cy="68" r="1.2"/><circle cx="70" cy="60" r="1.2"/><circle cx="44" cy="76" r="1"/></g></svg>';
  });
})();
