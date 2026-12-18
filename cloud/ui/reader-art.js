function cover(name) {
  const theme = {
    vision: ['#F0EEFF', '#DBD6FF', '#5945DA', '#927DFF', '#30209C'],
    dev: ['#E5F3FF', '#C9E6FF', '#2965D7', '#55AEFA', '#163D98'],
    data: ['#FFF5E9', '#FFDECB', '#D85D30', '#FF9F66', '#993C26'],
    research: ['#DEF7F6', '#C4EDDF', '#11A384', '#7ECEBB', '#136255'],
  }[name] || ['#f4eeff', '#dfd1fa', '#8958db', '#bd9bea', '#502898'];
  const [c0, c1, c2, c3, c4] = theme,
    id = 'pic' + ++picN;
  const path = (d, f = 'none', extra = '') => `<path d="${d}" fill="${f}" ${extra}/>`;
  const stroke = (d, c, w = 1.4, e = '') =>
    path(
      d,
      'none',
      `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${e}`,
    );
  const dot = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const cube = (x, y, w, h, opaque = 1) =>
    `<g transform="translate(${x} ${y})" opacity="${opaque}">${path(`M0 0L${w} ${w * 0.46}v${h}L0 ${h + w * 0.92}L-${w} ${h + w * 0.46}v-${h}Z`, `url(#${id}c)`)}${path(`M0 ${w * 0.92}v${h}l${w} -${w * 0.46}v-${h}Z`, c4, 'opacity=".72"')}${path(`M0 0l${w} ${w * 0.46}L0 ${w * 0.92}l-${w} -${w * 0.46}Z`, `url(#${id}t)`)}${stroke(`M${-w} ${w * 0.46}L0 ${w * 0.92}l${w} -${w * 0.46}M0 ${w * 0.92}v${h}`, 'white', 1, 'opacity=".85"')}</g>`;
  const plate = (x, y, w, h) =>
    `<g transform="translate(${x} ${y})">${path(`M0 0l${w} ${w * 0.46}v${h}L0 ${h + w * 0.92}l-${w} -${w * 0.46}v-${h}Z`, c3)}${path(`M0 0l${w} ${w * 0.46}L0 ${w * 0.92}l-${w} -${w * 0.46}Z`, '#ffffff', 'opacity=".96"')}</g>`;
  const plus = (x, y) => stroke(`M${x - 3} ${y}h6m-3 -3v6`, c2, 1, 'opacity=".6"');
  const panel = (x, y, w, h, angle = 0, fill = 'white') =>
    `<rect transform="translate(${x} ${y}) skewY(${angle})" width="${w}" height="${h}" rx="7" fill="${fill}"/>`;
  const grad = `url(#${id}c)`;
  let body = '';
  if (name === 'vision') {
    body =
      plate(209, 61, 82, 5) +
      cube(209, 16, 47, 48) +
      cube(161, 70, 17, 18, 0.9) +
      cube(271, 43, 14, 16, 0.86) +
      `<g opacity=".87">${path('M120 58L209 17L298 58L209 99Z', '#fff', 'opacity=".22" stroke="white" stroke-width="1.6"')}${stroke('M120 58L209 99L298 58', '#ffffff', 2.6)}</g>` +
      stroke('M136 41V25h17M267 25h17v16M136 91v16h17M267 107h17V91', c2, 2.6) +
      stroke(
        'M209 16v-7 M162 38v-7 M256 38v-7 M162 109v9 M256 109v9',
        c2,
        0.85,
        'stroke-dasharray="2 2"',
      ) +
      dot(209, 38, 3, 'white') +
      dot(209, 38, 6, '#ffffff4d') +
      cube(310, 78, 8, 8, 0.34) +
      cube(105, 40, 6, 6, 0.55);
  } else if (name === 'dev') {
    body =
      path('M137 110L215 70L302 101L224 133Z', c2, 'opacity=".12"') +
      panel(194, 14, 78, 96, 12, c3) +
      panel(191, 11, 78, 96, 12, c4) +
      panel(195, 15, 70, 88, 12, '#f8fcff') +
      `<g transform="translate(199 21) skewY(12)">${stroke('M24 1h13', c4, 3)}${stroke('M9 17h32M9 26h19M9 62h44M14 69h34', c1, 4)}${stroke('M9 17h22M9 26h10M9 62h21M14 69h15', c3, 4)}${stroke('M23 79h16', c4, 2)}</g>` +
      panel(141, 50, 84, 54, -10, c4) +
      panel(141, 46, 84, 54, -10, grad) +
      stroke('M169 61l-11 10 11 6M196 56l11 6-11 10M187 52l-8 29', '#fff', 3.4) +
      dot(267, 79, 18, '#ffffff') +
      dot(267, 79, 14, c2) +
      stroke('M260 79l5 5 9-10', '#fff', 3) +
      dot(129, 55, 3, c3) +
      stroke('M123 43h19l9 -9h25M271 55l14-14h18', c2, 1.4, 'stroke-dasharray="3 4"') +
      dot(303, 41, 3, 'white');
  } else if (name === 'data') {
    body =
      path('M112 101L192 60L302 101L217 138Z', c2, 'opacity=".1"') +
      panel(160, 18, 116, 75, 10, c2) +
      panel(157, 14, 116, 75, 10, '#fff') +
      `<g transform="translate(161 20) skewY(10)">${dot(6, 4, 2, c3) + dot(13, 4, 2, c1) + dot(20, 4, 2, c1) + stroke('M6 15h94M6 28h94M6 41h94M6 54h94', c1, 1) + stroke('M8 51l20-12 12 3 23-21 12 9 22-16', c2, 2.7) + dot(63, 21, 3, c2) + dot(97, 14, 4, c2)}</g>` +
      cube(161, 84, 17, 15) +
      cube(194, 72, 17, 33) +
      cube(227, 55, 17, 55) +
      dot(273, 89, 18, c4) +
      dot(273, 87, 18, c2) +
      stroke('M265 87l6 6 10-13', '#fff', 3) +
      stroke('M126 73V52h20M300 73V52h-13', c3, 1.5, 'stroke-dasharray="3 4"');
  } else {
    body =
      plate(210, 55, 77, 6) +
      cube(207, 35, 49, 29) +
      cube(207, 20, 30, 22) +
      cube(255, 75, 14, 15) +
      cube(154, 58, 14, 12);
  }
  return `<svg width="100%" height="100%" aria-hidden="true" viewBox="0 0 416 144" preserveAspectRatio="xMidYMid slice" style="display:block"><defs><linearGradient id="${id}b" x1="0" x2="1" y1="0" y2=".65"><stop stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient><linearGradient id="${id}c" x2=".24" y2=".94"><stop stop-color="${c3}"/><stop offset="1" stop-color="${c2}"/></linearGradient><linearGradient id="${id}t" x2="1" y2="1"><stop stop-color="${c0}"/><stop offset="1" stop-color="${c3}"/></linearGradient><pattern id="${id}g" width="50" height="23" patternUnits="userSpaceOnUse">${stroke('M0 0L50 23M50 0L0 23', c2, 0.55)}</pattern></defs><rect width="416" height="144" fill="url(#${id}b)"/><rect width="416" height="144" fill="url(#${id}g)" opacity=".15"/><g opacity=".5">${dot(84, 101, 3, c3) + dot(323, 38, 3, c2) + dot(117, 119, 2, c2) + plus(74, 38) + plus(338, 98) + plus(104, 74) + plus(301, 114)}</g>${body}</svg>`;
}

function picture(t) {
  const text = policy.headline(t);
  const k = /mobile|移动端|权限|policy|手机|隐私/.test(text)
    ? 0
    : /\bmcp\b|接口|integration|connector|连接器/.test(text)
      ? 1
      : /evaluat|benchmark|评估|评测|对比|指标|metrics/.test(text)
        ? 2
        : -1;
  if (k < 0) return cover(artOf(t));
  const [bg, mid, tint, solid, dark] = [
    ['#f5f2ff', '#e8e2ff', '#aa96ff', '#7255ed', '#4c33bd'],
    ['#f1f8ff', '#dceeff', '#7dc9ff', '#368af1', '#1e59ba'],
    ['#fff7f1', '#ffebd8', '#ffa876', '#f47738', '#bc481a'],
  ][k];
  const n = 'shape' + ++picN;

  const plate = (x, y, w, h, face, rot = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="2" y="6" width="${w}" height="${h}" rx="9" fill="${dark}"/><rect x="1" y="3" width="${w}" height="${h}" rx="9" fill="${tint}"/><rect width="${w}" height="${h}" rx="9" fill="${face}" stroke="white" stroke-width="1.4"/></g>`;
  const ink = 'url(#' + n + 'paint)';
  let shape = '';
  if (k === 0) {
    shape = `<g transform="translate(176 12) rotate(-14 26 50)">${plate(0, 0, 56, 89, ink)}<rect x="5" y="5" width="46" height="77" rx="6" fill="white"/><rect x="19" y="8" width="19" height="3" rx="2" fill="${dark}"/><path d="M12 21H43M12 26H31M12 67H43M12 72H34" stroke="${tint}" stroke-width="2.5" stroke-linecap="round"/></g>
  <g transform="translate(224 53) rotate(8)">${plate(-9, -13, 63, 29, ink)}<rect x="-2" y="-7" width="48" height="17" rx="8" fill="${dark}" opacity=".55"/><circle cx="36" cy="1.5" r="10" fill="white"/><path d="M32 2l3 3 5-7" fill="none" stroke="${solid}" stroke-width="2.4"/></g>
  <g transform="translate(151 58) rotate(-12)"><path d="M-19 -9 0 -17 19 -9V3Q18 16 0 25Q-18 16 -19 3Z" fill="${ink}" stroke="white" stroke-width="2"/><path d="M-8 1l6 6 11-13" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/></g>`;
  } else if (k === 1) {
    shape = `<g transform="translate(136 24) rotate(-10 33 30)">${plate(0, 0, 57, 67, 'white')}<path d="M10 15H38M10 22H27" stroke="${tint}" stroke-width="3.5" stroke-linecap="round"/><path d="M14 54V43M25 54V36M36 54V28" stroke="${solid}" stroke-width="7"/></g>
  <path d="M194 64C218 64 210 32 235 32M194 64C222 64 210 85 250 85" stroke="${dark}" stroke-width="4" fill="none"/><g transform="translate(235 11) rotate(8 22 20)">${plate(0, 0, 48, 42, ink)}<path d="M17 13l-9 8 9 7m14-15 9 8-9 7m-6-18-4 22" stroke="white" stroke-width="3" fill="none"/></g>
  <g transform="translate(253 66)"><path d="M0 6V23A17 6 0 0 0 34 23V6" fill="${ink}"/><ellipse cx="17" cy="6" rx="17" ry="6" fill="${tint}" stroke="white"/><path d="M0 14A17 6 0 0 0 34 14" stroke="white" fill="none"/></g><rect x="183" y="50" width="28" height="28" rx="8" fill="${ink}" stroke="white" stroke-width="2"/><circle cx="197" cy="64" r="6" stroke="white" stroke-width="3" fill="none"/>`;
  } else {
    shape = `<g transform="translate(147 16) rotate(-5 50 36)">${plate(0, 0, 110, 77, 'white')}<path d="M11 15h40M11 22h23" stroke="${tint}" stroke-width="4" stroke-linecap="round"/><path d="M12 63H98M12 47H98" stroke="${mid}" stroke-width="2"/>${[15, 27, 20, 40, 32].map((h, i) => `<rect x="${14 + 17 * i}" y="${62 - h}" width="10" height="${h}" fill="${i === 3 ? ink : tint}" rx="2"/>`).join('')}<path d="M18 40L36 28 52 34 70 14 88 22" stroke="${dark}" fill="none" stroke-width="2.4"/></g><circle cx="260" cy="74" r="24" fill="${dark}"/><circle cx="259" cy="70" r="23" fill="${ink}" stroke="white" stroke-width="2"/><path d="M248 70l7 7 15-16" stroke="white" stroke-linecap="round" stroke-width="5" fill="none"/>`;
  }
  return `<svg width="100%" height="100%" viewBox="0 0 416 116" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${n}paint" x2="0.8" y2="1"><stop stop-color="${tint}"/><stop offset="0.65" stop-color="${solid}"/><stop offset="1" stop-color="${dark}"/></linearGradient><linearGradient id="${n}bg"><stop stop-color="${bg}"/><stop offset="1" stop-color="${mid}"/></linearGradient><pattern id="${n}dot" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".85" fill="${dark}" opacity=".16"/></pattern></defs><rect width="416" height="116" fill="url(#${n}bg)"/><rect width="416" height="116" fill="url(#${n}dot)"/><ellipse cx="204" cy="101" rx="86" ry="7" fill="${solid}" opacity=".10"/><path d="M0 65H83L113 34H141M416 42H351L313 78H278" stroke="${solid}" opacity=".45" stroke-dasharray="4 4" fill="none"/><circle cx="83" cy="65" r="4" fill="${tint}"/><circle cx="351" cy="42" r="4" fill="${tint}"/><path d="M90 23v12m-6-6h12M326 87v12m-6-6h12" stroke="${tint}" stroke-width="2"/>${shape}</svg>`;
}
