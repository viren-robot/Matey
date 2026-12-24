// Intro shot: a sculpted torus knot with a shader stripe texture, under an orbiting light.

export default async function setup({ THREE, H, shot, renderer, width, height }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  scene.background = new THREE.Color(0x0a0c12);

  H.standardRig(THREE, scene, { key: [4, 6, 6], keyIntensity: 2.4 });
  const orbit = new THREE.PointLight(0x7fd4ff, 30, 14, 1.6);
  scene.add(orbit);

  const sculpt = H.sculptable(THREE, new THREE.TorusKnotGeometry(1.1, 0.38, 220, 36, 2, 3), {
    amplitude: 0.12, frequency: 1.2, speed: 0.4,
  });
  const knotMat = H.presets.stripes(THREE, { a: [0.35, 0.85, 1.0], b: [0.05, 0.07, 0.14], freq: 14 });
  const knot = new THREE.Mesh(sculpt.geometry, knotMat);
  knot.castShadow = true;
  scene.add(knot);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), H.presets.matte(THREE, 0x1a1f2b));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.2;
  floor.receiveShadow = true;
  scene.add(floor);

  const cam = H.cameraPath(THREE, [
    { t: 0, pos: [0, 0.6, 7.5], look: [0, 0, 0], fov: 46 },
    { t: shot.duration, pos: [3.2, 1.8, 5.4], look: [0, 0, 0], fov: 38 },
  ]);

  function update(t) {
    H.setTime(knotMat, t);
    sculpt.apply(t);
    knot.rotation.y = t * 0.5;
    knot.rotation.x = Math.sin(t * 0.3) * 0.2;
    orbit.position.set(Math.cos(t) * 4.5, 2, Math.sin(t) * 4.5);
    const c = cam(t);
    camera.position.copy(c.position);
    camera.fov = c.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(c.target);
  }

  update(0);
  return { scene, camera, update };
}
