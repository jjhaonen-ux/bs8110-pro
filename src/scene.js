import * as THREE from 'three';
import {createStudio,concrete,rebar,steel} from './studio.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const MM = 2.4 / 1000;           // section display scale (units per mm)
const C = { tension: 0xe5484d, comp: 0x3b82f6, link: 0xf5a524, crack: 0x1a0505, zone: 0xff2d2d, concrete: 0xaab4c0 };

export function createScene(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.5:2));
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = true; controls.minDistance = 1.2; controls.maxDistance = 45;
  const studio = createStudio(renderer, scene);
  const grid = new THREE.GridHelper(30, 30, 0x2b3a52, 0x1d2940); scene.add(grid);
  let root = new THREE.Group(); scene.add(root);
  let queued = false, rafId = 0, visible = true, view = 'iso', len = 6, height = 1.3, ghost = true, last = null, edgeMat = null;

  const render = () => {
    if (!visible || queued) return;
    queued = true;
    rafId = requestAnimationFrame(() => {
      queued = false; rafId = 0;
      if (visible && el.clientWidth && el.clientHeight) renderer.render(scene, camera);
    });
  };
  const syncTheme = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    if (edgeMat) { edgeMat.color.setHex(dark ? 0x9dc2db : 0x2b4a66); edgeMat.opacity = dark ? 0.52 : 0.45; }
    render();
  };
  controls.addEventListener('change', render);
  studio.themed(syncTheme);

  // place the camera so that every corner of the beam (plus supports and load arrows) is inside the view
  function frame() {
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * camera.aspect;
    const portrait = camera.aspect < 1.35;
    const dir = (view === 'front' ? new THREE.Vector3(0, 0.08, 1) : view === 'section' ? new THREE.Vector3(1, 0.22, 0.35)
      : new THREE.Vector3(portrait ? -0.8 : -0.5, portrait ? 0.45 : 0.36, 0.82)).normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right);
    let d = 1;
    for (const x of [-len / 2 - 0.2, len / 2 + 0.2]) for (const y of [-height / 2 - 0.45, height / 2 + 0.45]) for (const z of [-0.45, 0.45]) {
      const c = new THREE.Vector3(x, y, z);
      d = Math.max(d, c.dot(dir) + Math.abs(c.dot(right)) / th, c.dot(dir) + Math.abs(c.dot(up)) / tv);
    }
    controls.target.set(0, view === 'section' ? 0 : height * 0.12, 0);
    camera.position.copy(dir.multiplyScalar(d * 1.06)).add(controls.target);
    controls.update(); render();
  }
  function resize() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h || !visible) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); frame();
  }
  const ro = new ResizeObserver(resize); ro.observe(el);

  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.38, ...extra });
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); root.add(o); return o; };
  function dispose() {
    scene.remove(root);
    const geos = new Set(), mats = new Set();
    root.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
      if (o.isInstancedMesh) o.dispose();
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    edgeMat = null;
    root = new THREE.Group(); scene.add(root);
  }

  /** p = inputs, r = engine result, shown = null | result (after check) */
  function build(p, r, shown, progress = 1) {
    last = { p, r, shown };
    dispose();
    if (!p || !r || !r.sections || !(p.L > 0) || !(p.h > 0) || !(p.b > 0)) return;
    const Ld = THREE.MathUtils.clamp(p.L, 3, 9), H = p.h * MM, B = p.b * MM;
    const reframe = Math.abs(Ld - len) > 0.01 || Math.abs(H - height) > 0.25;
    len = Ld; height = H;
    const cant = p.support === 'cantilever';
    const failedDefl = shown && !shown.status.deflection;
    const sagMax = failedDefl ? 0.45 * progress : 0;
    const sag = (x) => {
      const t = THREE.MathUtils.clamp(x / Ld + 0.5, 0, 1);
      return -sagMax * (cant ? t * t : Math.sin(Math.PI * t));
    };
    const X = (t) => (t - 0.5) * Ld;
    const dark = document.documentElement.dataset.theme === 'dark';

    // concrete (web + optional T/L flange)
    const cg = new THREE.BoxGeometry(Ld, H, B, 80, 1, 1);
    const pos = cg.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + sag(pos.getX(i)));
    cg.computeVertexNormals();
    const concMat = concrete({ transparent: true, opacity: ghost ? 0.24 : 0.96, depthWrite: !ghost });
    mesh(cg, concMat).renderOrder = 2;
    edgeMat = new THREE.LineBasicMaterial({ color: dark ? 0x9dc2db : 0x2b4a66, transparent: true, opacity: dark ? 0.52 : 0.45 });
    root.add(new THREE.LineSegments(new THREE.EdgesGeometry(cg, 30), edgeMat));
    if ((p.shape === 'T' || p.shape === 'L') && p.hf > 0 && p.bfActual > p.b) {
      const FH = Math.min(p.hf, p.h - 40) * MM, FW = (p.bfActual - p.b) * MM;
      if (p.shape === 'T') {
        for (const sgn of [-1, 1]) {
          const fg = new THREE.BoxGeometry(Ld, FH, FW / 2, 40, 1, 1);
          const fp = fg.attributes.position;
          for (let i = 0; i < fp.count; i++) fp.setY(i, fp.getY(i) + sag(fp.getX(i)));
          fg.computeVertexNormals();
          mesh(fg, concMat, 0, H / 2 - FH / 2, sgn * (B / 2 + FW / 4)).renderOrder = 2;
          const fe = new THREE.LineSegments(new THREE.EdgesGeometry(fg, 30), edgeMat);
          fe.position.set(0, H / 2 - FH / 2, sgn * (B / 2 + FW / 4));
          root.add(fe);
        }
      } else {
        const fg = new THREE.BoxGeometry(Ld, FH, FW, 40, 1, 1);
        const fp = fg.attributes.position;
        for (let i = 0; i < fp.count; i++) fp.setY(i, fp.getY(i) + sag(fp.getX(i)));
        fg.computeVertexNormals();
        mesh(fg, concMat, 0, H / 2 - FH / 2, B / 2 + FW / 2).renderOrder = 2;
        const fe = new THREE.LineSegments(new THREE.EdgesGeometry(fg, 30), edgeMat);
        fe.position.set(0, H / 2 - FH / 2, B / 2 + FW / 2);
        root.add(fe);
      }
    }

    // longitudinal bars
    const tensionFaces = new Set(r.sections.map((s) => s.face));
    const barY = (face, row, dia) => {
      const depth = (p.cover + p.linkDia + dia / 2 + row * (dia + Math.max(14, dia))) * MM;
      return face === 'bottom' ? -H / 2 + depth : H / 2 - depth;
    };
    for (const face of ['bottom', 'top']) {
      const lay = r.layouts[face], dia = face === 'bottom' ? p.dBot : p.dTop;
      const m = rebar(tensionFaces.has(face) ? C.tension : C.comp);
      lay.rowXs.forEach((row, i) => row.forEach((bx) => {
        const y = barY(face, i, dia), z = (bx - p.b / 2) * MM;
        const pts = Array.from({ length: 33 }, (_, k) => { const x = -Ld / 2 + 0.02 + (Ld - 0.04) * k / 32; return new THREE.Vector3(x, y + sag(x), z); });
        mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, dia * MM * 0.62, 10), m);
      }));
    }
    // links (instanced)
    const count = Math.max(1, Math.min(400, Math.floor((p.L * 1000 - 100) / Math.max(25, p.sv)) + 1));
    const lr = Math.max(0.008, p.linkDia * MM * 0.55);
    const yk = Math.max(0.02, H / 2 - (p.cover + p.linkDia / 2) * MM), zk = Math.max(0.02, B / 2 - (p.cover + p.linkDia / 2) * MM);
    const unit = new THREE.CylinderGeometry(1, 1, 1, 7);
    const lm = rebar(C.link);
    const segs = [[0, -yk, 0, 'z', 2 * zk], [0, yk, 0, 'z', 2 * zk]];
    const legs = Math.max(1, p.legs || 2);
    for (let i = 0; i < legs; i++) segs.push([0, 0, legs > 1 ? -zk + i * 2 * zk / (legs - 1) : 0, 'y', 2 * yk]);
    const inst = new THREE.InstancedMesh(unit, lm, count * segs.length);
    const o = new THREE.Object3D(); let n = 0;
    const span = (count - 1) * p.sv / (p.L * 1000) * Ld;
    for (let i = 0; i < count; i++) {
      const x = -span / 2 + (count > 1 ? i * span / (count - 1) : 0);
      for (const [, y, z, axis, l] of segs) {
        o.position.set(x, y + sag(x), z); o.rotation.set(axis === 'z' ? Math.PI / 2 : 0, 0, 0); o.scale.set(lr, l, lr); o.updateMatrix(); inst.setMatrixAt(n++, o.matrix);
      }
    }
    root.add(inst);

    // supports
    const sm = steel(0x7c8ea4), wallM = concrete({ color: 0x7b8ea3, transparent: true, opacity: 0.62 });
    const pin = (x) => { const s = new THREE.Shape([new THREE.Vector2(-0.28, -0.42), new THREE.Vector2(0.28, -0.42), new THREE.Vector2(0, 0)]); const g = new THREE.ExtrudeGeometry(s, { depth: B + 0.16, bevelEnabled: false }); g.translate(0, 0, -(B + 0.16) / 2); mesh(g, sm, x, -H / 2, 0); };
    const roller = (x) => { const g = new THREE.CylinderGeometry(0.2, 0.2, B + 0.16, 24); g.rotateX(Math.PI / 2); mesh(g, sm, x, -H / 2 - 0.21, 0); };
    const column = (x, side) => {
      mesh(new THREE.BoxGeometry(0.34, 1.1, B + 0.1), wallM, x + side * 0.17, -H / 2 - 0.55, 0);
      mesh(new THREE.BoxGeometry(0.9, H, B), concrete({ transparent: true, opacity: 0.12, depthWrite: false }), x + side * 0.46, 0, 0);
    };
    if (cant) mesh(new THREE.BoxGeometry(0.55, H + 1.5, B + 0.6), wallM, -Ld / 2 - 0.28, 0, 0);
    else if (p.support === 'simple') { pin(-Ld / 2 + 0.12); roller(Ld / 2 - 0.12); }
    else if (p.support === 'contEnd') { pin(-Ld / 2 + 0.12); column(Ld / 2, 1); }
    else { column(-Ld / 2, -1); column(Ld / 2, 1); }
    grid.position.y = -H / 2 - (cant ? 1.2 : 1.1);

    // UDL arrows
    const am = mat(0x2563eb, { transparent: true, opacity: 0.82 });
    const na = Math.round(Ld * 2.2);
    for (let i = 0; i <= na; i++) {
      const x = -Ld / 2 + 0.08 + i * (Ld - 0.16) / na, y = H / 2 + sag(x);
      mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), am, x, y + 0.3, 0);
      const head = mesh(new THREE.ConeGeometry(0.055, 0.12, 10), am, x, y + 0.09, 0); head.rotation.x = Math.PI;
    }
    mesh(new THREE.BoxGeometry(Ld - 0.16, 0.022, 0.022), am, 0, H / 2 + 0.45 + sag(0) * 0.5, 0);

    if (shown) cracks(p, shown, { Ld, H, B, X, sag, progress });
    studio.dress(root, grid.position.y);
    studio.syncGrid(dark);
    if (reframe) frame(); else render();
  }

  function cracks(p, r, g) {
    const { Ld, H, B, X, sag, progress } = g;
    const cm = new THREE.MeshBasicMaterial({ color: C.crack });
    const glow = new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true, opacity: 0.55, depthWrite: false });
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    const seg = (a, b, w, m) => {
      const d = new THREE.Vector3().subVectors(b, a), l = d.length();
      const c = mesh(new THREE.CylinderGeometry(w, w, l + w, 5), m, 0, 0, 0);
      c.position.copy(a).addScaledVector(d, 0.5);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      c.renderOrder = 3;
    };
    const crack = (x0, y0, x1, y1, w) => {
      const N = 9, k = Math.max(1, Math.round(N * progress));
      const pts = Array.from({ length: N + 1 }, (_, i) => {
        const t = i / N, j = i && i < N ? 1 : 0;
        return [x0 + (x1 - x0) * t + rnd() * 0.09 * j, y0 + (y1 - y0) * t + rnd() * 0.06 * j];
      });
      for (const z of [B / 2 + 0.006, -B / 2 - 0.006]) for (let i = 0; i < k; i++) {
        const a = new THREE.Vector3(pts[i][0], pts[i][1] + sag(pts[i][0]), z), b = new THREE.Vector3(pts[i + 1][0], pts[i + 1][1] + sag(pts[i + 1][0]), z);
        const ww = w * (1 - 0.65 * i / N);
        seg(a, b, ww, cm); seg(a, b, ww * 2, glow);
      }
      seg(new THREE.Vector3(x0, y0 + sag(x0), -B / 2), new THREE.Vector3(x0, y0 + sag(x0), B / 2), w, cm);
    };
    const zone = (x, w) => {
      const z = mesh(new THREE.BoxGeometry(w, H * 1.04, B * 1.06), new THREE.MeshBasicMaterial({ color: C.zone, transparent: true, opacity: 0.14 * progress, depthWrite: false }), x, sag(x), 0);
      z.renderOrder = 4;
    };
    const clampX = (x, w) => THREE.MathUtils.clamp(x, -Ld / 2 + w / 2, Ld / 2 - w / 2);
    const done = new Set();
    for (const f of r.fails) {
      if (f.group === 'moment') {
        const key = 'm' + f.at + f.face; if (done.has(key)) continue; done.add(key);
        const top = f.face === 'top', y0 = top ? H / 2 : -H / 2, dir = top ? -1 : 1;
        const xc = X(f.at), offs = f.at === 0.5 ? [-0.62, -0.31, 0, 0.3, 0.6] : f.at === 0 ? [0.04, 0.28, 0.54] : [-0.54, -0.28, -0.04];
        offs.forEach((o, i) => { const x = xc + o; crack(x, y0, x + rnd() * 0.1, y0 + dir * H * (0.82 - 0.22 * Math.min(1, Math.abs(o) / 0.6) - (i % 2) * 0.06), 0.022); });
        zone(clampX(xc, 1.5), 1.5);
      }
      if (f.group === 'shear') {
        for (const s of r.supports) {
          const bad = !s.maxOk || !s.areaOk || (s.at === f.at);
          const key = 's' + s.at; if (!bad || done.has(key)) continue; done.add(key);
          const dir = s.at === 0 ? 1 : -1, sx = X(s.at), run = H * 1.05;
          const hog = s.face === 'top';
          for (let i = 0; i < 3; i++) {
            const near = sx + dir * (0.1 + i * 0.3), far = near + dir * run * 0.9;
            if (hog) crack(far, H / 2, near, -H / 2 + 0.04, 0.026); else crack(near, -H / 2, far, H / 2 - 0.04, 0.026);
          }
          zone(clampX(sx + dir * 0.75, 1.5), 1.5);
        }
      }
    }
    if (!r.status.deflection && r.status.moment) for (const o of [-0.25, 0.05, 0.3]) {
      const hog = p.support === 'cantilever', xc = hog ? -Ld / 2 + 0.3 + o : o;
      crack(xc, hog ? H / 2 : -H / 2, xc, hog ? H * 0.15 : -H * 0.15, 0.012);
    }
  }

  return {
    build, resize,
    setView(v) { view = v; frame(); },
    resetView() { view = 'iso'; frame(); },
    toggleGhost() { ghost = !ghost; if (last) build(last.p, last.r, last.shown); },
    setVisible(v) { visible = v; if (!v && rafId) { cancelAnimationFrame(rafId); rafId = 0; queued = false; } if (v) resize(); },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
    dispose() { if (rafId) cancelAnimationFrame(rafId); ro.disconnect(); dispose(); controls.dispose(); studio.dispose(); grid.geometry?.dispose(); (Array.isArray(grid.material) ? grid.material : [grid.material]).forEach((m) => m?.dispose()); renderer.dispose(); renderer.domElement.remove(); },
  };
}
