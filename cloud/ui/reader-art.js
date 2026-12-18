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
