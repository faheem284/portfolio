/**
 * Real-time 3D system topology for the hero stage.
 * A shader-driven "living" core, tilted dotted orbits, curved data links with travelling packets,
 * a radar floor, twinkling stars and hover/tap-to-focus nodes with floating labels.
 * Uses Three.js via ES module CDN, with an automatic 2D canvas fallback.
 */

const NODE_SPECS = [
  { id: 'core', label: 'Multi-tenant core', meta: 'Tenant isolation · RBAC · billing', color: 0x3b82f6, hex: '#3B82F6', phase: 0 },
  { id: 'frontend', label: 'React / TS', meta: 'React · TypeScript · Next.js', color: 0x22d3ee, hex: '#22D3EE', radius: 2.3, speed: 0.36, tilt: [0.3, 0.0, 0.1], phase: 0.2 },
  { id: 'backend', label: 'Laravel / Node', meta: 'Laravel · Node.js · queues', color: 0x8b5cf6, hex: '#8B5CF6', radius: 2.65, speed: 0.3, tilt: [-0.2, 0.6, -0.16], phase: 1.5 },
  { id: 'shopify', label: 'Shopify', meta: 'GraphQL Admin API · Polaris', color: 0x34d399, hex: '#34D399', radius: 2.95, speed: 0.26, tilt: [0.12, 1.2, 0.26], phase: 2.7 },
  { id: 'couriers', label: '7 courier APIs', meta: 'TCS · Leopards · PostEx +4', color: 0xfbbf24, hex: '#FBBF24', radius: 2.45, speed: 0.4, tilt: [-0.3, 2.0, 0.05], phase: 3.9 },
  { id: 'data', label: 'MySQL / Redis', meta: 'MySQL · PostgreSQL · Redis', color: 0xfb7185, hex: '#FB7185', radius: 2.8, speed: 0.28, tilt: [0.22, 2.7, -0.22], phase: 5.1 },
];

/* ---------- Shaders ---------- */

// 3D simplex noise (Ashima Arts / Ian McEwan, MIT).
const NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x){return x - floor(x * (1.0 / 289.0)) * 289.0;}
vec4 mod289(vec4 x){return x - floor(x * (1.0 / 289.0)) * 289.0;}
vec4 permute(vec4 x){return mod289(((x * 34.0) + 1.0) * x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

const CORE_VERT = /* glsl */ `
uniform float uTime;
uniform float uAmp;
varying vec3 vN;
varying vec3 vV;
varying float vNoise;
${NOISE_GLSL}
void main() {
  float n = snoise(normal * 1.1 + vec3(uTime * 0.18));
  n += snoise(normal * 2.4 - vec3(uTime * 0.11)) * 0.22;
  vNoise = n;
  vec3 pos = position + normal * n * uAmp;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const CORE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uGlow;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uRim;
varying vec3 vN;
varying vec3 vV;
varying float vNoise;
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(vV);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 2.4);
  float t = clamp(vNoise * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(uDeep, uMid, t * 0.9);
  // topographic contour lines drifting across the surface
  float x = vNoise * 7.0 + uTime * 0.12;
  float d = abs(fract(x - 0.5) - 0.5) / max(fwidth(x), 1e-4);
  float contour = 1.0 - min(d, 1.0);
  col += uRim * contour * 0.14;
  col += uRim * fres * 0.95 * uGlow;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const GRID_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const GRID_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float rx = r * 7.0 - uTime * 0.12;
  float ring = 1.0 - min(abs(fract(rx) - 0.5) / max(fwidth(rx), 1e-4), 1.0);
  float a = atan(p.y, p.x) / 6.28318 * 32.0;
  float a2 = atan(-p.y, -p.x) / 6.28318 * 32.0;
  float w = max(min(fwidth(a), fwidth(a2)), 1e-4); // avoids a seam where atan wraps
  float spoke = 1.0 - min(abs(fract(a) - 0.5) / w, 1.0);
  float fade = smoothstep(1.0, 0.2, r);
  float alpha = (ring * 0.5 + spoke * 0.2 * smoothstep(0.15, 0.4, r)) * fade;
  alpha += exp(-r * r * 16.0) * 0.45; // soft light pool under the core
  gl_FragColor = vec4(uColor, alpha * uOpacity);
  #include <colorspace_fragment>
}
`;

const LINK_VERT = /* glsl */ `
attribute float aT;
varying float vT;
void main() {
  vT = aT;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LINK_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
uniform float uSpeed;
uniform float uOffset;
varying float vT;
void main() {
  float base = 0.12 + 0.22 * sin(vT * 3.14159);
  float head = fract(uTime * uSpeed + uOffset);           // request: node -> core
  float back = 1.0 - fract(uTime * uSpeed + uOffset + 0.5); // response: core -> node
  float pulse = smoothstep(0.1, 0.0, abs(vT - head)) + 0.6 * smoothstep(0.07, 0.0, abs(vT - back));
  gl_FragColor = vec4(uColor, (base + pulse) * uOpacity);
  #include <colorspace_fragment>
}
`;

const STAR_VERT = /* glsl */ `
attribute float aSize;
attribute float aPhase;
uniform float uTime;
uniform float uPR;
varying float vTw;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uPR * (18.0 / -mv.z);
  vTw = 0.5 + 0.5 * sin(uTime * 1.3 + aPhase);
  gl_Position = projectionMatrix * mv;
}
`;

const STAR_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vTw;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor, a * (0.35 + 0.65 * vTw) * uOpacity);
  #include <colorspace_fragment>
}
`;

/* ---------- Helpers ---------- */

/* Run a frame callback only while the canvas is on screen (saves battery once the hero is scrolled past). */
function visibilityLoop(canvas, frame) {
  let rafId = 0;
  let visible = true;
  function tick(now) {
    frame(now);
    rafId = visible ? requestAnimationFrame(tick) : 0;
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible && !rafId) rafId = requestAnimationFrame(tick);
  }) : null;
  if (io) io.observe(canvas);
  rafId = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(rafId); if (io) io.disconnect(); };
}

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

function canvasTexture(THREE, size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/* ---------- 3D Scene ---------- */

export async function initHero3D({ canvas, statusEl, onNodeSelect, onFocusChange }) {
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
  renderer.setClearColor(0x000000, 0);

  const host = canvas.parentElement;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const camTarget = new THREE.Vector3(0, -0.55, 0);

  const rig = new THREE.Group();
  scene.add(rig);

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const keyLight = new THREE.DirectionalLight(0xbfdbfe, 1.6);
  keyLight.position.set(4, 6, 6);
  scene.add(keyLight);

  /* Textures */
  const glowTex = canvasTexture(THREE, 128, (g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.18, 'rgba(255,255,255,0.6)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.14)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  });
  const ringTex = canvasTexture(THREE, 128, (g, s) => {
    g.strokeStyle = 'rgba(255,255,255,1)';
    g.lineWidth = 3;
    g.shadowColor = 'rgba(255,255,255,0.9)';
    g.shadowBlur = 8;
    g.beginPath();
    g.arc(s / 2, s / 2, s / 2 - 10, 0, Math.PI * 2);
    g.stroke();
  });
  const dotTex = canvasTexture(THREE, 32, (g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  });

  // Materials whose blending flips between additive (dark theme) and normal (light theme)
  const blendMats = [];
  function makeSprite(color, scale, map = glowTex) {
    const mat = new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, opacity: 0 });
    blendMats.push(mat);
    const sprite = new THREE.Sprite(mat);
    sprite.scale.setScalar(scale);
    return sprite;
  }
  function makeDottedCircle(radius, count, color, size) {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * radius;
      pos[i * 3 + 2] = Math.sin(a) * radius;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color, size, map: dotTex, transparent: true, depthWrite: false, opacity: 0 });
    blendMats.push(mat);
    return new THREE.Points(geo, mat);
  }

  /* Core: noise-displaced orb with fresnel rim and contour lines */
  const coreUniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0.1 },
    uGlow: { value: 1 },
    uDeep: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uRim: { value: new THREE.Color() },
  };
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 96),
    new THREE.ShaderMaterial({ uniforms: coreUniforms, vertexShader: CORE_VERT, fragmentShader: CORE_FRAG }),
  );
  core.userData.id = 'core';
  rig.add(core);
  let coreScale = 1;

  const CORE_SIZE = 0.78;
  const coreGlow = makeSprite(0x3b82f6, 3.9);
  rig.add(coreGlow);

  const haloRing = makeDottedCircle(1.3, 180, 0x7dd3fc, 0.04);
  haloRing.rotation.z = 0.18;
  rig.add(haloRing);

  /* Radar floor */
  const gridUniforms = { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uOpacity: { value: 0 } };
  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 11),
    new THREE.ShaderMaterial({
      uniforms: gridUniforms,
      vertexShader: GRID_VERT,
      fragmentShader: GRID_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = -2.05;
  rig.add(grid);

  /* Satellites, orbits and data links */
  const hitTargets = [core];
  const LINK_POINTS = 48;
  const sats = NODE_SPECS.slice(1).map((spec) => {
    const orbit = new THREE.Group();
    orbit.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);
    rig.add(orbit);

    const path = makeDottedCircle(spec.radius, 220, spec.color, 0.035);
    orbit.add(path);

    const body = new THREE.Group();
    orbit.add(body);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.85,
      roughness: 0.35,
      metalness: 0.1,
    });
    body.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 16), sphereMat));
    const glow = makeSprite(spec.color, 1.15);
    body.add(glow);
    // Larger invisible sphere so nodes are easy to hover and tap
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 8),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    );
    hit.userData.id = spec.id;
    body.add(hit);
    hitTargets.push(hit);

    const linkPos = new Float32Array(LINK_POINTS * 3);
    const linkT = new Float32Array(LINK_POINTS);
    for (let i = 0; i < LINK_POINTS; i++) linkT[i] = i / (LINK_POINTS - 1);
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3));
    linkGeo.setAttribute('aT', new THREE.BufferAttribute(linkT, 1));
    const linkUniforms = {
      uColor: { value: new THREE.Color(spec.color) },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uSpeed: { value: 0.3 + spec.phase * 0.03 },
      uOffset: { value: spec.phase / 6.28 },
    };
    const linkMat = new THREE.ShaderMaterial({
      uniforms: linkUniforms,
      vertexShader: LINK_VERT,
      fragmentShader: LINK_FRAG,
      transparent: true,
      depthWrite: false,
    });
    blendMats.push(linkMat);
    const link = new THREE.Line(linkGeo, linkMat);
    link.frustumCulled = false;
    rig.add(link);

    const packet = makeSprite(spec.color, 0.3);
    rig.add(packet);

    return {
      spec, orbit, path, body, sphereMat, glow, linkGeo, linkUniforms, packet,
      scale: 1,
      local: new THREE.Vector3(),
      rigPos: new THREE.Vector3(),
    };
  });

  const ripple = makeSprite(0xffffff, 1, ringTex);
  rig.add(ripple);

  /* Twinkling star field */
  const STAR_COUNT = 260;
  const starPos = new Float32Array(STAR_COUNT * 3);
  const starSize = new Float32Array(STAR_COUNT);
  const starPhase = new Float32Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = 5 + Math.random() * 6;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7;
    starPos[i * 3 + 2] = r * Math.cos(phi);
    starSize[i] = 0.6 + Math.random() * 1.6;
    starPhase[i] = Math.random() * Math.PI * 2;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
  const starUniforms = { uTime: { value: 0 }, uPR: { value: 1 }, uColor: { value: new THREE.Color() }, uOpacity: { value: 1 } };
  const starMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    transparent: true,
    depthWrite: false,
  });
  blendMats.push(starMat);
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  /* Floating HTML labels (shown for the focused and hovered node) */
  const labelLayer = document.createElement('div');
  labelLayer.className = 'node-labels';
  labelLayer.setAttribute('aria-hidden', 'true');
  canvas.insertAdjacentElement('afterend', labelLayer);
  const labels = {};
  NODE_SPECS.forEach((spec) => {
    const el = document.createElement('div');
    el.className = 'node-label';
    el.style.setProperty('--c', spec.hex);
    const title = document.createElement('b');
    title.textContent = spec.label;
    const meta = document.createElement('span');
    meta.textContent = spec.meta;
    el.append(title, meta);
    labelLayer.appendChild(el);
    labels[spec.id] = el;
  });

  /* Sizing */
  let vw = 1;
  let vh = 1;
  function syncSize() {
    if (!host) return;
    vw = Math.max(1, host.clientWidth);
    vh = Math.max(1, host.clientHeight);
    const pr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);
    renderer.setPixelRatio(pr);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    // Pull the camera back on narrow viewports so the outer orbits stay in frame
    const dist = 8.2 * Math.max(1, 1.45 / camera.aspect);
    camera.position.set(0, dist * 0.2, dist);
    camera.lookAt(camTarget);
    camera.updateProjectionMatrix();
    starUniforms.uPR.value = pr;
  }
  syncSize();
  const ro = new ResizeObserver(syncSize);
  if (host) ro.observe(host);

  /* Theme */
  let isLight = false;
  let glowBoost = 1;
  function syncTheme() {
    isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
      coreUniforms.uDeep.value.setHex(0x1e40af);
      coreUniforms.uMid.value.setHex(0x3b82f6);
      coreUniforms.uRim.value.setHex(0xbfdbfe);
      gridUniforms.uColor.value.setHex(0x2563eb);
      starUniforms.uColor.value.setHex(0x2563eb);
      starUniforms.uOpacity.value = 0.55;
    } else {
      coreUniforms.uDeep.value.setHex(0x06122e);
      coreUniforms.uMid.value.setHex(0x1d4ed8);
      coreUniforms.uRim.value.setHex(0x67e8f9);
      gridUniforms.uColor.value.setHex(0x60a5fa);
      starUniforms.uColor.value.setHex(0xbfdbfe);
      starUniforms.uOpacity.value = 0.9;
    }
    // Additive glow looks luminous on dark backgrounds but washes out on light ones
    glowBoost = isLight ? 0.6 : 1;
    blendMats.forEach((m) => {
      m.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
      m.needsUpdate = true;
    });
  }
  syncTheme();
  const themeObs = new MutationObserver(syncTheme);
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* Focus + picking */
  let focusId = 'core';
  let hoverId = null;
  function setFocus(id, fromScene) {
    focusId = id || 'core';
    if (fromScene && typeof onFocusChange === 'function') onFocusChange(focusId);
  }
  if (typeof onNodeSelect === 'function') onNodeSelect((id) => setFocus(id, false));

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitTargets, false);
    return hits.length ? hits[0].object.userData.id : null;
  }

  /* Drag to orbit, pointer parallax, hover and tap */
  let isDragging = false;
  let moved = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let rotVelX = 0;
  let rotVelY = 0;
  let targetRotX = 0.08;
  let targetRotY = -0.35;
  let pointerX = 0;
  let pointerY = 0;

  function onDown(e) {
    isDragging = true;
    moved = false;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  }
  function onMove(e) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    if (!isDragging) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) moved = true;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    rotVelY = dx * 0.0085;
    rotVelX = dy * 0.0065;
    targetRotY += rotVelY;
    targetRotX = Math.max(-0.6, Math.min(0.7, targetRotX + rotVelX));
  }
  function onUp(e) {
    if (isDragging && !moved) setFocus(pick(e.clientX, e.clientY) || 'core', true);
    isDragging = false;
  }
  function onHover(e) {
    if (isDragging || e.pointerType !== 'mouse') return;
    hoverId = pick(e.clientX, e.clientY);
    canvas.style.cursor = hoverId ? 'pointer' : '';
  }
  function onLeave() {
    hoverId = null;
    canvas.style.cursor = '';
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onHover);
  canvas.addEventListener('pointerleave', onLeave);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  if (statusEl) statusEl.textContent = 'LIVE · TAP A NODE';

  /* Animation */
  const ctrl = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let clock = 0;
  let orbitTime = 0;
  let timeScale = 1;
  let prevTime = performance.now();
  const introStart = prevTime;

  function bezier(out, p0, c, t) {
    // Quadratic curve from the node (p0) to the core centre (origin)
    const u = 1 - t;
    return out.set(
      u * u * p0.x + 2 * u * t * c.x,
      u * u * p0.y + 2 * u * t * c.y,
      u * u * p0.z + 2 * u * t * c.z,
    );
  }

  function animate(now) {
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;
    const live = !reduceMotion;
    if (live) clock += dt;
    timeScale += ((focusId === 'core' ? 1 : 0.28) - timeScale) * 0.06;
    if (live) orbitTime += dt * timeScale;
    const intro = live ? easeOutCubic(Math.min(1, (now - introStart) / 1800)) : 1;

    if (live && !isDragging) {
      targetRotY += dt * 0.12 * timeScale + rotVelY;
      targetRotX = Math.max(-0.6, Math.min(0.7, targetRotX + rotVelX));
      rotVelX *= 0.92;
      rotVelY *= 0.92;
    }
    const scrollFactor = Math.min(window.scrollY / 600, 1);
    rig.rotation.x += (targetRotX + pointerY * 0.1 + scrollFactor * 0.15 - rig.rotation.x) * 0.08;
    rig.rotation.y += (targetRotY + pointerX * 0.2 - rig.rotation.y) * 0.08;
    rig.scale.setScalar(0.82 + 0.18 * intro);

    // Core
    const coreEmph = focusId === 'core' || hoverId === 'core';
    coreUniforms.uTime.value = clock;
    coreUniforms.uGlow.value += ((coreEmph ? 1.1 : 0.8) - coreUniforms.uGlow.value) * 0.08;
    coreScale += ((coreEmph ? 1.04 : 0.94) - coreScale) * 0.08;
    core.scale.setScalar(CORE_SIZE * coreScale * (0.6 + 0.4 * intro) + (live ? Math.sin(clock * 1.6) * 0.01 : 0));
    coreGlow.material.opacity = (coreEmph ? 0.42 : 0.3) * intro * glowBoost;
    haloRing.rotation.y = clock * 0.25;
    haloRing.material.opacity = 0.55 * intro;
    gridUniforms.uTime.value = clock;
    gridUniforms.uOpacity.value = (isLight ? 0.45 : 0.6) * intro;
    starUniforms.uTime.value = clock;
    stars.rotation.y = -clock * 0.02;

    // Satellites + links
    const dimOthers = focusId !== 'core';
    let focusSat = null;
    sats.forEach((s) => {
      const a = orbitTime * s.spec.speed + s.spec.phase;
      const r = s.spec.radius * (0.3 + 0.7 * intro);
      s.local.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      s.body.position.copy(s.local);
      s.rigPos.copy(s.local).applyQuaternion(s.orbit.quaternion);

      const isFocus = focusId === s.spec.id;
      if (isFocus) focusSat = s;
      const emph = isFocus || hoverId === s.spec.id;
      const dim = dimOthers && !emph ? 0.4 : 1;
      s.scale += ((emph ? 1.5 : 1) - s.scale) * 0.12;
      s.body.scale.setScalar(s.scale);
      s.sphereMat.emissiveIntensity = emph ? 1.5 : 0.85;
      s.glow.material.opacity = (emph ? 0.95 : 0.55) * dim * intro * glowBoost;
      s.path.material.opacity = (emph ? 0.75 : 0.26) * dim * intro;
      s.linkUniforms.uOpacity.value = (emph ? 1 : 0.6) * dim * intro;
      s.linkUniforms.uTime.value = clock;

      // Curved link arcing up from the node into the core
      ctrl.copy(s.rigPos).multiplyScalar(0.5);
      ctrl.y += 0.9 + s.spec.radius * 0.1;
      const posAttr = s.linkGeo.getAttribute('position');
      for (let i = 0; i < LINK_POINTS; i++) {
        bezier(tmp, s.rigPos, ctrl, i / (LINK_POINTS - 1));
        posAttr.setXYZ(i, tmp.x, tmp.y, tmp.z);
      }
      posAttr.needsUpdate = true;

      // Packet sprite rides the same "request" pulse the link shader draws
      const head = (clock * s.linkUniforms.uSpeed.value + s.linkUniforms.uOffset.value) % 1;
      bezier(s.packet.position, s.rigPos, ctrl, head);
      s.packet.material.opacity = Math.sin(head * Math.PI) * (emph ? 1 : 0.7) * dim * intro * glowBoost;
    });

    // Ripple pulse around the focused element
    const phase = live ? (clock * 0.6) % 1 : 0.3;
    if (focusSat) {
      ripple.position.copy(focusSat.rigPos);
      ripple.material.color.setHex(focusSat.spec.color);
      ripple.scale.setScalar(0.55 * (1 + phase * 1.8));
    } else {
      ripple.position.set(0, 0, 0);
      ripple.material.color.setHex(0x60a5fa);
      ripple.scale.setScalar(1.9 * (1 + phase * 0.9));
    }
    ripple.material.opacity = Math.pow(1 - phase, 1.5) * 0.6 * intro * glowBoost;

    renderer.render(scene, camera);

    // Project labels: the focused satellite, plus whatever is hovered (the core only on hover, to keep the idle view clean)
    NODE_SPECS.forEach((spec, i) => {
      const el = labels[spec.id];
      const on = intro > 0.85 && (spec.id === hoverId || (spec.id === focusId && i > 0));
      el.classList.toggle('is-on', on);
      if (!on) return;
      if (i === 0) tmp.set(0, 1.05, 0);
      else tmp.copy(sats[i - 1].rigPos);
      rig.localToWorld(tmp);
      tmp.project(camera);
      const x = Math.max(90, Math.min(vw - 90, (tmp.x * 0.5 + 0.5) * vw));
      const y = Math.max(96, (-tmp.y * 0.5 + 0.5) * vh);
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, calc(-100% - 14px))`;
    });
  }

  const stopLoop = visibilityLoop(canvas, (now) => {
    // After a pause, resume from the current time instead of jumping ahead.
    if (now - prevTime > 250) prevTime = now;
    animate(now);
  });

  return () => {
    stopLoop();
    ro.disconnect();
    themeObs.disconnect();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onHover);
    canvas.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    labelLayer.remove();
    scene.traverse((obj) => {
      obj.geometry?.dispose();
      obj.material?.dispose();
    });
    [glowTex, ringTex, dotTex].forEach((t) => t.dispose());
    renderer.dispose();
  };
}

/* ---------- Graceful 2D Canvas Spatial Fallback ---------- */
function init2DFallback(canvas, reduceMotion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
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

  }

  let stopLoop = () => {};
  if (reduceMotion) draw();
  else stopLoop = visibilityLoop(canvas, draw);

  return () => {
    stopLoop();
    ro.disconnect();
  };
}
