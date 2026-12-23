// 표지의 지구본. three.js로 지구, 대기, 노선, 비행기를 그린다.
import { Scene, PerspectiveCamera, WebGLRenderer, SphereGeometry, ShaderMaterial, Mesh, Vector3, Quaternion, Matrix4, TextureLoader, SRGBColorSpace, RepeatWrapping, BackSide, AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, LatheGeometry, Vector2, Shape, ExtrudeGeometry, MeshStandardMaterial, Group, DirectionalLight, HemisphereLight, CurvePath, Curve, TubeGeometry, Line, LineBasicMaterial, CylinderGeometry, RingGeometry, MeshBasicMaterial, DoubleSide, ACESFilmicToneMapping, Color } from 'three';

const rad = Math.PI / 180;
export const dirOf = (lat, lon) => new Vector3(Math.cos(lat * rad) * Math.cos(lon * rad), Math.sin(lat * rad), -Math.cos(lat * rad) * Math.sin(lon * rad));
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const slerp = (a, b, t) => {
  const w = Math.acos(clamp(a.dot(b), -1, 1));
  if (w < 1e-5) return b.clone();
  const s = Math.sin(w);
  return a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).addScaledVector(b, Math.sin(t * w) / s).normalize();
};
class Arc extends Curve {
  constructor(a, b) { super(); this.a = a; this.b = b; this.w = Math.acos(clamp(a.dot(b), -1, 1)); this.h = 0.035 + this.w * 0.13; }
  getPoint(t, out = new Vector3()) { return out.copy(slerp(this.a, this.b, t)).multiplyScalar(1.004 + this.h * Math.sin(Math.PI * t)); }
}
function makePlane() {
  const g = new Group();
  const white = new MeshStandardMaterial({ color: 0xf6f8ff, roughness: 0.35, metalness: 0.15 });
  const orange = new MeshStandardMaterial({ color: 0xff7a2f, roughness: 0.4 });
  const dark = new MeshStandardMaterial({ color: 0x1b2947, roughness: 0.3, metalness: 0.4 });
  const prof = [[0, -5.2], [0.18, -5], [0.42, -4], [0.62, -2.6], [0.66, 0], [0.66, 2.6], [0.6, 3.6], [0.42, 4.4], [0.2, 4.85], [0, 5]].map(p => new Vector2(p[0], p[1]));
  const body = new Mesh(new LatheGeometry(prof, 24), white); body.rotation.x = Math.PI / 2; g.add(body); // 앞쪽이 +z
  const slab = (pts, mat, d) => { const s = new Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return new Mesh(new ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }), mat); };
  for (const k of [1, -1]) {
    const w = slab([[0, 1.5], [k * 5.4, -1.5], [k * 5.4, -2.2], [k * 1.6, -0.9], [0, -1]], white, 0.12); w.rotation.x = Math.PI / 2; w.position.y = -0.12; g.add(w);
    const tip = slab([[0, 0], [-0.75, 0], [-0.95, 0.85], [-0.6, 0.85]], orange, 0.08); tip.rotation.y = Math.PI / 2; tip.position.set(k * 5.4, -0.15, -2.2); tip.rotation.y = -Math.PI / 2; tip.scale.x = -1; tip.position.z = -2.25; g.add(tip);
    const t = slab([[0, -3.5], [k * 2.1, -4.6], [k * 2.1, -5], [0, -4.6]], white, 0.08); t.rotation.x = Math.PI / 2; t.position.y = 0.2; g.add(t);
    const e = new Mesh(new CylinderGeometry(0.34, 0.27, 1.25, 16), dark); e.rotation.x = Math.PI / 2; e.position.set(k * 1.95, -0.52, 0.45); g.add(e);
    const ring = new Mesh(new CylinderGeometry(0.37, 0.36, 0.22, 16), white); ring.rotation.x = Math.PI / 2; ring.position.set(k * 1.95, -0.52, 1.05); g.add(ring);
  }
  const fin = slab([[-3.2, 0.4], [-4.5, 2.4], [-5.15, 2.4], [-4.8, 0.3]], orange, 0.1); fin.rotation.y = -Math.PI / 2; fin.position.x = 0.05; g.add(fin);
  const cock = new Mesh(new SphereGeometry(0.45, 16, 10), dark); cock.scale.set(0.9, 0.5, 1); cock.position.set(0, 0.3, 4); g.add(cock);
  return g;
}

export async function createGlobe(canvas, { cities, home, textures, labels, still, onPick, onTour }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0x050a18);
  const scene = new Scene(), camera = new PerspectiveCamera(32, 1, 0.01, 60);
  const loader = new TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const load = async (u, srgb) => { const t = await loader.loadAsync(u); if (srgb) t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.anisotropy = aniso; return t; };
  const [day, night, brc] = await Promise.all([load(textures.day, true), load(textures.night, true), load(textures.brc, false)]);
  const sun = new Vector3(1, 0, 0), U = { day: { value: day }, night: { value: night }, brc: { value: brc }, sun: { value: sun }, time: { value: 0 }, haze: { value: 0 } };
  const vs = 'varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv=uv; vN=normalize(position); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
  scene.add(new Mesh(new SphereGeometry(1, 128, 96), new ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: `
    uniform sampler2D day,night,brc; uniform vec3 sun; uniform float time,haze; varying vec2 vUv; varying vec3 vN,vW;
    void main(){
      vec3 N=normalize(vN), V=normalize(cameraPosition-vW), T=normalize(cross(vec3(0.,1.,0.),N)), B=cross(N,T);
      vec4 m=texture2D(brc,vUv); vec2 px=vec2(1./2048.,1./1024.);
      float hx=texture2D(brc,vUv+vec2(px.x,0.)).r-m.r, hy=texture2D(brc,vUv+vec2(0.,px.y)).r-m.r;
      float near=smoothstep(1.25,2.6,length(cameraPosition)); vec3 n=normalize(N-(T*hx+B*hy)*mix(.5,2.4,near)*smoothstep(.02,.1,m.r));
      float cl=smoothstep(.22,.95,texture2D(brc,vUv+vec2(time*.0006,0.)).b), sh=smoothstep(.22,.95,texture2D(brc,vUv+vec2(time*.0006+.0025,.001)).b);
      float s=dot(N,sun), lit=smoothstep(-.12,.4,s), dl=max(dot(n,sun),0.);
      vec3 base=texture2D(day,vUv).rgb; float sea=1.-smoothstep(.25,.6,m.g);
      base=mix(base*1.15,base*vec3(.5,.62,.62)+vec3(.0,.012,.026),sea);
      vec3 c=base*(.035+dl*2.1)*(1.-sh*.35*lit);
      float sp=pow(max(dot(reflect(-sun,N),V),0.),70.)*sea*(1.-cl);
      c+=vec3(1.,.86,.66)*sp*.2;
      c=mix(c,vec3(.93,.96,1.)*(.03+max(s,0.)*1.5),cl*.82);
      vec3 ng=texture2D(night,vUv).rgb; c+=ng*vec3(1.,.66,.36)*2.6*(1.-lit)*(1.-cl*.75);
      float rim=pow(1.-max(dot(N,V),0.),3.2);
      c+=mix(vec3(.05,.1,.28),vec3(.28,.55,1.),lit)*rim*(.35+lit*1.1);
      c+=vec3(1.,.42,.14)*rim*smoothstep(.0,.16,s+.1)*(1.-smoothstep(.05,.4,s))*.28;
      c=mix(c,vec3(.86,.91,1.),haze);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })));
  scene.add(new Mesh(new SphereGeometry(1.16, 96, 64), new ShaderMaterial({ side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { sun: { value: sun } }, vertexShader: vs, fragmentShader: `
    uniform vec3 sun; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
    void main(){ vec3 r=normalize(vW-cameraPosition); float k=dot(-cameraPosition,r); vec3 c=cameraPosition+r*k; float b=length(c);
      float g=pow(1.-clamp((b-.995)/.155,0.,1.),4.2); float l=smoothstep(-.45,.75,dot(normalize(c),sun));
      gl_FragColor=vec4(mix(vec3(.12,.22,.6),vec3(.36,.64,1.),l)*g*(.18+l*1.15),1.); }` })));
  { // 별
    const p = [], c = []; let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { const u = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - u * u), b = 0.25 + Math.pow(R(), 5) * 0.75; p.push(q * Math.cos(a) * 30, u * 30, q * Math.sin(a) * 30); c.push(b * 0.86, b * 0.92, b); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('color', new Float32BufferAttribute(c, 3));
    scene.add(new Points(g, new PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false })));
  }
  const key = new DirectionalLight(0xfff1de, 3.2); scene.add(key, key.target, new HemisphereLight(0xbcd2ff, 0x3a4a78, 1.5));
  // 도시 점과 옅은 노선
  const at = c => dirOf(c.lat, c.lon), pins = new Map();
  const dot = new RingGeometry(0, 0.0065, 24), ringG = new RingGeometry(0.011, 0.0135, 40);
  const pin = c => {
    const g = new Group(), d = at(c); g.position.copy(d).multiplyScalar(1.004); g.lookAt(d.clone().multiplyScalar(2));
    g.add(new Mesh(dot, new MeshBasicMaterial({ color: 0xffc39b, side: DoubleSide })), new Mesh(ringG, new MeshBasicMaterial({ color: 0xff7a2f, transparent: true, side: DoubleSide })));
    scene.add(g); const el = document.createElement('button'); el.type = 'button'; el.className = 'pin'; el.textContent = c.name; el.tabIndex = -1; el.addEventListener('click', () => onPick(c)); labels.appendChild(el);
    pins.set(c.id, { c, d, g, el, w: 0 }); return pins.get(c.id);
  };
  cities.forEach(pin);
  const faint = new LineBasicMaterial({ color: new Color(0xff8b4a), transparent: true, opacity: 0.2, depthWrite: false });
  cities.filter(c => c.id !== home.id && c.country !== home.country).forEach(c => scene.add(new Line(new BufferGeometry().setFromPoints(new Arc(at(home), at(c)).getPoints(60)), faint)));

  const plane = makePlane(); scene.add(plane);
  const trailMat = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { head: { value: 0 }, fade: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float head,fade; varying vec2 vUv; void main(){ if(vUv.x>head) discard; float k=1.-(head-vUv.x); gl_FragColor=vec4(vec3(1.,.42,.12)*(.75+pow(k,6.)*1.5),(.45+.55*pow(k,3.))*fade);}' });
  const trail = new Mesh(new BufferGeometry(), trailMat); trail.frustumCulled = false; scene.add(trail);

  let arc, t = 0, hold = 0, focus = null, from = home, to = null, look = at(home), cam = at(home), dist = 3.5, W = 1, H = 1, scroll = 0, dive = 0, running = false, raf = 0, last = 0, drag = { x: 0, y: 0, on: false, vx: 0 }, clock = 0;
  const tour = ['paris', 'istanbul', 'bangkok', 'sydney', 'tokyo', 'newyork', 'barcelona', 'seoul'].map(id => cities.find(c => c.id === id)); let ti = 0;
  const fly = (a, b) => { from = a; to = b; arc = new Arc(at(a), at(b)); t = 0; hold = 0; trail.geometry.dispose(); trail.geometry = new TubeGeometry(arc, 140, 0.0026, 6); if (onTour) onTour(a, b); };
  fly(home, tour[0]);
  const far = c => at(home).angleTo(at(c)) < 0.2 ? cities.find(x => x.id === 'singapore') : home;

  function pose() {
    const p = arc.getPoint(ease(t)), q = arc.getPoint(Math.min(1, ease(t) + 0.004)), b = t > 0.985 ? arc.getPoint(0.996) : p;
    const z = (t > 0.985 ? arc.getPoint(1).sub(b) : q.sub(p)).normalize(), up = p.clone().normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
    plane.position.copy(p).addScaledVector(up, 0.006);
    plane.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
    plane.rotateZ(Math.sin(clock * 0.7) * 0.07);
    const s = clamp(Math.min(t / 0.05, (1 - t) / 0.04 + 0.35), 0.35, 1) * (1 - clamp(scroll * 2.6));
    plane.scale.setScalar(0.0125 * Math.max(0.0001, s)); plane.visible = s > 0.01;
    trailMat.uniforms.head.value = ease(t); trailMat.uniforms.fade.value = (hold > 1.6 ? clamp(1 - (hold - 1.6) / 0.8) : 1) * (1 - clamp(scroll * 2.2));
  }
  function frame(dt) {
    clock += dt; U.time.value = clock;
    if (t < 1) t = Math.min(1, t + dt / clamp(arc.w * 4.6, 3, 9)); else {
      hold += dt;
      if (hold > 2.4) { if (focus) fly(far(focus), focus); else { ti = (ti + 1) % tour.length; fly(to, tour[ti]); } }
    }
    const s = clamp(Math.max(scroll, dive)), e = ease(s);
    let goal = focus ? at(focus) : plane.position.clone().normalize();
    if (focus && s < 0.02 && t < 0.92 && from !== home) goal = slerp(goal, plane.position.clone().normalize(), 0.35);
    look = slerp(look, goal, 1 - Math.exp(-dt * (focus ? 2.6 : 1.5)));
    if (!drag.on) { drag.x *= Math.exp(-dt * 0.5); drag.y *= Math.exp(-dt * 0.8); }
    // 카메라는 바라보는 곳보다 조금 남쪽에서 비스듬히 본다
    const wob = still ? 0 : Math.sin(clock * 0.16) * 0.09;
    const lat = Math.asin(clamp(look.y, -1, 1)), lon = Math.atan2(-look.z, look.x), k = 1 - e;
    const la = clamp(mix(lat - 0.2, lat - 0.05, e) + drag.y * k, -1.25, 1.25), lo = lon - 0.2 * k + (wob + drag.x) * k;
    cam = dirOf(la / rad, lo / rad);
    dist = mix(W < 760 ? 4.5 : 3.45, 1.2, Math.pow(e, 0.72));
    camera.position.copy(cam).multiplyScalar(dist);
    const eye = new Vector3(); if (e > 0.01) eye.copy(look).multiplyScalar(e * 0.9); camera.lookAt(eye);
    const ox = W < 760 ? 0 : -0.19 * W * k, oy = (W < 760 ? 0.225 * H : 0.0) * k; camera.setViewOffset(W, H, ox, oy, W, H);
    camera.updateMatrixWorld();
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    sun.copy(cam).multiplyScalar(mix(0.42, 1, e)).addScaledVector(right, mix(0.86, 0.45, e)).addScaledVector(up, 0.34).normalize();
    key.position.copy(sun).multiplyScalar(5);
    U.haze.value = clamp((s - 0.6) / 0.36);
    pose();
    // 도시 이름표: 앞면에 있고 서로 겹치지 않는 것만 보인다
    const boxes = [], list = [...pins.values()].sort((a, b) => (b.c === focus) - (a.c === focus) || (b.c === to) - (a.c === to));
    for (const p of list) {
      const face = p.d.dot(camera.position.clone().addScaledVector(p.d, -1).normalize()), pr = p.d.clone().multiplyScalar(1.01).project(camera), x = (pr.x + 1) / 2 * W, y = (1 - pr.y) / 2 * H, on = p.c === focus;
      p.g.children[1].scale.setScalar(on ? 1.5 + (still ? 0 : Math.sin(clock * 2.6) * 0.35) : 1); p.g.children[1].material.opacity = on ? 1 : 0.65; p.g.scale.setScalar(mix(on ? 1.5 : 1, 0.22, e));
      const bw = p.c.name.length * 14 + 26, hit = boxes.some(q => Math.abs(q[0] - x) < (q[2] + bw) / 2 && Math.abs(q[1] - y) < 30);
      const show = face > 0.32 && !hit && s < 0.3 && (W < 760 ? y < H * 0.5 : x > W * 0.4) && y > 70 && y < H - 30 && x < W - 20;
      if (show) boxes.push([x, y, bw]);
      p.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; p.el.classList.toggle('on', show); p.el.classList.toggle('sel', on);
    }
    renderer.render(scene, camera);
  }
  const loop = now => { raf = requestAnimationFrame(loop); const dt = clamp((now - last) / 1000 || 0.016, 0, 0.05); last = now; frame(dt); };
  const settle = () => { t = focus ? 0.62 : 0.55; for (let i = 0; i < 60; i++) { look = slerp(look, focus ? at(focus) : arc.getPoint(ease(t)).normalize(), 0.3); } drag.x = drag.y = 0; frame(0); };
  const api = {
    resize() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); if (still) settle(); },
    focus(c) {
      if (!pins.has(c.id)) pin(c); const a = to && t > 0.5 ? to : from; focus = pins.get(c.id).c;
      fly(a.id === c.id ? far(c) : a, focus); if (still) settle();
    },
    scroll(v) { scroll = v; if (still) settle(); },
    dive(ms = 1500) { return new Promise(r => { if (still || !running) return r(); const s = performance.now(); (function go(n) { dive = clamp((n - s) / ms); dive < 1 ? requestAnimationFrame(go) : r(); })(s); }); },
    reset() { dive = 0; },
    start() { if (running) return; running = true; api.resize(); if (still) return settle(); last = performance.now(); raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    turn(dx, dy, on) { drag.on = on; drag.x -= dx * 0.004; drag.y = clamp(drag.y + dy * 0.003, -0.7, 0.7); if (still) frame(0); },
    // 시험용: 특정 순간을 그린다
    peek(v) { t = v; frame(0.0001); }
  };
  return api;
}
