// "Why do you wake up just before your alarm?" — deterministic three.js reel. window.render(t) draws frame t.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TL = window.TL, words = TL.words, W = words.map(w => w.t), WE = words.map(w => w.t + w.dur);
const S = {}; TL.scenes.forEach(s => (S[s.name] = s.t));
const LASTW = words[words.length - 1];
const END = Math.round((LASTW.t + LASTW.dur + 1.6) * 30) / 30; window.DURATION = END;
const Wi = i => W[i];
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const P = (t, a, d) => clamp((t - a) / d);
const lerp = (a, b, x) => a + (b - a) * x;
const E = { out: x => 1 - Math.pow(1 - x, 3), io: x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  back: x => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); } };
const pulse = (t, a, d) => { const x = (t - a) / d; return x < 0 || x > 1 ? 0 : Math.sin(Math.PI * x); };
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const SFX = []; const sfx = (t, name, gain = 1) => SFX.push({ t: +Math.max(0, t).toFixed(3), name, gain });

// ------------------------------------------------------------ renderer
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(1080, 1920, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1080 / 1920, 0.01, 200);
const hemi = new THREE.HemisphereLight(0x9fb0ff, 0x1a1430, 0.7); scene.add(hemi);
const key = new THREE.DirectionalLight(0xbcd0ff, 1.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 20 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; scene.add(key, key.target);
const sunLight = new THREE.SpotLight(0xffc27a, 0, 9, 0.5, 0.6, 1.2); sunLight.castShadow = true; scene.add(sunLight, sunLight.target);
const lamp = new THREE.PointLight(0xffb36b, 0.5, 4, 1.6); scene.add(lamp);
function ctex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c, g, draw }; return t; }
const FONT = "'Poppins', sans-serif";
const std = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const mesh = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; };
const glow = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: op, depthWrite: false });

// ------------------------------------------------------------ bedroom
const room = new THREE.Group(); scene.add(room);
let winMat, dawnSky;
{ const wood = ctex(512, 512, (g, w, h) => { g.fillStyle = '#6b4a33'; g.fillRect(0, 0, w, h); const R = rng(2); for (let y = 0; y < h; y += 64) { g.fillStyle = `rgba(0,0,0,${0.15 + R() * 0.1})`; g.fillRect(0, y, w, 3); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,220,180,${R() * 0.06})`; g.fillRect(R() * w, y + R() * 60, R() * 120, 2); } } });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(4, 4);
  const floor = mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }), false); floor.rotation.x = -Math.PI / 2; room.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ color: 0x5b6aa0, roughness: 0.9 });
  const back = mesh(new THREE.PlaneGeometry(10, 4), wallM, false); back.position.set(0, 2, -2.2); room.add(back);
  const side = mesh(new THREE.PlaneGeometry(10, 4), wallM, false); side.position.set(-2.4, 2, 0); side.rotation.y = Math.PI / 2; room.add(side);
  dawnSky = (k) => ctex(512, 768, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `hsl(225, 60%, ${12 + 40 * k}%)`); gr.addColorStop(0.7, `hsl(${25 + 10 * k}, ${60 + 30 * k}%, ${18 + 50 * k}%)`); gr.addColorStop(1, `hsl(35, 90%, ${22 + 55 * k}%)`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (k > 0.2) { g.fillStyle = `rgba(255,214,150,${k})`; g.beginPath(); g.arc(w * 0.55, h * (1.05 - 0.25 * k), 80, 0, 7); g.fill(); }
    g.fillStyle = '#141826'; const R = rng(9); for (let i = 0; i < 9; i++) { const bw = 40 + R() * 60, bh = 80 + R() * 220; g.fillRect(i * 60 - 10, h - bh, bw, bh); } });
  winMat = new THREE.MeshBasicMaterial({ map: dawnSky(0), toneMapped: false }); const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), winMat); win.position.set(0.9, 2.1, -2.19); room.add(win);
  const frameM = std(0xe8e4dc, 0.6); for (const [w, h, x, y] of [[1.32, 0.06, 0.9, 2.93], [1.32, 0.06, 0.9, 1.27], [0.06, 1.7, 0.27, 2.1], [0.06, 1.7, 1.53, 2.1], [0.04, 1.6, 0.9, 2.1], [1.2, 0.04, 0.9, 2.1]]) { const f = mesh(new THREE.BoxGeometry(w, h, 0.05), frameM); f.position.set(x, y, -2.17); room.add(f); }
  const bedM = std(0x5a3b28, 0.6);
  const frame = mesh(new RoundedBoxGeometry(1.5, 0.35, 2.3, 3, 0.04), bedM); frame.position.set(-1.1, 0.18, -0.9); room.add(frame);
  const head = mesh(new RoundedBoxGeometry(1.55, 1.0, 0.12, 3, 0.04), bedM); head.position.set(-1.1, 0.55, -2.05); room.add(head);
  const matt = mesh(new RoundedBoxGeometry(1.4, 0.22, 2.15, 4, 0.08), std(0xf2efe8, 0.9)); matt.position.set(-1.1, 0.45, -0.9); room.add(matt);
  const pillow = mesh(new RoundedBoxGeometry(0.62, 0.14, 0.38, 4, 0.06), std(0xffffff, 0.9)); pillow.position.set(-1.1, 0.62, -1.72); room.add(pillow);
  const stand = mesh(new RoundedBoxGeometry(0.5, 0.55, 0.45, 3, 0.03), bedM); stand.position.set(0.05, 0.28, -1.8); room.add(stand);
}
const blanket = mesh(new RoundedBoxGeometry(1.46, 0.22, 1.5, 4, 0.08), std(0x8b5cf6, 0.85)); blanket.position.set(-1.1, 0.66, -0.5); room.add(blanket);
// sleeper: upper body pivots at the waist so he can sit up
const skin = std(0xb97a4f, 0.6), shirtM = std(0x2f6fde, 0.75), hairM = std(0x15110e, 0.7);
const upper = new THREE.Group(); upper.position.set(-1.1, 0.64, -1.0); room.add(upper);
const torso = mesh(new THREE.CapsuleGeometry(0.17, 0.4, 6, 14), shirtM); torso.position.y = 0.32; torso.scale.z = 0.6; upper.add(torso);
const headG = new THREE.Group(); headG.position.y = 0.78; upper.add(headG);
const skull = mesh(new THREE.SphereGeometry(0.13, 32, 24), skin); skull.scale.set(0.92, 1.05, 1); headG.add(skull);
const hair = mesh(new THREE.SphereGeometry(0.137, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hair.position.set(0, 0.015, -0.012); headG.add(hair);
const eyes = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 0.045, 0.012, 0.115); headG.add(g);
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); g.add(white);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 10), new THREE.MeshBasicMaterial({ color: 0x1a0f08 })); pupil.position.z = 0.013; g.add(pupil);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), skin); lid.rotation.x = Math.PI / 2; g.add(lid); g.userData.lid = lid; return g; });
const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16, Math.PI), new THREE.MeshBasicMaterial({ color: 0x5b2b1e })); mouth.position.set(0, -0.06, 0.12); mouth.rotation.z = Math.PI; headG.add(mouth);
const arms = [-1, 1].map(s => { const sh = new THREE.Group(); sh.position.set(s * 0.22, 0.52, 0); upper.add(sh); const a = mesh(new THREE.CapsuleGeometry(0.05, 0.42, 4, 10), shirtM); a.position.y = -0.24; sh.add(a); const hd = mesh(new THREE.SphereGeometry(0.05, 12, 10), skin); hd.position.y = -0.5; sh.add(hd); return sh; });
function setSleeper(sit, eyeOpen, stretch = 0, mood = 0) { upper.rotation.x = lerp(-Math.PI / 2 + 0.04, -0.12, sit); headG.rotation.x = lerp(-0.15, 0.05, sit);
  eyes.forEach(e => { e.userData.lid.rotation.x = lerp(Math.PI / 2, Math.PI * 1.15, eyeOpen); e.scale.setScalar(1 + 0.25 * eyeOpen * (1 - sit)); });
  arms.forEach((a, i) => { a.rotation.x = lerp(0, -2.9, stretch); a.rotation.z = (i ? -1 : 1) * lerp(0.08, 0.35, stretch); });
  mouth.rotation.z = mood > 0 ? Math.PI : 0; mouth.position.y = mood > 0 ? -0.06 : -0.075; }
// alarm clock with live digital face
let clockTime = '5:58';
const clockTex = ctex(256, 128, (g, w, h) => { g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3b3b'; g.font = `800 88px ${FONT}`; g.textAlign = 'center'; g.fillText(clockTime, w / 2, 96); });
const alarm = new THREE.Group(); room.add(alarm);
{ const b = mesh(new RoundedBoxGeometry(0.32, 0.18, 0.12, 3, 0.03), std(0x1f2937, 0.4)); alarm.add(b); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.13), new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false })); f.position.z = 0.062; alarm.add(f);
  for (const s of [-1, 1]) { const bell = mesh(new THREE.SphereGeometry(0.05, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(0xd4a017, 0.3, 0.8)); bell.position.set(s * 0.11, 0.12, 0); alarm.add(bell); }
  alarm.position.set(0.12, 0.65, -1.72); alarm.rotation.y = -0.5; }
function setClock(txt) { if (txt !== clockTime) { clockTime = txt; const { c, g, draw } = clockTex.userData; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height); clockTex.needsUpdate = true; } }
const ringLines = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.008, 6, 40, Math.PI * 0.6), glow(0xffe14d, 0)); room.add(m); return m; });
const bang = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ map: ctex(128, 128, g => { g.fillStyle = '#FFE14D'; g.font = `800 120px ${FONT}`; g.textAlign = 'center'; g.fillText('!', 64, 112); }), transparent: true, toneMapped: false, depthWrite: false })); room.add(bang);
const zzz = Array.from({ length: 3 }, (_, i) => { const t = ctex(128, 128, (g) => { g.fillStyle = '#cfe0ff'; g.font = `800 ${90 - i * 18}px ${FONT}`; g.fillText('z', 30, 100); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false })); room.add(m); return m; });
// inner glowing clock (secret alarm) + head x-ray
const innerClock = new THREE.Group(); scene.add(innerClock);
{ const face = new THREE.Mesh(new THREE.CircleGeometry(0.06, 40), glow(0xffe14d, 0.9)); innerClock.add(face); const rim = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.07, 40), glow(0xffffff, 1)); innerClock.add(rim);
  const hh = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.035), glow(0x111111, 1)); hh.position.set(0, 0.017, 0.001); innerClock.add(hh); const mh = new THREE.Mesh(new THREE.PlaneGeometry(0.005, 0.05), glow(0x111111, 1)); mh.position.set(0, 0.025, 0.002); innerClock.add(mh);
  innerClock.userData = { hh, mh }; }
// big head + brain for the SCN close-up
const bigHead = new THREE.Group(); scene.add(bigHead);
const bigSkin = new THREE.MeshPhysicalMaterial({ color: 0xc58a5c, roughness: 0.5, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
{ const sk = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 36), bigSkin); sk.scale.set(0.9, 1.08, 1); bigHead.add(sk);
  const geo = new THREE.SphereGeometry(0.62, 96, 64), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = 1 + 0.05 * Math.sin(x * 22 + Math.sin(y * 17) * 2) * Math.sin(y * 19 + Math.sin(z * 15)); p.setXYZ(i, x * r * 1.1, y * r * 0.85, z * r * 1.2); } geo.computeVertexNormals();
  const br = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xf7b6c0, emissive: 0x5a2030, roughness: 0.45, clearcoat: 0.4, transparent: true, opacity: 0.88 })); br.position.y = 0.2; bigHead.add(br); }
const scnClock = innerClock.clone(); scene.add(scnClock); scnClock.userData = { hh: scnClock.children[2], mh: scnClock.children[3] };
const scnGlow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), glow(0xffe14d, 0)); scene.add(scnGlow);
const calendar = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.4), new THREE.MeshBasicMaterial({ map: ctex(170, 200, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, w, h, 16); g.fill(); g.fillStyle = '#ef4444'; g.fillRect(0, 0, w, 50); g.fillStyle = '#fff'; g.font = `800 30px ${FONT}`; g.textAlign = 'center'; g.fillText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i], w / 2, 36); g.fillStyle = '#111'; g.font = `800 46px ${FONT}`; g.fillText('6:00', w / 2, 120); g.font = '40px "Noto Color Emoji"'; g.fillText('⏰', w / 2, 180); }), toneMapped: false, transparent: true })); scene.add(m); return m; });
// hormone motes around the sleeper
const motes = Array.from({ length: 45 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), glow([0xa78bfa, 0xfb923c, 0xffe14d][i % 3], 0)); scene.add(m); m.userData.kind = i % 3; return m; });
// snooze button
const snoozeBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 24), std(0xef4444, 0.4)); room.add(snoozeBtn);
const groggy = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06 + (i % 3) * 0.02, 12, 10), new THREE.MeshStandardMaterial({ color: 0x8892a6, transparent: true, opacity: 0, roughness: 1, depthWrite: false })); room.add(m); return m; });

// ------------------------------------------------------------ overlays
const $ = s => document.querySelector(s), labelsEl = $('#labels'), hud = $('#hud');
const LBL = {}; function lab(id, html, cls = '') { const e = document.createElement('div'); e.className = 'lab ' + cls; e.innerHTML = html; labelsEl.appendChild(e); LBL[id] = { e, w: 0 }; }
const tmpV = new THREE.Vector3();
function showLab(id, pos, a, b, t) { const L = LBL[id], vis = P(t, a, 0.18) * (1 - P(t, b, 0.18)); if (vis <= 0.001) return;
  tmpV.copy(pos).project(camera); const x = (tmpV.x * 0.5 + 0.5) * 1080, y = (-tmpV.y * 0.5 + 0.5) * 1920; if (!L.w) L.w = L.e.offsetWidth;
  L.e.style.visibility = tmpV.z < 1 ? 'visible' : 'hidden'; L.e.style.opacity = vis; const s = lerp(0.6, 1, E.back(P(t, a, 0.35)));
  L.e.style.transform = `translate(${clamp(x - L.w / 2, 20, 1060 - L.w).toFixed(1)}px, ${clamp(y - L.e.offsetHeight, 260, 1250).toFixed(1)}px) scale(${s.toFixed(3)})`; }
function fixedEl(html, cls, x, y) { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; e.style.left = x + 'px'; e.style.top = y + 'px'; hud.appendChild(e); return e; }
function showFixed(e, t, a, b, dy = 30) { const vis = P(t, a, 0.2) * (1 - P(t, b, 0.2)); e.style.visibility = vis > 0.001 ? 'visible' : 'hidden'; e.style.opacity = vis;
  e.style.transform = `translateY(${((1 - E.out(P(t, a, 0.35))) * dy).toFixed(1)}px) scale(${lerp(0.85, 1, E.back(P(t, a, 0.35))).toFixed(3)})`; }
const QDEF = [['intro', '⏰', 'Alarm కంటే ముందే మెలకువ?'], ['clock', '1', 'మెదడులో Master Clock'], ['hormones', '2', 'Hormones సిద్ధం చేస్తాయి'], ['study', '3', 'German Study'], ['light', '4', 'ఉదయం నిద్ర తేలిక'], ['tip', '💡', 'దీని అర్థం ఏంటి?']];
const chips = QDEF.map(([name, n, txt], i) => { const w = document.createElement('div'); w.className = 'chipw'; w.innerHTML = `<div class="chip"><span class="n">${n}</span><span class="t">${txt}</span></div>`; hud.appendChild(w);
  const nx = QDEF[i + 1] ? S[QDEF[i + 1][0]] : END + 1; return { e: w.firstChild, wrap: w, a: name === 'intro' ? Wi(9) - 0.1 : S[name] - 0.05, b: nx - 0.2 }; });
function renderChips(t) { chips.forEach(c => { const i = E.back(P(t, c.a, 0.45)), vis = P(t, c.a, 0.15) * (1 - P(t, c.b, 0.2)); c.wrap.style.visibility = vis > 0.001 ? 'visible' : 'hidden'; c.e.style.opacity = vis;
  c.e.style.transform = `translateY(${((1 - i) * -40).toFixed(1)}px) rotate(${(-1.5 + (1 - i) * 6).toFixed(2)}deg) scale(${lerp(0.75, 1, i).toFixed(3)})`; }); }
QDEF.slice(1).forEach(([n]) => sfx(S[n] - 0.08, 'whoosh', 0.5));
const caps = $('#caps');
const EMPH = { 3: '#FFE14D', 4: '#FFE14D', 15: '#FFE14D', 16: '#FFE14D', 19: '#7DD3FC', 25: '#FFE14D', 26: '#FFE14D', 42: '#C4B5FD', 45: '#FDBA74', 47: '#FFE14D', 51: '#FFE14D', 60: '#7DD3FC', 64: '#FFE14D', 70: '#FF9F43', 77: '#7CF29A', 86: '#7DD3FC', 102: '#7CF29A', 103: '#7CF29A', 107: '#FF5A6E', 112: '#FF5A6E' };
const chunks = []; { let cur = []; words.forEach((w, i) => { cur.push(i); const txt = cur.map(j => words[j].text).join(' '), nx = words[i + 1];
  if (w.end || !nx || nx.scene !== w.scene || cur.length >= 4 || txt.length >= 18 || (/,$/.test(w.text) && cur.length >= 2)) { chunks.push(cur); cur = []; } }); }
const capEls = chunks.map((idx, ci) => { const e = document.createElement('div'); e.className = 'cap'; e.innerHTML = idx.map(i => `<span>${words[i].text}</span>`).join(''); caps.appendChild(e);
  const a = W[idx[0]] - 0.1, nextA = chunks[ci + 1] ? W[chunks[ci + 1][0]] - 0.1 : END, lastEnd = WE[idx[idx.length - 1]], b = Math.min(nextA, nextA - lastEnd > 0.6 ? lastEnd + 0.4 : nextA);
  return { e, idx, spans: [...e.querySelectorAll('span')], a, b, cut: nextA - b < 0.15 }; });
function renderCaps(t) { capEls.forEach(c => { if (t < c.a - 0.01 || t > c.b + 0.12 || (c.cut && t >= c.b)) { c.e.style.visibility = 'hidden'; return; }
  const w = c.w || (c.w = c.e.offsetWidth), fit = Math.min(1, 1000 / w), i = E.back(P(t, c.a, 0.2)), o = c.cut ? 0 : P(t, c.b, 0.1);
  c.e.style.visibility = 'visible'; c.e.style.opacity = P(t, c.a, 0.06) * (1 - o); c.e.style.transform = `translate(${-w / 2}px, ${(26 + (1 - i) * 22).toFixed(1)}px) scale(${(lerp(0.86, 1, i) * fit).toFixed(3)})`;
  c.spans.forEach((s, k) => { const wi = c.idx[k], active = t >= W[wi] - 0.03 && t < (W[wi + 1] ?? 1e9) - 0.03 && t < WE[wi] + 0.45, pop = E.out(P(t, W[wi] - 0.03, 0.12)) * (active ? 1 : 0);
    s.style.color = active ? '#FFE14D' : (EMPH[wi] || '#fff'); s.style.opacity = t >= W[wi] - 0.03 ? 1 : 0.6; s.style.transform = `scale(${(1 + 0.07 * pop).toFixed(3)}) translateY(${(-4 * pop).toFixed(1)}px)`; }); }); }
const grainCv = $('#grain'), gctx = grainCv.getContext('2d'); const GRAIN = []; { const R = rng(99); for (let k = 0; k < 6; k++) { const im = gctx.createImageData(540, 960); for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (R() + R() + R() - 1.5) * 110; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } GRAIN.push(im); } }

lab('set', '⏰ Alarm: 6:00', 'r'); lab('woke', '😳 5:58 కే మెలకువ!', 'y'); lab('secret', '⏱️ సీక్రెట్ అలారం', 'y');
lab('scn', '🧠 SCN = Master Clock', 'y'); lab('learn', '📅 రోజూ 6:00 → Clock నేర్చుకుంటుంది', 'c'); lab('mel', '🟣 Melatonin ↓', 'c'); lab('temp', '🟠 ఉష్ణోగ్రత ↑', ''); lab('cort', '🟡 Cortisol ↑ (1 గంట ముందే)', 'y');
lab('fresh', '✓ Body Clock బాగుంది', 'g'); lab('snooze', '😴 Snooze → బద్ధకం ↑', 'r'); lab('lightS', '🌅 వెలుగు + 🐦 శబ్దం → మెలకువ', 'c');
const graph = fixedEl(`<div style="font-weight:800;font-size:40px;margin-bottom:6px">రాత్రంతా శరీరంలో మార్పులు</div>
  <svg width="840" height="360" viewBox="0 0 840 360"><g font-family="Poppins" font-weight="700" font-size="24" fill="#cbd5e1">${['10PM', '12AM', '2AM', '4AM', '6AM'].map((l, i) => `<text x="${40 + i * 190}" y="350" text-anchor="middle">${l}</text>`).join('')}</g>
  <line x1="40" y1="320" x2="800" y2="320" stroke="#475569" stroke-width="3"/><line id="wakeL" x1="800" y1="20" x2="800" y2="320" stroke="#FFE14D" stroke-width="4" stroke-dasharray="10 8" opacity="0"/><text id="wakeT" x="790" y="40" text-anchor="end" fill="#FFE14D" font-family="Poppins" font-weight="800" font-size="26" opacity="0">⏰ Wake</text>
  <path id="gm" d="M40,240 C150,90 300,70 420,90 C560,120 690,220 800,290" stroke="#a78bfa" stroke-width="7" fill="none" pathLength="1" stroke-dasharray="1 1"/>
  <path id="gt" d="M40,140 C200,200 380,260 520,270 C640,270 720,220 800,150" stroke="#fb923c" stroke-width="7" fill="none" pathLength="1" stroke-dasharray="1 1"/>
  <path id="gc" d="M40,280 C250,300 480,295 590,270 C660,250 720,130 800,50" stroke="#facc15" stroke-width="8" fill="none" pathLength="1" stroke-dasharray="1 1"/></svg>
  <div style="display:flex;gap:26px;font-size:32px;font-weight:800;margin-top:6px"><span id="legM" style="color:#c4b5fd;opacity:0">● Melatonin ↓</span><span id="legT" style="color:#fdba74;opacity:0">● ఉష్ణోగ్రత ↑</span><span id="legC" style="color:#fde047;opacity:0">● Cortisol ↑</span></div>`, 'panel', 100, 300);
const legM = graph.querySelector('#legM'), legT = graph.querySelector('#legT'), legC = graph.querySelector('#legC');
const gm = graph.querySelector('#gm'), gt = graph.querySelector('#gt'), gc = graph.querySelector('#gc'), wakeL = graph.querySelector('#wakeL'), wakeT = graph.querySelector('#wakeT');
const study = fixedEl(`<div style="font-weight:800;font-size:40px">🇩🇪 German Study <span style="font-family:Poppins;font-size:28px;opacity:.7">(1999)</span></div>
  <div style="font-size:32px;font-weight:700;margin:8px 0 14px">"ఉదయం 6:00 కి లేపుతాం" అని చెప్పారు</div>
  <svg width="820" height="300" viewBox="0 0 820 300"><g font-family="Poppins" font-weight="700" font-size="24" fill="#cbd5e1">${['1AM', '2AM', '3AM', '4AM', '5AM', '6AM'].map((l, i) => `<text x="${50 + i * 145}" y="292" text-anchor="middle">${l}</text>`).join('')}</g>
  <line x1="30" y1="265" x2="800" y2="265" stroke="#475569" stroke-width="3"/>
  <rect id="five" x="555" y="10" width="245" height="255" fill="#FF9F43" opacity="0" rx="10"/>
  <path id="sh" d="M50,240 L195,238 L340,236 L485,232 L560,225 C620,200 680,110 775,40" stroke="#FF9F43" stroke-width="8" fill="none" pathLength="1" stroke-dasharray="1 1"/>
  <text id="up" x="600" y="70" fill="#FFE14D" font-family="Baloo Tammudu 2, Poppins" font-weight="800" font-size="34" opacity="0">5AM నుంచే ↑</text></svg>
  <div id="brainT" style="font-size:34px;font-weight:800;color:#7CF29A;opacity:0">🧠 నిద్రలో కూడా మెదడు టైం చూస్తుంది!</div>`, 'panel', 110, 320);
const shPath = study.querySelector('#sh'), fiveR = study.querySelector('#five'), upT = study.querySelector('#up'), brainT = study.querySelector('#brainT');
const hyp = fixedEl(`<div style="font-weight:800;font-size:40px;margin-bottom:6px">నిద్ర లోతు 🛏️</div>
  <svg width="840" height="300" viewBox="0 0 840 300"><g font-family="Poppins" font-weight="700" font-size="24" fill="#cbd5e1"><text x="0" y="40" font-family="Baloo Tammudu 2" font-size="28">తేలిక</text><text x="0" y="250" font-family="Baloo Tammudu 2" font-size="28">లోతు</text>${['10PM', '2AM', '6AM'].map((l, i) => `<text x="${130 + i * 330}" y="292" text-anchor="middle">${l}</text>`).join('')}</g>
  <path id="hp" d="M120,40 L150,40 L170,250 L250,250 L270,120 L300,120 L320,230 L390,230 L410,90 L450,90 L470,190 L540,190 L560,70 L620,70 L640,140 L690,140 L705,45 L800,45" stroke="#9fb4ff" stroke-width="7" fill="none" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1"/>
  <rect id="morn" x="640" y="20" width="180" height="250" fill="#FFE14D" opacity="0" rx="12"/><text id="mornT" x="730" y="140" text-anchor="middle" fill="#FFE14D" font-family="Baloo Tammudu 2" font-weight="800" font-size="34" opacity="0">తేలిక నిద్ర</text></svg>`, 'panel', 100, 300);
const hpP = hyp.querySelector('#hp'), mornR = hyp.querySelector('#morn'), mornT = hyp.querySelector('#mornT');

// ------------------------------------------------------------ shots
function camLook(pos, look, fov = 45) { camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look); camera.updateMatrixWorld(true); }
const hh = (t, k = 1) => V3((Math.sin(t * 0.9) * 0.008 + Math.sin(t * 2.3 + 1) * 0.004) * k, (Math.sin(t * 0.7 + 2) * 0.007 + Math.sin(t * 1.9) * 0.003) * k, 0);
const headWorld = () => headG.getWorldPosition(V3());
function reset() { room.visible = true; bigHead.visible = false; scnClock.visible = false; scnGlow.material.opacity = 0; innerClock.visible = false; calendar.forEach(c => (c.visible = false)); motes.forEach(m => (m.material.opacity = 0));
  ringLines.forEach(r => (r.material.opacity = 0)); bang.visible = false; zzz.forEach(z => (z.material.opacity = 0)); groggy.forEach(g => (g.material.opacity = 0)); snoozeBtn.visible = false;
  setSleeper(0, 0); blanket.position.set(-1.1, 0.66, -0.5); scene.background = new THREE.Color(0x0a0d1f); scene.fog = null; hemi.intensity = 0.7; key.intensity = 1.4; key.position.set(2.2, 4.2, -3.2); key.target.position.set(-1.1, 0.4, -0.9);
  sunLight.intensity = 0; lamp.position.set(0.05, 0.95, -1.75); lamp.intensity = 0.5; setSky(0); }
let skyLvl = -1; function setSky(k) { const q = Math.round(k * 10) / 10; if (q !== skyLvl) { skyLvl = q; winMat.map = dawnSky(q); winMat.needsUpdate = true; } }
function breathe(t, k = 1) { torso.scale.set(1 + 0.03 * Math.sin(t * 1.4) * k, 1, 0.6 * (1 + 0.03 * Math.sin(t * 1.4) * k)); blanket.scale.y = 1 + 0.1 * Math.sin(t * 1.4) * k; }
function zz(t, k) { zzz.forEach((z, i) => { const u = ((t * 0.5 + i / 3) % 1); z.position.copy(headWorld()).add(V3(0.1 + u * 0.25, 0.15 + u * 0.4, 0)); z.material.opacity = k * (1 - u) * 0.9; z.lookAt(camera.position); }); }
const SH = {};
SH.intro = (t, a, b) => { breathe(t); const wake = Wi(6) - 0.15; setClock(t < wake ? '5:57' : '5:58'); setSky(0.15);
  const open = E.out(P(t, wake, 0.15)); setSleeper(0, open); zz(t, 1 - P(t, wake - 0.3, 0.3));
  bang.visible = t > wake && t < wake + 1.4; bang.position.copy(headWorld()).add(V3(0.12, 0.22, 0)); bang.scale.setScalar(E.back(P(t, wake, 0.3))); bang.lookAt(camera.position);
  innerClock.visible = t > Wi(14) - 0.2; if (innerClock.visible) { innerClock.position.copy(headWorld()).add(V3(0, 0.03, 0.02)); innerClock.scale.setScalar(E.back(P(t, Wi(14) - 0.2, 0.5)) * 1.5); innerClock.lookAt(camera.position); innerClock.userData.mh.rotation.z = -t * 3; }
  const z = E.io(P(t, wake - 0.4, 1.2)), z2 = E.io(P(t, Wi(12), 2.2));
  camLook(V3(lerp(0.85, -0.55, z) + 0.15 * z2, lerp(1.65, 1.6, z) + 0.15 * z2, lerp(1.7, -1.1, z) + 0.2 * z2).add(hh(t)), V3(lerp(-0.35, -1.08, z), lerp(0.8, 0.82, z), lerp(-1.4, -1.74, z)), lerp(48, 42, z));
  showLab('set', alarm.getWorldPosition(V3()).add(V3(0, 0.22, 0)), 0.3, wake, t); showLab('woke', headWorld().add(V3(0, 0.3, 0)), wake + 0.2, Wi(12), t); showLab('secret', headWorld().add(V3(0, 0.25, 0)), Wi(15), b, t); };
SH.clock = (t, a, b) => { room.visible = false; key.position.set(2, 4, 5); key.target.position.set(0, 1.8, 0); key.intensity = 2.2; hemi.intensity = 1.1; scene.background = new THREE.Color(0x070a1a); bigHead.visible = true; bigHead.position.set(0, 2.35, 0); bigHead.scale.setScalar(0.85); bigHead.rotation.y = 0.35 + Math.sin(t * 0.4) * 0.15;
  scnClock.visible = true; scnClock.position.set(0, 2.3, 0.95); scnClock.scale.setScalar(1.8 * E.back(P(t, Wi(19) - 0.2, 0.5))); scnClock.userData.mh.rotation.z = -t * 4; scnClock.userData.hh.rotation.z = -t * 0.35; scnGlow.position.copy(scnClock.position); scnGlow.material.opacity = 0.35 * P(t, Wi(19), 0.4) * (0.7 + 0.3 * Math.sin(t * 5));
  calendar.forEach((c, i) => { const st = Wi(27) - 0.1 + i * 0.16; c.visible = t > st; if (!c.visible) return; const k = E.back(P(t, st, 0.4)); const row = i < 4 ? 0 : 1, col = row ? i - 4 + 0.5 : i; c.position.set(-0.42 + col * 0.28, 2.12 - row * 0.29 + 0.02 * Math.sin(t * 2 + i), 1.0); c.scale.setScalar(k * 0.62); });
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(0.4, 0.15, u), lerp(2.15, 2.0, u), lerp(3.7, 4.0, u)).add(hh(t)), V3(0, lerp(2.15, 2.0, u), 0), 45);
  showLab('scn', V3(0, 3.05, 0.3), Wi(19), Wi(31) - 0.1, t); showLab('learn', V3(0.0, 3.05, 0.3), Wi(31) + 0.1, b, t); };
SH.hormones = (t, a, b) => { breathe(t, 0.7); setClock(['5:00', '5:20', '5:40', '5:58'][Math.min(3, Math.floor(P(t, a, b - a) * 4))]); setSky(lerp(0.1, 0.3, P(t, a, b - a)));
  const mk = P(t, Wi(42), 1.0), tk = P(t, Wi(45), 1.0), ck = P(t, Wi(47), 1.2);
  motes.forEach((m, i) => { const u = ((t * 0.4 + i / motes.length) % 1), kind = m.userData.kind; const amt = kind === 0 ? 0.9 * (1 - mk) + 0.25 : kind === 1 ? tk : ck; m.position.copy(V3(-1.1, 0.8, -1.05)).add(V3(Math.sin(i * 2.3) * 0.5 * u, u * 0.7, Math.cos(i * 1.7) * 0.4 * u)); m.material.opacity = (t > a + 0.3 ? 1 : 0) * amt * Math.sin(u * Math.PI); });
  showFixed(graph, t, a + 0.1, b + 0.2); gm.setAttribute('stroke-dashoffset', (1 - E.io(P(t, Wi(40) - 0.2, 1.4))).toFixed(3)); gt.setAttribute('stroke-dashoffset', (1 - E.io(P(t, Wi(44) - 0.2, 1.4))).toFixed(3)); gc.setAttribute('stroke-dashoffset', (1 - E.io(P(t, Wi(47) - 0.1, 1.8))).toFixed(3));
  wakeL.setAttribute('opacity', P(t, a + 0.3, 0.4).toFixed(2)); wakeT.setAttribute('opacity', P(t, a + 0.3, 0.4).toFixed(2));
  camLook(V3(0.3, 1.5, -0.25).add(hh(t)), V3(-1.0, 0.82, -1.55), 45);
  legM.style.opacity = P(t, Wi(42) - 0.1, 0.3); legT.style.opacity = P(t, Wi(45) - 0.1, 0.3); legC.style.opacity = P(t, Wi(47) - 0.1, 0.3); };
SH.study = (t, a, b) => { breathe(t, 0.7); setClock(t < Wi(70) ? '1:00' : '5:00'); setSky(0.12);
  showFixed(study, t, a + 0.1, END + 1); const d = E.io(P(t, Wi(63), Wi(72) - Wi(63) + 0.6)); shPath.setAttribute('stroke-dashoffset', (1 - d).toFixed(3));
  fiveR.setAttribute('opacity', (0.22 * P(t, Wi(70) - 0.1, 0.4)).toFixed(2)); upT.setAttribute('opacity', P(t, Wi(71), 0.4).toFixed(2)); brainT.style.opacity = P(t, Wi(74), 0.4);
  innerClock.visible = t > Wi(74) - 0.2; if (innerClock.visible) { innerClock.position.copy(headWorld()).add(V3(0, 0.03, 0.02)); innerClock.scale.setScalar(1.5); innerClock.lookAt(camera.position); innerClock.userData.mh.rotation.z = -t * 3; }
  zz(t, 0.8); camLook(V3(0.35, 1.5, -0.2).add(hh(t)), V3(-1.0, 0.82, -1.55), 45); };
SH.light = (t, a, b) => { breathe(t, 0.6); const dawn = P(t, a, 4.5); setSky(lerp(0.35, 1, dawn)); setClock('5:58');
  sunLight.position.set(1.2, 2.4, -2.6); sunLight.target.position.set(-1.1, 0.7, -1.2); sunLight.intensity = 6 * P(t, Wi(91) - 0.5, 1.0); key.intensity = lerp(1.4, 2.0, dawn); hemi.intensity = lerp(0.7, 1.1, dawn);
  const stir = pulse(t, Wi(90), 0.6) + pulse(t, Wi(91), 0.6); headG.rotation.z = 0.15 * stir; setSleeper(0, P(t, Wi(94) - 0.1, 0.25));
  showFixed(hyp, t, a + 0.1, Wi(88) + 0.2); hpP.setAttribute('stroke-dashoffset', (1 - E.io(P(t, a + 0.2, 1.8))).toFixed(3)); mornR.setAttribute('opacity', (0.22 * P(t, Wi(86) - 0.1, 0.4)).toFixed(2)); mornT.setAttribute('opacity', P(t, Wi(86), 0.4).toFixed(2));
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(0.5, 0.25, u), lerp(1.65, 1.45, u), lerp(0.4, -0.3, u)).add(hh(t)), V3(-0.9, 0.85, -1.5), 45);
  showLab('lightS', V3(-0.3, 1.6, -1.2), Wi(88), b, t); };
SH.tip = (t, a, b) => { setSky(1); sunLight.position.set(1.2, 2.4, -2.6); sunLight.target.position.set(-1.1, 0.7, -1.2); sunLight.intensity = 6; key.intensity = 2.0; hemi.intensity = 1.1;
  const snz = t > Wi(107) - 0.2;
  if (!snz) { setClock('5:58'); const sit = E.io(P(t, a, 1.2)); setSleeper(sit, 1, pulse(t, a + 1.0, 2.2), 1); }
  else { setClock(t < Wi(110) ? '6:00' : '6:09'); const ring = t < Wi(108); ringLines.forEach((r, i) => { r.position.copy(alarm.getWorldPosition(V3())).add(V3(0, 0.05, 0)); r.rotation.set(0, -0.5, i * 1.1 + Math.sin(t * 40) * 0.2); r.scale.setScalar(1 + i * 0.4); r.material.opacity = ring ? 0.8 : 0; });
    alarm.rotation.z = ring ? Math.sin(t * 60) * 0.08 : 0; snoozeBtn.visible = true; snoozeBtn.position.copy(alarm.position).add(V3(0, 0.11, 0)); snoozeBtn.scale.y = 1 - 0.6 * pulse(t, Wi(108) - 0.1, 0.3);
    const back = E.io(P(t, Wi(109) - 0.2, 0.8)); setSleeper(lerp(0.85, 0, back), lerp(1, 0.25, back), 0, -1); zz(t, back * 0.8);
    groggy.forEach((g, i) => { const u = ((t * 0.3 + i / groggy.length) % 1); g.position.copy(headWorld()).add(V3(Math.sin(i * 2.1 + t) * 0.2, 0.2 + u * 0.25, Math.cos(i * 1.3) * 0.15)); g.material.opacity = P(t, Wi(112) - 0.2, 0.5) * 0.45 * Math.sin(u * Math.PI); }); }
  alarm.rotation.z = snz && t < Wi(108) ? Math.sin(t * 60) * 0.08 : 0;
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(-0.12, -0.2, u), lerp(1.6, 1.55, u), lerp(2.0, 1.8, u)).add(hh(t)), V3(-0.72, 0.98, -1.4), 50);
  showLab('fresh', headWorld().add(V3(0, 0.35, 0)), Wi(102), Wi(107) - 0.2, t); showLab('snooze', headWorld().add(V3(0, 0.4, 0)), Wi(109), END + 1, t); };
const ORDER = ['intro', 'clock', 'hormones', 'study', 'light', 'tip'];
sfx(0.0, 'night', 0.6); sfx(Wi(6) - 0.15, 'gasp', 0.8); sfx(Wi(6) - 0.1, 'stampS', 0.5); sfx(Wi(14) - 0.2, 'tickTock', 0.7);
sfx(Wi(19) - 0.2, 'shimmer', 0.5); [0, 1, 2, 3, 4, 5, 6].forEach(i => sfx(Wi(27) - 0.1 + i * 0.16, 'popLow', 0.35));
sfx(Wi(40) - 0.2, 'whooshS', 0.4); sfx(Wi(42), 'down', 0.4); sfx(Wi(45), 'shimmer', 0.4); sfx(Wi(47), 'riseS', 0.6);
sfx(S.study + 0.1, 'whooshS', 0.4); sfx(Wi(70), 'riseS', 0.6); sfx(Wi(74), 'sparkle', 0.6);
sfx(S.light, 'birds', 0.8); sfx(Wi(90), 'tapSoft', 0.5); sfx(Wi(94) - 0.1, 'popLow', 0.4);
sfx(S.tip + 0.6, 'success', 0.6); sfx(Wi(107) - 0.2, 'alarmRing', 0.9); sfx(Wi(108) - 0.1, 'click', 0.9); sfx(Wi(112) - 0.2, 'down', 0.5);
window.SFX = SFX;

window.render = function (t) {
  reset(); renderer.toneMappingExposure = 1.0;   // reset every frame (the transition flash multiplies it)
  let k = 0; for (let i = 0; i < ORDER.length; i++) if (t >= (i === 0 ? 0 : S[ORDER[i]] - 0.02)) k = i;
  const name = ORDER[k], a = k === 0 ? 0 : S[name], b = k + 1 < ORDER.length ? S[ORDER[k + 1]] : END;
  Object.values(LBL).forEach(L => (L.e.style.visibility = 'hidden')); [graph, study, hyp].forEach(e => (e.style.visibility = 'hidden'));
  SH[name](t, a, b);
  const dip = Math.max(...ORDER.slice(1).map(n => pulse(t, S[n] - 0.09, 0.18)), pulse(t, Wi(107) - 0.29, 0.18));
  renderer.toneMappingExposure *= 1 + dip * 1.3;
  renderer.render(scene, camera); renderChips(t); renderCaps(t);
  const f = Math.round(t * 30); gctx.putImageData(GRAIN[f % 6], 0, 0); grainCv.style.transform = `translate(${((f * 37) % 9) - 4}px, ${((f * 53) % 9) - 4}px)`;
};
window.setup = async function () {
  await Promise.all(['800 40px "Baloo Tammudu 2"', '700 40px "Baloo Tammudu 2"', '700 40px "Poppins"', '800 40px "Poppins"', '600 40px "Poppins"', '40px "Noto Color Emoji"'].map(f => document.fonts.load(f, 'అఆ abc ⏰')));
  await document.fonts.ready;
  const redraw = tx => { if (!tx || !tx.userData || !tx.userData.draw) return; const { c, g, draw } = tx.userData; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height); tx.needsUpdate = true; };
  scene.traverse(o => { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m && m.map && redraw(m.map)); });
  window.render(0); return { duration: END, sfx: SFX };
};
window.__ready = true;
