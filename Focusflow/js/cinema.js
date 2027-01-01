/**
 * Focusflow/js/cinema.js — Nexora V11.0 Flagship Cinema Launch Engine
 * • Auto-plays assets/themes/<id>/launch.mp4 when present, blending seamlessly into the Study Timer
 * • Real Three.js PBR metallic 3D scenes + UnrealBloomPass (Arc Reactor, F1 Gantry, Continental Coin, Tourbillon, Prism)
 * • GLSL ES 1.00 NaN-safe volumetric FBM shaders (drift smoke, rocket exhaust + cryo steam, Spider-Sense distortion, Gargantua, mercury, gunsmoke, embers, ink mist)
 * • Strict WebGL context, geometry, material, composer & GSAP timeline disposal on close/skip
 */
(function () {
  'use strict';

  let activeCancel = null;

  function hexToRgb01(hex) {
    const h = String(hex || '#C8B48E').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    if (!Number.isFinite(n)) return [0.78, 0.71, 0.56];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function hexToInt(hex, fallback = 0xc8b48e) {
    const h = String(hex || '').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return Number.isFinite(n) ? n : fallback;
  }

  /* -------------------- GLSL ES 1.00 NaN-Safe Volumetric Shader -------------------- */
  const VERT_SRC = 'attribute vec2 a;varying vec2 v;void main(){v=a*0.5+0.5;gl_Position=vec4(a,0.0,1.0);}';

  const FRAG_SRC = `
    precision mediump float;
    varying vec2 v;
    uniform float uT;
    uniform float uP;
    uniform vec2 uR;
    uniform vec3 uC1;
    uniform vec3 uC2;
    uniform float uMode;

    float sq(float x){ return x * x; }
    float safePow(float x, float e){ return pow(max(0.0001, x), e); }
    float h21(vec2 p){
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float ns(vec2 p){
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
        mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float fbm(vec2 p){
      float s = 0.0, a = 0.52;
      mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
      for(int i = 0; i < 5; i++){
        s += a * ns(p);
        p = m * p * 2.03 + vec2(1.7, -1.2);
        a *= 0.5;
      }
      return s;
    }

    void main(){
      vec2 uv = (gl_FragCoord.xy - 0.5 * uR) / max(1.0, min(uR.x, uR.y));
      float r = length(uv);
      float env = 1.0 - smoothstep(0.70, 1.0, uP);
      vec2 q = vec2(
        fbm(uv * 2.1 + vec2(uT * 0.22, -uT * 0.28)),
        fbm(uv * 2.1 + vec2(5.2, 1.3) + uT * 0.16)
      );
      vec3 col = vec3(0.0);
      float alpha = 0.0;

      if (uMode < 0.5) {
        // Mode 0: F1 Pitwall / Porsche volumetric tire drift smoke + ERS rush streaks
        float go = smoothstep(0.40, 0.58, uP);
        vec2 sw = uv * 2.3 + 1.45 * q + vec2(0.0, -uP * 1.45);
        float d = fbm(sw);
        float band = smoothstep(0.95, 0.05, v.y - uP * 0.48);
        float clear = smoothstep(0.56, 0.96, uP) * exp(-r * r * 2.2);
        float smoke = clamp((d * 1.45 - 0.34) * go * band * 1.15 - clear * 0.85, 0.0, 0.90);
        float ang = atan(uv.y, uv.x);
        float streak = smoothstep(0.94, 1.0, sin(ang * 26.0 + fbm(vec2(ang * 6.0, uT * 0.4)) * 3.0))
                     * smoothstep(0.18, 0.72, r) * go * (1.0 - smoothstep(0.68, 0.96, uP));
        vec3 sCol = mix(vec3(0.16, 0.18, 0.22), vec3(0.86, 0.89, 0.95), smoothstep(0.30, 0.84, d));
        col = mix(sCol, uC1 * 1.25, smoothstep(0.62, 0.95, d) * 0.25) * smoke
            + mix(uC1, vec3(0.35, 0.82, 1.0), 0.35) * streak * 0.85;
        alpha = clamp(max(smoke, streak * 0.8) * env, 0.0, 0.94);
      } else if (uMode < 1.5) {
        // Mode 1: Mission Control volumetric rocket exhaust plume (Mach diamonds) + cryo steam
        float ign = smoothstep(0.28, 0.46, uP);
        float steamPhase = smoothstep(0.06, 0.44, uP);
        float yFromNozzle = max(0.0, 0.56 - v.y);
        float coneW = 0.03 + yFromNozzle * 0.48;
        float turb = fbm(vec2(uv.x * 5.2, uv.y * 2.6 - uT * 4.4) + q * 1.35);
        float shock = 0.5 + 0.5 * sin(yFromNozzle * 38.0 - uT * 18.0);
        float plumeMask = exp(-sq(uv.x / max(0.025, coneW)) * 2.4) * smoothstep(0.62, 0.46, v.y) * smoothstep(0.0, 0.35, yFromNozzle + 0.08);
        float fire = clamp(plumeMask * (0.7 + turb * 1.25 + shock * 0.28) * ign * 1.5, 0.0, 1.0);
        vec3 fCol = mix(vec3(0.92, 0.26, 0.04), vec3(1.0, 0.72, 0.28), smoothstep(0.22, 0.62, fire));
        fCol = mix(fCol, vec3(1.0, 0.98, 0.90), smoothstep(0.66, 0.96, fire));
        vec2 billow = vec2(uv.x * 1.6 - sign(uv.x) * uT * 0.55, uv.y * 2.4 + uT * 0.35);
        float stmD = fbm(billow * 1.9 + q * 1.6);
        float stmMask = smoothstep(0.72, 0.04, v.y) * smoothstep(0.04, 0.52, abs(uv.x) + (1.0 - v.y) * 0.25);
        float stm = clamp((stmD * 1.48 - 0.36) * steamPhase * stmMask * 1.25, 0.0, 0.92);
        vec3 stmCol = mix(vec3(0.62, 0.68, 0.76), vec3(0.98, 0.86, 0.72), fire * 0.55 + ign * 0.16);
        col = (mix(stmCol * stm, fCol, fire) + vec3(1.0, 0.58, 0.22) * exp(-r * r * 3.8) * ign * 0.38) * env;
        alpha = clamp(max(fire, stm) * env, 0.0, 0.96);
      } else if (uMode < 2.5) {
        // Mode 2: Event Horizon Gargantua gravitational lensing + Doppler accretion disk
        float a = atan(uv.y, uv.x);
        float holeR = 0.235;
        float photon = exp(-sq((r - holeR - 0.028) * 26.0)) * 1.5;
        vec2 duv = vec2(uv.x * 0.88, uv.y * 4.4 + sin(uv.x * 4.5) * 0.05);
        float swirl = fbm(vec2(a * 2.2 + uT * 1.9, r * 11.0));
        float disk = exp(-sq((length(duv) - 0.44) * 6.8)) * (0.52 + swirl * 0.92);
        float warpTop = exp(-sq((length(vec2(uv.x * 1.02, uv.y * 1.12 - 0.06)) - 0.31) * 14.0)) * smoothstep(-0.04, 0.26, uv.y) * (0.5 + 0.5 * swirl);
        float doppler = clamp(0.68 + 0.62 * (-uv.x * 1.65), 0.32, 1.48);
        float hole = 1.0 - smoothstep(holeR - 0.015, holeR + 0.015, r);
        vec3 dCol = mix(vec3(0.86, 0.42, 0.10), vec3(1.0, 0.93, 0.76), smoothstep(0.25, 0.95, (disk + warpTop) * doppler));
        float stars = smoothstep(0.985, 1.0, h21(floor(uv * 160.0))) * (1.0 - hole) * 0.55;
        col = dCol * (disk + warpTop * 0.9) * doppler * 1.35 + vec3(1.0, 0.92, 0.76) * photon + vec3(stars);
        col = mix(col, vec3(0.01, 0.01, 0.015), hole);
        alpha = clamp((disk * 1.15 + warpTop + photon + hole * 0.98 + stars) * env, 0.0, 1.0);
      } else if (uMode < 3.5) {
        // Mode 3: Palette Pure / Architectural Champagne Prism Caustics
        float d1 = fbm(uv * 1.7 + q * 0.8 + uT * 0.16);
        float r1 = exp(-sq(uv.y - uv.x * 0.24) * 26.0) * smoothstep(-0.25, 0.55, uv.x);
        float r2 = exp(-sq(uv.y - uv.x * 0.52) * 22.0) * smoothstep(-0.18, 0.55, uv.x);
        float rIn = exp(-sq(uv.y + uv.x * 0.30) * 34.0) * smoothstep(0.14, -0.55, uv.x);
        float bokeh = smoothstep(0.76, 0.93, fbm(uv * 5.0 - uT * 0.20)) * 0.36;
        col = (vec3(1.0, 0.98, 0.92) * rIn * 0.95 + uC1 * r1 * (1.1 + d1 * 0.5) + uC2 * r2 * (0.95 + d1 * 0.45) + mix(uC1, uC2, 0.5) * bokeh) * smoothstep(0.0, 0.25, uP) * env;
        alpha = clamp((max(max(r1, r2), rIn) * 0.86 + bokeh) * env, 0.0, 0.92);
      } else if (uMode < 4.5) {
        // Mode 4: Liquid Obsidian specular mercury waves
        float w = fbm(uv * 2.7 + q * 1.7 + vec2(uT * 0.28, -uT * 0.24));
        float spec = safePow(smoothstep(0.40, 0.88, w), 2.8);
        float ripple = 0.5 + 0.5 * sin(r * 26.0 - uP * 15.0 + w * 6.0);
        col = mix(vec3(0.05, 0.06, 0.08), vec3(0.92, 0.94, 0.98), spec * 0.96 + ripple * 0.20) * env;
        alpha = clamp((0.30 + spec * 0.68) * smoothstep(0.0, 0.18, uP) * env, 0.0, 0.95);
      } else if (uMode < 5.5) {
        // Mode 5: Abyssal Monarch holographic mana aura
        float d = fbm(uv * 2.3 + q * 1.75 + vec2(0.0, -uT * 0.62));
        float rise = smoothstep(1.0, 0.02, v.y - uP * 0.36);
        float edge = smoothstep(0.42, 0.84, d) * rise;
        col = mix(uC1 * 1.0, uC2 * 1.4, smoothstep(0.60, 0.92, d)) * edge * 1.35;
        alpha = clamp(d * rise * 1.15 * env, 0.0, 0.92);
      } else if (uMode < 6.5) {
        // Mode 6: Damascus Forge / Nixie Lab molten heat & ember glow
        float d = fbm(uv * 2.5 + q * 1.5 - vec2(0.0, uT * 0.50));
        float ember = safePow(smoothstep(0.52, 0.88, d), 2.2) * smoothstep(0.95, 0.02, v.y);
        col = mix(vec3(0.28, 0.24, 0.24) * d * 0.55, mix(uC1, vec3(1.0, 0.90, 0.64), ember) * 1.42, ember);
        alpha = clamp((d * 0.78 + ember * 0.92) * smoothstep(0.04, 0.32, uP) * env, 0.0, 0.92);
      } else if (uMode < 7.5) {
        // Mode 7: Spider-Man Spider-Sense chromatic distortion pulse + atmospheric dusk
        float waveR = max(0.02, (uP - 0.14) * 1.55);
        float ring = exp(-sq((r - waveR) * 14.0)) * smoothstep(0.14, 0.30, uP);
        float waveR2 = max(0.02, (uP - 0.24) * 1.40);
        float ring2 = exp(-sq((r - waveR2) * 18.0)) * smoothstep(0.24, 0.36, uP);
        float haze = fbm(uv * 2.4 + q * 0.9 + vec2(-uT * 0.22, uT * 0.12));
        col = vec3(0.92, 0.20, 0.20) * ring * 1.25 + vec3(0.38, 0.68, 0.96) * ring2 * 1.05 + mix(uC1, uC2, haze) * haze * 0.26;
        alpha = clamp((ring * 0.75 + ring2 * 0.55 + haze * 0.32) * env, 0.0, 0.86);
      } else if (uMode < 8.5) {
        // Mode 8: Crimson Tactical gunsmoke drift after katana slash
        float sl = smoothstep(0.22, 0.44, uP);
        float d = fbm(uv * 2.6 + q * 1.65 + vec2(uT * 0.22, -uT * 0.18));
        float diag = exp(-sq((uv.y - uv.x * 0.55) * 4.5));
        float smoke = clamp((d * 1.38 - 0.32) * sl * (0.45 + diag * 0.85), 0.0, 0.88);
        col = mix(vec3(0.18, 0.16, 0.18), vec3(0.76, 0.78, 0.82), smoothstep(0.35, 0.88, d)) * smoke
            + uC1 * diag * exp(-uP * 3.0) * 0.65;
        alpha = clamp(smoke * env, 0.0, 0.90);
      } else {
        // Mode 9: Atmospheric drifting mist / sand / ink (Kyoto, Amber Dune, F22, Noir, Iron, etc.)
        float d = fbm(vec2(uv.x * 2.3 - uT * 0.95, uv.y * 2.6 + uT * 0.16) + q * 1.35);
        float glow = exp(-r * r * 2.3) * 0.42;
        col = mix(uC1, uC2, smoothstep(0.32, 0.82, d)) * (d * 0.90 + glow) * env;
        alpha = clamp((d * 0.82 + glow * 0.5) * smoothstep(0.0, 0.22, uP) * env, 0.0, 0.85);
      }

      gl_FragColor = vec4(col, alpha);
    }
  `;

  function createGlEngine(cvs, theme, modeIdx) {
    const gl = cvs.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false });
    if (!gl) return null;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return null;
    }

    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const locA = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(locA);
    gl.vertexAttribPointer(locA, 2, gl.FLOAT, false, 0, 0);

    const uT = gl.getUniformLocation(prog, 'uT');
    const uP = gl.getUniformLocation(prog, 'uP');
    const uR = gl.getUniformLocation(prog, 'uR');
    const uC1 = gl.getUniformLocation(prog, 'uC1');
    const uC2 = gl.getUniformLocation(prog, 'uC2');
    const uMode = gl.getUniformLocation(prog, 'uMode');

    const c1 = hexToRgb01(theme.dot);
    const c2 = hexToRgb01(theme.sec);
    gl.uniform3f(uC1, c1[0], c1[1], c1[2]);
    gl.uniform3f(uC2, c2[0], c2[1], c2[2]);
    gl.uniform1f(uMode, modeIdx);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    return {
      render(tSec, p) {
        gl.viewport(0, 0, cvs.width, cvs.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(uT, tSec);
        gl.uniform1f(uP, p);
        gl.uniform2f(uR, cvs.width, cvs.height);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      dispose() {
        try {
          gl.deleteBuffer(buf);
          gl.deleteProgram(prog);
          gl.deleteShader(vs);
          gl.deleteShader(fs);
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch (_) {}
      }
    };
  }

  function shaderModeForTheme(id) {
    if (id === 'f1-pitwall' || id === 'porsche-gt') return 0;
    if (id === 'mission-control') return 1;
    if (id === 'event-horizon') return 2;
    if (id === 'none') return 3;
    if (id === 'liquid-obsidian') return 4;
    if (id === 'abyssal-monarch') return 5;
    if (id === 'damascus-forge' || id === 'nixie-lab') return 6;
    if (id === 'spider-man') return 7;
    if (id === 'crimson-tactical') return 8;
    return 9;
  }

  /* -------------------- Real Three.js PBR + Bloom 3D Centerpiece Engine -------------------- */
  function createThreeStage(canvas, theme, width, height) {
    const THREE = window.THREE;
    const A = window.THREE_ADDONS;
    if (!THREE) return null;

    const supports3D = ['crimson-alloy', 'f1-pitwall', 'velvet-coin', 'swiss-horology', 'none'].includes(theme.id);
    if (!supports3D) return null;

    let renderer = null;
    let composer = null;
    let bloomPass = null;
    const disposables = [];

    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch (_) {
      return null;
    }

    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping || THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.25;

    const scene = new THREE.Scene();
    const aspect = width / Math.max(1, height);
    const fovDeg = 42;
    const camera = new THREE.PerspectiveCamera(fovDeg, aspect, 0.1, 100);
    const halfTanV = Math.tan(((fovDeg * 0.5) * Math.PI) / 180);
    const halfTanH = halfTanV * aspect;
    const targetSpanW = theme.id === 'f1-pitwall' ? 4.9 : 3.9;
    const fitZ = Math.max(5.4, (targetSpanW * 0.5) / Math.max(0.10, halfTanH));
    camera.position.set(0, 0, fitZ);

    // Studio PBR lighting rig
    scene.add(new THREE.AmbientLight(0xffffff, 0.42));
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    keyLight.position.set(3.5, 4.5, 5.0);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(hexToInt(theme.dot, 0x38bdf8), 3.6, 22);
    rimLight.position.set(-3.2, -1.8, 3.0);
    scene.add(rimLight);
    const fillLight = new THREE.PointLight(hexToInt(theme.sec, 0x38bdf8), 2.4, 22);
    fillLight.position.set(3.2, -2.0, 2.2);
    scene.add(fillLight);

    const track = (obj) => { disposables.push(obj); return obj; };

    let updateScene = () => {};

    if (theme.id === 'crimson-alloy') {
      // Movie-accurate 3D metallic glowing Mark 85 / MK6 Arc Reactor
      const root = new THREE.Group();
      scene.add(root);

      const goldMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a84e, metalness: 0.94, roughness: 0.22 }));
      const darkTiMat = track(new THREE.MeshStandardMaterial({ color: 0x161d29, metalness: 0.88, roughness: 0.34 }));
      const coreCyanMat = track(new THREE.MeshStandardMaterial({
        color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.5, metalness: 0.2, roughness: 0.1
      }));
      const coilMat = track(new THREE.MeshStandardMaterial({
        color: 0x7dd3fc, emissive: 0x0ea5e9, emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.18
      }));

      // Outer machined bezel
      const outerTorus = new THREE.Mesh(track(new THREE.TorusGeometry(1.48, 0.13, 24, 72)), goldMat);
      root.add(outerTorus);
      const innerHousing = new THREE.Mesh(track(new THREE.TorusGeometry(1.22, 0.08, 20, 64)), darkTiMat);
      innerHousing.position.z = -0.06;
      root.add(innerHousing);

      // Backing plate
      const backPlate = new THREE.Mesh(track(new THREE.CylinderGeometry(1.46, 1.46, 0.18, 48)), darkTiMat);
      backPlate.rotation.x = Math.PI / 2;
      backPlate.position.z = -0.22;
      root.add(backPlate);

      // 10 radial palladium/vibranium coil housings
      const coilRing = new THREE.Group();
      root.add(coilRing);
      const housingGeo = track(new THREE.BoxGeometry(0.28, 0.34, 0.22));
      const stripGeo = track(new THREE.BoxGeometry(0.18, 0.22, 0.25));
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const g = new THREE.Group();
        g.position.set(Math.cos(ang) * 1.24, Math.sin(ang) * 1.24, 0.04);
        g.rotation.z = ang + Math.PI / 2;
        g.add(new THREE.Mesh(housingGeo, goldMat));
        g.add(new THREE.Mesh(stripGeo, coilMat));
        coilRing.add(g);
      }

      // Rotating inner gyro ring
      const gyroRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.95, 0.045, 16, 64)), goldMat);
      gyroRing.position.z = 0.08;
      root.add(gyroRing);

      // Inverted MK6 / MK85 Triangular Core Housing
      const triShape = new THREE.Shape();
      triShape.moveTo(0, -0.78);
      triShape.lineTo(0.72, 0.46);
      triShape.lineTo(-0.72, 0.46);
      triShape.closePath();
      const holePath = new THREE.Path();
      holePath.moveTo(0, -0.50);
      holePath.lineTo(0.47, 0.30);
      holePath.lineTo(-0.47, 0.30);
      holePath.closePath();
      triShape.holes.push(holePath);
      const triGeo = track(new THREE.ExtrudeGeometry(triShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }));
      const triMesh = new THREE.Mesh(triGeo, goldMat);
      triMesh.position.z = 0.04;
      root.add(triMesh);

      // Glowing crystalline triangle core
      const coreShape = new THREE.Shape();
      coreShape.moveTo(0, -0.49);
      coreShape.lineTo(0.46, 0.29);
      coreShape.lineTo(-0.46, 0.29);
      coreShape.closePath();
      const coreMesh = new THREE.Mesh(track(new THREE.ExtrudeGeometry(coreShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 })), coreCyanMat);
      coreMesh.position.z = 0.02;
      root.add(coreMesh);

      const coreLight = new THREE.PointLight(0x38bdf8, 0.5, 14);
      coreLight.position.set(0, 0, 1.4);
      root.add(coreLight);

      updateScene = (t, p) => {
        const power = Math.min(1, Math.max(0, (p - 0.08) / 0.58));
        const surge = p > 0.62 ? 1 + Math.sin((p - 0.62) * 14) * 0.25 : 1;
        root.rotation.y = (1 - Math.min(1, p / 0.5)) * 0.65 + Math.sin(t * 1.4) * 0.10;
        root.rotation.x = Math.cos(t * 1.1) * 0.06;
        root.scale.setScalar(0.76 + Math.min(1, p / 0.45) * 0.26 + Math.max(0, p - 0.72) * 0.55);
        coilRing.rotation.z = t * (0.45 + power * 1.4);
        gyroRing.rotation.z = -t * 1.1;
        gyroRing.rotation.x = Math.sin(t * 1.6) * 0.25;
        coreCyanMat.emissiveIntensity = (0.35 + power * 3.8) * surge;
        coilMat.emissiveIntensity = (0.2 + power * 2.4) * surge;
        coreLight.intensity = (0.4 + power * 8.0) * surge;
        if (bloomPass) bloomPass.strength = 0.35 + power * 1.15;
      };
    } else if (theme.id === 'f1-pitwall') {
      // Realistic 3D smoked-glass carbon FIA 5-light starting gantry
      const gantry = new THREE.Group();
      scene.add(gantry);
      const housingMat = track(new THREE.MeshStandardMaterial({ color: 0x151820, metalness: 0.78, roughness: 0.28 }));
      const bezelMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4252, metalness: 0.9, roughness: 0.22 }));
      const beam = new THREE.Mesh(track(new THREE.BoxGeometry(3.85, 0.78, 0.46)), housingMat);
      gantry.add(beam);

      // Overhead gantry struts
      const strutGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 2.2, 12));
      [-1.35, 1.35].forEach((sx) => {
        const st = new THREE.Mesh(strutGeo, bezelMat);
        st.position.set(sx, 1.4, -0.05);
        gantry.add(st);
      });

      const pods = [];
      const podGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 28));
      const ringGeo = track(new THREE.TorusGeometry(0.26, 0.032, 12, 32));
      for (let i = 0; i < 5; i++) {
        const mat = track(new THREE.MeshStandardMaterial({
          color: 0x220c0e, emissive: 0xff1e27, emissiveIntensity: 0.0, metalness: 0.25, roughness: 0.15
        }));
        const lens = new THREE.Mesh(podGeo, mat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(-1.4 + i * 0.7, 0, 0.23);
        const bezel = new THREE.Mesh(ringGeo, bezelMat);
        bezel.position.set(-1.4 + i * 0.7, 0, 0.24);
        const pt = new THREE.PointLight(0xff1e27, 0, 5);
        pt.position.set(-1.4 + i * 0.7, 0, 0.65);
        gantry.add(lens, bezel, pt);
        pods.push({ mat, pt });
      }
      gantry.position.y = 0.26;

      updateScene = (t, p) => {
        const litCount = p < 0.44 ? Math.min(5, Math.floor((p / 0.36) * 5) + 1) : 0;
        pods.forEach((pod, idx) => {
          const on = p < 0.44 && idx < litCount;
          pod.mat.emissiveIntensity = on ? 4.4 : 0.0;
          pod.mat.color.setHex(on ? 0xffa8a8 : 0x1c0b0d);
          pod.pt.intensity = on ? 2.6 : 0.0;
        });
        if (p < 0.44) {
          gantry.position.z = Math.sin(p * 3.14) * 0.18;
          gantry.position.y = 0.22;
          gantry.rotation.x = 0.06 - p * 0.08;
          camera.position.z = fitZ - p * (fitZ * 0.08);
        } else {
          const go = (p - 0.44) / 0.56;
          gantry.position.y = 0.22 + go * go * 6.5;
          gantry.position.z = go * go * 6.8;
          camera.position.z = fitZ * (0.96 - go * 0.28);
        }
        if (bloomPass) bloomPass.strength = p < 0.44 ? 0.95 : Math.max(0.15, 0.95 * (1 - (p - 0.44) / 0.56));
      };
    } else if (theme.id === 'velvet-coin') {
      const coin = new THREE.Group();
      scene.add(coin);
      const goldMat = track(new THREE.MeshStandardMaterial({ color: 0xe3c27d, metalness: 0.96, roughness: 0.20 }));
      const wineMat = track(new THREE.MeshStandardMaterial({ color: 0x56101e, metalness: 0.45, roughness: 0.36 }));
      const disc = new THREE.Mesh(track(new THREE.CylinderGeometry(1.18, 1.18, 0.16, 64)), goldMat);
      disc.rotation.x = Math.PI / 2;
      const rim = new THREE.Mesh(track(new THREE.TorusGeometry(1.16, 0.075, 16, 64)), goldMat);
      const innerF = new THREE.Mesh(track(new THREE.RingGeometry(0.72, 0.96, 48)), wineMat);
      innerF.position.z = 0.086;
      const innerB = innerF.clone();
      innerB.position.z = -0.086;
      innerB.rotation.y = Math.PI;
      const gem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.46, 0)), goldMat);
      gem.scale.set(0.75, 1.0, 0.28);
      coin.add(disc, rim, innerF, innerB, gem);

      updateScene = (t, p) => {
        const settle = Math.min(1, p / 0.62);
        const ease = 1 - Math.pow(1 - settle, 3);
        coin.rotation.y = (1 - ease) * Math.PI * 3.0 + Math.sin(t * 2) * 0.14;
        coin.rotation.x = (1 - ease) * 0.45;
        coin.position.y = (1 - ease) * 0.9;
        coin.scale.setScalar(0.55 + ease * 0.48 + Math.max(0, p - 0.72) * 0.45);
      };
    } else if (theme.id === 'swiss-horology') {
      const watch = new THREE.Group();
      scene.add(watch);
      const brass = track(new THREE.MeshStandardMaterial({ color: 0xd4b48c, metalness: 0.94, roughness: 0.22 }));
      const steel = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.20 }));
      const ruby = track(new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x9f1239, emissiveIntensity: 0.7, metalness: 0.3, roughness: 0.1 }));

      const bezel = new THREE.Mesh(track(new THREE.TorusGeometry(1.42, 0.08, 20, 64)), brass);
      const inner = new THREE.Mesh(track(new THREE.TorusGeometry(0.95, 0.04, 16, 48)), steel);
      const hand = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 1.24, 0.04)), steel);
      hand.position.y = 0.42;
      const handGroup = new THREE.Group();
      handGroup.add(hand);
      const pivot = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 20, 20)), ruby);
      watch.add(bezel, inner, handGroup, pivot);
      const tickGeo = track(new THREE.BoxGeometry(0.04, 0.16, 0.04));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tk = new THREE.Mesh(tickGeo, brass);
        tk.position.set(Math.sin(a) * 1.22, Math.cos(a) * 1.22, 0.02);
        tk.rotation.z = -a;
        watch.add(tk);
      }

      updateScene = (t, p) => {
        const ticks = Math.floor(p * 12);
        const targetAng = -(ticks / 12) * Math.PI * 2;
        handGroup.rotation.z += (targetAng - handGroup.rotation.z) * 0.28;
        inner.rotation.z = t * 0.9;
        watch.rotation.y = Math.sin(t * 1.2) * 0.14;
        watch.scale.setScalar(0.84 + Math.min(1, p / 0.4) * 0.18 + Math.max(0, p - 0.75) * 0.45);
      };
    } else if (theme.id === 'none') {
      // Architectural champagne & obsidian prism
      const prism = new THREE.Group();
      scene.add(prism);
      const glassMat = track(new THREE.MeshPhysicalMaterial({
        color: 0xe6d6b8, metalness: 0.25, roughness: 0.08, transmission: 0.65, thickness: 0.8, transparent: true, opacity: 0.88
      }));
      const edgeMat = track(new THREE.MeshStandardMaterial({ color: 0xd4b988, emissive: 0xc8b48e, emissiveIntensity: 0.55, metalness: 0.9, roughness: 0.18 }));
      const geo = track(new THREE.OctahedronGeometry(1.18, 0));
      const mesh = new THREE.Mesh(geo, glassMat);
      const wire = new THREE.LineSegments(track(new THREE.EdgesGeometry(geo)), track(new THREE.LineBasicMaterial({ color: 0xf6e6c4, transparent: true, opacity: 0.82 })));
      const halo = new THREE.Mesh(track(new THREE.TorusGeometry(1.62, 0.022, 12, 72)), edgeMat);
      prism.add(mesh, wire, halo);

      updateScene = (t, p) => {
        prism.rotation.y = t * 0.55;
        prism.rotation.x = 0.28 + Math.sin(t * 0.9) * 0.12;
        halo.rotation.x = Math.PI * 0.36 + t * 0.3;
        halo.rotation.y = -t * 0.4;
        prism.scale.setScalar(0.75 + Math.min(1, p / 0.45) * 0.28 + Math.max(0, p - 0.72) * 0.48);
      };
    }

    // Optional UnrealBloomPass post-processing (falls back smoothly to direct render)
    if (A?.EffectComposer && A?.RenderPass && A?.UnrealBloomPass && A?.OutputPass) {
      try {
        composer = new A.EffectComposer(renderer);
        composer.addPass(new A.RenderPass(scene, camera));
        bloomPass = new A.UnrealBloomPass(new THREE.Vector2(width, height), theme.id === 'crimson-alloy' ? 0.85 : 0.55, 0.5, 0.22);
        composer.addPass(bloomPass);
        composer.addPass(new A.OutputPass());
      } catch (_) {
        composer = null;
        bloomPass = null;
      }
    }

    return {
      render(tSec, p) {
        updateScene(tSec, p);
        if (composer) composer.render();
        else renderer.render(scene, camera);
      },
      dispose() {
        try {
          disposables.forEach((d) => { try { d.dispose?.(); } catch (_) {} });
          composer?.dispose?.();
          renderer?.dispose?.();
          renderer?.getContext?.()?.getExtension?.('WEBGL_lose_context')?.loseContext?.();
        } catch (_) {}
      }
    };
  }

  /* -------------------- Fallback Hardware SVGs (when Three.js not yet ready) -------------------- */
  function porscheChronoSvg() {
    const ticks = Array.from({ length: 48 }, (_, i) => {
      const a = -135 + (i / 48) * 270;
      const maj = i % 6 === 0;
      return `<line x1="100" y1="${maj ? 18 : 22}" x2="100" y2="30" transform="rotate(${a} 100 100)" stroke="${i >= 40 ? '#EF4444' : '#E2E8F0'}" stroke-width="${maj ? 2.4 : 1}"/>`;
    }).join('');
    return `
      <svg viewBox="0 0 200 200" width="210" height="210" aria-hidden="true">
        <circle cx="100" cy="100" r="92" fill="rgba(12,15,18,0.82)" stroke="#CBD5E1" stroke-width="3.6"/>
        <circle cx="100" cy="100" r="85" fill="none" stroke="#93C442" stroke-width="2.6"/>
        ${ticks}
        <g id="nx-porsche-needle" style="transform-origin:100px 100px;">
          <line x1="100" y1="112" x2="100" y2="28" stroke="#EF4444" stroke-width="3.2" stroke-linecap="round"/>
        </g>
        <circle cx="100" cy="100" r="8" fill="#CBD5E1"/>
      </svg>`;
  }

  function irisShutterSvg() {
    const blades = Array.from({ length: 9 }, (_, i) =>
      `<path d="M100,100 L100,14 A86,86 0 0,1 174,56 Z" fill="#111318" stroke="#334155" stroke-width="1" transform="rotate(${i * 40} 100 100)"/>`
    ).join('');
    return `
      <div class="nx-iris-wrap">
        <svg viewBox="0 0 200 200" width="210" height="210" aria-hidden="true">
          <clipPath id="nx_iris_cp"><circle cx="100" cy="100" r="86"/></clipPath>
          <circle cx="100" cy="100" r="92" fill="none" stroke="#C8B48E" stroke-width="4.5"/>
          <g clip-path="url(#nx_iris_cp)"><g class="nx-iris-spin">${blades}</g></g>
          <circle cx="172" cy="34" r="6" fill="#DC2626"/>
        </svg>
      </div>`;
  }

  /* -------------------- Launch Video Auto-Player (assets/themes/<id>/launch.mp4) -------------------- */
  function tryPlayLaunchVideo(stage, th, onDone, onFallback) {
    const list = th.launchVideos || [];
    if (!list.length) { onFallback(); return; }

    const src = list[0];
    let finished = false;
    let vid = document.createElement('video');
    vid.className = 'nx-launch-video';
    vid.src = src;
    vid.muted = false;
    vid.playsInline = true;
    vid.autoplay = true;
    vid.setAttribute('playsinline', '');
    vid.setAttribute('webkit-playsinline', '');
    vid.preload = 'auto';

    const finish = () => {
      if (finished) return;
      finished = true;
      stage.classList.add('emerging');
      onDone?.();
      setTimeout(() => {
        try { vid.pause(); vid.removeAttribute('src'); vid.load(); } catch (_) {}
        stage.classList.add('hidden');
        stage.classList.remove('emerging');
        stage.onclick = null;
        activeCancel = null;
      }, 460);
    };

    stage.className = `nx-launch-stage launch-${th.id}`;
    stage.innerHTML = `<span class="nx-launch-skip">Tap to skip</span>`;
    stage.prepend(vid);
    stage.classList.remove('hidden', 'emerging', 'shake');

    stage.onclick = finish;
    activeCancel = finish;

    vid.onerror = () => {
      if (finished) return;
      finished = true;
      activeCancel = null;
      onFallback();
    };
    vid.onended = finish;
    vid.ontimeupdate = () => {
      if (vid.duration && vid.currentTime / vid.duration >= 0.84) {
        stage.classList.add('emerging');
      }
    };

    const p = vid.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        vid.muted = true;
        vid.play()?.catch(() => {
          if (!finished) { finished = true; activeCancel = null; onFallback(); }
        });
      });
    }
  }

  /* -------------------- Master Cinema Launch Orchestrator -------------------- */
  function playLaunch(opts = {}) {
    const { theme, mediaCandidates = [], onAudio, onDone, renderCrest } = opts;
    if (typeof activeCancel === 'function') activeCancel();

    const st = window.FF?.Storage?.getState?.();
    const motion = document.documentElement.getAttribute('data-motion') || 'cinema';
    const zenPulseOn = st?.settings?.animations?.zenPulse !== false;
    const cinemaOn = st?.settings?.features?.cinemaLaunch !== false;
    const stage = document.getElementById('nx-launch-stage');

    if (!stage || !theme || motion === 'zero' || !zenPulseOn || !cinemaOn) {
      onDone?.();
      return;
    }

    const startShaderCinema = () => {
      const isCalm = motion === 'calm';
      const durMs = isCalm ? 1150 : (theme.id === 'f1-pitwall' || theme.id === 'mission-control' ? 3200 : 2900);
      const handoffFrac = 0.78;
      const W = window.innerWidth || 390;
      const H = window.innerHeight || 844;
      const cutAngDeg = (Math.atan2(-0.82 * H, W) * 180) / Math.PI;
      const useThree = ['crimson-alloy', 'f1-pitwall', 'velvet-coin', 'swiss-horology', 'none'].includes(theme.id) && Boolean(window.THREE);

      let extraPanels = '';
      let hudHtml = `<span class="nx-launch-label">${theme.toast}</span><div class="nx-launch-sub" id="nx-launch-msg">${theme.focus}</div>`;

      if (theme.id === 'f1-pitwall') {
        hudHtml = `${useThree ? '<div style="height:170px;"></div>' : `<div class="nx-f1-gantry"><div class="nx-f1-pod"></div><div class="nx-f1-pod"></div><div class="nx-f1-pod"></div><div class="nx-f1-pod"></div><div class="nx-f1-pod"></div></div>`}<span class="nx-launch-label" id="nx-launch-msg">FORMATION GRID</span>`;
      } else if (theme.id === 'crimson-alloy') {
        hudHtml = `${useThree ? '<div style="height:210px;"></div>' : ''}<span class="nx-launch-label">J.A.R.V.I.S. • MARK LXXXV</span><div class="nx-launch-sub" id="nx-launch-msg" style="font-size:1.12rem;letter-spacing:0.20em;">ARC OUTPUT 100%</div>`;
      } else if (theme.id === 'crimson-tactical') {
        extraPanels = `<div class="nx-split-panel a" id="nx-sp-a"></div><div class="nx-split-panel b" id="nx-sp-b"></div><div class="nx-katana-gleam" id="nx-kg" style="top:41%;left:-35%;width:170%;transform-origin:center center;transform:rotate(${cutAngDeg.toFixed(1)}deg) scaleX(0);"></div>`;
        hudHtml = `<span class="nx-launch-label">TACTICAL</span><div class="nx-launch-sub" id="nx-launch-msg">LOCKED IN</div>`;
      } else if (theme.id === 'kyoto-bamboo') {
        extraPanels = `<div class="nx-door l nx-door-shoji" id="nx-dl"></div><div class="nx-door r nx-door-shoji" id="nx-dr"></div>`;
      } else if (theme.id === 'obsidian-iron') {
        extraPanels = `<div class="nx-door l nx-door-vault" id="nx-dl"></div><div class="nx-door r nx-door-vault" id="nx-dr"></div>`;
      } else if (theme.id === 'velvet-coin') {
        hudHtml = `${useThree ? '<div style="height:175px;"></div>' : `<div class="nx-coin-3d">${renderCrest?.('velvet-coin', 92) || ''}</div>`}<span class="nx-launch-label">CONTINENTAL</span><div class="nx-launch-sub" id="nx-launch-msg" style="font-size:1.22rem;">CONTRACT ACTIVE</div>`;
      } else if (theme.id === 'swiss-horology') {
        hudHtml = `${useThree ? '<div style="height:190px;"></div>' : ''}<span class="nx-launch-label">SWISS HOROLOGY</span><div class="nx-launch-sub" id="nx-launch-msg">${theme.focus}</div>`;
      } else if (theme.id === 'porsche-gt') {
        hudHtml = `${porscheChronoSvg()}<span class="nx-launch-label">WEISSACH • PDK</span><div class="nx-launch-sub" id="nx-launch-msg" style="font-size:1.2rem;">LAUNCH CONTROL</div>`;
      } else if (theme.id === 'rangefinder-brass') {
        hudHtml = `${irisShutterSvg()}<span class="nx-launch-label">OPTICAL RANGEFINDER</span>`;
      } else if (theme.id === 'mission-control') {
        hudHtml = `<span class="nx-launch-label">ORBITAL FLIGHT DECK</span><div class="nx-launch-sub" id="nx-launch-msg" style="font-family:var(--font-mono);font-size:2.1rem;">T-00:03.00</div>`;
      } else if (theme.id === 'nixie-lab') {
        hudHtml = `<span class="nx-launch-label">NIXIE CATHODE BENCH</span><div class="nx-launch-sub" id="nx-launch-msg" style="font-family:var(--font-mono);font-size:2.7rem;color:#FDBA74;text-shadow:0 0 28px #EA580C;">03</div>`;
      } else if (theme.id === 'abyssal-monarch') {
        hudHtml = `<div class="nx-system-box"><span class="nx-launch-label">[ SYSTEM ]</span><div class="nx-launch-sub" id="nx-launch-msg" style="font-size:1.22rem;margin-top:0.35rem;">DAILY QUEST ACCEPTED</div></div>`;
      } else if (theme.id === 'f22-stealth') {
        hudHtml = `<span class="nx-launch-label">AN/APG-77 AVIONICS</span><div class="nx-launch-sub" id="nx-launch-msg" style="font-family:var(--font-mono);font-size:1.2rem;">RADAR LOCK ACQUIRED</div>`;
      } else if (theme.id === 'spider-man') {
        hudHtml = `<span class="nx-launch-label">SPIDER-SENSE</span><div class="nx-launch-sub" id="nx-launch-msg">PATROL MODE</div>`;
      } else if (theme.id === 'none') {
        hudHtml = `${useThree ? '<div style="height:190px;"></div>' : ''}<span class="nx-launch-label">PALETTE PURE</span><div class="nx-launch-sub" id="nx-launch-msg">DEEP FOCUS</div>`;
      }

      stage.className = `nx-launch-stage launch-${theme.id}`;
      stage.style.setProperty('--flare-c', theme.dot);
      stage.innerHTML = `
        ${mediaCandidates[0] ? `<img class="nx-launch-media" id="nx-l-media" src="${mediaCandidates[0]}" data-fallbacks="${mediaCandidates.slice(1).join('|')}" alt="" onerror="window.NexoraThemes?.nextAssetFallback?.(this)">` : ''}
        <canvas class="nx-launch-gl ${theme.id === 'event-horizon' ? 'opaque-bg' : ''}" id="nx-l-gl"></canvas>
        ${useThree ? '<canvas class="nx-launch-3d" id="nx-l-3d"></canvas>' : ''}
        <canvas class="nx-launch-fx" id="nx-l-fx"></canvas>
        <div class="nx-launch-vignette"></div>
        <div class="nx-launch-grain"></div>
        ${extraPanels}
        <div class="nx-launch-flash" id="nx-l-flash"></div>
        <div class="nx-launch-hud" id="nx-l-hud">${hudHtml}</div>
        <span class="nx-launch-skip">Tap to skip</span>`;
      stage.classList.remove('hidden', 'emerging', 'shake');

      const mediaEl = stage.querySelector('#nx-l-media');
      const glCvs = stage.querySelector('#nx-l-gl');
      const threeCvs = stage.querySelector('#nx-l-3d');
      const fxCvs = stage.querySelector('#nx-l-fx');
      const hud = stage.querySelector('#nx-l-hud');
      const flash = stage.querySelector('#nx-l-flash');
      const msgEl = stage.querySelector('#nx-launch-msg');
      const pods = stage.querySelectorAll('.nx-f1-pod');
      const pNeedle = stage.querySelector('#nx-porsche-needle');
      const dl = stage.querySelector('#nx-dl');
      const dr = stage.querySelector('#nx-dr');
      const spA = stage.querySelector('#nx-sp-a');
      const spB = stage.querySelector('#nx-sp-b');
      const kg = stage.querySelector('#nx-kg');

      const glDpr = Math.min(1.5, window.devicePixelRatio || 1);
      glCvs.width = Math.round(W * glDpr);
      glCvs.height = Math.round(H * glDpr);
      fxCvs.width = W;
      fxCvs.height = H;

      const glEngine = createGlEngine(glCvs, theme, shaderModeForTheme(theme.id));
      const threeStage = threeCvs ? createThreeStage(threeCvs, theme, W, H) : null;
      const ctx = fxCvs.getContext('2d');

      // GSAP HUD choreography entrance
      if (window.gsap && hud) {
        window.gsap.fromTo(hud, { opacity: 0, y: 14, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: 'power3.out' });
      }
      if (mediaEl) requestAnimationFrame(() => mediaEl.classList.add('on'));
      if (dl && dr) setTimeout(() => { dl.classList.add('open'); dr.classList.add('open'); }, 180);

      // Particle pools (zero circle-puff smoke — crisp ballistic sparks, silk anchors, rain, motes)
      const sparks = Array.from({ length: 64 }, () => ({
        x: W * (0.16 + Math.random() * 0.68),
        y: H * (0.36 + Math.random() * 0.28),
        vx: (Math.random() - 0.5) * 520,
        vy: -120 - Math.random() * 340,
        sz: 1.0 + Math.random() * 1.9,
        life: 0.65 + Math.random() * 0.35
      }));
      const drops = Array.from({ length: 78 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        len: 22 + Math.random() * 32,
        spd: 580 + Math.random() * 480
      }));
      const motes = Array.from({ length: 34 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.8 + Math.random() * 2.0,
        spd: 28 + Math.random() * 54,
        phase: Math.random() * Math.PI * 2
      }));

      onAudio?.(theme.id, durMs / 1000);
      const startTs = performance.now();
      let rafId = null;
      let firedFlare = false;
      let firedCut = false;
      let handoffDone = false;
      let cleaned = false;

      const triggerHandoff = () => {
        if (handoffDone) return;
        handoffDone = true;
        stage.classList.add('emerging');
        onDone?.();
      };
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        cancelAnimationFrame(rafId);
        if (window.gsap) {
          try { window.gsap.killTweensOf(hud); window.gsap.killTweensOf(kg); } catch (_) {}
        }
        threeStage?.dispose?.();
        glEngine?.dispose?.();
        stage.onclick = null;
        stage.classList.add('hidden');
        stage.classList.remove('emerging', 'shake');
        stage.innerHTML = '';
        activeCancel = null;
      };
      activeCancel = () => { triggerHandoff(); cleanup(); };
      stage.onclick = () => { triggerHandoff(); cleanup(); };

      const drawSilkStrand = (x0, y0, x1, y1, prog, sag, width, alpha) => {
        const ex = x0 + (x1 - x0) * prog;
        const ey = y0 + (y1 - y0) * prog;
        const mx = (x0 + ex) * 0.5;
        const my = (y0 + ey) * 0.5 + sag * (1 - prog * 0.4);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(248,250,252,${alpha})`;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();
        // Shimmering specular core filament
        ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, alpha * 1.15)})`;
        ctx.lineWidth = Math.max(0.6, width * 0.35);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(mx - 1.5, my - 1.5, ex, ey);
        ctx.stroke();
        ctx.restore();
      };

      const frame = (now) => {
        if (cleaned) return;
        const tSec = (now - startTs) / 1000;
        const p = Math.min(1, (now - startTs) / durMs);
        if (p >= handoffFrac && !handoffDone) triggerHandoff();

        glEngine?.render(tSec, p);
        threeStage?.render(tSec, p);
        ctx.clearRect(0, 0, W, H);

        if (theme.id === 'f1-pitwall') {
          const litCount = p < 0.44 ? Math.min(5, Math.floor((p / 0.36) * 5) + 1) : 0;
          if (!useThree) pods.forEach((pod, idx) => pod.classList.toggle('lit', p < 0.44 && idx < litCount));
          if (msgEl) msgEl.textContent = p < 0.44 ? (litCount < 5 ? 'HOLD ON CLUTCH' : 'WAIT FOR LIGHTS OUT') : 'LIGHTS OUT';
          if (p >= 0.44 && !firedFlare) {
            firedFlare = true;
            flash?.classList.add('fire');
            stage.classList.add('shake');
            mediaEl?.classList.add('rush');
            setTimeout(() => hud?.classList.add('fade-out'), 260);
          }
          if (p >= 0.44) {
            const sp = (p - 0.44) / 0.56;
            for (let i = 0; i < 8; i++) {
              const sx = W * (0.08 + i * 0.12);
              const sy = H * 1.08 - Math.pow(Math.max(0, sp), 1.35) * H * (1.18 + (i % 3) * 0.25);
              ctx.strokeStyle = i % 3 === 0 ? `rgba(56,189,248,${0.75 * (1 - sp)})` : `rgba(239,68,68,${0.82 * (1 - sp)})`;
              ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.4;
              ctx.beginPath();
              ctx.moveTo(sx, sy + 165);
              ctx.lineTo(sx + (W * 0.5 - sx) * 0.24, sy);
              ctx.stroke();
            }
          }
        } else if (theme.id === 'spider-man') {
          if (p > 0.10 && !firedFlare) { firedFlare = true; mediaEl?.classList.add('swing'); }
          const wp = Math.min(1, p / 0.46);
          const wp2 = Math.min(1, Math.max(0, (p - 0.12) / 0.42));
          drawSilkStrand(0, H, W * 0.42, H * 0.06, wp, 22, 2.8, 0.94);
          drawSilkStrand(W, H, W * 0.58, H * 0.06, wp, 22, 2.8, 0.94);
          drawSilkStrand(0, H * 0.14, W * 0.5, H * 0.48, wp2, 16, 1.5, 0.62);
          drawSilkStrand(W, H * 0.14, W * 0.5, H * 0.48, wp2, 16, 1.5, 0.62);
          drawSilkStrand(W * 0.16, 0, W * 0.5, H * 0.5, wp2, -10, 1.2, 0.45);
          drawSilkStrand(W * 0.84, 0, W * 0.5, H * 0.5, wp2, -10, 1.2, 0.45);
        } else if (theme.id === 'crimson-tactical') {
          if (p >= 0.22 && !firedCut) {
            firedCut = true;
            if (kg && window.gsap) {
              window.gsap.timeline()
                .to(kg, { scaleX: 1, duration: 0.18, ease: 'power4.out' })
                .to(kg, { opacity: 0, duration: 0.26, ease: 'power2.out' });
            } else if (kg) {
              kg.style.transition = 'transform 0.2s cubic-bezier(0.16,1,0.3,1), opacity 0.28s ease 0.14s';
              kg.style.transform = `rotate(${cutAngDeg.toFixed(1)}deg) scaleX(1)`;
              kg.style.opacity = '0';
            }
            stage.classList.add('shake');
            setTimeout(() => { spA?.classList.add('cut'); spB?.classList.add('cut'); flash?.classList.add('fire'); }, 150);
          }
          if (p >= 0.24) {
            const tSp = p - 0.24;
            ctx.lineCap = 'round';
            sparks.forEach((sp) => {
              const x = W * 0.5 + sp.vx * tSp * 0.92;
              const y = H * 0.42 + sp.vy * tSp + 460 * tSp * tSp;
              const px = x - sp.vx * 0.018;
              const py = y - (sp.vy + 920 * tSp) * 0.018;
              const a = Math.max(0, 1 - tSp / sp.life);
              ctx.strokeStyle = a > 0.5 ? `rgba(254,243,199,${a})` : `rgba(249,115,22,${a})`;
              ctx.lineWidth = sp.sz;
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(x, y);
              ctx.stroke();
            });
          }
        } else if (theme.id === 'mission-control') {
          const rem = Math.max(0, 3.0 - (p / 0.36) * 3.0);
          if (msgEl) msgEl.textContent = p < 0.36 ? `T-00:0${rem.toFixed(2)}` : 'LIFTOFF';
          if (p >= 0.36 && !firedFlare) {
            firedFlare = true;
            stage.classList.add('shake');
            flash?.classList.add('fire');
            mediaEl?.classList.add('rush');
          }
        } else if (theme.id === 'nixie-lab') {
          if (msgEl) msgEl.textContent = p < 0.20 ? '03' : p < 0.38 ? '02' : p < 0.56 ? '01' : 'IGNITE';
        } else if (theme.id === 'porsche-gt' && pNeedle) {
          const rpm = p < 0.52 ? (p / 0.52) : 0.92;
          pNeedle.style.transform = `rotate(${-135 + rpm * 270}deg)`;
          if (p >= 0.52 && !firedFlare) {
            firedFlare = true;
            flash?.classList.add('fire');
            mediaEl?.classList.add('rush');
            if (msgEl) msgEl.textContent = 'LAUNCH!';
          }
        } else if (theme.id === 'noir-kevlar') {
          ctx.strokeStyle = 'rgba(203,213,225,0.32)';
          ctx.lineWidth = 1.1;
          drops.forEach((rd) => {
            const ry = (rd.y + tSec * rd.spd) % H;
            ctx.beginPath();
            ctx.moveTo(rd.x, ry);
            ctx.lineTo(rd.x - 5, ry + rd.len);
            ctx.stroke();
          });
          if (p > 0.30 && !firedFlare) { firedFlare = true; flash?.classList.add('fire'); }
        } else if (theme.id === 'damascus-forge' || theme.id === 'obsidian-iron') {
          if (p >= 0.26 && !firedFlare) { firedFlare = true; flash?.classList.add('fire'); stage.classList.add('shake'); }
          if (p >= 0.26) {
            const tSp = p - 0.26;
            sparks.forEach((sp) => {
              const x = W * 0.5 + sp.vx * tSp;
              const y = H * 0.5 + sp.vy * tSp + 480 * tSp * tSp;
              ctx.strokeStyle = theme.id === 'damascus-forge' ? 'rgba(251,146,60,0.9)' : 'rgba(147,197,253,0.9)';
              ctx.lineWidth = sp.sz;
              ctx.beginPath();
              ctx.moveTo(x - sp.vx * 0.014, y - (sp.vy + 960 * tSp) * 0.014);
              ctx.lineTo(x, y);
              ctx.stroke();
            });
          }
        } else if (theme.id === 'f22-stealth') {
          ctx.strokeStyle = 'rgba(57,173,133,0.52)';
          ctx.lineWidth = 1.4;
          const r = Math.max(46, 140 - p * 98);
          const cx = W * 0.5, cy = H * 0.5, cr = 18;
          ctx.beginPath();
          // Corner bracket reticle
          ctx.moveTo(cx - r, cy - r + cr); ctx.lineTo(cx - r, cy - r); ctx.lineTo(cx - r + cr, cy - r);
          ctx.moveTo(cx + r - cr, cy - r); ctx.lineTo(cx + r, cy - r); ctx.lineTo(cx + r, cy - r + cr);
          ctx.moveTo(cx + r, cy + r - cr); ctx.lineTo(cx + r, cy + r); ctx.lineTo(cx + r - cr, cy + r);
          ctx.moveTo(cx - r + cr, cy + r); ctx.lineTo(cx - r, cy + r); ctx.lineTo(cx - r, cy + r - cr);
          ctx.stroke();
          if (p >= 0.44 && !firedFlare) { firedFlare = true; flash?.classList.add('fire'); mediaEl?.classList.add('rush'); }
        } else if (theme.id === 'abyssal-monarch' || theme.id === 'kyoto-bamboo' || theme.id === 'amber-dune') {
          const col = theme.id === 'abyssal-monarch' ? '56,189,248' : (theme.id === 'kyoto-bamboo' ? '220,210,175' : '251,191,36');
          motes.forEach((m) => {
            const mx = (m.x + Math.sin(tSec * 1.4 + m.phase) * 18 + (theme.id === 'amber-dune' ? tSec * m.spd * 1.8 : 0)) % W;
            const my = (m.y - tSec * m.spd + H * 2) % H;
            const a = Math.max(0, 0.72 * (1 - p * 0.75));
            ctx.fillStyle = `rgba(${col},${a.toFixed(2)})`;
            ctx.fillRect(mx, my, m.r, m.r);
          });
        }

        if (p < 1) rafId = requestAnimationFrame(frame);
        else { triggerHandoff(); setTimeout(cleanup, 540); }
      };

      rafId = requestAnimationFrame(frame);
    };

    tryPlayLaunchVideo(stage, theme, onDone, startShaderCinema);
  }

  function cancel() {
    if (typeof activeCancel === 'function') activeCancel();
  }

  window.NexoraCinema = { playLaunch, cancel };
})();
