// A camera with a real lens, for three.js films drawn frame by frame.
//
// One WebGL render has a pinhole camera, a light with no size and a frozen instant, and that is
// most of what makes it look like plastic. Here a frame is the average of many renders, and between
// them the camera moves across its lens, the lights move across their own size and the clock moves
// across the open shutter. Focus blur, soft shadows, motion blur and smooth edges all come from
// that one loop.
//
//   const draw = makeLens({ renderer, scene, camera, width: 1920, height: 1080 });
//   draw(t, { pose, focus, aperture: 2, shutter: 1 / 60, lights: [{ light: sun, size: 20 }] });
//
// pose(t)   puts everything where it belongs at time t, the camera included. It must depend on t alone.
// focus     the point that is sharp, a Vector3 or a function of t
// aperture  radius of the lens in scene units: 0 is all sharp, more is more blur
// shutter   how long the shutter is open, in seconds: 0 freezes the motion
// lights    each light and how far it wanders: 0 is a hard edge, more is a softer one
// samples   renders per frame: about 8 for a look, 48 for a clean film
//
// `finish` is the look, in GLSL: it gets the linear colour `c` and the place `v` (0 to 1) and leaves
// a colour between 0 and 1. The default is a plain filmic curve. Write your own for your film.
import * as THREE from 'three';

const FILMIC = 'c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);';
// A surface that writes alpha 0 (a game screen, a page of the site) is left exactly as it was drawn:
// the look below is applied to everything else only.

// Well-spread numbers between 0 and 1, the same ones every time, so a frame can be drawn again exactly.
const spread = (i, base) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); } return r; };
const onDisk = (a, b) => { const r = Math.sqrt(a), th = b * Math.PI * 2; return [r * Math.cos(th), r * Math.sin(th)]; };

export function makeLens({ renderer, scene, camera, width, height, samples = 48, finish = FILMIC }) {
  const gl = renderer.getContext(); gl.getExtension('EXT_float_blend');
  const target = (type, depthBuffer) => new THREE.WebGLRenderTarget(width, height, { type, depthBuffer });
  const one = target(THREE.HalfFloatType, true), sum = target(THREE.FloatType, false);

  const flat = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; flat.add(quad);
  const shader = (uniforms, body, more) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, ...more,
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `uniform sampler2D map; uniform float k; varying vec2 v; void main() { ${body} }` });
  // The min() stops one very bright glint from leaving a speck in the average.
  const add = shader({ map: { value: one.texture }, k: { value: 1 } }, 'vec4 s = texture2D(map, v); gl_FragColor = vec4(min(s.rgb, vec3(24.)) * k, s.a * k);', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const show = shader({ map: { value: sum.texture }, k: { value: 1 } }, `vec4 s = texture2D(map, v); vec3 raw = s.rgb, c = s.rgb; ${finish} c = clamp(mix(raw, c, clamp(s.a, 0., 1.)), 0., 1.);
    gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)), 1.);`);
  const pass = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(flat, flatCam); };

  const ahead = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), eye = new THREE.Vector3();
  return function draw(t, { pose, focus, aperture = 0, shutter = 0, lights = [], samples: n = samples }) {
    const autoClear = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(sum); renderer.setClearColor(0, 0); renderer.clear(); add.uniforms.k.value = 1 / n;
    for (let i = 1; i <= n; i++) {
      const at = Math.max(0, t + (spread(i, 2) - .5) * shutter); pose(at);

      // Step across the lens, and shear the picture back so the point in focus stays still.
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(); eye.copy(camera.position);
      camera.getWorldDirection(ahead); right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      const sharp = typeof focus === 'function' ? focus(at) : focus, far = sharp ? sharp.clone().sub(eye).dot(ahead) : 1;
      const [dx, dy] = onDisk((i * .7548777) % 1, (i * .5698403) % 1).map((x) => x * (sharp ? aperture : 0));
      camera.position.addScaledVector(right, dx).addScaledVector(up, dy); camera.updateMatrixWorld();
      const p = camera.projectionMatrix.elements;
      p[8] += -p[0] * dx / far + (spread(i, 3) - .5) * 2 / width; p[9] += -p[5] * dy / far + (spread(i, 5) - .5) * 2 / height;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

      const homes = lights.map(({ light }) => light.position.clone());
      lights.forEach(({ light, size }, j) => { const [a, b] = onDisk((i * .6180340 + j * .37) % 1, spread(i, 7 + 4 * j)); light.position.x += a * size; light.position.y += b * size; light.position.z -= a * size; });

      renderer.setRenderTarget(one); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera); pass(add, sum);
      camera.position.copy(eye); lights.forEach(({ light }, j) => light.position.copy(homes[j]));
    }
    camera.updateProjectionMatrix(); pass(show, null); renderer.autoClear = autoClear;
  };
}
