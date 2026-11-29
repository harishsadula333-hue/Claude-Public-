// "Why can't a phone camera see everything your eyes see?" — deterministic three.js reel. window.render(t) draws frame t.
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
const camera = new THREE.PerspectiveCamera(42, 1080 / 1920, 0.01, 200);
const hemi = new THREE.HemisphereLight(0xe6eeff, 0x2a2238, 1.1); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 20 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; scene.add(key, key.target);
const rimL = new THREE.DirectionalLight(0x8fb8ff, 1.0); rimL.position.set(-3, 2, -2); scene.add(rimL);
const fill = new THREE.DirectionalLight(0xffe2c8, 0.6); fill.position.set(2, 1, 3); scene.add(fill);
const bulbLight = new THREE.PointLight(0xffc04d, 0, 5, 1.5); scene.add(bulbLight);
function ctex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c, g, draw }; return t; }
const FONT = "'Poppins', sans-serif";
const std = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const mesh = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; };
const glow = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: op, depthWrite: false });

// ------------------------------------------------------------ studio
const floor = mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: 0x141a2e, roughness: 0.35, metalness: 0.2 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const bokeh = Array.from({ length: 22 }, (_, i) => { const R = rng(i + 30); const m = new THREE.Mesh(new THREE.CircleGeometry(0.25 + R() * 0.35, 32), glow([0xfbbf24, 0xf472b6, 0x7dd3fc][i % 3], 0.1 + R() * 0.1)); m.position.set((R() - 0.5) * 12, 0.5 + R() * 4, -5 - R() * 3); scene.add(m); return m; });

// ------------------------------------------------------------ painted "photos" of the sunset scene
function sunset(g, w, h, mode) {
  const mid = mode === 'over' ? 1 : mode === 'under' ? 2 : 0;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
  if (mid === 1) { sky.addColorStop(0, '#fff7ed'); sky.addColorStop(1, '#ffffff'); } else { sky.addColorStop(0, '#3b1d6e'); sky.addColorStop(0.45, '#e2557b'); sky.addColorStop(0.8, '#f9a03f'); sky.addColorStop(1, '#ffd38a'); }
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = mid === 1 ? '#ffffff' : '#fff1c1'; g.beginPath(); g.arc(w * 0.62, h * 0.58, h * 0.11, 0, 7); g.fill();
  if (mid !== 1) { g.globalAlpha = 0.35; g.fillStyle = '#ffd38a'; g.beginPath(); g.arc(w * 0.62, h * 0.58, h * 0.2, 0, 7); g.fill(); g.globalAlpha = 1; }
  g.fillStyle = mid === 1 ? '#d8c2b6' : '#5b2a59'; g.beginPath(); g.moveTo(0, h * 0.66); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * 0.66 - Math.sin(x / w * 7) * h * 0.04 - Math.sin(x / w * 17) * h * 0.015); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  const fg = mid === 2 ? '#05030a' : mid === 1 ? '#7b5a4c' : '#2a1838'; g.fillStyle = fg; g.fillRect(0, h * 0.8, w, h * 0.2);
  // person
  const px = w * 0.3, py = h * 0.8; const skin = mid === 2 ? '#060308' : mid === 1 ? '#e8b48c' : '#b9774a', shirt = mid === 2 ? '#060308' : mid === 1 ? '#7fb6ff' : '#2f6fde';
  g.fillStyle = shirt; g.beginPath(); g.roundRect(px - w * 0.06, py - h * 0.28, w * 0.12, h * 0.3, 30); g.fill();
  g.fillStyle = skin; g.beginPath(); g.arc(px, py - h * 0.34, h * 0.07, 0, 7); g.fill();
  if (mid !== 2) { g.fillStyle = mid === 1 ? '#8a6a5a' : '#140c08'; g.beginPath(); g.arc(px, py - h * 0.36, h * 0.072, Math.PI, 0); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(px - h * 0.022, py - h * 0.34, 4, 0, 7); g.arc(px + h * 0.022, py - h * 0.34, 4, 0, 7); g.fill(); }
  // palm tree
  g.strokeStyle = mid === 2 ? '#05030a' : '#1b0f22'; g.lineWidth = 14; g.beginPath(); g.moveTo(w * 0.85, h); g.quadraticCurveTo(w * 0.8, h * 0.6, w * 0.86, h * 0.36); g.stroke();
  g.fillStyle = g.strokeStyle; for (let k = 0; k < 6; k++) { g.save(); g.translate(w * 0.86, h * 0.36); g.rotate(-1.4 + k * 0.55); g.beginPath(); g.ellipse(60, 0, 70, 14, 0.2, 0, 7); g.fill(); g.restore(); }
  if (mode === 'dull') { g.fillStyle = 'rgba(120,120,130,0.35)'; g.fillRect(0, 0, w, h); }
}
function photoCard(mode, tag, tagCol) {
  const tex = ctex(640, 480, (g, w, h) => { sunset(g, w, h, mode); });
  const g = new THREE.Group(); const frame = mesh(new RoundedBoxGeometry(1.08, 0.83, 0.03, 3, 0.02), std(0xf8fafc, 0.4)); frame.position.z = -0.02; g.add(frame);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true })); g.add(pic);
  if (tag) { const tg = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.13), new THREE.MeshBasicMaterial({ map: ctex(400, 84, (gg, w, h) => { gg.fillStyle = tagCol || '#111827'; gg.beginPath(); gg.roundRect(0, 0, w, h, 26); gg.fill(); gg.fillStyle = '#fff'; gg.font = `800 44px 'Baloo Tammudu 2', ${FONT}, 'Noto Color Emoji'`; gg.textAlign = 'center'; gg.fillText(tag, w / 2, 58); }), toneMapped: false, transparent: true })); tg.position.set(0, 0.5, 0.01); g.add(tg); }
  g.userData = { pic, tex }; scene.add(g); return g; }
const cardEye = photoCard('eye', '👁️ కళ్ళు', '#16a34a'), cardDull = photoCard('dull', '📱 Photo', '#475569');
const cardOver = photoCard('over', '☀️ ఆకాశం తెల్లగా', '#dc2626'), cardUnder = photoCard('under', '🌑 ముఖం నల్లగా', '#dc2626'), cardMid = photoCard('eye', '', ''), cardHDR = photoCard('eye', '✨ HDR ✓', '#16a34a');
const tileTex = ctex(640, 480, (g, w, h) => sunset(g, w, h, 'eye'));
const tiles = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const geo = new THREE.PlaneGeometry(1.0 / 3 * 0.96, 0.75 / 3 * 0.96); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (c + uv.getX(i)) / 3, (2 - r + uv.getY(i)) / 3);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tileTex, toneMapped: false, transparent: true, side: THREE.DoubleSide })); m.userData = { r, c }; scene.add(m); tiles.push(m); }

// ------------------------------------------------------------ eyeball + phone
function makeEye() { const g = new THREE.Group();
  const ball = mesh(new THREE.SphereGeometry(0.42, 48, 36), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 1, map: ctex(512, 256, (gg, w, h) => { gg.fillStyle = '#fbf7f2'; gg.fillRect(0, 0, w, h); gg.strokeStyle = 'rgba(200,40,40,.35)'; gg.lineWidth = 2; const R = rng(4); for (let k = 0; k < 40; k++) { gg.beginPath(); let x = R() * w, y = h * (0.15 + R() * 0.7); gg.moveTo(x, y); for (let s = 0; s < 5; s++) { x += (R() - 0.5) * 40; y += (R() - 0.5) * 30; gg.lineTo(x, y); } gg.stroke(); } }) })); g.add(ball);
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.18, 48), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (gg, w, h) => { const gr = gg.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, '#2b1708'); gr.addColorStop(0.35, '#6b3d18'); gr.addColorStop(0.8, '#8a5525'); gr.addColorStop(1, '#2b1708'); gg.fillStyle = gr; gg.fillRect(0, 0, w, h); gg.strokeStyle = 'rgba(255,220,160,.25)'; for (let k = 0; k < 90; k++) { const a = k / 90 * 6.283; gg.beginPath(); gg.moveTo(128 + Math.cos(a) * 40, 128 + Math.sin(a) * 40); gg.lineTo(128 + Math.cos(a) * 120, 128 + Math.sin(a) * 120); gg.stroke(); } }), roughness: 0.4 })); iris.position.z = 0.405; g.add(iris);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.075, 40), new THREE.MeshBasicMaterial({ color: 0x050505 })); pupil.position.z = 0.407; g.add(pupil); g.userData.pupil = pupil;
  const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.21, 32, 16, 0, Math.PI * 2, 0, 0.9), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.15, roughness: 0.02, clearcoat: 1, depthWrite: false })); cornea.rotation.x = Math.PI / 2; cornea.position.z = 0.27; g.add(cornea);
  const hl = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), glow(0xffffff, 0.9)); hl.position.set(0.06, 0.07, 0.48); g.add(hl);
  scene.add(g); return g; }
const eye1 = makeEye(), eye2 = makeEye();
const phone = new THREE.Group(); scene.add(phone);
{ const b = mesh(new RoundedBoxGeometry(0.62, 1.28, 0.07, 6, 0.07), std(0x1e293b, 0.3, 0.6)); phone.add(b);
  const bump = mesh(new RoundedBoxGeometry(0.34, 0.34, 0.03, 4, 0.06), std(0x0f172a, 0.3, 0.6)); bump.position.set(-0.1, 0.38, 0.045); phone.add(bump);
  [[-0.18, 0.46], [-0.02, 0.46], [-0.18, 0.3]].forEach(([x, y]) => { const r = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 32), std(0x334155, 0.3, 0.8)); r.rotation.x = Math.PI / 2; r.position.set(x, y, 0.065); phone.add(r);
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.045, 32), new THREE.MeshPhysicalMaterial({ color: 0x0b1020, roughness: 0.05, clearcoat: 1, metalness: 0.3 })); l.position.set(x, y, 0.081); phone.add(l); });
  const fl = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), glow(0xfff7d6, 0.9)); fl.position.set(-0.02, 0.3, 0.07); phone.add(fl); phone.userData.flash = fl; }
const flashLight = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), glow(0xffffff, 0)); scene.add(flashLight);
// brain (simple bumpy)
const brain = (() => { const geo = new THREE.SphereGeometry(0.5, 96, 64), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = 1 + 0.06 * Math.sin(x * 26 + Math.sin(y * 19) * 2) * Math.sin(y * 22 + Math.sin(z * 17)); p.setXYZ(i, x * r * 1.15, y * r * 0.85, z * r); } geo.computeVertexNormals();
  const m = mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xf2a8b2, roughness: 0.45, clearcoat: 0.4 })); scene.add(m); return m; })();
// Bayer pixel grid
const NB = 8, bayer = []; for (let r = 0; r < NB; r++) for (let c = 0; c < NB; c++) { const col = (r % 2 === 0) ? (c % 2 === 0 ? 0xef4444 : 0x22c55e) : (c % 2 === 0 ? 0x22c55e : 0x3b82f6);
  const m = mesh(new RoundedBoxGeometry(0.12, 0.12, 0.05, 2, 0.015), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.4 })); m.userData = { r, c, col }; scene.add(m); bayer.push(m); }
const sampleCol = (() => { const c = document.createElement('canvas'); c.width = NB; c.height = NB; const g = c.getContext('2d'); g.drawImage(tileTex.userData.c, 0, 0, NB, NB); return (r, cc) => { const d = g.getImageData(cc, r, 1, 1).data; return new THREE.Color(d[0] / 255, d[1] / 255, d[2] / 255).convertSRGBToLinear(); }; })();
// yellow bulb + paper
const bulb = new THREE.Group(); scene.add(bulb);
{ const gl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 24), new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb020, emissiveIntensity: 2.2 })); bulb.add(gl);
  const base = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 20), std(0x9ca3af, 0.3, 0.8)); base.position.y = 0.18; bulb.add(base); const wire = mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.2, 6), std(0x111111)); wire.position.y = 0.85; bulb.add(wire); }
function paperCard(tint, tag, tagCol) { const g = new THREE.Group(); const p = mesh(new THREE.BoxGeometry(0.62, 0.8, 0.01), new THREE.MeshBasicMaterial({ color: tint, toneMapped: false })); g.add(p);
  const lines = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), new THREE.MeshBasicMaterial({ map: ctex(200, 240, (gg) => { gg.fillStyle = 'rgba(80,80,90,.35)'; for (let y = 20; y < 230; y += 26) gg.fillRect(10, y, 180 - (y % 3) * 20, 8); }), transparent: true, toneMapped: false })); lines.position.z = 0.006; g.add(lines);
  const tg = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.13), new THREE.MeshBasicMaterial({ map: ctex(400, 84, (gg, w, h) => { gg.fillStyle = tagCol; gg.beginPath(); gg.roundRect(0, 0, w, h, 26); gg.fill(); gg.fillStyle = '#fff'; gg.font = `800 42px 'Baloo Tammudu 2', ${FONT}, 'Noto Color Emoji'`; gg.textAlign = 'center'; gg.fillText(tag, w / 2, 58); }), toneMapped: false, transparent: true })); tg.position.set(0, 0.5, 0.01); g.add(tg);
  scene.add(g); return g; }
const paperEye = paperCard(0xf8fafc, '👁️ మన కళ్ళకు: తెల్లగా', '#16a34a'), paperCam = paperCard(0xf5c96a, '📱 Camera: పసుపుగా', '#d97706');
// night cards
const nightTex = (noise, bright) => ctex(640, 480, (g, w, h) => { sunset(g, w, h, 'eye'); g.fillStyle = `rgba(2,4,18,${1 - bright})`; g.fillRect(0, 0, w, h); if (noise) { const R = rng(9); for (let i = 0; i < 9000; i++) { const v = R() * 255; g.fillStyle = `rgba(${v},${v * (0.8 + R() * 0.4)},${v},${0.35 * noise})`; g.fillRect(R() * w, R() * h, 2, 2); } g.filter = 'blur(2px)'; g.drawImage(g.canvas, 0, 0); g.filter = 'none'; } });
const nightEye = photoCard('eye', '👁️ కళ్ళు: అలవాటు పడతాయి', '#16a34a'), nightCam = photoCard('eye', '📱 Night: Grains + Blur', '#dc2626');
nightCam.userData.pic.material.map = nightTex(1, 0.55); nightCam.userData.pic.material.needsUpdate = true;
// depth objects + view rays
const depthObjs = new THREE.Group(); scene.add(depthObjs);
{ const cube = mesh(new RoundedBoxGeometry(0.4, 0.4, 0.4, 3, 0.04), std(0xf97316, 0.4)); cube.position.set(-0.35, 0.2, 0); depthObjs.add(cube);
  const ball = mesh(new THREE.SphereGeometry(0.22, 32, 24), std(0x3b82f6, 0.3)); ball.position.set(0.35, 0.22, -0.6); depthObjs.add(ball);
  const cone = mesh(new THREE.ConeGeometry(0.2, 0.5, 32), std(0x22c55e, 0.4)); cone.position.set(0.05, 0.25, 0.5); depthObjs.add(cone); }
const rays = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), glow(i < 3 ? 0x22d3ee : 0xf472b6, 0.8)); scene.add(m); return m; });
function ray(m, a, b) { const len = a.distanceTo(b); m.position.copy(a).lerp(b, 0.5); m.scale.set(1, len, 1); m.lookAt(b); m.rotateX(Math.PI / 2); }
const flatCard = (() => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), new THREE.MeshBasicMaterial({ map: ctex(400, 300, (gg, w, h) => { gg.fillStyle = '#1e293b'; gg.fillRect(0, 0, w, h); gg.fillStyle = '#f97316'; gg.fillRect(80, 130, 110, 110); gg.fillStyle = '#3b82f6'; gg.beginPath(); gg.arc(280, 150, 45, 0, 7); gg.fill(); gg.fillStyle = '#22c55e'; gg.beginPath(); gg.moveTo(200, 250); gg.lineTo(240, 140); gg.lineTo(280, 250); gg.fill(); gg.fillStyle = '#e2e8f0'; gg.font = `800 34px ${FONT}`; gg.fillText('FLAT 2D', 20, 40); }), toneMapped: false })); g.add(p);
  const fr = mesh(new RoundedBoxGeometry(1.08, 0.83, 0.02, 3, 0.02), std(0xf8fafc, 0.4)); fr.position.z = -0.015; g.add(fr); scene.add(g); return g; })();
// TV remote + phone screen view
const remote = new THREE.Group(); scene.add(remote);
{ const b = mesh(new RoundedBoxGeometry(0.28, 0.9, 0.06, 4, 0.05), std(0x1f2937, 0.5)); remote.add(b);
  for (let k = 0; k < 12; k++) { const bt = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 16), std(k === 0 ? 0xef4444 : 0x94a3b8, 0.5)); bt.rotation.x = Math.PI / 2; bt.position.set(-0.07 + (k % 3) * 0.07, 0.25 - Math.floor(k / 3) * 0.1, 0.035); remote.add(bt); }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 })); led.position.set(0, 0.45, 0); remote.add(led); remote.userData.led = led; }
const irGlow = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), glow(0xc084fc, 0)); scene.add(irGlow);
const screenView = (() => { const g = new THREE.Group(); const fr = mesh(new RoundedBoxGeometry(0.72, 1.32, 0.05, 6, 0.08), std(0x0f172a, 0.3, 0.6)); g.add(fr);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 1.22), new THREE.MeshBasicMaterial({ color: 0x111827, toneMapped: false })); scr.position.z = 0.03; g.add(scr);
  const rem = mesh(new RoundedBoxGeometry(0.2, 0.62, 0.02, 3, 0.03), new THREE.MeshBasicMaterial({ color: 0x374151, toneMapped: false })); rem.position.set(0, -0.15, 0.04); g.add(rem);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), glow(0xe9d5ff, 0)); dot.position.set(0, 0.17, 0.05); g.add(dot); const halo = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), glow(0xa855f7, 0)); halo.position.set(0, 0.17, 0.045); g.add(halo);
  g.userData = { dot, halo }; scene.add(g); return g; })();

// ------------------------------------------------------------ overlays (same system as previous reels)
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
const QDEF = [['intro', '?', 'కళ్ళు vs Phone Camera'], ['range', '1', 'Dynamic Range'], ['brain', '2', 'కళ్ళ వెనక Brain'], ['color', '3', 'రంగులు'], ['night', '4', 'చీకటి'], ['depth', '5', 'లోతు (3D)'], ['twist', '😮', 'Camera గెలిచే చోటు']];
const chips = QDEF.map(([name, n, txt], i) => { const w = document.createElement('div'); w.className = 'chipw'; w.innerHTML = `<div class="chip"><span class="n">${n}</span><span class="t">${txt}</span></div>`; hud.appendChild(w);
  const nx = QDEF[i + 1] ? S[QDEF[i + 1][0]] : END + 1; return { e: w.firstChild, wrap: w, a: name === 'intro' ? Wi(12) - 0.1 : S[name] - 0.05, b: nx - 0.2 }; });
function renderChips(t) { chips.forEach(c => { const i = E.back(P(t, c.a, 0.45)), vis = P(t, c.a, 0.15) * (1 - P(t, c.b, 0.2)); c.wrap.style.visibility = vis > 0.001 ? 'visible' : 'hidden'; c.e.style.opacity = vis;
  c.e.style.transform = `translateY(${((1 - i) * -40).toFixed(1)}px) rotate(${(-1.5 + (1 - i) * 6).toFixed(2)}deg) scale(${lerp(0.75, 1, i).toFixed(3)})`; }); }
QDEF.slice(1).forEach(([n]) => sfx(S[n] - 0.08, 'whoosh', 0.5));
const caps = $('#caps');
const EMPH = { 6: '#7DD3FC', 10: '#FFE14D', 27: '#FFE14D', 28: '#FFE14D', 31: '#FDBA74', 33: '#94A3B8', 46: '#FF5A6E', 50: '#FF5A6E', 52: '#7CF29A', 65: '#F9A8D4', 70: '#7DD3FC', 79: '#7CF29A', 85: '#FFE14D', 87: '#FFE14D', 94: '#FF6B6B', 95: '#7CF29A', 96: '#60A5FA', 104: '#C4B5FD', 105: '#FFE14D', 113: '#FFFFFF', 117: '#FFE14D', 129: '#FDBA74', 136: '#FF5A6E', 137: '#FF5A6E', 149: '#7DD3FC', 156: '#FF5A6E', 164: '#7CF29A', 176: '#C084FC', 180: '#C084FC' };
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

lab('same', '🌍 ఒకే ప్రపంచం', 'c'); lab('notsame', '…కానీ ఒకే నిజం కాదు!', 'y');
lab('wide', '👁️ కళ్ళు: Wide Range', 'g'); lab('narrow', '📱 Sensor: Narrow Range', 'r'); lab('merge', '3 Photos → 1 HDR ✨', 'g');
lab('saccade', '👀 చిన్న చిన్న కదలికలు', 'c'); lab('brainL', '🧠 Brain కలుపుతుంది', 'y'); lab('full', '✓ పూర్తి దృశ్యం', 'g'); lab('oneclick', '📸 1 Click = 1 Frame', 'r');
lab('bayer', 'ప్రతి Pixel = ఒక్క రంగు', 'c'); lab('guess', '🤖 Software ఊహిస్తుంది', 'y');
lab('adapt', '⏳ నెమ్మదిగా అలవాటు', 'g'); lab('long', '📸 ఎక్కువ Exposure', 'y');
lab('two', '👀 2 కోణాలు → 3D', 'g'); lab('flat', '📷 1 Lens → Flat', 'r');
lab('remoteEye', '👁️ ఏమీ కనిపించదు', ''); lab('remoteCam', '📱 Infrared మెరుస్తుంది 💜', 'g'); lab('tip', 'Tip: చాలా Phones లో Front Camera లో బాగా కనిపిస్తుంది', 'c');
const rangeP = fixedEl(`<div style="font-weight:800;font-size:40px;margin-bottom:12px">వెలుగు పరిధి</div>
  <div style="position:relative;width:840px;height:56px;border-radius:14px;background:linear-gradient(90deg,#000,#333,#888,#ddd,#fff)"></div>
  <div style="display:flex;justify-content:space-between;font-family:Poppins;font-weight:700;font-size:26px;margin:6px 0 16px;opacity:.8"><span>చీకటి 🌑</span><span>☀️ ప్రకాశం</span></div>
  <div id="be" style="height:30px;border-radius:15px;background:#22c55e;margin:10px 0 4px;width:820px;transform-origin:50% 50%"></div><div style="font-size:30px;font-weight:800;color:#7CF29A">👁️ కళ్ళు</div>
  <div id="bc" style="height:30px;border-radius:15px;background:#ef4444;margin:14px 0 4px 280px;width:300px;transform-origin:50% 50%"></div><div style="font-size:30px;font-weight:800;color:#FF8A8A;margin-left:280px">📱 Camera Sensor</div>`, 'panel', 100, 820);
const beE = rangeP.querySelector('#be'), bcE = rangeP.querySelector('#bc');
const shutter = fixedEl(`<div style="font-family:Poppins;font-weight:800;font-size:36px">Shutter ⏱️</div><div id="sh" style="font-family:Poppins;font-weight:800;font-size:90px;color:#FFE14D;line-height:1.1">0.0s</div>`, 'panel', 640, 860);
const shE = shutter.querySelector('#sh');

// ------------------------------------------------------------ shots
function camLook(pos, look, fov = 42) { camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look); camera.updateMatrixWorld(true); }
const hh = (t, k = 1) => V3((Math.sin(t * 0.9) * 0.008 + Math.sin(t * 2.3 + 1) * 0.004) * k, (Math.sin(t * 0.7 + 2) * 0.007 + Math.sin(t * 1.9) * 0.003) * k, 0);
const CARDS = [cardEye, cardDull, cardOver, cardUnder, cardMid, cardHDR, paperEye, paperCam, nightEye, nightCam, flatCard, screenView];
function reset() { [eye1, eye2, phone, brain, bulb, depthObjs, remote, irGlow].forEach(o => (o.visible = false)); CARDS.forEach(c => (c.visible = false)); tiles.forEach(o => (o.visible = false)); bayer.forEach(o => (o.visible = false)); rays.forEach(o => (o.visible = false));
  eye1.scale.setScalar(1); eye2.scale.setScalar(1); phone.scale.setScalar(1); flashLight.material.opacity = 0; bulbLight.intensity = 0; remote.userData.led.material.emissive.set(0x000000);
  scene.background = new THREE.Color(0x0b1020); scene.fog = new THREE.Fog(0x0b1020, 6, 16); hemi.intensity = 1.1; key.intensity = 2.2; key.position.set(2, 5, 4); key.target.position.set(0, 1.5, 0); }
function showCard(c, pos, t, a, rotY = 0, sc = 1) { c.visible = true; const k = E.back(P(t, a, 0.45)); c.position.copy(pos); c.rotation.set(0, rotY, 0); c.scale.setScalar(Math.max(0.001, k * sc)); }
const SH = {};
SH.intro = (t, a, b) => { const split = t > Wi(12) - 0.2;
  if (!split) { eye1.visible = true; eye1.scale.setScalar(0.75); eye1.position.set(-0.5, 1.9, -0.2); eye1.rotation.set(0, 0.35 + 0.05 * Math.sin(t * 2), 0); phone.visible = true; phone.scale.setScalar(0.75); phone.position.set(0.55, 1.9, -0.2); phone.rotation.set(0, Math.PI - 0.5, 0);
    showCard(cardEye, V3(0, 1.95, -1.6), t, 0.4, 0, 1.6); cardEye.userData.pic.material.opacity = 1;
    camLook(V3(0, 2.0, lerp(4.6, 4.0, P(t, 0, Wi(12)))).add(hh(t)), V3(0, 1.9, -0.4), 42);
    showLab('same', V3(0, 2.75, -1.6), Wi(5), Wi(8), t); showLab('notsame', V3(0, 2.75, -1.6), Wi(8), Wi(12) - 0.2, t); }
  else { showCard(cardEye, V3(0, 2.35, 0), t, Wi(12) - 0.2); showCard(cardDull, V3(0, 1.35, 0), t, Wi(18) - 0.2);
    camLook(V3(0.1, 1.95, 3.3).add(hh(t)), V3(0, 1.9, 0), 42); } };
SH.range = (t, a, b) => { const p3 = t > Wi(52) - 0.2;
  if (!p3) { showCard(cardEye, V3(0, 2.25, 0), t, a, 0, 1.25); const showOver = t > Wi(45) - 0.1 && t < Wi(48) - 0.1, showUnder = t >= Wi(48) - 0.1;
    if (showOver) showCard(cardOver, V3(0, 2.25, 0.02), t, Wi(45) - 0.1, 0, 1.25); if (showUnder) showCard(cardUnder, V3(0, 2.25, 0.02), t, Wi(48) - 0.1, 0, 1.25);
    showFixed(rangeP, t, Wi(29) - 0.2, Wi(44)); beE.style.transform = `scaleX(${E.out(P(t, Wi(31), 0.8)).toFixed(3)})`; bcE.style.transform = `scaleX(${E.out(P(t, Wi(37), 0.6)).toFixed(3)})`;
    camLook(V3(0, 2.1, 3.7).add(hh(t)), V3(0, 2.0, 0), 42); }
  else { const m = E.io(P(t, Wi(57) - 0.2, 0.9)); [[cardUnder, -1], [cardMid, 0], [cardOver, 1]].forEach(([c, k], i) => { showCard(c, V3(k * 0.62 * (1 - m), 2.35 + k * 0.15 * (1 - m), -0.1 * Math.abs(k) * (1 - m)), t, Wi(52) - 0.2 + i * 0.12, k * 0.25 * (1 - m), 0.7); c.userData.pic.material.opacity = 1 - m; });
    if (m > 0.6) showCard(cardHDR, V3(0, 2.35, 0.05), t, Wi(57) + 0.3, 0, 1.1);
    camLook(V3(0, 2.1, 3.2).add(hh(t)), V3(0, 2.1, 0), 42); showLab('merge', V3(0, 3.05, 0), Wi(57), b, t); }
  if (!p3) { showLab('wide', V3(-0.4, 3.1, 0), Wi(31), Wi(37), t); showLab('narrow', V3(0.3, 3.1, 0), Wi(38), Wi(44), t); } };
SH.brain = (t, a, b) => { eye1.visible = true; const sacc = t < Wi(81) - 0.2; const jx = Math.sin(Math.floor(t * 3.3) * 2.7) * 0.25, jy = Math.cos(Math.floor(t * 3.3) * 1.9) * 0.18;
  eye1.position.set(-0.55, 2.95, 0); eye1.scale.setScalar(0.7); eye1.rotation.set(sacc ? -jy * 0.8 : 0, 0.5 + (sacc ? jx * 0.8 : 0), 0);
  brain.visible = true; brain.position.set(0.55, 2.95, -0.2); brain.rotation.y = t * 0.3; brain.scale.setScalar(E.back(P(t, Wi(65) - 0.3, 0.5)) * 0.75);
  const build = E.io(P(t, Wi(74) - 0.2, 1.4));
  tiles.forEach((tl, i) => { const R = rng(i + 3), st = Wi(71) - 0.2 + i * 0.15; tl.visible = t > st; if (!tl.visible) return; const fly = E.out(P(t, st, 0.6));
    const from = V3(-0.55 + (R() - 0.5) * 0.3, 2.95 + (R() - 0.5) * 0.3, 0.3), mid = V3(-0.9 + (i % 3) * 0.55 + (R() - 0.5) * 0.3, 2.0 + (R() - 0.5) * 0.5, 0.2), fin = V3(-0.333 + tl.userData.c * 0.333, 2.0 + 0.25 - tl.userData.r * 0.25, 0.3);
    tl.position.copy(from.lerp(mid, fly)).lerp(fin, build); tl.rotation.set((1 - build) * (R() - 0.5), (1 - build) * (R() - 0.5) * 2, 0); tl.scale.setScalar(Math.max(0.001, fly)); });
  if (!sacc) { phone.visible = true; phone.position.set(0, 1.25, 0.3); phone.rotation.set(0, Math.PI, 0); phone.scale.setScalar(0.7); flashLight.position.set(0, 1.9, 1.4); flashLight.material.opacity = 0.45 * pulse(t, Wi(85), 0.2); }
  camLook(V3(0, 2.45, 4.1).add(hh(t)), V3(0, 2.4, 0), 42);
  showLab('saccade', V3(-0.55, 3.55, 0), Wi(67), Wi(74), t); showLab('brainL', V3(0.55, 3.55, -0.2), Wi(74), Wi(81) - 0.2, t); showLab('full', V3(0, 1.62, 0.3), Wi(78), Wi(81) - 0.2, t); showLab('oneclick', V3(0, 1.85, 0.3), Wi(84), b, t); };
SH.color = (t, a, b) => { const paper = t > Wi(105) - 0.2;
  if (!paper) { const guess = E.io(P(t, Wi(101) - 0.1, 1.2));
    bayer.forEach(m => { m.visible = true; const { r, c, col } = m.userData; const k = E.back(P(t, a + 0.05 + (r + c) * 0.02, 0.4)); m.position.set(-0.455 + c * 0.13, 2.85 - r * 0.13, 0); m.scale.setScalar(Math.max(0.001, k));
      const hl = (t > Wi(94) - 0.1 && t < Wi(98)) ? ((col === 0xef4444 && t < Wi(95)) || (col === 0x22c55e && t >= Wi(95) && t < Wi(96)) || (col === 0x3b82f6 && t >= Wi(96)) ? 1 : 0.25) : 1;
      const base = new THREE.Color(col).multiplyScalar(hl), tgt = sampleCol(r, c); m.material.color.copy(base).lerp(tgt, guess); m.material.emissive.copy(base).multiplyScalar(0.35 * (1 - guess)); m.position.z = (hl > 0.5 && hl < 1.01 && t > Wi(94) - 0.1 && t < Wi(98)) ? 0.06 : 0; });
    camLook(V3(0.15, 2.5, 3.1).add(hh(t)), V3(0, 2.4, 0), 42); showLab('bayer', V3(0, 3.5, 0), Wi(92), Wi(101), t); showLab('guess', V3(0, 3.5, 0), Wi(101), b, t); }
  else { bulb.visible = true; bulb.position.set(0, 3.55, -0.2); bulbLight.position.set(0, 3.3, 0.3); bulbLight.intensity = 3; scene.background = new THREE.Color(0x140f08);
    showCard(paperEye, V3(-0.42, 2.45, 0), t, Wi(109) - 0.2, 0.2); showCard(paperCam, V3(0.42, 2.45, 0), t, Wi(115) - 0.2, -0.2);
    camLook(V3(0, 2.75, 3.7).add(hh(t)), V3(0, 2.7, 0), 42); } };
SH.night = (t, a, b) => { scene.background = new THREE.Color(0x03040c); hemi.intensity = 0.4; key.intensity = 0.8;
  const adapt = P(t, Wi(121), Wi(126) - Wi(121) + 1.2); showCard(nightEye, V3(0, 2.7, 0), t, a + 0.1, 0, 0.95);
  { const tx = nightEye.userData.pic.material; if (!tx.userData) tx.userData = {}; const lvl = Math.round(adapt * 10) / 10; if (tx.userData.lvl !== lvl) { tx.map = nightTex(0, 0.1 + 0.75 * lvl); tx.userData.lvl = lvl; tx.needsUpdate = true; } }
  if (t > Wi(127) - 0.3) { showCard(nightCam, V3(0, 1.68, 0), t, Wi(127) - 0.3, 0, 0.95); nightCam.userData.pic.material.opacity = P(t, Wi(132), 0.6) > 0 ? 1 : 0.25 + 0.6 * P(t, Wi(129), 2.5); }
  showFixed(shutter, t, Wi(129) - 0.2, Wi(132) + 0.4); shE.textContent = (Math.min(3, P(t, Wi(129), 2.6) * 3)).toFixed(1) + 's';
  camLook(V3(0, 2.4, 3.4).add(hh(t)), V3(0, 2.35, 0), 42); showLab('adapt', V3(0, 3.5, 0), Wi(124), b, t); showLab('long', V3(0, 1.25, 0), Wi(129), b, t); };
SH.depth = (t, a, b) => { depthObjs.visible = true; depthObjs.position.set(0, 1.6, -1.0); depthObjs.rotation.y = t * 0.25; const flat = t > Wi(152) - 0.2;
  if (!flat) { eye1.visible = true; eye2.visible = true; eye1.scale.setScalar(0.5); eye2.scale.setScalar(0.5); eye1.position.set(-0.35, 2.6, 1.0); eye2.position.set(0.35, 2.6, 1.0); eye1.rotation.set(0.35, -0.25, 0); eye2.rotation.set(0.35, 0.25, 0);
    const tg = [V3(-0.35, 1.8, -1.0), V3(0.35, 1.82, -1.6), V3(0.05, 1.85, -0.5)]; const k = P(t, Wi(143) - 0.2, 0.5);
    rays.forEach((r, i) => { r.visible = k > 0; const eyeP = (i < 3 ? eye1 : eye2).position.clone().add(V3(0, 0, -0.1)); ray(r, eyeP, eyeP.clone().lerp(tg[i % 3], k)); });
    camLook(V3(1.8, 3.2, 4.7).add(hh(t)), V3(0, 2.1, 0), 42); showLab('two', V3(0, 3.2, 1.0), Wi(144), Wi(152) - 0.2, t); }
  else { phone.visible = true; phone.position.set(-0.6, 1.75, 0.6); phone.rotation.set(0.2, Math.PI + 0.5, 0); phone.scale.setScalar(0.45); showCard(flatCard, V3(0.15, 2.65, 0.3), t, Wi(155) - 0.2, 0, 0.95);
    camLook(V3(0.5, 2.7, 3.8).add(hh(t)), V3(0, 2.3, 0), 42); showLab('flat', V3(0, 3.35, 0.3), Wi(156), b, t); } };
SH.twist = (t, a, b) => { remote.visible = true; remote.position.set(-0.45, 2.3, 0); remote.rotation.set(0.2, 0.4, -0.25); const press = t > Wi(167) - 0.1; const ir = press ? (Math.floor(t * 10) % 2 ? 1 : 0.3) : 0;
  screenView.visible = t > Wi(169) - 0.3; if (screenView.visible) { screenView.position.set(0.42, 2.3, 0.2); screenView.rotation.set(0, -0.3, 0); screenView.scale.setScalar(E.back(P(t, Wi(169) - 0.3, 0.5))); const on = t > Wi(176) - 0.3 ? ir : 0; screenView.userData.dot.material.opacity = on; screenView.userData.halo.material.opacity = 0.7 * on; }
  camLook(V3(0, 2.4, 3.7).add(hh(t)), V3(0, 2.3, 0), 42);
  showLab('remoteEye', remote.position.clone().add(V3(0, 0.75, 0)), Wi(173), END + 1, t); showLab('remoteCam', V3(0.42, 3.1, 0.2), Wi(176), END + 1, t); showLab('tip', V3(0, 1.45, 0.2), Wi(178), END + 1, t); };
const ORDER = ['intro', 'range', 'brain', 'color', 'night', 'depth', 'twist'];
sfx(0.3, 'shimmer', 0.5); sfx(Wi(8), 'popLow', 0.5); sfx(Wi(12) - 0.2, 'whooshS', 0.5); sfx(Wi(18) - 0.2, 'shutterS', 0.8); sfx(Wi(22), 'down', 0.4);
sfx(Wi(29) - 0.2, 'whooshS', 0.4); sfx(Wi(31), 'shimmer', 0.4); sfx(Wi(38), 'buzz', 0.4); sfx(Wi(45) - 0.1, 'shutterS', 0.6); sfx(Wi(48) - 0.1, 'shutterS', 0.6); [0, 1, 2].forEach(i => sfx(Wi(52) - 0.2 + i * 0.12, 'shutterS', 0.5)); sfx(Wi(57) + 0.3, 'sparkle', 0.6);
sfx(Wi(67), 'tick', 0.4); sfx(Wi(71) - 0.2, 'popLow', 0.4); sfx(Wi(74) - 0.2, 'whooshS', 0.4); sfx(Wi(79), 'check', 0.5); sfx(Wi(85), 'shutterS', 0.8);
sfx(Wi(90), 'shimmer', 0.4); sfx(Wi(94) - 0.1, 'tick', 0.4); sfx(Wi(95), 'tick', 0.4); sfx(Wi(96), 'tick', 0.4); sfx(Wi(101), 'sparkle', 0.5); sfx(Wi(105) - 0.2, 'hum', 0.4); sfx(Wi(109), 'check', 0.5); sfx(Wi(115), 'buzz', 0.4);
sfx(S.night, 'down', 0.4); sfx(Wi(129) - 0.2, 'tick', 0.4); sfx(Wi(132), 'shutterS', 0.6); sfx(Wi(141), 'popLow', 0.4); sfx(Wi(149), 'shimmer', 0.5); sfx(Wi(152) - 0.2, 'shutterS', 0.5);
sfx(Wi(159), 'whooshS', 0.5); sfx(Wi(167) - 0.1, 'click', 0.8); sfx(Wi(176) - 0.3, 'sparkle', 0.7);
window.SFX = SFX;

window.render = function (t) {
  reset(); renderer.toneMappingExposure = 1.0;   // reset every frame (the transition flash multiplies it)
  let k = 0; for (let i = 0; i < ORDER.length; i++) if (t >= (i === 0 ? 0 : S[ORDER[i]] - 0.02)) k = i;
  const name = ORDER[k], a = k === 0 ? 0 : S[name], b = k + 1 < ORDER.length ? S[ORDER[k + 1]] : END;
  Object.values(LBL).forEach(L => (L.e.style.visibility = 'hidden')); [rangeP, shutter].forEach(e => (e.style.visibility = 'hidden'));
  CARDS.forEach(c => c.userData && c.userData.pic && (c.userData.pic.material.opacity = 1));
  SH[name](t, a, b);
  const dip = Math.max(...ORDER.slice(1).map(n => pulse(t, S[n] - 0.09, 0.18)));
  renderer.toneMappingExposure *= 1 + dip * 1.3;
  renderer.render(scene, camera); renderChips(t); renderCaps(t);
  const f = Math.round(t * 30); gctx.putImageData(GRAIN[f % 6], 0, 0); grainCv.style.transform = `translate(${((f * 37) % 9) - 4}px, ${((f * 53) % 9) - 4}px)`;
};
window.setup = async function () {
  await Promise.all(['800 40px "Baloo Tammudu 2"', '700 40px "Baloo Tammudu 2"', '700 40px "Poppins"', '800 40px "Poppins"', '600 40px "Poppins"', '40px "Noto Color Emoji"'].map(f => document.fonts.load(f, 'అఆ abc 👁️')));
  await document.fonts.ready;
  const redraw = tx => { if (!tx || !tx.userData || !tx.userData.draw) return; const { c, g, draw } = tx.userData; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height); tx.needsUpdate = true; };
  scene.traverse(o => { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m && m.map && redraw(m.map)); });
  window.render(0); return { duration: END, sfx: SFX };
};
window.__ready = true;
