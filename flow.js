/* =========================================================================
   AP Studio · Liquid form (v7.0, 2026-12-03)
   The second 3D scene, between «Every interaction tells a story.» and
   «From ideas to reality.». It replaces the repeated particle sphere with a
   single obsidian form whose surface flows (simplex noise in the vertex
   shader), drawn with a bone rim light, an ember edge and fine contour lines.
   It leans and swells toward the cursor. The service labels orbit around it.

   It lives in its own box ([data-flow]) in the normal page flow, so the two
   headlines sit above and below it and can never overlap the canvas or the
   labels. It only renders while that box is on screen.
   ========================================================================= */
(function () {
  "use strict";
  var box = document.querySelector("[data-flow]");
  if (!box) return;
  var THREE = window.THREE;
  var canvas = box.querySelector("[data-flow-gl]");
  var labelBox = box.querySelector("[data-flow-labels]");
  var ringEl = box.querySelector("[data-flow-ring]");

  /* ---------------------------------------------------------------- tune */
  var LABELS = [
    ["Service", "Custom websites"], ["Film", "Video editing"], ["Service", "SaaS tools"], ["For business", "Content & media"],
    ["3D", "Three.js"], ["Core", "HTML · CSS · JS"], ["Google", "Technical SEO"],
    ["Mobile", "Responsive"], ["Content", "YouTube"], ["Social", "Instagram · X"],
    ["Coming soon", "Roblox"], ["Launch", "Hosting & domain"], ["Design", "UI / UX"]
  ];
  var BONE = [0.945, 0.933, 0.914], EMBER = [1.0, 0.416, 0.169];
  var AMP = 0.17;                      // how far the surface moves
  var SPEED = 1;                       // flow speed

  /* -------------------------------------------------------------- labels */
  var labels = [];
  if (labelBox) {
    var gA = Math.PI * (3 - Math.sqrt(5));
    LABELS.forEach(function (d, k) {
      var y = 0.86 - (k / (LABELS.length - 1)) * 1.72, r = Math.sqrt(1 - y * y), a = gA * k * 1.7;
      var el = document.createElement("div");
      el.className = "ol" + (k % 2 ? " ol--b" : "");
      el.innerHTML = "<small>" + d[0] + "</small><b>" + d[1] + "</b>";
      labelBox.appendChild(el);
      labels.push({ el: el, x: Math.cos(a) * r, y: y, z: Math.sin(a) * r });
    });
  }
  var W = 1, H = 1, unit = 100, Rx = 100, Ry = 100, small = false;
  function placeLabels(phi) {
    var cs = Math.cos(phi), sn = Math.sin(phi);
    for (var k = 0; k < labels.length; k++) {
      var L = labels[k], x = L.x * cs + L.z * sn, z = -L.x * sn + L.z * cs, depth = (z + 1) / 2;
      var px = W / 2 + x * Rx, py = H / 2 - L.y * Ry;
      // a label passing behind the form steps back so the form stays readable
      var behind = z < 0 ? 1 - Math.min(1, Math.hypot(x * Rx, L.y * Ry) / (unit * 1.25)) : 0;
      L.el.style.transform = "translate(" + px.toFixed(1) + "px," + py.toFixed(1) + "px) translate(-50%,-50%) scale(" + (0.78 + depth * 0.3).toFixed(3) + ")";
      L.el.style.opacity = ((0.2 + depth * 0.8) * (1 - behind * 0.85)).toFixed(3);
      L.el.style.zIndex = String(Math.round(depth * 10));
    }
  }
  function measure() {
    var r = box.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height); small = W < 760;
    unit = Math.min(H * 0.32, W * (small ? 0.3 : 0.26));           // radius of the form, px
    Rx = Math.min(W / 2 - (small ? 62 : 96), unit * 2.35);         // the labels' orbit stays inside the box
    Ry = Math.min(H / 2 - 30, unit * 1.5);
    if (ringEl) { ringEl.style.width = (Rx * 2) + "px"; ringEl.style.height = (Ry * 0.62) + "px"; }
  }

  function fallback() { box.classList.add("is-fallback", "is-in"); measure(); placeLabels(0.6); window.addEventListener("resize", function () { measure(); placeLabels(0.6); }); }
  if (!THREE || !canvas) { fallback(); return; }
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); }
  catch (e) { fallback(); return; }
  if (!renderer.getContext()) { fallback(); return; }
  renderer.setClearColor(0x000000, 0);

  /* -------------------------------------------------------------- shaders */
  // Simplex noise 3D — Ian McEwan / Ashima Arts (MIT)
  var NOISE = [
    "vec3 mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }",
    "vec4 mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }",
    "vec4 permute(vec4 x){ return mod289(((x * 34.0) + 1.0) * x); }",
    "vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }",
    "float snoise(vec3 v){",
    "  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);",
    "  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);",
    "  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g; vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);",
    "  vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy;",
    "  i = mod289(i);",
    "  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));",
    "  float n_ = 0.142857142857; vec3 ns = n_ * D.wyz - D.xzx;",
    "  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);",
    "  vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);",
    "  vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy; vec4 h = 1.0 - abs(x) - abs(y);",
    "  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);",
    "  vec4 s0 = floor(b0) * 2.0 + 1.0; vec4 s1 = floor(b1) * 2.0 + 1.0; vec4 sh = -step(h, vec4(0.0));",
    "  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;",
    "  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);",
    "  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));",
    "  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;",
    "  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0); m = m * m;",
    "  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));",
    "}"
  ].join("\n");
  var VERT = [
    "uniform float uTime; uniform float uAmp; uniform vec3 uMouse; uniform float uHover;",
    "varying vec3 vN; varying vec3 vView; varying float vD;",
    NOISE,
    "float field(vec3 p){",
    "  float n = snoise(p * 1.1 + vec3(0.0, uTime * 0.13, uTime * 0.09)) * 0.72",
    "          + snoise(p * 2.4 - vec3(uTime * 0.11, 0.0, uTime * 0.15)) * 0.24;",
    "  vec3 d = p - uMouse;",
    "  return n * uAmp + exp(-dot(d, d) * 2.6) * uHover * 0.3;",            // it swells toward the cursor
    "}",
    "vec3 displace(vec3 n){ return n * (1.0 + field(n)); }",
    "void main(){",
    "  vec3 n0 = normalize(position);",
    "  vec3 up = abs(n0.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);",
    "  vec3 t = normalize(cross(up, n0)); vec3 b = cross(n0, t);",
    "  float e = 0.014;",
    "  vec3 p = displace(n0);",
    "  vec3 pt = displace(normalize(n0 + t * e)); vec3 pb = displace(normalize(n0 + b * e));",
    "  vec3 nrm = normalize(cross(pt - p, pb - p));",                       // the true normal of the moving surface
    "  vD = field(n0);",
    "  vN = normalize(normalMatrix * nrm);",
    "  vec4 mv = modelViewMatrix * vec4(p, 1.0);",
    "  vView = -mv.xyz;",
    "  gl_Position = projectionMatrix * mv;",
    "}"
  ].join("\n");
  var FRAG = [
    "uniform vec3 uBone; uniform vec3 uEmber; uniform float uAlpha; uniform float uHover; uniform float uLines;",
    "varying vec3 vN; varying vec3 vView; varying float vD;",
    "void main(){",
    "  vec3 n = normalize(vN); vec3 v = normalize(vView);",
    "  float ndv = max(dot(n, v), 0.0);",
    "  float fr = pow(1.0 - ndv, 2.4);",
    "  vec3 l1 = normalize(vec3(-0.55, 0.75, 0.5)); vec3 l2 = normalize(vec3(0.8, -0.45, 0.35));",
    "  float d1 = max(dot(n, l1), 0.0); float d2 = max(dot(n, l2), 0.0);",
    "  float s1 = pow(max(dot(reflect(-l1, n), v), 0.0), 46.0); float s2 = pow(max(dot(reflect(-l2, n), v), 0.0), 22.0);",
    "  vec3 col = vec3(0.028, 0.028, 0.032);",                              // obsidian body
    "  col += uBone * (d1 * 0.085 + s1 * 0.55);",                           // cool-neutral key light
    "  col += uEmber * (d2 * 0.07 + s2 * 0.3);",                            // warm light from below
    "  col += uBone * fr * 0.5;",                                           // bone rim
    "  col += uEmber * fr * smoothstep(-0.3, 0.8, dot(n, l2)) * (0.55 + uHover * 0.5);",   // ember edge, hotter near the cursor
    "  float h = vD * uLines; float w = fwidth(h) * 1.2;",
    "  float line = 1.0 - smoothstep(0.0, w, abs(fract(h) - 0.5));",        // contour lines of the height field
    "  col += mix(uBone, uEmber, smoothstep(0.02, 0.2, vD)) * line * (0.13 + 0.42 * fr);",
    "  gl_FragColor = vec4(col, uAlpha);",
    "}"
  ].join("\n");

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  var lowPower = window.innerWidth < 760 || document.documentElement.classList.contains("is-lite");
  var geo = new THREE.IcosahedronGeometry(1, lowPower ? 22 : 40);
  var uniforms = {
    uTime: { value: 0 }, uAmp: { value: AMP }, uMouse: { value: new THREE.Vector3(0, 0, 2) }, uHover: { value: 0 },
    uBone: { value: new THREE.Vector3(BONE[0], BONE[1], BONE[2]) }, uEmber: { value: new THREE.Vector3(EMBER[0], EMBER[1], EMBER[2]) },
    uAlpha: { value: 0 }, uLines: { value: 26 }
  };
  var mat = new THREE.ShaderMaterial({ uniforms: uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, extensions: { derivatives: true } });
  var mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);

  function resize() {
    measure();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.set(0, 0, (H / 2 / unit) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
  }

  /* --------------------------------------------------------------- input */
  var ptr = null, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), sphere = new THREE.Sphere(new THREE.Vector3(), 1.08);
  var hit = new THREE.Vector3(), goal = new THREE.Vector3(0, 0, 2), inv = new THREE.Quaternion(), tiltX = 0, tiltY = 0, hoverT = 0;
  window.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" || !e.pointerType) ptr = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.documentElement.addEventListener("pointerleave", function () { ptr = null; });

  /* ---------------------------------------------------------------- loop */
  var raf = 0, visible = false, last = performance.now(), t = 0, phi = 0.6, shown = 0, lastY = window.scrollY, vel = 0;
  function kick() { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop); }
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); cancelAnimationFrame(raf); fallback(); });

  function loop() {
    if (!visible || document.hidden) return;
    raf = requestAnimationFrame(loop);
    var now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    var sy = window.scrollY; vel += ((sy - lastY) - vel) * 0.12; lastY = sy;
    var push = Math.min(Math.abs(vel), 60) / 60;                    // scrolling stirs it a little
    t += dt * SPEED * (1 + push * 1.6);
    shown += (1 - shown) * (1 - Math.exp(-dt * 2.2));

    // where is the cursor relative to the form right now (measured live, so scrolling keeps it true)
    var want = 0, mx = 0, my = 0;
    if (ptr) {
      var r = box.getBoundingClientRect();
      mx = (ptr.x - r.left) / r.width * 2 - 1; my = -((ptr.y - r.top) / r.height * 2 - 1);
      if (Math.abs(mx) < 1.15 && Math.abs(my) < 1.15) {
        ndc.set(mx, my); ray.setFromCamera(ndc, camera);
        if (ray.ray.intersectSphere(sphere, hit)) want = 1;
        else { ray.ray.closestPointToPoint(sphere.center, hit); want = 1 - Math.min(1, Math.max(0, (hit.length() - 1.08) / 1.3)); hit.normalize(); }
        inv.copy(mesh.quaternion).invert();
        goal.copy(hit).applyQuaternion(inv).normalize();
      } else { mx = 0; my = 0; }
    }
    hoverT += (want - hoverT) * (1 - Math.exp(-dt * 4));
    uniforms.uMouse.value.lerp(goal, 1 - Math.exp(-dt * 6));
    uniforms.uHover.value = hoverT;
    uniforms.uTime.value = t;
    uniforms.uAmp.value = AMP * (0.9 + push * 0.5) * (0.55 + 0.45 * shown);
    uniforms.uAlpha.value = shown;

    tiltX += (my * 0.28 - tiltX) * (1 - Math.exp(-dt * 3)); tiltY += (mx * 0.4 - tiltY) * (1 - Math.exp(-dt * 3));
    mesh.rotation.set(-tiltX + Math.sin(t * 0.17) * 0.08, t * 0.1 + tiltY, 0);
    mesh.scale.setScalar(0.86 + 0.14 * shown);

    phi += dt * (0.11 + push * 0.5);
    placeLabels(phi + tiltY * 0.5);
    renderer.render(scene, camera);
  }

  resize();
  placeLabels(phi);
  window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v) box.classList.add("is-in");
      if (v && !visible) { visible = true; kick(); } else visible = v;
    }, { rootMargin: "120px" }).observe(box);
  } else { visible = true; box.classList.add("is-in"); kick(); }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && visible) kick(); });
})();
