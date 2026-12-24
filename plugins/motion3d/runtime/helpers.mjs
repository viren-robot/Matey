// Shared helpers for motion3d scenes. Import from a scene with:
//   import * as H from '/__plugin/runtime/helpers.mjs';
// (The runner passes H in as well, so scenes usually don't need the import.)

const smooth = (a) => a * a * (3 - 2 * a); // ease in/out between keyframes

// Camera path through keyframes: [{ t, pos:[x,y,z], look:[x,y,z], fov? }].
// Positions and look targets follow Catmull-Rom splines; fov is interpolated.
// Returns a function (t) => { position, target, fov } for scene code to apply.
export function cameraPath(THREE, keys) {
  const pos = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.pos)));
  const look = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.look)));
  const n = keys.length;
  return (t) => {
    if (t <= keys[0].t) return sample(0, 0);
    if (t >= keys[n - 1].t) return sample(n - 1, 1);
    let i = 0;
    while (i < n - 2 && t >= keys[i + 1].t) i++;
    const a = smooth((t - keys[i].t) / (keys[i + 1].t - keys[i].t));
    return sample(i, a, true);
  };
  function sample(i, a, interp) {
    // Map segment index + local progress onto the spline's 0..1 parameter.
    const u = Math.min(1, (i + a) / (n - 1));
    const fovA = keys[i].fov ?? 50;
    const fovB = keys[Math.min(i + 1, n - 1)].fov ?? fovA;
    return {
      position: pos.getPoint(u),
      target: look.getPoint(u),
      fov: interp ? fovA + (fovB - fovA) * a : fovA,
    };
  }
}

// Canvas-drawn texture for UV-mapped surfaces. draw(ctx, w, h) paints it.
export function canvasTexture(THREE, draw, size = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// Hemisphere fill + one shadow-casting key light. Returns the key light so a
// scene can animate it.
export function standardRig(THREE, scene, { key = [5, 8, 4], keyIntensity = 2.2, shadowSize = 2048 } = {}) {
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x202030, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, keyIntensity);
  sun.position.set(...key);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const cam = sun.shadow.camera;
  cam.left = -10; cam.right = 10; cam.top = 10; cam.bottom = -10; cam.near = 0.5; cam.far = 40;
  scene.add(sun);
  return sun;
}

// ---- layout ----------------------------------------------------------------
// Place objects on a grid centred on the origin. items: Object3D[]; returns them.
export function gridLayout(items, { cols = Math.ceil(Math.sqrt(items.length)), spacing = 2 } = {}) {
  const rows = Math.ceil(items.length / cols);
  items.forEach((obj, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    obj.position.set((c - (cols - 1) / 2) * spacing, 0, (r - (rows - 1) / 2) * spacing);
  });
  return items;
}

// Place objects evenly on a circle of radius r in the XZ plane.
export function circleLayout(items, { radius = 3, y = 0, startAngle = 0 } = {}) {
  items.forEach((obj, i) => {
    const a = startAngle + (i / items.length) * Math.PI * 2;
    obj.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
    obj.lookAt(0, y, 0);
  });
  return items;
}

// Sample n points along a THREE.Curve and return them (for scattering or orbiting).
export function alongCurve(THREE, curve, n) {
  return Array.from({ length: n }, (_, i) => curve.getPoint(n === 1 ? 0 : i / (n - 1)));
}

// ---- material --------------------------------------------------------------
// Presets return ready-to-use materials. Custom GLSL: shaderMaterial().
// Every preset that animates reads a uTime uniform; call setTime(mat, t) per frame.
export const presets = {
  glossy: (THREE, color = 0x3a7bd5) =>
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.1 }),
  metal: (THREE, color = 0xd8d8e0) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 1 }),
  glass: (THREE) =>
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transmission: 0.9, thickness: 0.6, ior: 1.45 }),
  matte: (THREE, color = 0xcccccc) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 }),
  // Procedural surface: animated stripes driven by UVs (needs a mesh with uv attribute).
  stripes: (THREE, { a = [1, 0.4, 0.2], b = [0.1, 0.1, 0.2], freq = 12 } = {}) =>
    shaderMaterial(THREE, {
      uniforms: { uA: { value: new THREE.Vector3(...a) }, uB: { value: new THREE.Vector3(...b) }, uFreq: { value: freq } },
      fragment: /* glsl */ `
        uniform vec3 uA; uniform vec3 uB; uniform float uFreq; uniform float uTime;
        varying vec2 vUv;
        void main() {
          float s = step(0.5, fract(vUv.x * uFreq + uTime * 0.2));
          gl_FragColor = vec4(mix(uA, uB, s), 1.0);
        }`,
    }),
};

// ShaderMaterial with the uTime uniform already declared. Pass extra uniforms/glsl.
export function shaderMaterial(THREE, { vertex, fragment, uniforms = {} }) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, ...uniforms },
    vertexShader: vertex ?? /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      void main() {
        vUv = uv; vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vP = position; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: fragment ?? /* glsl */ `
      uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      void main() { gl_FragColor = vec4(vN * 0.5 + 0.5, 1.0); }`,
  });
}

export function setTime(material, t) {
  if (material.uniforms?.uTime) material.uniforms.uTime.value = t;
}

// ---- sculpting -------------------------------------------------------------
// Procedural mesh deformation. Keep the base geometry; call sculpt() per frame
// (or once) with a deterministic t. Works on any BufferGeometry with position.

// Cheap 3D value noise (deterministic, no dependencies).
export function noise3(x, y, z) {
  const h = (i, j, k) => {
    let n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const lerp = (a, b, s) => a + (b - a) * s;
  const c = (dx, dy, dz) => h(xi + dx, yi + dy, zi + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  ) * 2 - 1;
}

// Build a sculpt: returns { geometry, apply(t) } where apply displaces the
// vertices along their normals by fbm noise scaled by amplitude, optionally
// with a brush (a falloff bump at `brush.center` that pushes outward).
export function sculptable(THREE, geometry, {
  amplitude = 0.15, frequency = 1.5, speed = 0.3, brush = null,
} = {}) {
  const geo = geometry.clone();
  geo.computeVertexNormals();
  const base = geo.attributes.position.array.slice();
  const normal = geo.attributes.normal.array;
  const pos = geo.attributes.position.array;
  const count = pos.length / 3;
  const center = brush ? new THREE.Vector3(...brush.center) : null;

  function apply(t) {
    for (let i = 0; i < count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
      const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
      let d = 0, f = 1;
      for (let o = 0; o < 3; o++) { // fractal noise, three octaves
        d += noise3(bx * frequency * f + t * speed, by * frequency * f, bz * frequency * f) / f;
        f *= 2;
      }
      let push = d * amplitude;
      if (center) {
        const dist = Math.hypot(bx - center.x, by - center.y, bz - center.z);
        const r = brush.radius ?? 1;
        if (dist < r) push += (brush.strength ?? 0.3) * (1 - dist / r) ** 2;
      }
      pos[i * 3] = bx + nx * push;
      pos[i * 3 + 1] = by + ny * push;
      pos[i * 3 + 2] = bz + nz * push;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }
  apply(0);
  return { geometry: geo, apply };
}
