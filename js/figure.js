// Draws the gymnast. The pose data (js/poses.js) is separate from the look, so one pose
// can be drawn in any style: 'color' (flat colour figure), 'sticker' (colour with a white
// die-cut edge) or 'silhouette' (two-tone shadow figure). Colours come from CSS variables.

const FIG = { style: 'sticker', useArt: true };

const _f = n => (Math.round(n * 10) / 10);
function _unit(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; }
const _dot = (c, r) => `<circle cx="${_f(c[0])}" cy="${_f(c[1])}" r="${r}"/>`;
// A limb segment that is thicker at one end, with round joints.
function _taper(a, b, r1, r2) {
  const u = _unit(a, b), nx = -u[1], ny = u[0];
  return `<path d="M${_f(a[0] + nx * r1)} ${_f(a[1] + ny * r1)}L${_f(b[0] + nx * r2)} ${_f(b[1] + ny * r2)}L${_f(b[0] - nx * r2)} ${_f(b[1] - ny * r2)}L${_f(a[0] - nx * r1)} ${_f(a[1] - ny * r1)}Z"/>` + _dot(a, r1) + _dot(b, r2);
}
function _spine(pose, t) {
  const n = pose.n, p = pose.p, c = pose.c;
  if (!c) return [n[0] + (p[0] - n[0]) * t, n[1] + (p[1] - n[1]) * t];
  const m = 1 - t;
  return [m * m * n[0] + 2 * m * t * c[0] + t * t * p[0], m * m * n[1] + 2 * m * t * c[1] + t * t * p[1]];
}
function _torso(pose, front) {
  // half-width of the body from shoulders (t=0) through the waist to the hips (t=1)
  const prof = front ? [[0, 12.5], [0.2, 11.5], [0.58, 7.6], [0.85, 10], [1, 10.5]] : [[0, 8.6], [0.25, 8.8], [0.6, 6.6], [0.85, 8.4], [1, 8.6]];
  const w = t => { for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) { const a = prof[i - 1], b = prof[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return prof[prof.length - 1][1]; };
  const L = [], R = [], N = 12;
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = _spine(pose, Math.max(0, t - 0.04)), b = _spine(pose, Math.min(1, t + 0.04));
    const u = _unit(a, b), s = _spine(pose, t), hw = w(t);
    L.push([s[0] - u[1] * hw, s[1] + u[0] * hw]); R.push([s[0] + u[1] * hw, s[1] - u[0] * hw]);
  }
  const pts = L.concat(R.reverse());
  return `<path d="M${pts.map(q => _f(q[0]) + ' ' + _f(q[1])).join('L')}Z"/>` + _dot(pose.p, front ? 10.2 : 8.4) + (front ? '' : _dot(pose.n, 8.4));
}
// One body part: a dark outline copy underneath, then the coloured copy on top.
const _part = (cls, shapes) => `<g class="ol">${shapes}</g><g class="${cls}">${shapes}</g>`;

// Warm-up poses get ids too ("warm-stand", "warm-fold", ...) so they can have art files.
Object.keys(WARM_POSES).forEach(k => { WARM_POSES[k].id = 'warm-' + k; });

// Keep a pose visible on devices missing a cached image.
if (typeof document !== 'undefined') document.addEventListener('error', event => {
  const img = event.target;
  if (!img.matches?.('img.fig-img[data-pose]')) return;
  const id = img.dataset.pose;
  const pose = POSE_BY_ID[id] || WARM_POSES[id.slice(5)];
  if (pose) img.outerHTML = poseFigure(pose, { drawn: true });
}, true);

function poseFigure(pose, opts) {
  const o = typeof opts === 'string' ? { cls: opts } : (opts || {});
  // Finished art wins: if art/art.js lists this pose, show art/<id>.<ext> instead of drawing it.
  const art = typeof POSE_ART !== 'undefined' && POSE_ART.ids.includes(pose.id);
  if (art && FIG.useArt && !o.drawn) return `<img class="figure fig-img ${o.cls || ''}" data-pose="${pose.id}" src="art/${pose.id}.${POSE_ART.ext}" alt="" draggable="false">`;
  const style = o.style || FIG.style;
  const front = pose.v === 'f', face = pose.face || 1;
  const sp0 = _unit(_spine(pose, 0), _spine(pose, 0.1)), sp1 = _unit(_spine(pose, 0.9), _spine(pose, 1));
  const perp0 = [-sp0[1], sp0[0]], perp1 = [-sp1[1], sp1[0]];
  // From the front, arms start at the shoulders and legs at the hips, on whichever side the limb goes.
  const root = (base, perp, toward, off, fallback) => {
    if (!front) return base;
    const d = (toward[0] - base[0]) * perp[0] + (toward[1] - base[1]) * perp[1];
    const s = Math.abs(d) < 2 ? fallback : Math.sign(d);
    return [base[0] + perp[0] * off * s, base[1] + perp[1] * off * s];
  };
  const fbL = Math.sign(-perp0[0]) || 1;
  const arm = (a, fb) => {
    const s = root(pose.n, perp0, a[0], 9.5, fb);
    return _part('sk', _taper(s, a[0], 5.2, 4.2) + _taper(a[0], a[1], 4.2, 3.3) + _dot(a[1], 4.1));
  };
  const leg = (l, fb, side) => {
    const s = root(pose.p, perp1, l[0], 5.2, fb);
    const knee = l[0], foot = l[1], u = _unit(knee, foot);
    // A foot planted on the floor under a fairly upright shin lies flat; otherwise the toes are pointed.
    const planted = foot[1] >= 174 && u[1] > 0.72;
    let toe;
    if (planted) {
      const dir = front ? (Math.abs(foot[0] - pose.p[0]) > 3 ? Math.sign(foot[0] - pose.p[0]) : side) : face;
      toe = `<path d="M${_f(foot[0] - dir * 3)} ${_f(foot[1] - 3.5)}L${_f(foot[0] + dir * 12)} ${_f(foot[1] + 0.5)}Q${_f(foot[0] + dir * 15.5)} ${_f(foot[1] + 4.3)} ${_f(foot[0] + dir * 11)} ${_f(foot[1] + 4.3)}L${_f(foot[0] - dir * 3.5)} ${_f(foot[1] + 4.3)}Z"/>`;
    } else {
      toe = _taper(foot, [foot[0] + u[0] * 11, foot[1] + u[1] * 11], 4.2, 2.1);
    }
    return _part('sk', _taper(s, knee, 8, 6.2) + _taper(knee, foot, 6.2, 4.3) + toe);
  };
  // Head frame: "up" points from the shoulders to the head, so the face turns with the body.
  const up = _unit(pose.n, pose.h), rt = [-up[1], up[0]];
  const H = (a, b) => [pose.h[0] + rt[0] * a + up[0] * b, pose.h[1] + rt[1] * a + up[1] * b];
  const neckEnd = [pose.n[0] + up[0] * 10, pose.n[1] + up[1] * 10];
  const shoulders = front ? _dot([pose.n[0] + perp0[0] * 9.5, pose.n[1] + perp0[1] * 9.5], 5.6) + _dot([pose.n[0] - perp0[0] * 9.5, pose.n[1] - perp0[1] * 9.5], 5.6) : '';
  const s1 = H(-3.4, -5), s2 = H(0, -8.2), s3 = H(3.4, -5);
  const faceBits = `<g class="face">${_dot(H(-4, -1.6), 1.35)}${_dot(H(4, -1.6), 1.35)}
      <path class="smile" d="M${_f(s1[0])} ${_f(s1[1])}Q${_f(s2[0])} ${_f(s2[1])} ${_f(s3[0])} ${_f(s3[1])}"/>
      <g class="cheek">${_dot(H(-7, -4.4), 2)}${_dot(H(7, -4.4), 2)}</g></g>`;
  return `<svg class="figure fig-${style} ${o.cls || ''}" viewBox="0 0 200 200" aria-hidden="true">
    <ellipse class="fig-shadow" cx="100" cy="188" rx="74" ry="5.5"/>
    <g class="fig-all">
    ${leg(pose.lL, fbL, -1)}${leg(pose.lR, -fbL, 1)}
    ${_part('sk', _taper(pose.n, neckEnd, 4.6, 4.2))}
    ${_part('leo', _torso(pose, front) + shoulders)}
    ${arm(pose.aL, fbL)}${arm(pose.aR, -fbL)}
    ${_part('hr', _dot(H(6.5, 12), 5.8) + _dot(H(0, 1.6), 12.2))}
    <g class="tie">${_dot(H(4.4, 8.6), 2.7)}</g>
    <g class="sk">${_dot(H(0, -1.8), 10.2)}</g>
    ${faceBits}
    </g>
  </svg>`;
}
