// "How do wireless earbuds work?" — deterministic three.js reel. window.render(t) draws frame t.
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
function ctex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c, g, draw }; return t; }
const FONT = "'Poppins', sans-serif";
const std = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const phys = (c, r = 0.25, extra = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: c, roughness: r, clearcoat: 0.8, clearcoatRoughness: 0.15 }, extra));
const mesh = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; };
const glow = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: op, depthWrite: false });

// ------------------------------------------------------------ studio
const floor = mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: 0x151a2e, roughness: 0.35, metalness: 0.2 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.29, 80), glow(0x22d3ee, 0.35)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);
const bokeh = Array.from({ length: 22 }, (_, i) => { const R = rng(i + 30); const m = new THREE.Mesh(new THREE.CircleGeometry(0.25 + R() * 0.35, 32), glow([0x7dd3fc, 0xc4b5fd, 0xf9a8d4][i % 3], 0.1 + R() * 0.1)); m.position.set((R() - 0.5) * 12, 0.5 + R() * 4, -5 - R() * 3); scene.add(m); return m; });

// ------------------------------------------------------------ earbud
const shellMat = () => phys(0xf6f7f9, 0.22, { transparent: true, opacity: 1 });
function makeBud(side = 1) {
  const g = new THREE.Group(), shell = shellMat();
  const head = mesh(new THREE.SphereGeometry(0.22, 40, 30), shell); head.scale.set(1, 0.92, 1.1); g.add(head);
  const nozzle = mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.14, 28), shell); nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0.02, 0.22); g.add(nozzle);
  const tip = mesh(new THREE.SphereGeometry(0.12, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0xb9bec8, 0.7)); tip.rotation.x = Math.PI / 2; tip.position.set(0, 0.02, 0.3); g.add(tip);
  const stem = mesh(new THREE.CapsuleGeometry(0.065, 0.42, 8, 20), shell); stem.position.set(0, -0.32, -0.02); g.add(stem);
  const mesh1 = mesh(new THREE.CircleGeometry(0.05, 20), std(0x30343c, 0.6)); mesh1.position.set(0, 0.02, -0.235); mesh1.rotation.y = Math.PI; g.add(mesh1);
  const micDot = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), glow(0x30343c, 1)); micDot.position.set(0, -0.58, 0.066); g.add(micDot);
  // internals (visible when shell is see-through)
  const inn = new THREE.Group(); g.add(inn);
  const ant = mesh(new THREE.BoxGeometry(0.02, 0.36, 0.01), std(0xd4a017, 0.3, 0.9)); ant.position.set(0.03, -0.3, -0.02); inn.add(ant);
  const chip = mesh(new RoundedBoxGeometry(0.11, 0.09, 0.03, 2, 0.008), std(0x15171c, 0.4, 0.3)); chip.position.set(-0.07, 0.05, -0.08); inn.add(chip);
  const dac = mesh(new RoundedBoxGeometry(0.07, 0.06, 0.03, 2, 0.008), std(0x1d4ed8, 0.4, 0.3)); dac.position.set(0.08, 0.05, -0.08); inn.add(dac);
  const bat = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 20), std(0x6b7280, 0.4, 0.6)); bat.position.set(-0.01, -0.33, -0.02); inn.add(bat);
  const drv = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 32), std(0x9ca3af, 0.35, 0.7)); drv.rotation.x = Math.PI / 2; drv.position.set(0, 0.02, 0.1); inn.add(drv);
  inn.visible = false;
  g.userData = { shell, tip, inn, parts: { ant, chip, dac, bat, drv }, micDot, side }; scene.add(g); return g;
}
const budL = makeBud(-1), budR = makeBud(1);
// case
const caseG = new THREE.Group(); scene.add(caseG);
const caseMat = phys(0xf3f4f6, 0.25);
const caseBase = mesh(new RoundedBoxGeometry(1.4, 0.8, 0.6, 6, 0.25), caseMat); caseBase.position.y = 0.4; caseG.add(caseBase);
const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.82, -0.3); caseG.add(lidPivot);
const lid = mesh(new RoundedBoxGeometry(1.4, 0.36, 0.6, 6, 0.22), caseMat); lid.position.set(0, 0.06, 0.3); lidPivot.add(lid);
const led = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), glow(0x22c55e, 1)); led.position.set(0, 0.5, 0.302); caseG.add(led);
const pins = [-0.32, 0.32].map(x => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), glow(0xd4a017, 1)); p.position.set(x, 0.81, 0.0); caseG.add(p); return p; });
const magnets = [-0.32, 0.32].map(x => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.12), glow(0xef4444, 0)); m.position.set(x, 0.74, 0); caseG.add(m); return m; });
const sparks = Array.from({ length: 24 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), glow([0xffe14d, 0x7dd3fc][i % 2], 0)); scene.add(m); return m; });
// phone
const phone = new THREE.Group(); scene.add(phone);
const songTex = ctex(400, 820, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3b0764'); gr.addColorStop(1, '#0f172a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const ag = g.createLinearGradient(40, 120, w - 40, 420); ag.addColorStop(0, '#f472b6'); ag.addColorStop(1, '#f59e0b'); g.fillStyle = ag; g.beginPath(); g.roundRect(40, 110, w - 80, w - 80, 28); g.fill();
  g.font = "160px 'Noto Color Emoji'"; g.textAlign = 'center'; g.fillText('🎵', w / 2, 340); g.fillStyle = '#fff'; g.font = `800 34px ${FONT}`; g.fillText('Now Playing', w / 2, 520); g.font = `600 26px ${FONT}`; g.fillStyle = '#cbd5e1'; g.fillText('Telugu Hits Mix', w / 2, 560);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(50, 620, w - 100, 8); g.fillStyle = '#fff'; g.fillRect(50, 620, (w - 100) * 0.42, 8); g.font = "60px 'Noto Color Emoji'"; g.fillText('⏮️ ⏸️ ⏭️', w / 2, 730); });
{ const b = mesh(new RoundedBoxGeometry(0.62, 1.28, 0.06, 6, 0.07), std(0x15171c, 0.3, 0.7)); phone.add(b);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.57, 1.22), new THREE.MeshBasicMaterial({ map: songTex, toneMapped: false })); s.position.z = 0.031; phone.add(s);
  const btBadge = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), new THREE.MeshBasicMaterial({ map: ctex(64, 64, (g) => { g.fillStyle = '#2563eb'; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(20, 20); g.lineTo(44, 42); g.lineTo(32, 52); g.lineTo(32, 12); g.lineTo(44, 22); g.lineTo(20, 44); g.stroke(); }), toneMapped: false, transparent: true }));
  btBadge.position.set(0.22, 0.56, 0.033); phone.add(btBadge); }
// radio rings + data bits + packet
const rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 48), glow(0x60a5fa, 0)); scene.add(m); return m; });
const bitTex = ['0', '1'].map(d => ctex(64, 64, g => { g.fillStyle = '#0ea5e9'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.font = `800 46px ${FONT}`; g.textAlign = 'center'; g.fillText(d, 32, 48); }));
const bits = Array.from({ length: 36 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial({ map: bitTex[i % 2], toneMapped: false, transparent: true })); scene.add(m); return m; });
const packet = mesh(new RoundedBoxGeometry(0.18, 0.18, 0.18, 3, 0.03), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.6, roughness: 0.3 })); scene.add(packet);
const NCH = 40; const chBars = Array.from({ length: NCH }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.5, 0.035), glow(0x334155, 0.9)); scene.add(m); return m; });
// speaker driver (big cutaway)
const drvG = new THREE.Group(); scene.add(drvG);
const magnet = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 48), std(0x2b2f36, 0.4, 0.6)); magnet.rotation.x = Math.PI / 2; magnet.position.z = -0.25; drvG.add(magnet);
const pole = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 32), std(0x9aa3ad, 0.3, 0.9)); pole.rotation.x = Math.PI / 2; pole.position.z = -0.12; drvG.add(pole);
const coilG = new THREE.Group(); drvG.add(coilG);
const coil = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.16, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xc2702a, roughness: 0.35, metalness: 0.8, side: THREE.DoubleSide, emissive: 0x000000 })); coil.rotation.x = Math.PI / 2; coil.position.z = 0.0; coilG.add(coil);
for (let k = 0; k < 7; k++) { const w = mesh(new THREE.TorusGeometry(0.212, 0.008, 6, 40), std(0xd9822b, 0.3, 0.9)); w.position.z = -0.06 + k * 0.02; coilG.add(w); }
const dia = mesh(new THREE.SphereGeometry(0.7, 48, 16, 0, Math.PI * 2, 0, 0.55), new THREE.MeshPhysicalMaterial({ color: 0xe5e7eb, roughness: 0.3, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); dia.rotation.x = Math.PI / 2; dia.position.z = -0.5; coilG.add(dia);
const surround = mesh(new THREE.TorusGeometry(0.62, 0.035, 10, 60), std(0x1f2937, 0.8)); surround.position.z = -0.0; drvG.add(surround);
const airRings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.012, 8, 64), glow(0x7dd3fc, 0)); scene.add(m); return m; });
const currents = Array.from({ length: 20 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), glow(0xffe14d, 0)); scene.add(m); return m; });
const noteTex = ctex(128, 128, g => { g.font = "100px 'Noto Color Emoji'"; g.fillText('🎵', 10, 105); });
const notes = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: noteTex, transparent: true, toneMapped: false, depthWrite: false })); scene.add(m); return m; });
// exploded internals (big, laid out clearly for the "inside" scene)
const expl = new THREE.Group(); scene.add(expl);
const XP = { ant: mesh(new THREE.BoxGeometry(0.07, 0.62, 0.03), std(0xd4a017, 0.3, 0.9)), chip: mesh(new RoundedBoxGeometry(0.42, 0.32, 0.07, 2, 0.02), std(0x15171c, 0.4, 0.3)),
  dac: mesh(new RoundedBoxGeometry(0.32, 0.25, 0.07, 2, 0.02), std(0x1d4ed8, 0.4, 0.3)), drv: mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 40), std(0x9ca3af, 0.35, 0.7)), bat: mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.46, 24), std(0x6b7280, 0.4, 0.6)) };
XP.drv.rotation.x = Math.PI / 2;
for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const pin = mesh(new THREE.BoxGeometry(0.02, 0.05, 0.02), std(0xd4a017, 0.3, 0.9)); pin.position.set(-0.17 + k * 0.05, s * 0.18, 0); XP.chip.add(pin); }
const chipLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.12), new THREE.MeshBasicMaterial({ map: ctex(256, 100, g => { g.fillStyle = '#e5e7eb'; g.font = `800 54px ${FONT}`; g.textAlign = 'center'; g.fillText('BT 5.3', 128, 68); }), toneMapped: false, transparent: true })); chipLabel.position.z = 0.036; XP.chip.add(chipLabel);
const dacLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), new THREE.MeshBasicMaterial({ map: ctex(256, 110, g => { g.fillStyle = '#e0f2fe'; g.font = `800 64px ${FONT}`; g.textAlign = 'center'; g.fillText('DAC', 128, 76); }), toneMapped: false, transparent: true })); dacLabel.position.z = 0.036; XP.dac.add(dacLabel);
const XPOS = { ant: V3(-0.5, 2.6, 0), chip: V3(0.38, 2.3, 0), dac: V3(-0.38, 1.85, 0), drv: V3(0.38, 1.45, 0), bat: V3(-0.55, 1.35, 0) };
Object.entries(XP).forEach(([k, m]) => { m.position.copy(XPOS[k]); expl.add(m); });
const ghost = makeBud(1); ghost.userData.shell.opacity = 0.07; ghost.userData.shell.depthWrite = false; ghost.userData.tip.visible = false;

// links between devices
const linkDots = Array.from({ length: 30 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), glow(i < 15 ? 0x60a5fa : 0xf472b6, 0)); scene.add(m); return m; });
// ANC wave tubes
const waveMats = [glow(0xff5a6e, 1), glow(0x60a5fa, 1), glow(0x34d399, 1)];
const waves = waveMats.map(m => { const x = new THREE.Mesh(new THREE.BufferGeometry(), m); scene.add(x); return x; });
function setWave(m, y0, amp, phase, x0, x1, z = 0) { if (amp === null) { m.visible = false; return; } m.visible = true; const pts = []; for (let k = 0; k <= 80; k++) { const u = k / 80; pts.push(V3(lerp(x0, x1, u), y0 + amp * Math.sin(u * 14 + phase), z)); }
  m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.018, 6); }
// head for in-ear scene
const head = new THREE.Group(); scene.add(head);
{ const skin = std(0xc58a5c, 0.6); const sk = mesh(new THREE.SphereGeometry(0.9, 40, 30), skin); sk.scale.set(0.92, 1.1, 1); head.add(sk);
  const hair = mesh(new THREE.SphereGeometry(0.93, 40, 30, 0, Math.PI * 2, 0, Math.PI * 0.5), std(0x16110e, 0.7)); hair.scale.set(0.95, 1.05, 1.03); hair.position.y = 0.06; head.add(hair);
  const ear = mesh(new THREE.TorusGeometry(0.17, 0.065, 12, 30), skin); ear.scale.set(0.8, 1.2, 1); ear.position.set(0.86, 0.0, -0.05); ear.rotation.y = Math.PI / 2; head.add(ear);
  const canal = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), std(0x6b3f22, 0.8)); canal.position.set(0.87, 0.0, -0.05); canal.rotation.y = Math.PI / 2; head.add(canal); }
const beam = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 24, 1, true), glow(0x22d3ee, 0)); beam.material.side = THREE.DoubleSide; scene.add(beam);

// ------------------------------------------------------------ data-path objects (sample / compress / packets / radio / decode / dac)
function numPlane(txt, col = '#e0f2fe') { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.16), new THREE.MeshBasicMaterial({ map: ctex(256, 120, g => { g.fillStyle = 'rgba(14,23,42,.85)'; g.beginPath(); g.roundRect(0, 0, 256, 120, 24); g.fill(); g.fillStyle = col; g.font = `800 70px ${FONT}`; g.textAlign = 'center'; g.fillText(txt, 128, 84); }), toneMapped: false, transparent: true, depthWrite: false })); scene.add(m); return m; }
const NST = 33; const sticks = Array.from({ length: NST }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, 0.03), glow(0x22d3ee, 1)); scene.add(m); return m; });
const nums = ['12', '87', '-40', '63', '-95', '24', '71', '-58', '36', '-12', '90'].map(v => numPlane(v));
const cubes = []; { const R = rng(5); for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) for (let z = 0; z < 3; z++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.4, roughness: 0.35, transparent: true }));
  m.userData = { home: V3((x - 2.5) * 0.12, (y - 2.5) * 0.12, (z - 1) * 0.12), drop: R() < 0.42, dx: R() - 0.5 }; scene.add(m); cubes.push(m); } }
const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 20, 1, true), glow(0x60a5fa, 0.4)); pipe.rotation.z = Math.PI / 2; pipe.material.side = THREE.DoubleSide; scene.add(pipe);
function makePacket(dest, n) { const g = new THREE.Group(); const body = mesh(new RoundedBoxGeometry(0.3, 0.3, 0.3, 3, 0.03), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.4, roughness: 0.35 })); g.add(body);
  const head = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.09), new THREE.MeshBasicMaterial({ map: ctex(256, 80, gg => { gg.fillStyle = '#f59e0b'; gg.fillRect(0, 0, 256, 80); gg.fillStyle = '#111'; gg.font = `800 50px ${FONT}`; gg.textAlign = 'center'; gg.fillText(n ? `#${n} → ${dest}` : `→ ${dest}`, 128, 58); }), toneMapped: false })); head.position.set(0, 0.1, 0.152); g.add(head);
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.07), new THREE.MeshBasicMaterial({ map: ctex(256, 64, gg => { gg.fillStyle = '#16a34a'; gg.fillRect(0, 0, 256, 64); gg.fillStyle = '#fff'; gg.font = `800 40px ${FONT}`; gg.textAlign = 'center'; gg.fillText('✓ CHECK', 128, 46); }), toneMapped: false })); foot.position.set(0, -0.105, 0.152); g.add(foot);
  const ok = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20), new THREE.MeshBasicMaterial({ map: ctex(64, 64, gg => { gg.fillStyle = '#22c55e'; gg.beginPath(); gg.arc(32, 32, 30, 0, 7); gg.fill(); gg.strokeStyle = '#fff'; gg.lineWidth = 7; gg.beginPath(); gg.moveTo(18, 33); gg.lineTo(28, 43); gg.lineTo(46, 22); gg.stroke(); }), toneMapped: false, transparent: true })); ok.position.set(0.15, 0.17, 0.16); ok.visible = false; g.add(ok);
  g.userData.ok = ok; scene.add(g); return g; }
const pkts = Array.from({ length: 6 }, (_, i) => makePacket(i % 2 ? 'R' : 'L', 0));
const dpk = [1, 2, 3].map(n => makePacket('L', n));
const dnums = ['12', '87', '-40', '63', '-95', '24'].map(v => numPlane(v, '#bbf7d0'));
const NSTEP = 34; const steps = Array.from({ length: NSTEP }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(2.0 / NSTEP * 0.95, 1, 0.08), new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x7c4a03, emissiveIntensity: 0.5, transparent: true })); scene.add(m); return m; });
const ampTri = (() => { const sh = new THREE.Shape(); sh.moveTo(-0.2, -0.25); sh.lineTo(-0.2, 0.25); sh.lineTo(0.25, 0); sh.closePath(); const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), std(0xef4444, 0.35, 0.3)); scene.add(m); return m; })();

// ------------------------------------------------------------ overlays (same system as previous reels)
const $ = s => document.querySelector(s), labelsEl = $('#labels'), hud = $('#hud');
const LBL = {}; function lab(id, html, cls = '') { const e = document.createElement('div'); e.className = 'lab ' + cls; e.innerHTML = html; labelsEl.appendChild(e); LBL[id] = { e, w: 0 }; }
const tmpV = new THREE.Vector3();
function showLab(id, pos, a, b, t) { const L = LBL[id], vis = P(t, a, 0.18) * (1 - P(t, b, 0.18)); if (vis <= 0.001) return;
  tmpV.copy(pos).project(camera); const x = (tmpV.x * 0.5 + 0.5) * 1080, y = (-tmpV.y * 0.5 + 0.5) * 1920; if (!L.w) L.w = L.e.offsetWidth;
  L.e.style.visibility = tmpV.z < 1 ? 'visible' : 'hidden'; L.e.style.opacity = vis; const s = lerp(0.6, 1, E.back(P(t, a, 0.35)));
  L.e.style.transform = `translate(${clamp(x - L.w / 2, 20, 1060 - L.w).toFixed(1)}px, ${clamp(y - L.e.offsetHeight, 260, 1250).toFixed(1)}px) scale(${s.toFixed(3)})`; }
const QDEF = [['intro', '?', 'Wireless Earbuds ఎలా పనిచేస్తాయి?'], ['sample', '1', 'పాట = Numbers'], ['compress', '2', 'Codec: Compress'], ['packets', '3', 'Packets గా విభజన'], ['radio', '4', 'Radio Waves లో ప్రయాణం'], ['decode', '5', 'Bud లో Decode'], ['dac', '6', 'DAC: Numbers → Voltage'], ['speaker', '7', 'Sound ఎలా పుడుతుంది?'], ['two', '8', 'రెండు Buds కి ఎలా?'], ['anc', '9', 'Noise Cancellation'], ['case', '10', 'Case & Sensor']];
const chips = QDEF.map(([name, n, txt], i) => { const w = document.createElement('div'); w.className = 'chipw'; w.innerHTML = `<div class="chip"><span class="n">${n}</span><span class="t">${txt}</span></div>`; hud.appendChild(w);
  const nx = QDEF[i + 1] ? S[QDEF[i + 1][0]] : END + 1; return { e: w.firstChild, wrap: w, a: name === 'intro' ? Wi(11) - 0.1 : S[name] - 0.05, b: nx - 0.2 }; });
function renderChips(t) { chips.forEach(c => { const i = E.back(P(t, c.a, 0.45)), vis = P(t, c.a, 0.15) * (1 - P(t, c.b, 0.2)); c.wrap.style.visibility = vis > 0.001 ? 'visible' : 'hidden'; c.e.style.opacity = vis;
  c.e.style.transform = `translateY(${((1 - i) * -40).toFixed(1)}px) rotate(${(-1.5 + (1 - i) * 6).toFixed(2)}deg) scale(${lerp(0.75, 1, i).toFixed(3)})`; }); }
QDEF.slice(1).forEach(([n]) => sfx(S[n] - 0.08, 'whoosh', 0.5));
const caps = $('#caps');
const EMPH = { 22: '#7DD3FC', 29: '#FFE14D', 46: '#C4B5FD', 51: '#FF5A6E', 57: '#7CF29A', 67: '#7DD3FC', 78: '#FDBA74', 81: '#7CF29A', 82: '#7CF29A', 86: '#60A5FA', 97: '#FFE14D', 98: '#FFE14D', 103: '#FFE14D', 109: '#FDBA74', 121: '#7DD3FC', 129: '#7CF29A', 136: '#FDBA74', 139: '#7CF29A', 143: '#FF5A6E', 151: '#FF5A6E', 155: '#FDBA74', 163: '#C4B5FD', 169: '#7DD3FC', 178: '#FFE14D', 189: '#F472B6', 194: '#60A5FA', 198: '#7CF29A', 199: '#7CF29A', 203: '#FFE14D', 208: '#60A5FA', 215: '#7CF29A', 220: '#FF5A6E', 229: '#7DD3FC', 232: '#7CF29A' };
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

lab('num', '🔢 పాట = Numbers', 'c'); lab('rate', '44,100 కొలతలు / సెకను', 'y'); lab('save', '💾 ప్రతి కొలత = ఒక Number', ''); lab('tooBig', '📶 Bluetooth: అంత Data పంపలేం', 'r'); lab('codec', '🗜️ Codec', 'c');
lab('drop', '👂✗ వినిపించని Sounds తీసేస్తుంది', 'r'); lab('small', '≈ 4-5 రెట్లు చిన్నగా ✓', 'g'); lab('pk', '📦 Packets', 'c'); lab('addr', '📍 Address: ఏ Bud కి?', 'y'); lab('crc', '✅ Check Code: తప్పులు పట్టుకుంటుంది', 'g');
lab('ghz', '📶 2.4 GHz Radio Waves', 'c'); lab('hop2', '⚡ 1600 Channel మార్పులు / సెకను', 'y'); lab('ant2', '📡 Antenna', 'y'); lab('chk', '✅ Packets Check', 'g'); lab('order', '🔢 సరైన వరుస: 1-2-3', 'c'); lab('back', '🔢 మళ్ళీ Numbers', 'g');
lab('dac2', '🔁 DAC', 'c'); lab('stair', '📶 మెట్లు మెట్లుగా Voltage', 'y'); lab('smooth', '〰️ Smooth Wave', 'g'); lab('amp', '📢 Amplifier: Signal పెద్దది', 'r'); lab('fast', '⚡ సెకనులో చిన్న భాగంలోనే!', 'y');
const bitP = (() => { const e = document.createElement('div'); e.className = 'panel'; e.style.left = '90px'; e.style.top = '300px';
  e.innerHTML = `<div style="font-weight:800;font-size:40px;margin-bottom:6px">Wave లో మార్పు = 0 / 1</div><svg width="860" height="260" viewBox="0 0 860 260"><path id="bitPath" d="${(() => { let d = 'M20,130'; const segs = [0, 1, 1, 0, 1, 0, 0, 1]; let x = 20; segs.forEach(b => { for (let k = 1; k <= 20; k++) { const xx = x + k * 5, ph = b ? Math.PI : 0; d += ` L${xx},${(130 - 70 * Math.sin(k / 20 * Math.PI * 2 + ph)).toFixed(1)}`; } x += 100; }); return d; })()}" stroke="#60a5fa" stroke-width="7" fill="none" pathLength="1" stroke-dasharray="1 1"/>${[0, 1, 1, 0, 1, 0, 0, 1].map((b, k) => `<text class="bl" x="${70 + k * 100}" y="245" text-anchor="middle" font-family="Poppins" font-weight="800" font-size="46" fill="${b ? '#FFE14D' : '#7DD3FC'}" style="opacity:0">${b}</text>`).join('')}</svg>`;
  document.querySelector('#hud').appendChild(e); return e; })();
const bitPath = bitP.querySelector('#bitPath'), bitLbls = [...bitP.querySelectorAll('.bl')];
function showFixed(e, t, a, b, dy = 30) { const vis = P(t, a, 0.2) * (1 - P(t, b, 0.2)); e.style.visibility = vis > 0.001 ? 'visible' : 'hidden'; e.style.opacity = vis;
  e.style.transform = `translateY(${((1 - E.out(P(t, a, 0.35))) * dy).toFixed(1)}px) scale(${lerp(0.85, 1, E.back(P(t, a, 0.35))).toFixed(3)})`; }
lab('nowire', 'Wire లేదు! 🤔', 'y'); lab('digital', '0101 Digital Data', 'c'); lab('comp', '🗜️ Compress', ''); lab('bt', '📶 Bluetooth Radio Waves', 'c'); lab('hop', '⚡ 1600 Channel మార్పులు / సెకను', 'y'); lab('less', 'Disturbance ↓ ✓', 'g');
lab('ant', '📡 Antenna', 'y'); lab('chip', 'Bluetooth Chip • Decode', 'c'); lab('dac', 'DAC: Digital → Electric', 'g'); lab('bat', '🔋 Battery', ''); lab('drv', '🔊 Speaker', '');
lab('cur', '⚡ కరెంట్', 'y'); lab('mag', '🧲 Magnet', 'r'); lab('coil', 'Coil', 'y'); lab('dia', 'Diaphragm', 'c'); lab('air', '🌊 గాలిలో Sound Waves', 'c');
lab('relay', 'పాతవి: Bud → Bud', ''); lab('direct', 'కొత్తవి: Phone → రెండిటికీ ✓', 'g');
lab('noise', '🔴 బయటి శబ్దం', 'r'); lab('mic', '🎙️ Mic', 'y'); lab('anti', '🔵 వ్యతిరేక Wave', 'c'); lab('silent', '🟢 = నిశ్శబ్దం 🔇', 'g');
lab('mags', '🧲 Magnets', 'r'); lab('charge', '🔋 Charging', 'g'); lab('sensor', '👂 In-Ear Sensor', 'c'); lab('play', '▶️ Play!', 'g');

// ------------------------------------------------------------ shots
function camLook(pos, look, fov = 42) { camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look); camera.updateMatrixWorld(true); }
const hh = (t, k = 1) => V3((Math.sin(t * 0.9) * 0.008 + Math.sin(t * 2.3 + 1) * 0.004) * k, (Math.sin(t * 0.7 + 2) * 0.007 + Math.sin(t * 1.9) * 0.003) * k, 0);
function reset() {
  [budL, budR, caseG, phone, packet, drvG, head, beam, expl, ghost, pipe, ampTri].forEach(o => (o.visible = false)); sticks.forEach(o => (o.visible = false)); nums.forEach(o => (o.visible = false)); cubes.forEach(o => (o.visible = false)); pkts.forEach(o => (o.visible = false)); dpk.forEach(o => (o.visible = false)); dnums.forEach(o => (o.visible = false)); steps.forEach(o => (o.visible = false)); phone.scale.setScalar(1); currents.forEach(c => c.scale.setScalar(1));
  [budL, budR].forEach(b => { b.scale.setScalar(1); b.rotation.set(0, 0, 0); b.userData.shell.opacity = 1; b.userData.shell.depthWrite = true; b.userData.inn.visible = false; b.userData.tip.visible = true; Object.values(b.userData.parts).forEach(p => { p.position.copy(p.userData.home || p.position); p.scale.setScalar(1); }); b.userData.micDot.material.color.set(0x30343c); });
  rings.forEach(r => (r.material.opacity = 0)); bits.forEach(b => (b.visible = false)); chBars.forEach(c => (c.visible = false)); airRings.forEach(r => (r.material.opacity = 0)); currents.forEach(c => (c.material.opacity = 0));
  notes.forEach(n => (n.visible = false)); linkDots.forEach(d => (d.material.opacity = 0)); waves.forEach(w => (w.visible = false)); sparks.forEach(s => (s.material.opacity = 0)); magnets.forEach(m => (m.material.opacity = 0));
  lidPivot.rotation.x = 0; caseG.position.set(0, 0, 0); caseG.rotation.set(0, 0, 0); coil.material.emissive.set(0x000000); pins.forEach(p => p.material.color.set(0xd4a017));
  scene.background = new THREE.Color(0x0b1020); scene.fog = new THREE.Fog(0x0b1020, 6, 16); key.position.set(2, 5, 4); key.target.position.set(0, 0.6, 0);
}
[budL, budR].forEach(b => Object.values(b.userData.parts).forEach(p => (p.userData.home = p.position.clone())));
function floatNotes(t, origin, k) { notes.forEach((n, i) => { const u = ((t * 0.4 + i / notes.length) % 1); n.visible = k > 0; n.position.copy(origin).add(V3(Math.sin(i * 2.3) * 0.5 * u, u * 1.2, Math.cos(i * 1.7) * 0.3 * u)); n.material.opacity = k * Math.sin(u * Math.PI); n.lookAt(camera.position); }); }
function travelRings(t, from, to, k, col = 0x60a5fa) { const d = to.clone().sub(from); rings.forEach((r, i) => { const u = ((t * 0.9 + i / rings.length) % 1); r.position.copy(from).addScaledVector(d, u); r.lookAt(to); r.scale.setScalar(0.6 + u * 1.2); r.material.color.set(col); r.material.opacity = k * (1 - Math.abs(u - 0.5) * 1.4); }); }
function dotsAlong(t, list, from, to, k, speed = 1) { const d = to.clone().sub(from); list.forEach((m, i) => { const u = ((t * speed + i / list.length) % 1); m.position.copy(from).addScaledVector(d, u); m.position.y += Math.sin(u * Math.PI) * 0.25; m.material.opacity = k; }); }
const SH = {};
SH.intro = (t, a, b) => { caseG.visible = true; caseG.position.set(0, 0, 0); const open = E.io(P(t, 0.3, 1.0)); lidPivot.rotation.x = -1.7 * open;
  const rise = E.back(P(t, 1.1, 1.0)); [budL, budR].forEach((bd, i) => { bd.visible = true; const s = i ? 1 : -1; bd.position.set(s * 0.32, 0.72 + rise * (0.75 + 0.06 * Math.sin(t * 2 + i)), 0.02 + rise * 0.25); bd.rotation.set(-0.2 + 0.1 * Math.sin(t * 1.3 + i), s * (0.6 + t * 0.4 * rise), s * 0.1); });
  floatNotes(t, V3(0, 1.4, 0), P(t, 2.0, 0.6));
  const z = E.io(P(t, Wi(11) - 0.2, b - Wi(11))); camLook(V3(lerp(0.9, 0.5, P(t, 0, 4)), lerp(1.6, 1.75, z), lerp(3.4, 1.9, z)).add(hh(t)), V3(lerp(0, 0.32, z), lerp(1.0, 1.45, z), 0.2), 42);
  if (z > 0.3) { budR.userData.shell.opacity = 1 - 0.55 * P(t, Wi(15), 0.6); budR.userData.shell.depthWrite = false; budR.userData.inn.visible = t > Wi(15); }
  showLab('nowire', V3(0, 2.25, 0), Wi(1), Wi(11), t); };
SH.sample = (t, a, b) => { const sw = P(t, a, 0.6); setWave(waves[0], 1.75, 0.45 * sw, 0, -1.1, 1.1, 0); waves[0].material.color.set(0x60a5fa);
  sticks.forEach((st, i) => { const x = -1.05 + i * (2.1 / (NST - 1)), v = Math.sin(((x + 1.1) / 2.2) * 14); const k = E.back(P(t, Wi(28) - 0.2 + i * 0.05, 0.35)); st.visible = k > 0; st.scale.y = Math.max(0.001, Math.abs(v) * 0.45 * k); st.position.set(x, 1.75 + v * 0.45 * k / 2, 0.02); st.material.color.set(v >= 0 ? 0x22d3ee : 0xf472b6); });
  nums.forEach((n, i) => { const si = 2 + i * 3; if (si >= NST) { n.visible = false; return; } const x = -1.05 + si * (2.1 / (NST - 1)), v = Math.sin(((x + 1.1) / 2.2) * 14); const k = E.back(P(t, Wi(32) - 0.1 + i * 0.12, 0.35)); n.visible = k > 0; n.position.set(x, 1.75 + v * 0.45 + Math.sign(v || 1) * 0.2, 0.05); n.scale.setScalar(Math.max(0.001, k * 0.8)); });
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(0.15, 0, u), 1.85, lerp(4.4, 4.7, u)).add(hh(t)), V3(0, 1.75, 0), 42);
  showLab('num', V3(0, 2.55, 0), Wi(22), Wi(25), t); showLab('rate', V3(0, 2.55, 0), Wi(29), b, t); showLab('save', V3(0, 1.0, 0), Wi(32), b, t); };
SH.compress = (t, a, b) => { const drop = P(t, Wi(51) - 0.2, 1.0), comp = E.io(P(t, Wi(57) - 0.3, 0.8));
  cubes.forEach((c, i) => { c.visible = true; const g = c.userData, k = E.back(P(t, a + 0.02 + i * 0.004, 0.4)); let p = g.home.clone().add(V3(-0.35, 1.75, 0));
    if (g.drop) { p.add(V3((g.dx) * drop * 1.6, -drop * drop * 1.4, drop * 0.6)); c.material.color.set(drop > 0 ? 0xef4444 : 0x0ea5e9); c.material.opacity = 1 - drop; }
    else { p.lerp(V3(-0.35, 1.75, 0).add(g.home.clone().multiplyScalar(0.45)), comp); c.material.color.set(0x0ea5e9); c.material.opacity = 1; }
    c.position.copy(p); c.scale.setScalar(Math.max(0.001, k * (g.drop ? 1 : 1 - 0.3 * comp))); c.rotation.set(0, t * 0.3, 0); });
  pipe.visible = true; pipe.position.set(0.85, 1.75, 0); pipe.scale.set(1, 1, 1); pipe.material.opacity = 0.35 + 0.2 * pulse(t, Wi(41), 1.2);
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(0.6, 0.4, u), lerp(2.3, 2.2, u), lerp(4.6, 4.9, u)).add(hh(t)), V3(0.15, 1.7, 0), 42);
  showLab('tooBig', V3(0.85, 2.35, 0), Wi(41), Wi(46), t); showLab('codec', V3(-0.35, 2.6, 0), Wi(46), b, t); showLab('drop', V3(-0.35, 0.95, 0.3), Wi(51), Wi(57), t); showLab('small', V3(-0.35, 0.95, 0.3), Wi(57), b, t); };
SH.packets = (t, a, b) => { const split = E.io(P(t, Wi(65) - 0.2, 1.0));
  pkts.forEach((pk, i) => { pk.visible = true; const tgt = V3(-1.0 + i * 0.4, 1.75 + Math.sin(t * 2 + i) * 0.03, 0); pk.position.copy(V3(0, 1.75, 0).lerp(tgt, split)); pk.scale.setScalar(lerp(0.55, 1, split)); pk.rotation.set(0.15, -0.35, 0);
    const foc = i === 2 && t > Wi(73) - 0.2; pk.scale.multiplyScalar(foc ? 1 + 0.35 * P(t, Wi(73) - 0.2, 0.4) : 1); });
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(0.2, 0.3, u), lerp(2.0, 1.95, u), lerp(4.6, 4.3, u)).add(hh(t)), V3(0, 1.75, 0), 42);
  const fp = pkts[2].position; showLab('pk', V3(0, 2.45, 0), Wi(67), Wi(73), t); showLab('addr', fp.clone().add(V3(0, 0.4, 0)), Wi(73), b, t); showLab('crc', fp.clone().add(V3(0, -0.3, 0)), Wi(79), b, t); };
SH.radio = (t, a, b) => { phone.visible = true; phone.position.set(-0.85, 1.65, 0); phone.rotation.set(0, 0.35, 0); phone.scale.setScalar(0.8); budR.visible = true; budR.position.set(0.85, 1.75, 0.1); budR.rotation.set(0, -1.0 + Math.sin(t) * 0.1, 0);
  const wk = P(t, Wi(86) - 0.3, 0.5); setWave(waves[1], 1.75, wk > 0 ? 0.07 * wk : null, -t * 10, -0.6, 0.65, 0); waves[1].material.color.set(0x60a5fa);
  pkts.forEach((pk, i) => { if (i > 3 || wk <= 0) return; pk.visible = true; const u = ((t * 0.45 + i / 4) % 1); pk.position.set(lerp(-0.6, 0.65, u), 1.75 + 0.07 * Math.sin(u * 14 - t * 10) + 0.12, 0); pk.scale.setScalar(0.35); pk.rotation.set(0, -0.3, 0); });
  showFixed(bitP, t, Wi(91) - 0.2, Wi(99) - 0.1); const bk = P(t, Wi(93), 1.4); bitPath.setAttribute('stroke-dashoffset', (1 - bk).toFixed(3)); bitLbls.forEach((l, k) => (l.style.opacity = bk > (k + 0.5) / bitLbls.length ? 1 : 0));
  if (t > Wi(99) - 0.2) { const k = Math.floor(t * 30); chBars.forEach((c, i) => { c.visible = true; c.position.set(-1.0 + i * 0.05, 0.25, 0.3); const on = i === (k * 17 + 5) % NCH || i === (k * 29 + 11) % NCH; c.scale.y = on ? 1.6 : 0.4 + 0.15 * Math.sin(i * 1.7 + t * 2); c.material.color.set(on ? 0x22d3ee : 0x334155); c.position.y = 0.72 + 0.25 * c.scale.y; }); }
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(0.1, 0, u), lerp(1.8, 1.7, u), lerp(5.4, 5.8, u)).add(hh(t)), V3(0, 1.6, 0), 42);
  showLab('ghz', V3(0, 2.4, 0), Wi(86), Wi(91) - 0.2, t); showLab('hop2', V3(0, 1.2, 0.3), Wi(103), b, t); phone.scale.setScalar(1); };
SH.decode = (t, a, b) => { expl.visible = true; ghost.visible = true; ghost.position.set(0, 2.0, -1.0); ghost.scale.setScalar(4.2); ghost.rotation.set(0, -0.4 + Math.sin(t * 0.4) * 0.1, 0); ghost.userData.shell.opacity = 0.07; ghost.userData.tip.visible = false;
  Object.entries(XP).forEach(([k, m]) => { m.position.copy(XPOS[k]); m.scale.setScalar(1); }); XP.drv.rotation.set(Math.PI / 2 + 0.3, 0, t * 0.3); XP.bat.rotation.z = 0.2; XP.chip.rotation.y = -0.25; XP.dac.rotation.y = 0.25;
  travelRings(t, V3(-1.4, 2.9, 0.3), XP.ant.position, P(t, a, 0.4) * (1 - P(t, Wi(114), 0.4)));
  const arrive = E.io(P(t, Wi(114) - 0.3, 0.8)), reorder = E.io(P(t, Wi(120) - 0.1, 0.9)), order = [2, 0, 1];
  dpk.forEach((pk, i) => { pk.visible = t > Wi(114) - 0.3; const slotShuffled = order[i], slot = lerp(slotShuffled, i, reorder); const tgt = XP.chip.position.clone().add(V3(-0.42 + slot * 0.42, 0.42, 0.25));
    pk.position.copy(XP.ant.position.clone().lerp(tgt, arrive)); pk.scale.setScalar(Math.max(0.001, arrive * 0.9)); pk.rotation.set(0, 0, 0); pk.userData.ok.visible = t > Wi(118) + i * 0.15; });
  dnums.forEach((n, i) => { const k = E.back(P(t, Wi(123) - 0.1 + i * 0.1, 0.4)); n.visible = k > 0; n.position.copy(XP.chip.position.clone().add(V3(-0.55 + i * 0.37, -0.32 - 0.05 * Math.sin(t * 3 + i), 0.3))); n.scale.setScalar(Math.max(0.001, k * 0.75)); });
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(0.4, 0.2, u), lerp(2.15, 2.1, u), lerp(5.2, 5.0, u)).add(hh(t)), V3(0, 2.05, 0), 42);
  showLab('ant2', XP.ant.position.clone().add(V3(0, 0.45, 0)), Wi(109), b, t); showLab('chk', XP.chip.position.clone().add(V3(0, 0.95, 0)), Wi(118), Wi(120), t); showLab('order', XP.chip.position.clone().add(V3(0, 0.95, 0)), Wi(120), Wi(123), t); showLab('back', XP.chip.position.clone().add(V3(0, 0.95, 0)), Wi(123), b, t); };
SH.dac = (t, a, b) => { const stair = P(t, Wi(133) - 0.2, 0.6), sm = P(t, Wi(139) - 0.1, 0.6), amp = E.io(P(t, Wi(143) - 0.1, 0.8)), A = 0.32 * (1 + 0.8 * amp);
  dnums.forEach((n, i) => { const k = 1 - P(t, Wi(133) - 0.2, 0.5); n.visible = k > 0.01; n.position.set(-0.8 + i * 0.32, 2.85, 0.1); n.scale.setScalar(0.7 * k); });
  steps.forEach((st, i) => { const x = -0.8 + i * (1.6 / (NSTEP - 1)), v = Math.round(Math.sin(((x + 0.8) / 1.6) * 10) * 4) / 4; const k = E.out(P(t, Wi(133) - 0.2 + i * 0.03, 0.3)); st.visible = k > 0.01; st.scale.y = Math.max(0.001, (v * A + A * 1.2) * k); st.position.set(x, 1.45 + st.scale.y / 2, 0); st.material.opacity = 0.85 * (1 - 0.6 * sm); });
  setWave(waves[2], 1.45 + A * 1.2, sm > 0 ? A * sm : null, 0, -0.82, 0.82, 0.05); waves[2].material.color.set(0x34d399); waves[2].scale.set(1, 1, 1);
  ampTri.visible = amp > 0; ampTri.position.set(0.0, 3.0, 0.1); ampTri.scale.setScalar(Math.max(0.001, E.back(P(t, Wi(143) - 0.1, 0.5))));
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(0.2, 0.3, u), 2.05, lerp(4.4, 4.7, u)).add(hh(t)), V3(0, 2.0, 0), 42);
  showLab('dac2', V3(0, 3.2, 0), a + 0.1, Wi(133), t); showLab('stair', V3(0, 3.2, 0), Wi(133), Wi(139), t); showLab('smooth', V3(0, 3.2, 0), Wi(139), Wi(143), t); showLab('amp', V3(0, 3.45, 0), Wi(143), b, t); };
SH.speaker = (t, a, b) => { drvG.visible = true; drvG.position.set(0, 1.25, 0); drvG.rotation.set(0, -0.75, 0);
  const mv = t > Wi(158) - 0.2 ? 0.07 * Math.sin(t * 22) * P(t, Wi(158) - 0.2, 0.3) : 0; coilG.position.z = mv; coil.material.emissive.setRGB(0.5 * P(t, Wi(150), 0.4), 0.25 * P(t, Wi(150), 0.4), 0);
  const cin = drvG.localToWorld(V3(0.21, 0, 0.0)), cfrom = drvG.localToWorld(V3(0.9, -0.6, -0.4)); currents.forEach((c, i) => { const u = ((t * 1.4 + i / currents.length) % 1); c.position.copy(cfrom).lerp(cin, u); c.material.opacity = P(t, Wi(150), 0.3) * 0.9; c.material.color.set(0xffe14d); });
  const air = P(t, Wi(168) - 0.2, 0.4); airRings.forEach((r, i) => { const u = ((t * 0.8 + i / airRings.length) % 1); r.position.copy(drvG.localToWorld(V3(0, 0, -0.55 - u * 1.8))); r.rotation.copy(drvG.rotation); r.scale.setScalar(0.8 + u * 1.6); r.material.opacity = air * (1 - u) * 0.8; });
  floatNotes(t, drvG.localToWorld(V3(0, 0.4, -1.4)), P(t, Wi(172), 0.4));
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(1.6, 1.9, u), lerp(1.7, 1.9, u), lerp(2.6, 3.0, u)).add(hh(t)), V3(-0.1, 1.1, -0.3), 42);
  showLab('cur', cfrom.clone().add(V3(0, 0.2, 0)), Wi(150), Wi(158), t); showLab('mag', drvG.localToWorld(V3(0, 0.55, 0.0)), Wi(151), b, t); showLab('coil', drvG.localToWorld(V3(0.35, -0.3, 0)), Wi(155), b, t);
  showLab('dia', drvG.localToWorld(V3(0, -0.85, -0.45)), Wi(163), b, t); showLab('air', drvG.localToWorld(V3(0, 0.95, -1.6)), Wi(168), Wi(175), t); showLab('fast', drvG.localToWorld(V3(0, 0.95, -1.6)), Wi(176), b, t); };
SH.two = (t, a, b) => { phone.visible = true; phone.position.set(0, 2.05, 0.2); phone.rotation.set(-0.2, 0, 0); phone.scale.setScalar(0.72);
  budL.visible = true; budR.visible = true; budL.position.set(-0.7, 2.95, 0); budR.position.set(0.7, 2.95, 0); budL.rotation.set(0, 0.8 + Math.sin(t) * 0.1, 0); budR.rotation.set(0, -0.8 - Math.sin(t) * 0.1, 0);
  const src = phone.position.clone().add(V3(0, 0.45, 0.05)), L = budL.position.clone(), R = budR.position.clone(), direct = t > Wi(193) - 0.2;
  const first = linkDots.slice(0, 15), second = linkDots.slice(15);
  if (!direct) { const k = P(t, Wi(187), 0.4); dotsAlong(t, first, src, L, k, 0.9); dotsAlong(t, second, L, R, k * P(t, Wi(189), 0.3), 0.9); }
  else { const k = P(t, Wi(193) - 0.2, 0.4); dotsAlong(t, first, src, L, k, 0.9); dotsAlong(t, second, src, R, k, 0.9); second.forEach(d => d.material.color.set(0x60a5fa)); }
  if (!direct) second.forEach(d => d.material.color.set(0xf472b6));
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(0.2, 0, u), lerp(2.35, 2.3, u), lerp(4.6, 5.0, u)).add(hh(t)), V3(0, 2.35, 0), 42);
  showLab('relay', V3(0, 3.45, 0), Wi(187), Wi(193) - 0.3, t); showLab('direct', V3(0, 3.45, 0), Wi(193), b, t); phone.scale.setScalar(1); };
SH.anc = (t, a, b) => { budR.visible = true; budR.position.set(0.65, 1.75, 0); budR.rotation.set(0, -1.2, 0); budR.scale.setScalar(1.2);
  const nz = P(t, Wi(201) - 0.2, 0.4), an = P(t, Wi(206) - 0.2, 0.5), sm = P(t, Wi(212) - 0.1, 0.5), ph = t * 6;
  setWave(waves[0], 2.3, nz > 0 ? 0.13 * nz : null, ph, -1.0, 0.45, 0); setWave(waves[1], 1.85, an > 0 ? -0.13 * an : null, ph, -1.0, 0.45, 0); setWave(waves[2], 1.4, sm > 0 ? 0.13 * (1 - sm) * (1 - an) + 0.004 : null, ph, -1.0, 0.45, 0);
  budR.userData.micDot.material.color.set(t > Wi(203) - 0.1 ? 0xffe14d : 0x30343c);
  const u = E.io(P(t, a, b - a)); camLook(V3(lerp(-0.1, 0.1, u), 1.9, lerp(3.9, 4.1, u)).add(hh(t)), V3(-0.15, 1.75, 0), 42);
  showLab('noise', V3(-0.55, 2.6, 0), Wi(201), b, t); showLab('mic', budR.position.clone().add(V3(0.1, -0.65, 0)), Wi(203), b, t); showLab('anti', V3(-0.55, 2.15, 0), Wi(206), b, t); showLab('silent', V3(-0.55, 1.6, 0), Wi(212), b, t); };
SH.case = (t, a, b) => { const toEar = t > Wi(227) - 0.4;
  if (!toEar) { caseG.visible = true; lidPivot.rotation.x = -1.7; const pull = E.out(P(t, Wi(220) - 0.2, 0.8));
    [budL, budR].forEach((bd, i) => { bd.visible = true; const s = i ? 1 : -1; bd.position.set(s * 0.32, lerp(1.35, 0.9, pull), lerp(0.25, 0.02, pull)); bd.rotation.set(-0.15 * (1 - pull), s * 0.4 * (1 - pull), 0); });
    magnets.forEach(m => (m.material.opacity = 0.8 * P(t, Wi(220) - 0.2, 0.3) * (0.6 + 0.4 * Math.sin(t * 10))));
    const ch = P(t, Wi(225) - 0.1, 0.4); pins.forEach(p => p.material.color.setHSL(0.14, 1, 0.5 + 0.2 * ch * Math.sin(t * 9))); led.material.color.set(ch > 0 ? 0xf59e0b : 0x22c55e);
    sparks.forEach((s, i) => { const u = ((t * 1.3 + i / sparks.length) % 1), x = (i % 2 ? 1 : -1) * 0.32; s.position.set(x + Math.sin(i * 2.1) * 0.08, 0.5 + u * 0.4, Math.cos(i * 1.3) * 0.08); s.material.opacity = ch * (1 - u); });
    const u = E.io(P(t, a, Wi(227) - a)); camLook(V3(lerp(0.7, 0.4, u), lerp(2.0, 1.8, u), lerp(3.6, 3.2, u)).add(hh(t)), V3(0, 0.75, 0), 42);
    showLab('mags', V3(0, 1.3, 0.1), Wi(220), Wi(225), t); showLab('charge', V3(0, 1.3, 0.1), Wi(225), Wi(227) - 0.4, t); }
  else { head.visible = true; head.position.set(-0.2, 1.3, -0.2); head.rotation.set(0, 0.1, 0); const ins = E.io(P(t, Wi(227) - 0.4, 0.9)); budR.visible = true;
    const ear = head.localToWorld(V3(0.87, 0.0, -0.05)); budR.position.copy(ear.clone().add(V3(0.55 * (1 - ins) + 0.08, -0.05 + 0.25 * (1 - ins), 0.25 * (1 - ins)))); budR.rotation.set(0, Math.PI / 2 + 0.2, 0);
    beam.visible = t > Wi(229) - 0.2; beam.position.copy(budR.position).add(V3(-0.08, 0, 0)); beam.rotation.z = Math.PI / 2; beam.material.opacity = 0.5 * (0.6 + 0.4 * Math.sin(t * 8));
    floatNotes(t, budR.position.clone().add(V3(0.3, 0.2, 0)), P(t, Wi(232), 0.3));
    camLook(V3(1.8, 1.55, 1.6).add(hh(t)), V3(0.45, 1.3, -0.1), 42);
    showLab('sensor', budR.position.clone().add(V3(0.1, 0.55, 0)), Wi(229), END + 1, t); showLab('play', budR.position.clone().add(V3(0.45, -0.35, 0)), Wi(232), END + 1, t); }
};
const ORDER = ['intro', 'sample', 'compress', 'packets', 'radio', 'decode', 'dac', 'speaker', 'two', 'anc', 'case'];
sfx(0.3, 'lidOpen', 0.8); sfx(1.1, 'shimmer', 0.6); sfx(Wi(15), 'whooshS', 0.4);
sfx(Wi(28) - 0.2, 'hop', 0.4); sfx(Wi(32), 'popLow', 0.4); sfx(S.compress, 'data', 0.5); sfx(Wi(41), 'buzz', 0.4); sfx(Wi(51) - 0.2, 'poof', 0.5); sfx(Wi(57) - 0.3, 'compressS', 0.6);
sfx(Wi(65) - 0.2, 'whooshS', 0.5); sfx(Wi(73), 'popLow', 0.5); sfx(Wi(79), 'check', 0.5); sfx(Wi(86) - 0.3, 'radio', 0.6); sfx(Wi(93), 'tick', 0.4); sfx(Wi(99) - 0.2, 'hop', 0.6);
sfx(S.decode, 'radio', 0.4); sfx(Wi(114) - 0.3, 'whooshS', 0.4); sfx(Wi(118), 'check', 0.5); sfx(Wi(120), 'click', 0.5); sfx(Wi(123), 'sparkle', 0.5);
sfx(Wi(133) - 0.2, 'tick', 0.4); sfx(Wi(139), 'shimmer', 0.5); sfx(Wi(143), 'zapS', 0.5);
sfx(Wi(150), 'zapS', 0.5); sfx(Wi(158) - 0.2, 'hum', 0.6); sfx(Wi(168) - 0.2, 'music', 0.8);
sfx(Wi(187), 'whooshS', 0.4); sfx(Wi(193) - 0.2, 'whooshS', 0.4); sfx(Wi(195), 'check', 0.5);
sfx(Wi(201) - 0.2, 'noiseS', 0.7); sfx(Wi(206) - 0.2, 'antiS', 0.5); sfx(Wi(212), 'silenceDrop', 0.6);
sfx(Wi(220) - 0.2, 'magnetClick', 0.9); sfx(Wi(225), 'chargeUp', 0.6); sfx(Wi(228), 'tapSoft', 0.7); sfx(Wi(229), 'ding', 0.5); sfx(Wi(232), 'music', 0.7);
window.SFX = SFX;

window.render = function (t) {
  reset(); renderer.toneMappingExposure = 1.0;   // reset every frame (the transition flash multiplies it)
  let k = 0; for (let i = 0; i < ORDER.length; i++) if (t >= (i === 0 ? 0 : S[ORDER[i]] - 0.02)) k = i;
  const name = ORDER[k], a = k === 0 ? 0 : S[name], b = k + 1 < ORDER.length ? S[ORDER[k + 1]] : END;
  Object.values(LBL).forEach(L => (L.e.style.visibility = 'hidden')); bitP.style.visibility = 'hidden';
  SH[name](t, a, b);
  const dip = Math.max(...ORDER.slice(1).map(n => pulse(t, S[n] - 0.09, 0.18)), pulse(t, Wi(227) - 0.49, 0.18));
  renderer.toneMappingExposure *= 1 + dip * 1.3;
  renderer.render(scene, camera); renderChips(t); renderCaps(t);
  const f = Math.round(t * 30); gctx.putImageData(GRAIN[f % 6], 0, 0); grainCv.style.transform = `translate(${((f * 37) % 9) - 4}px, ${((f * 53) % 9) - 4}px)`;
};
window.setup = async function () {
  await Promise.all(['800 40px "Baloo Tammudu 2"', '700 40px "Baloo Tammudu 2"', '700 40px "Poppins"', '800 40px "Poppins"', '600 40px "Poppins"', '40px "Noto Color Emoji"'].map(f => document.fonts.load(f, 'అఆ abc 🎵')));
  await document.fonts.ready;
  const redraw = tx => { if (!tx || !tx.userData || !tx.userData.draw) return; const { c, g, draw } = tx.userData; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height); tx.needsUpdate = true; };
  scene.traverse(o => { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m && m.map && redraw(m.map)); });
  window.render(0); return { duration: END, sfx: SFX };
};
window.__ready = true;
