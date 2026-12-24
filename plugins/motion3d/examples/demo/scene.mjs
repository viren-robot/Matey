// Example motion3d scene. Exports setup(ctx) -> { scene, camera, update(t) }.
// ctx gives THREE, the helper module H, the spec, and the renderer.

export default async function setup({ THREE, H, shot, renderer, width, height }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);

  // Background: full-screen shader gradient on a big inside-out sphere.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(50, 48, 24),
    H.shaderMaterial(THREE, {
      uniforms: { uTop: { value: new THREE.Color(0x0b1d3a) }, uBottom: { value: new THREE.Color(0x1b0b2e) } },
      vertex: /* glsl */ `
        varying vec3 vP;
        void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragment: /* glsl */ `
        uniform vec3 uTop; uniform vec3 uBottom; uniform float uTime; varying vec3 vP;
        void main() {
          float h = normalize(vP).y * 0.5 + 0.5;
          float shimmer = 0.02 * sin(uTime * 1.3 + vP.x * 0.2);
          gl_FragColor = vec4(mix(uBottom, uTop, h) + shimmer, 1.0);
        }`,
    }),
  );
  sky.material.side = THREE.BackSide;
  sky.material.depthWrite = false;
  scene.add(sky);

  // Lights: shared rig plus an orbiting point light.
  const key = H.standardRig(THREE, scene, { key: [6, 9, 5] });
  const orbit = new THREE.PointLight(0xff7a3d, 25, 12, 1.5);
  scene.add(orbit);

  // Ground with a canvas-painted UV texture.
  const groundTex = H.canvasTexture(THREE, (ctx, w, h) => {
    ctx.fillStyle = '#e8e4da';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c9c2b2';
    const n = 8;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if ((i + j) % 2) ctx.fillRect((i * w) / n, (j * h) / n, w / n, h / n);
    }
  });
  groundTex.repeat.set(4, 4);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), H.presets.matte(THREE, 0xffffff));
  ground.material.map = groundTex;
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Sculpted hero sphere: UV stripes shader plus noise deformation and a brush bump.
  const sculpt = H.sculptable(THREE, new THREE.SphereGeometry(1, 96, 64), {
    amplitude: 0.18, frequency: 1.6, speed: 0.35, brush: { center: [0, 1, 0], radius: 0.8, strength: 0.25 },
  });
  const hero = new THREE.Mesh(sculpt.geometry, H.presets.stripes(THREE, { a: [1, 0.45, 0.2], b: [0.12, 0.12, 0.22], freq: 10 }));
  hero.castShadow = true;
  hero.position.y = 1.4;
  scene.add(hero);

  // Layout: a row of small glass and metal spheres around the hero.
  const small = [0, 1, 2, 3, 4, 5].map((i) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 32, 24),
      i % 2 ? H.presets.metal(THREE) : H.presets.glossy(THREE, 0x4ac3a8),
    );
    m.castShadow = true;
    return m;
  });
  H.circleLayout(small, { radius: 3.2, y: 0.32 });
  small.forEach((m) => scene.add(m));

  // Camera path: orbit in, then settle on the hero.
  const cam = H.cameraPath(THREE, [
    { t: 0, pos: [0, 3.5, 9], look: [0, 1, 0], fov: 50 },
    { t: shot.duration * 0.5, pos: [6, 2.5, 4], look: [0, 1.2, 0], fov: 40 },
    { t: shot.duration, pos: [0, 2.2, 5], look: [0, 1.4, 0], fov: 35 },
  ]);

  function update(t) {
    H.setTime(sky.material, t);
    H.setTime(hero.material, t);
    sculpt.apply(t);

    orbit.position.set(Math.cos(t * 0.8) * 4, 2.5 + Math.sin(t) * 0.5, Math.sin(t * 0.8) * 4);
    small.forEach((m, i) => { m.position.y = 0.32 + Math.abs(Math.sin(t * 2 + i)) * 0.2; });

    const c = cam(t);
    camera.position.copy(c.position);
    camera.fov = c.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(c.target);
  }

  update(0);
  return { scene, camera, update };
}
