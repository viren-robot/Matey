// Second shot for the trailer example: a glass-and-metal product turntable.
// Shows layout (gridLayout), glass/metal presets, and a shader-driven backdrop.

export default async function setup({ THREE, H, shot, renderer, width, height }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
  scene.background = new THREE.Color(0x101418);

  H.standardRig(THREE, scene, { key: [-4, 7, 6], keyIntensity: 2.6 });
  const rim = new THREE.DirectionalLight(0x9fd0ff, 1.4);
  rim.position.set(6, 3, -5);
  scene.add(rim);

  // Turntable base.
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(4, 4, 0.3, 96),
    H.presets.metal(THREE, 0x3a3f48),
  );
  base.position.y = -0.15;
  base.receiveShadow = true;
  scene.add(base);

  // Layout: a 3x3 grid of glass cubes, lit from below by a shader-coloured plane.
  const cubes = [];
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.7, 0.7),
      i % 3 === 0 ? H.presets.glass(THREE) : H.presets.glossy(THREE, [0xff6b6b, 0x6bd1ff, 0xffd96b][i % 3]),
    );
    m.castShadow = true;
    cubes.push(m);
  }
  H.gridLayout(cubes, { cols: 3, spacing: 1.1 });
  cubes.forEach((c) => { c.position.y = 0.6; scene.add(c); });

  // Shader-driven backdrop plane (UV-driven gradient).
  const backdropMat = H.shaderMaterial(THREE, {
    uniforms: { uA: { value: new THREE.Color(0x1f2a44) }, uB: { value: new THREE.Color(0x0a0d14) } },
    fragment: /* glsl */ `
      uniform vec3 uA; uniform vec3 uB; uniform float uTime; varying vec2 vUv;
      void main() {
        float g = smoothstep(0.0, 1.0, vUv.y + 0.08 * sin(uTime + vUv.x * 6.0));
        gl_FragColor = vec4(mix(uB, uA, g), 1.0);
      }`,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), backdropMat);
  backdrop.position.set(0, 5, -8);
  scene.add(backdrop);

  const dolly = H.cameraPath(THREE, [
    { t: 0, pos: [0, 2.2, 8], look: [0, 0.8, 0], fov: 38 },
    { t: shot.duration, pos: [4.5, 3.4, 4], look: [0, 0.8, 0], fov: 32 },
  ]);

  function update(t) {
    H.setTime(backdropMat, t);
    base.rotation.y = t * 0.4;
    cubes.forEach((c, i) => { c.rotation.y = t * (0.6 + i * 0.05); });
    const c = dolly(t);
    camera.position.copy(c.position);
    camera.fov = c.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(c.target);
  }

  update(0);
  return { scene, camera, update };
}
