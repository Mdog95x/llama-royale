/* ==== characters/grey_llama/portrait.js — Grey Llama's animated select-card portrait (BROWSER) ====
   A grey firefighter background (a fire-station door, a hose reel and reflective stripes). The preview loops: he stands perfectly still, a thumbs-up, a sip of milk,
   and a small inset preview of the transformed form (a large, grey, muscular silhouette with glowing eyes) flashes in the corner.
   Pure SVG + CSS, no assets. Visual look is UNVERIFIED by execution (no browser in the build environment). */
(function () {
  const LR = globalThis.LR;
  LR.ui.portraits.register('grey_llama', def => {
    const T = '7s', css = '<style>.grp{width:100%;height:100%;display:block}' +
      '.grp .th{transform-origin:72px 70px;animation:grThumb ' + T + ' ease-in-out infinite}.grp .jg{transform-origin:30px 70px;animation:grSip ' + T + ' ease-in-out infinite}' +
      '.grp .hd{transform-origin:50px 60px;animation:grHead ' + T + ' ease-in-out infinite}.grp .ey{animation:grTwitch ' + T + ' linear infinite;transform-origin:56px 38px}' +
      '.grp .tf{transform-origin:86px 90px;animation:grForm ' + T + ' ease-in-out infinite}.grp .lt{animation:grLight 1.2s linear infinite}' +
      '@keyframes grThumb{0%,18%{transform:translateY(10px) scale(.6);opacity:0}26%,44%{transform:none;opacity:1}52%,100%{transform:translateY(10px) scale(.6);opacity:0}}' +
      '@keyframes grSip{0%,54%{transform:translate(8px,14px) rotate(0);opacity:.0}60%{opacity:1;transform:translate(0,0) rotate(0)}66%,76%{opacity:1;transform:translate(10px,-14px) rotate(-55deg)}84%,100%{transform:translate(8px,14px) rotate(0);opacity:0}}' +
      '@keyframes grHead{0%,60%{transform:rotate(0)}66%,76%{transform:rotate(-8deg)}84%,100%{transform:rotate(0)}}' +
      '@keyframes grTwitch{0%,86%,100%{transform:none}88%{transform:translateY(-.8px) scaleY(.7)}90%{transform:none}92%{transform:translateY(-.8px) scaleY(.7)}94%{transform:none}}' +
      '@keyframes grForm{0%,84%{opacity:0;transform:scale(.5)}90%,98%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.5)}}' +
      '@keyframes grLight{0%,100%{opacity:.25}50%{opacity:.6}}</style>';
    return css + '<svg class="grp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="grBg" cx=".5" cy=".3" r=".95"><stop offset="0" stop-color="#e3e8ec"/><stop offset=".55" stop-color="#9aa3ab"/><stop offset="1" stop-color="#3a4047"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#grBg)"/><rect x="8" y="10" width="38" height="52" rx="2" fill="#6d757c" opacity=".6"/><path d="M8 24h38M8 38h38M8 52h38" stroke="#4d555c" stroke-width="1.2"/>' +
      '<circle cx="82" cy="24" r="12" fill="none" stroke="#4d555c" stroke-width="3" opacity=".6"/><circle cx="82" cy="24" r="6" fill="none" stroke="#4d555c" stroke-width="2" opacity=".6"/>' +
      '<rect class="lt" x="0" y="0" width="100" height="6" fill="#d8332f"/>' +
      '<ellipse cx="50" cy="90" rx="34" ry="7" fill="#1b1f23" opacity=".55"/><ellipse cx="50" cy="88" rx="32" ry="5.5" fill="#cfd5da"/>' +
      '<path d="M26 92q0-28 24-30t24 30z" fill="#8a929a"/><rect x="26" y="80" width="48" height="3" fill="#e8ecef"/><rect x="26" y="85" width="48" height="2.2" fill="#f2d13a"/><path d="M38 64l-2 22M62 64l2 22" stroke="#14171a" stroke-width="3"/>' +
      '<rect x="43" y="52" width="14" height="14" rx="5" fill="#d8d0c4"/>' +
      '<g class="hd"><ellipse cx="50" cy="38" rx="17" ry="20" fill="#d8d0c4"/><ellipse cx="33" cy="40" rx="3" ry="5" fill="#c4bcae"/><ellipse cx="67" cy="40" rx="3" ry="5" fill="#c4bcae"/>' +
      '<path d="M33 28q17-16 34 0l-1 4q-16-8-32 0z" fill="#3a4047"/><rect x="42" y="22" width="16" height="5" rx="1" fill="#f2d13a"/>' +
      '<circle cx="43" cy="39" r="2" fill="#23272c"/><g class="ey"><circle cx="57" cy="39" r="2" fill="#23272c"/></g><path d="M41 33h6M53 33h6" stroke="#6d757c" stroke-width="1.2"/><path d="M44 49h12" stroke="#4a3a34" stroke-width="1.8" stroke-linecap="round"/></g>' +
      '<g class="th"><rect x="66" y="62" width="10" height="12" rx="3" fill="#d8d0c4"/><rect x="68" y="52" width="4" height="12" rx="2" fill="#d8d0c4"/></g>' +
      '<g class="jg"><rect x="22" y="62" width="14" height="19" rx="3" fill="#fdfdff" stroke="#aab8c2"/><rect x="26" y="57" width="6" height="6" fill="#fdfdff" stroke="#aab8c2"/><rect x="27" y="55" width="4" height="3" fill="#4d8ff0"/><rect x="22" y="69" width="14" height="5" fill="#4d8ff0"/></g>' +
      '<g class="tf"><rect x="66" y="64" width="30" height="34" rx="4" fill="#0e1114" opacity=".75"/><ellipse cx="81" cy="88" rx="12" ry="9" fill="#6d757c"/><ellipse cx="81" cy="76" rx="7" ry="8" fill="#8a9298"/><ellipse cx="69" cy="84" rx="4" ry="7" fill="#6d757c"/><ellipse cx="93" cy="84" rx="4" ry="7" fill="#6d757c"/><circle cx="78" cy="75" r="1.4" fill="#ff4040"/><circle cx="84" cy="75" r="1.4" fill="#ff4040"/><path d="M77 80h8" stroke="#1b1f23" stroke-width="1.4"/></g></svg>';
  });
})();
