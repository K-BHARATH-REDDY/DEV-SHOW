// DevShow 3D background: load after three.js, gsap and ScrollTrigger
document.head.insertAdjacentHTML('beforeend', `<style>
  html{background:#050816}
  #glow,#bg{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
  #glow{z-index:-2;background:radial-gradient(60% 50% at 85% 20%,#8b5cf633,transparent),radial-gradient(60% 50% at 10% 85%,#00c8ff26,transparent),linear-gradient(#050816,#0a1030)}
  #bg{z-index:-1}
</style>`);
document.body.insertAdjacentHTML('afterbegin', '<div id="glow" aria-hidden="true"></div><canvas id="bg" aria-hidden="true"></canvas>');
(() => {
  if (!window.THREE) return; // the CSS gradient remains as a fallback
  const small = innerWidth < 700;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BLUE = 0x00c8ff, PURPLE = 0x8b5cf6, CYAN = 0x7df3ff;

  const renderer = new THREE.WebGLRenderer({canvas: document.getElementById('bg'), alpha: true, antialias: !small});
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.75));
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050816, 0.028);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
  const world = new THREE.Group();
  scene.add(world, new THREE.AmbientLight(0x334477, 0.9));
  [[BLUE, -10, 6, 6], [PURPLE, 10, -3, 4]].forEach(([c, x, y, z]) => {
    const l = new THREE.PointLight(c, 2, 40); l.position.set(x, y, z); scene.add(l);
  });

  const floaters = [];
  // x is a fraction of the visible half-width, so layout adapts to any screen
  function add(obj, x, y, z, spin = 0.1) {
    obj.userData = {x, y, z, spin, seed: Math.random() * 9};
    world.add(obj); floaters.push(obj); return obj;
  }
  const glowLine = (color, opacity) => new THREE.LineBasicMaterial({color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false});
  const glass = color => new THREE.MeshPhongMaterial({color, transparent: true, opacity: 0.14, shininess: 120, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false});

  function solid(geometry, color) {
    const m = new THREE.Mesh(geometry, glass(color));
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), glowLine(color, 0.6)));
    return m;
  }
  add(solid(new THREE.BoxGeometry(1.6, 1.6, 1.6), BLUE), 0.8, 2.8, -2, 0.3);
  add(solid(new THREE.BoxGeometry(1, 1, 1), PURPLE), -0.85, -3.6, -1, 0.4);
  add(solid(new THREE.OctahedronGeometry(1.1), CYAN), 0.4, -3.2, -5, 0.25);

  const wire = (r, c) => new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(r, 1)), glowLine(c, 0.28));
  add(wire(2.6, PURPLE), 0.65, -0.3, -6, 0.08);
  add(wire(1.3, BLUE), -0.8, 3.6, -9, 0.12);

  // text and panels are drawn on a 2D canvas, then used as textures
  function textPlane(lines, width, color, panel) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 512; c.height = panel ? 300 : 128;
    if (panel) {
      g.fillStyle = 'rgba(20,32,80,.45)'; g.fillRect(0, 0, 512, 300);
      g.strokeStyle = 'rgba(160,200,255,.5)'; g.lineWidth = 3; g.strokeRect(2, 2, 508, 296);
      ['#8b5cf6', '#00c8ff', '#7df3ff'].forEach((d, i) => { g.fillStyle = d; g.beginPath(); g.arc(30 + i * 28, 30, 8, 0, 7); g.fill(); });
    }
    g.font = (panel ? '28px' : '64px') + ' ui-monospace,monospace';
    g.fillStyle = g.shadowColor = color; g.shadowBlur = 14;
    lines.forEach((s, i) => g.fillText(s, 26, panel ? 95 + i * 48 : 85));
    return new THREE.Mesh(new THREE.PlaneGeometry(width, width * c.height / 512),
      new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, side: THREE.DoubleSide}));
  }
  add(textPlane(['$ devshow connect', '✓ repos found', '✓ drafting docs', '> portfolio ready_'], 4.6, '#7df3ff', true), 0.55, 1.6, -4, 0);
  add(textPlane(['const project = {', '  name: "yours",', '  docs: generate(),', '};'], 3.8, '#c4b0ff', true), -0.75, -1.8, -7, 0);
  add(textPlane(['## README.md', 'What it does', 'How to run it'], 3.2, '#8fdcff', true), 0.9, -2.2, -8, 0);
  [['</>', -0.6, 2.2, -4], ['{ }', 0.95, 0.2, -3], ['=>', -0.95, 0.4, -6], ['#', 0.2, 4, -8]]
    .forEach(([s, x, y, z], i) => add(textPlane([s], 2.4, i % 2 ? '#b79cff' : '#00c8ff'), x, y, z, 0));

  // neural network particles
  const N = small ? 45 : 100;
  const pos = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) seeds.push([Math.random() * 2 - 1, Math.random() * 14 - 7, -Math.random() * 10, Math.random() * 9]);
  const dots = new THREE.BufferGeometry();
  dots.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  world.add(new THREE.Points(dots, new THREE.PointsMaterial({color: CYAN, size: 0.09, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false})));
  const links = new Float32Array(N * N * 3);
  const net = new THREE.BufferGeometry();
  net.setAttribute('position', new THREE.BufferAttribute(links, 3));
  const mesh = new THREE.LineSegments(net, glowLine(BLUE, 0.16));
  mesh.frustumCulled = false; world.add(mesh);

  const grid = new THREE.GridHelper(80, 50, PURPLE, BLUE);
  grid.material.transparent = true; grid.material.opacity = 0.13; grid.position.y = -7;
  world.add(grid);

  const waves = [BLUE, PURPLE, CYAN].map((c, i) => {
    const g = new THREE.BufferGeometry().setFromPoints(Array.from({length: 120}, (_, k) => new THREE.Vector3((k - 60) / 2, 0, -11 - i)));
    const l = new THREE.Line(g, glowLine(c, 0.35)); l.frustumCulled = false; world.add(l); return l;
  });

  let half = 10;
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    half = Math.tan(THREE.MathUtils.degToRad(27.5)) * 14 * camera.aspect;
    if (still) frame(0);
  }

  const mouse = {x: 0, y: 0}, ease = {x: 0, y: 0}, scroll = {p: 0};
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; });

  function frame(ms) {
    const t = ms / 1000;
    ease.x += (mouse.x - ease.x) * 0.04; ease.y += (mouse.y - ease.y) * 0.04;
    camera.position.set(ease.x * 1.2, ease.y * 0.7 - scroll.p * 2, 14 - scroll.p * 3);
    camera.lookAt(0, -scroll.p * 2, -3);
    world.rotation.y = scroll.p * 0.25;

    floaters.forEach(o => {
      const u = o.userData;
      o.position.set(u.x * half + ease.x * (u.z + 9) * 0.08, u.y + Math.sin(t * 0.5 + u.seed) * 0.3, u.z);
      if (u.spin) o.rotation.set(t * u.spin, t * u.spin * 1.3, 0);
      else o.rotation.y = Math.sin(t * 0.3 + u.seed) * 0.25 - u.x * 0.25;
    });

    seeds.forEach(([x, y, z, s], i) => {
      let px = x * half * 1.3 + Math.sin(t * 0.2 + s) * 0.8, py = y + Math.cos(t * 0.25 + s) * 0.8;
      const dx = ease.x * half - px, dy = ease.y * 7 - py, pull = Math.max(0, 1 - Math.hypot(dx, dy) / 4) * 0.45;
      pos.set([px + dx * pull, py + dy * pull, z], i * 3);
    });
    let n = 0;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = i * 3, b = j * 3;
      if (Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]) < 3) {
        links.set(pos.subarray(a, a + 3), n); links.set(pos.subarray(b, b + 3), n + 3); n += 6;
      }
    }
    net.setDrawRange(0, n / 3);
    dots.attributes.position.needsUpdate = net.attributes.position.needsUpdate = true;

    waves.forEach((l, i) => {
      const p = l.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) p.setY(k, -3 + Math.sin(k * 0.09 + t * 0.6 + i * 2) * (1 + i * 0.4));
      p.needsUpdate = true;
    });
    renderer.render(scene, camera);
  }

  addEventListener('resize', resize);
  resize();
  if (!still) renderer.setAnimationLoop(frame); // browsers pause this in hidden tabs

  if (window.gsap && window.ScrollTrigger && !still) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.to(scroll, {p: 1, ease: 'none', scrollTrigger: {start: 0, end: 'max', scrub: 1}});
      }
})();
