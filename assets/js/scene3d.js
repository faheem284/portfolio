/**
 * Real-time 3D Interactive System Architecture Stage
 * Uses Three.js via ES module CDN with automatic 2D spatial canvas fallback.
 */

const NODE_SPECS = [
  { id: 'core', label: 'Multi-Tenant Core', color: 0x3b82f6, hex: '#3B82F6', radius: 0, speed: 0 },
  { id: 'frontend', label: 'React / TS', color: 0x22d3ee, hex: '#22D3EE', radius: 2.35, speed: 0.55, yOff: 0.55, phase: 0.2 },
  { id: 'backend', label: 'Laravel / Node', color: 0x8b5cf6, hex: '#8B5CF6', radius: 2.45, speed: 0.48, yOff: -0.5, phase: 1.5 },
  { id: 'shopify', label: 'Shopify GraphQL', color: 0x34d399, hex: '#34D399', radius: 2.65, speed: 0.42, yOff: 0.72, phase: 2.7 },
  { id: 'couriers', label: '7 Courier APIs', color: 0xfbbf24, hex: '#FBBF24', radius: 2.25, speed: 0.62, yOff: -0.7, phase: 3.9 },
  { id: 'data', label: 'MySQL / Redis', color: 0xfb7185, hex: '#FB7185', radius: 2.55, speed: 0.5, yOff: 0.25, phase: 5.1 },
];

async function loadThree() {
  const urls = [
    'https://esm.sh/three@0.170.0',
    'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
  ];
  for (const url of urls) {
    try {
      return await import(/* @vite-ignore */ url);
    } catch (_) {
      // Try next CDN
    }
  }
  return null;
}

export async function initHero3D({ canvas, statusEl, onNodeSelect }) {
  if (!canvas) return () => {};
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const THREE = await loadThree();

  if (!THREE) {
    if (statusEl) statusEl.textContent = '2D SPATIAL FALLBACK';
    return init2DFallback(canvas, reduceMotion);
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (_) {
    if (statusEl) statusEl.textContent = '2D SPATIAL FALLBACK';
    return init2DFallback(canvas, reduceMotion);
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0.35, 7.6);

  const rig = new THREE.Group();
  scene.add(rig);

  // Lights
  const ambient = new THREE.AmbientLight(0xffffff, 0.9);
  const keyLight = new THREE.DirectionalLight(0x60a5fa, 2.1);
  keyLight.position.set(5, 6, 7);
  const rimLight = new THREE.PointLight(0x8b5cf6, 2.4, 18);
  rimLight.position.set(-4, -3, 4);
  scene.add(ambient, keyLight, rimLight);

  // Central multi-tenant kernel
  const coreGroup = new THREE.Group();
  rig.add(coreGroup);

  const innerGeo = new THREE.OctahedronGeometry(0.92, 0);
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.75,
    metalness: 0.35,
    roughness: 0.2,
    transparent: true,
    opacity: 0.9,
  });
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  coreGroup.add(innerMesh);

  const shellGeo = new THREE.IcosahedronGeometry(1.36, 1);
  const shellWire = new THREE.WireframeGeometry(shellGeo);
  const shellMat = new THREE.LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.45 });
  const shellMesh = new THREE.LineSegments(shellWire, shellMat);
  coreGroup.add(shellMesh);

  // Orbital rings
  const ringColors = [0x3b82f6, 0x22d3ee, 0x8b5cf6];
  const ringTilts = [
    [Math.PI / 2.6, 0.28, 0],
    [-Math.PI / 3.2, -0.45, 0.3],
    [0.25, Math.PI / 2.2, -0.4],
  ];
  const rings = ringTilts.map((tilt, idx) => {
    const geo = new THREE.TorusGeometry(2.15 + idx * 0.24, 0.012, 12, 96);
    const mat = new THREE.MeshBasicMaterial({
      color: ringColors[idx],
      transparent: true,
      opacity: 0.36,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.set(...tilt);
    rig.add(mesh);
    return mesh;
  });

  // Orbiting satellites + live beams
  const satellites = [];
  const satDefs = NODE_SPECS.slice(1);
  satDefs.forEach((spec) => {
    const group = new THREE.Group();

    const sphereGeo = new THREE.IcosahedronGeometry(0.22, 1);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.3,
    });
    const mesh = new THREE.Mesh(sphereGeo, sphereMat);
    group.add(mesh);

    const haloGeo = new THREE.RingGeometry(0.28, 0.33, 24);
    const haloMat = new THREE.MeshBasicMaterial({
      color: spec.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    group.add(halo);

    const beamGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(1, 0, 0),
    ]);
    const beamMat = new THREE.LineBasicMaterial({
      color: spec.color,
      transparent: true,
      opacity: 0.34,
    });
    const beam = new THREE.Line(beamGeo, beamMat);

    rig.add(group, beam);
    satellites.push({ spec, group, mesh, halo, beam, beamGeo, beamMat, sphereMat });
  });

  // Ambient depth particles
  const particleCount = 180;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const r = 3.2 + Math.random() * 4.2;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.72;
    pPos[i * 3 + 2] = r * Math.cos(phi);
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0x93c5fd,
    size: 0.045,
    transparent: true,
    opacity: 0.65,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  rig.add(particles);

  // Resize observer
  function syncSize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  syncSize();
  const ro = new ResizeObserver(syncSize);
  if (canvas.parentElement) ro.observe(canvas.parentElement);

  // Theme sync
  function syncTheme() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    shellMat.opacity = isLight ? 0.52 : 0.42;
    particleMat.color.setHex(isLight ? 0x2563eb : 0x93c5fd);
    particleMat.opacity = isLight ? 0.45 : 0.65;
  }
  syncTheme();
  const themeObs = new MutationObserver(syncTheme);
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // Interactive drag + pointer parallax
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let rotVelX = 0;
  let rotVelY = 0;
  let targetRotX = 0.16;
  let targetRotY = -0.35;
  let pointerX = 0;
  let pointerY = 0;
  let activeFocus = 'core';

  canvas.addEventListener('pointerdown', (e) => {
    isDragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });
  window.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    if (!isDragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    rotVelY = dx * 0.0085;
    rotVelX = dy * 0.0065;
    targetRotY += rotVelY;
    targetRotX = Math.max(-0.9, Math.min(0.9, targetRotX + rotVelX));
  });
  window.addEventListener('pointerup', () => { isDragging = false; });

  if (typeof onNodeSelect === 'function') {
    onNodeSelect((nodeId) => {
      activeFocus = nodeId || 'core';
      targetRotY += 0.55;
    });
  }

  let rafId = 0;
  let elapsed = 0;
  let prevTime = performance.now();

  if (statusEl) statusEl.textContent = 'WEBGL 3D · DRAG TO ORBIT';

  function animate(now) {
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    if (!reduceMotion) {
      elapsed += dt;
      if (!isDragging) {
        targetRotY += dt * 0.22 + rotVelY;
        targetRotX = Math.max(-0.85, Math.min(0.85, targetRotX + rotVelX));
        rotVelX *= 0.92;
        rotVelY *= 0.92;
      }
    }

    const scrollFactor = Math.min(window.scrollY / 600, 1);
    const desiredX = targetRotX + pointerY * 0.14 + scrollFactor * 0.2;
    const desiredY = targetRotY + pointerX * 0.22;

    rig.rotation.x += (desiredX - rig.rotation.x) * 0.08;
    rig.rotation.y += (desiredY - rig.rotation.y) * 0.08;

    coreGroup.rotation.y = elapsed * 0.45;
    coreGroup.rotation.z = Math.sin(elapsed * 0.5) * 0.12;
    const corePulse = activeFocus === 'core' ? 1.06 + Math.sin(elapsed * 2.4) * 0.04 : 0.98;
    innerMesh.scale.setScalar(corePulse);

    rings.forEach((ring, i) => {
      ring.rotation.z += dt * (i % 2 === 0 ? 0.18 : -0.14);
    });

    satellites.forEach((sat) => {
      const a = elapsed * sat.spec.speed + sat.spec.phase;
      const x = Math.cos(a) * sat.spec.radius;
      const z = Math.sin(a) * sat.spec.radius;
      const y = Math.sin(a * 1.4) * 0.35 + sat.spec.yOff;

      sat.group.position.set(x, y, z);
      sat.halo.lookAt(camera.position);

      const isFocused = activeFocus === sat.spec.id;
      const targetScale = isFocused ? 1.55 : 1;
      sat.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
      sat.beamMat.opacity = isFocused ? 0.88 : 0.3;
      sat.sphereMat.emissiveIntensity = isFocused ? 1.3 : 0.65;

      const posAttr = sat.beamGeo.getAttribute('position');
      posAttr.setXYZ(1, x, y, z);
      posAttr.needsUpdate = true;
    });

    particles.rotation.y = -elapsed * 0.06;

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  }

  rafId = requestAnimationFrame(animate);

  return () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    themeObs.disconnect();
    renderer.dispose();
  };
}

/* ---------- Graceful 2D Canvas Spatial Fallback ---------- */
function init2DFallback(canvas, reduceMotion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let rafId = 0;
  let t = 0;

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = parent.clientWidth * dpr;
    canvas.height = parent.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  const ro = new ResizeObserver(resize);
  if (canvas.parentElement) ro.observe(canvas.parentElement);

  function draw() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    const cx = w / 2;
    const cy = h / 2;
    if (!reduceMotion) t += 0.015;

    ctx.clearRect(0, 0, w, h);

    // Core glow
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 120);
    grad.addColorStop(0, 'rgba(59, 130, 246, 0.45)');
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting nodes
    NODE_SPECS.slice(1).forEach((n, idx) => {
      const rx = 86 + idx * 14;
      const ry = 46 + idx * 8;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, idx * 0.4, 0, Math.PI * 2);
      ctx.stroke();

      const a = t * (0.7 + idx * 0.15) + n.phase;
      const x = cx + Math.cos(a) * rx;
      const y = cy + Math.sin(a) * ry;

      ctx.strokeStyle = n.hex + '66';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.stroke();

      ctx.fillStyle = n.hex;
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#3B82F6';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();

    if (!reduceMotion) rafId = requestAnimationFrame(draw);
  }
  draw();

  return () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
  };
}

