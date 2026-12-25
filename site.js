// Ninth Harmonic
// The mark is one wave segment repeated nine times, drawn as points. Scrolling unrolls the ring
// into a wave three crests to a practice area; dragging the ring twists it.

const LAP = 20000;        // one trip of the rose round all nine crests, in ms
const MID = 123;          // radius that becomes the centre line of the unrolled wave
const CENTRES = [3, 0, 6]; // the middle crest of each area, left to right

const root = document.documentElement;
const canvas = document.getElementById('mark');
const wave = document.querySelector('.wave');
const nameBlock = document.querySelector('.name');
const unroll = document.querySelector('.unroll');
const stage = document.querySelector('.stage');
const ribbon = document.querySelector('.ribbon');
const areas = [...document.querySelectorAll('.area button')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- the points ---------- */

// angle from the top, radius, crest position, brightness, depth
function points(count) {
  const data = new Float32Array(count * 5);
  let seed = 9;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand());
  const even = [0, 0, 0, 0];
  const next = (i, step) => (even[i] = (even[i] + step) % 1);
  for (let j = 0; j < count; j++) {
    const crest = j % 9, pick = rand();
    let t, p, bright = 1;
    if (pick < 0.38) { // thirteen contour lines
      t = (((rand() * 13) | 0) + 0.5) / 13 + gauss() * 0.0016;
      p = next(0, 0.6180339887) * 2 * Math.PI - Math.PI;
    } else if (pick < 0.56) { // inner and outer edges
      t = (rand() < 0.72 ? 1 : 0) + gauss() * 0.0022;
      p = next(1, 0.6180339887) * 2 * Math.PI - Math.PI;
      bright = 1.35;
    } else { // the surface between them
      t = next(2, 0.7548776662);
      p = next(3, 0.5698402910) * 2 * Math.PI - Math.PI;
      bright = 0.8;
    }
    const r = 69 + 108 * t + (13 + 20 * t) * Math.cos(p);
    const turn = crest < 5 ? crest : crest - 9; // -4 to 4, so the cut is at the bottom
    const a = (p + 4.9 * (1 - t)) / 9 - turn * 40 * Math.PI / 180;
    data.set([a + gauss() * 0.12 / r, r + gauss() * 0.12, crest - p / (2 * Math.PI), bright, t], j * 5);
  }
  return data;
}

/* ---------- drawing ---------- */

const VERTEX = `
  attribute vec4 a;
  attribute float depth;
  uniform float head, half_, size, alpha, bend, twist, force, time, unit;
  uniform vec2 centre, scale, view, pointer;
  uniform vec3 ink, rose;
  varying vec4 c;
  void main() {
    float d = mod(a.z - head + 4.5, 9.0) - 4.5, lit = 1.0 - smoothstep(half_ - .2, half_ + .22, abs(d));
    float al = min(1.0, alpha * a.w * (1.0 + .9 * lit));
    c = vec4(mix(ink, rose, lit) * al, al);
    // bend 1 is the closed ring, 0 the straight wave
    float th = a.x + twist * (1.0 - depth), h = a.y - ${MID}.0, b = max(bend, .001);
    float s = sin(th * b * .5);
    vec2 at = vec2((${MID}.0 / b + h) * sin(th * b), 2.0 * ${MID}.0 / b * s * s - h * cos(th * b) - ${MID}.0 * b);
    vec2 px = centre + at * scale;
    vec2 away = px - pointer;
    float dist = length(away) / unit, near = force * exp(-dist * dist / 1600.0);
    px += near * (away * 0.11 + away / (length(away) + 8.0 * unit) * unit * 1.5 * sin(dist * 0.2 - time * 2.5));
    gl_Position = vec4(px.x / view.x * 2.0 - 1.0, 1.0 - px.y / view.y * 2.0, 0.0, 1.0);
    gl_PointSize = size;
  }`;

const FRAGMENT = `
  precision mediump float;
  varying vec4 c;
  uniform float soft;
  void main() {
    gl_FragColor = c * mix(1.0, max(0.0, 1.0 - length(gl_PointCoord - .5) * 2.0), soft);
  }`;

const colour = (name) => {
  const hex = getComputedStyle(root).getPropertyValue(name).trim();
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
};

const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
let loc, count = 0, dpr = 1;

function setup() {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const a = gl.getAttribLocation(program, 'a'), depth = gl.getAttribLocation(program, 'depth');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(depth);
  gl.vertexAttribPointer(depth, 1, gl.FLOAT, false, 20, 16);
  loc = {};
  for (const n of ['head', 'half_', 'size', 'alpha', 'bend', 'twist', 'force', 'time', 'unit', 'centre', 'scale', 'view', 'pointer', 'ink', 'rose', 'soft']) loc[n] = gl.getUniformLocation(program, n);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

function build() {
  dpr = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  const want = Math.round(300000 * Math.min(1, wave.clientWidth / 640) ** 1.4);
  if (Math.abs(want - count) > 2000) {
    count = want;
    gl.bufferData(gl.ARRAY_BUFFER, points(count), gl.STATIC_DRAW);
  }
  gl.viewport(0, 0, canvas.width, canvas.height);
}

/* ---------- state ---------- */

const pointer = { x: 0, y: 0, toX: 0, toY: 0, force: 0, on: false };
const twist = { value: 0, speed: 0, to: 0, from: null, moved: false };
let drawn = '', odd = false, playing = !reduce.matches, head = -0.75, half = 0.5, chosen = null, over = null, mouse = null, last = performance.now();

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => v * v * (3 - 2 * v);
const mix = (a, b, t) => a + (b - a) * t;

function frame(now) {
  requestAnimationFrame(frame);
  const step = Math.min(50, now - last);
  last = now;

  // how far the ring has opened, then which area the scrolling has reached
  const start = unroll.offsetTop;
  const open = ease(clamp(scrollY / start));
  const through = clamp((scrollY - start) / (unroll.offsetHeight - innerHeight));
  const scrolled = scrollY >= start * 0.92 ? Math.min(2, Math.floor(through * 3)) : null;
  const active = over ?? chosen ?? scrolled;
  areas.forEach((b, i) => b.setAttribute('aria-pressed', String(open > 0.9 && i === active)));
  nameBlock.style.opacity = clamp(1 - scrollY / start * 3.2);
  stage.style.opacity = clamp((open - 0.7) / 0.3);

  // a soft spring back to the shape of the mark
  if (twist.from === null) {
    twist.speed = (twist.speed - twist.value * 0.02) * 0.9;
    twist.value += twist.speed;
  } else twist.value += (twist.to - twist.value) * 0.18;

  // where the ring sits on the first screen, and where the wave sits once the stage holds
  const ring = wave.getBoundingClientRect();
  const k = ring.width / 436;
  const held = stage.getBoundingClientRect();
  const slot = ribbon.getBoundingClientRect();
  const wide = slot.width / (2 * Math.PI * MID * 1.1);
  const tall = Math.min(slot.height / 175, wide * 2.2);
  const flatY = slot.top - held.top + slot.height / 2 + Math.min(0, held.top);
  const kx = mix(k, wide, open), ky = mix(k, tall, open);
  const cx = mix(ring.left + ring.width / 2, slot.left + slot.width / 2 - 0.27 * MID * wide, open);
  const cy = mix(ring.top + scrollY + ring.height / 2, flatY, open);

  // the crest nearest the pointer, found along the centre line as it is drawn right now
  let pointed = null;
  if (mouse) {
    const bend = Math.max(0.001, 1 - open), radius = MID / bend;
    let nearest = 135 * k;
    for (let deg = -164; deg <= 196; deg += 2) {
      const th = (deg * Math.PI / 180 + twist.value * 0.5) * bend;
      const x = cx + radius * Math.sin(th) * kx;
      const y = cy + (2 * radius * Math.sin(th / 2) ** 2 - MID * bend) * ky;
      const gap = Math.hypot(mouse.x - x, mouse.y - y);
      if (gap < nearest) { nearest = gap; pointed = (15.6 - deg) / 40; }
    }
  }

  // the rose: travels by itself, goes to the pointer, or rests on the three crests of an area
  const grouped = active !== null && open > 0.9;
  const goal = grouped ? CENTRES[active] : pointed;
  if (goal !== null) {
    const gap = ((goal - head) % 9 + 13.5) % 9 - 4.5;
    head += gap * (reduce.matches ? 1 : grouped ? 0.1 : 0.14);
  } else if (playing) head -= 9 * step / LAP;
  half += ((grouped ? 1.5 : 0.5) - half) * 0.1;

  if (pointed !== null) {
    pointer.toX = mouse.x;
    pointer.toY = mouse.y;
    if (pointer.force < 0.01) { pointer.x = mouse.x; pointer.y = mouse.y; }
  }
  pointer.on = pointed !== null;
  pointer.x += (pointer.toX - pointer.x) * 0.1;
  pointer.y += (pointer.toY - pointer.y) * 0.1;
  pointer.force += ((pointer.on && !reduce.matches ? 1 : 0) - pointer.force) * (pointer.on ? 0.05 : 0.035);

  odd = !odd;
  const still = [open, cx, cy, twist.value.toFixed(3), root.dataset.theme, canvas.width, canvas.height, count].join();
  const key = still + [head.toFixed(4), half.toFixed(3)].join();
  if (pointer.force < 0.004 && (key === drawn || (odd && drawn.startsWith(still)))) return;
  drawn = key;

  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1f(loc.head, head);
  gl.uniform1f(loc.half_, half);
  gl.uniform1f(loc.bend, 1 - open);
  gl.uniform1f(loc.twist, twist.value);
  gl.uniform1f(loc.force, pointer.force);
  gl.uniform1f(loc.time, (now / 1000) % 1000);
  gl.uniform1f(loc.unit, k * dpr);
  gl.uniform2f(loc.centre, cx * dpr, cy * dpr);
  gl.uniform2f(loc.scale, kx * dpr, ky * dpr);
  gl.uniform2f(loc.view, canvas.width, canvas.height);
  gl.uniform2f(loc.pointer, pointer.x * dpr, pointer.y * dpr);
  gl.uniform3fv(loc.ink, colour('--ink'));
  gl.uniform3fv(loc.rose, colour('--rose'));
  gl.uniform1f(loc.soft, 1);
  gl.uniform1f(loc.size, 5 * dpr);
  gl.uniform1f(loc.alpha, 0.008);
  gl.drawArrays(gl.POINTS, 0, (count / 7) | 0);
  gl.uniform1f(loc.soft, 0);
  gl.uniform1f(loc.size, Math.max(1, Math.round(dpr * 0.8)));
  // the wave packs the same points into less room on a small screen, so thin them there
  gl.uniform1f(loc.alpha, 0.34 * Math.min(1, (kx * ky) / (k * k)) ** 0.7);
  gl.drawArrays(gl.POINTS, 0, count);
}

/* ---------- touch and pointer ---------- */

addEventListener('pointermove', (e) => {
  mouse = { x: e.clientX, y: e.clientY };
  if (twist.from !== null) {
    const dx = e.clientX - twist.from;
    if (Math.abs(dx) > 4) twist.moved = true;
    twist.to = Math.max(-1.1, Math.min(1.1, dx / wave.clientWidth * 2.2));
  }
});
document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
// a finger is only pointing while it is down
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (e.pointerType !== 'mouse') mouse = null; });

wave.addEventListener('pointerdown', (e) => {
  twist.from = e.clientX;
  twist.to = twist.value;
  twist.moved = false;
  wave.setPointerCapture(e.pointerId);
});
const letGo = () => { twist.from = null; };
wave.addEventListener('pointerup', letGo);
wave.addEventListener('pointercancel', letGo);
wave.addEventListener('click', () => {
  if (twist.moved) return;
  playing = !playing;
  wave.setAttribute('aria-label', playing ? 'Pause highlight' : 'Play highlight');
});

// pointing along the wave picks the area under the pointer
ribbon.addEventListener('pointermove', (e) => {
  const box = ribbon.getBoundingClientRect();
  over = Math.min(2, Math.max(0, Math.floor((e.clientX - box.left) / box.width * 3)));
});
ribbon.addEventListener('pointerleave', () => { over = null; });
areas.forEach((button, i) => {
  button.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') over = i; });
  button.addEventListener('pointerleave', () => { over = null; });
  button.addEventListener('focus', () => {
    chosen = i;
    if (scrollY < unroll.offsetTop && button.matches(':focus-visible')) scrollTo(0, unroll.offsetTop);
  });
  button.addEventListener('blur', () => { chosen = null; });
  button.addEventListener('click', () => { chosen = i; });
});
addEventListener('scroll', () => { if (!document.activeElement.matches('.area button:focus-visible')) chosen = null; }, { passive: true });

/* ---------- theme ---------- */

const theme = document.querySelector('.theme');

function showTheme() {
  const light = root.dataset.theme === 'light';
  theme.title = light ? 'Dark mode' : 'Light mode';
  theme.setAttribute('aria-label', theme.title);
  document.querySelector('meta[name="theme-color"]').content = light ? '#ECECE6' : '#211820';
}

theme.addEventListener('click', () => {
  const light = root.dataset.theme !== 'light';
  if (light) root.dataset.theme = 'light';
  else delete root.dataset.theme;
  try { localStorage.setItem('theme', light ? 'light' : 'dark'); } catch (e) { /* storage blocked: the choice lasts this visit */ }
  showTheme();
});
showTheme();

// Without WebGL: the same mark, standing still where the ring would be.
function plain() {
  root.classList.add('plain');
  const paint = () => {
    const flat = canvas.getContext('2d');
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    const ring = wave.getBoundingClientRect();
    const k = ring.width / 436, cx = ring.left + ring.width / 2, cy = ring.top + scrollY + ring.height / 2;
    const data = points(Math.round(120000 * Math.min(1, ring.width / 640)));
    const ink = getComputedStyle(root).getPropertyValue('--ink'), rose = getComputedStyle(root).getPropertyValue('--rose');
    for (let j = 0; j < data.length; j += 5) {
      const d = ((data[j + 2] + 0.75 + 4.5) % 9 + 9) % 9 - 4.5;
      flat.fillStyle = Math.abs(d) < 0.5 ? rose : ink;
      flat.globalAlpha = 0.4 * data[j + 3];
      flat.fillRect(cx + data[j + 1] * Math.sin(data[j]) * k, cy - data[j + 1] * Math.cos(data[j]) * k, 1, 1);
    }
  };
  addEventListener('resize', paint);
  theme.addEventListener('click', paint);
  paint();
}

if (gl) {
  setup();
  build();
  addEventListener('resize', build);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); count = 0; build(); });
  requestAnimationFrame(frame);
} else plain();
