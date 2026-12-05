/* =========================================================================
   AP Studio · Closing piece «CREATE TO ACHIEVE» (v8.4, 2026-12-04)
   Ultra-clean rebuild of the v8.3 planet. A liquid-obsidian sphere (near
   black, clearcoat, sharp studio strips in its reflections, a faint Fresnel
   rim) with an invisible ring of floating type around it: CREATE TO ACHIEVE
   twice around the circle, a small ember dot between the repeats. The ring
   is drawn twice: the front at full strength and the part behind the sphere
   at about a fifth, so the words read through glass. Two hairline rails
   frame the type; a slightly bigger diagonal hairline turns the other way
   (a minimal astrolabe). Pure Three.js (lib/three.min.js); nothing is
   fetched, so it also works from file://. Renders only on screen; the still
   image is the fallback without WebGL.
   ========================================================================= */
(function () {
  "use strict";
  var box = document.querySelector("[data-sign]");
  if (!box) return;
  var stage = box.querySelector("[data-orb]");
  var canvas = box.querySelector("[data-orb-gl]");
  var THREE = window.THREE;
  function fallback() { box.classList.add("is-still"); }
  if (!stage || !canvas || !THREE) { fallback(); return; }

  /* ---------------------------------------------------------------- tune */
  var WORDS = "CREATE to ACHIEVE";    // drawn as RUNS below: caps, italic «to», caps
  var R_SPHERE = 1.0;
  var R_TEXT = 1.42;                  // radius of the floating type
  var RAIL_Y = 0.13;                  // the two hairline rails sit this far above and below the type's centre
  var R_ASTRO = 1.66;                 // the diagonal hairline
  var HAIR = 0.0035;                  // hairline thickness (torus tube radius)
  var TILT_X = 0.2, TILT_Z = 0.13;    // the type's orbit: a little towards the camera, rising to the right
  var TURN = 64;                      // seconds per full turn of the type
  var ASTRO_TURN = 150;               // seconds per (reverse) turn of the diagonal hairline
  var BONE = "#F2F0EC", EMBER = "#FF5500";
  var TEX_W = 4096, TEX_H = 512;      // one tile = one phrase = half the circle (repeat 2)
  var BACK_OPACITY = 0.2;

  var renderer, scene, camera, root, orbit, spinner, astro, astroSpin, sphere, sphereShader = null;
  var mats = [], geos = [], texs = [], envRT = null, typeTex = null, typeCanvas = null;
  var lost = false, built = false, visible = false, raf = 0, last = 0, spin = 0, spinV = 0, drift = 0, centreAngle = 0;
  var lastScroll = window.scrollY, seenAt = -1;
  var tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  var envRot = new THREE.Matrix3(), envEuler = new THREE.Euler(), envM4 = new THREE.Matrix4();
  var compact = Math.min(window.innerWidth, window.innerHeight) < 700;

  /* ------------------------------------------------------- the type tile */
  // One phrase, centred in a 4096 x 512 tile; the ember dot sits on the seam
  // (x = 0 and x = W), half on each edge, so it is whole when the tile repeats.
  // The tile is mapped onto half the circumference with no stretch: one canvas
  // pixel is square in world space (see the cylinder height below).
  var PX_PER_UNIT = TEX_W / (Math.PI * R_TEXT);      // ~918 px per world unit
  var TYPE_H = TEX_H / PX_PER_UNIT;                   // cylinder height that keeps pixels square (~0.56)
  // the portfolio's editorial serif; Georgia only if the web font can never load (offline)
  var SERIF = "\"Instrument Serif\"", SERIF_FALLBACK = "Georgia, \"Times New Roman\", serif";
  var fontsReady = false;

  // CREATE + italic «to» + ACHIEVE, in high-contrast serif with wide tracking
  var RUNS = [{ t: "CREATE", it: false }, { t: "to", it: true }, { t: "ACHIEVE", it: false }];
  var PHRASE_FRAC = 0.43;         // the phrase spans 43% of its half circle (about 77 degrees): it never runs into the sides

  function drawType() {
    var cv = typeCanvas || (typeCanvas = document.createElement("canvas"));
    cv.width = TEX_W; cv.height = TEX_H;
    var g = cv.getContext("2d", { willReadFrequently: true });
    g.clearRect(0, 0, TEX_W, TEX_H);
    var r = 0.0125 * PX_PER_UNIT;                    // ember dot radius
    if (fontsReady) {
      var fam = (fontsReady === "fallback" ? SERIF_FALLBACK : SERIF + ", " + SERIF_FALLBACK);
      function font(it, sz) { return (it ? "italic " : "") + "400 " + sz + "px " + fam; }
      // lay out at a reference size, then scale so the phrase fills PHRASE_FRAC of the tile
      function layout(sz) {
        var trackCap = sz * 0.2, trackIt = sz * 0.04, gap = sz * 0.42, items = [], w = 0;
        RUNS.forEach(function (run, k) {
          g.font = font(run.it, sz);
          var tr = run.it ? trackIt : trackCap;
          run.t.split("").forEach(function (c, n) {
            var cw = g.measureText(c).width;
            items.push({ c: c, it: run.it, x: w, w: cw });
            w += cw + (n < run.t.length - 1 ? tr : 0);
          });
          if (k < RUNS.length - 1) w += gap;
        });
        return { items: items, w: w };
      }
      var ref = 200, L0 = layout(ref);
      var size = Math.round(ref * (PHRASE_FRAC * TEX_W) / L0.w);
      var L = layout(size);
      g.font = font(false, size);
      var mH = g.measureText("H"), capPx = (mH.actualBoundingBoxAscent || size * 0.68);
      var x0 = (TEX_W - L.w) / 2, base = TEX_H / 2 + capPx / 2;
      // luminous metal: white at the top of the caps to warm grey at the baseline, with a faint white glow
      var grad = g.createLinearGradient(0, base - capPx, 0, base);
      grad.addColorStop(0, "#FFFFFF"); grad.addColorStop(1, "#B8B4AC");
      g.fillStyle = grad;
      g.shadowColor = "rgba(255,255,255,0.18)"; g.shadowBlur = Math.round(size * 0.09); g.shadowOffsetX = g.shadowOffsetY = 0;
      g.textBaseline = "alphabetic";
      L.items.forEach(function (it) { g.font = font(it.it, size); g.fillText(it.c, x0 + it.x, base); });
      g.shadowBlur = 0; g.shadowColor = "transparent";
    }
    // the ember dot on the seam, halfway between the end of one phrase and the start of the next
    g.fillStyle = EMBER;
    [0, TEX_W].forEach(function (cx) { g.beginPath(); g.arc(cx, TEX_H / 2, r, 0, Math.PI * 2); g.fill(); });
    // canvas colour is premultiplied: empty texels come back transparent BLACK and darken the
    // filtered glyph edges. Give them the ink colour (ember near the seam) and upload the ImageData.
    var id = g.getImageData(0, 0, TEX_W, TEX_H), d = id.data, seam = Math.ceil(r * 2.5);
    for (var y = 0, i = 0; y < TEX_H; y++) for (var xx = 0; xx < TEX_W; xx++, i += 4) {
      if (d[i + 3] === 0) { var e = xx < seam || xx >= TEX_W - seam; d[i] = e ? 255 : 242; d[i + 1] = e ? 85 : 240; d[i + 2] = e ? 0 : 236; }
    }
    if (typeTex) { typeTex.image = id; typeTex.needsUpdate = true; }
    return id;
  }

  // Draw the words only once the serif is really there, so the ring never
  // shows Arial or system-ui. Until then it carries just the ember dots.
  function whenSerif(cb) {
    var shown = 0;                                   // 0 nothing yet, 1 Georgia, 2 the real serif
    function go(mode) { var lvl = mode === true ? 2 : 1; if (lvl <= shown) return; shown = lvl; fontsReady = mode; cb(); }
    if (!document.fonts || !document.fonts.load) { go("fallback"); return; }
    // both cuts really in; check() alone says true when the stylesheet never arrived (no face matches)
    function serifIn() {
      var any = false; document.fonts.forEach(function (f) { if (/Instrument Serif/.test(f.family)) any = true; });
      return any && document.fonts.check("400 120px " + SERIF) && document.fonts.check("italic 400 120px " + SERIF);
    }
    Promise.all([document.fonts.load("400 120px " + SERIF), document.fonts.load("italic 400 120px " + SERIF)])
      .then(function () { return document.fonts.ready; })
      .then(function () { go(serifIn() ? true : "fallback"); }, function () { go("fallback"); });
    // offline (file:// without internet): after a while settle for Georgia rather than leave the ring empty;
    // if the serif still arrives later, the promise above upgrades the ring to it
    setTimeout(function () { go(serifIn() ? true : "fallback"); }, 6000);
  }


  /* --------------------------------------------------- the photo studio */
  // Black, with three clean soft-box strips: two white (a tall one and a
  // smaller one) and a thin, very dim amber strip on one side.
  // a soft box with a diffuser: full in the middle, falling off smoothly to black at every edge
  function softboxMap() {
    var N = 256, cv = document.createElement("canvas"); cv.width = cv.height = N;
    var g = cv.getContext("2d"), im = g.createImageData(N, N), d = im.data;
    function fall(u) { var e = Math.min(u, 1 - u) / 0.32; e = Math.max(0, Math.min(1, e)); return e * e * (3 - 2 * e); }
    for (var y = 0, i = 0; y < N; y++) for (var x = 0; x < N; x++, i += 4) {
      var v = Math.round(255 * fall((x + 0.5) / N) * fall((y + 0.5) / N)); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    var t = new THREE.CanvasTexture(cv); return t;
  }
  function studio() {
    var s = new THREE.Scene(); s.background = new THREE.Color(0x000000);
    var soft = softboxMap();
    function strip(w, h, x, y, z, r, gC, b) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gC, b), map: soft, side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); return m;
    }
    // HDR values: the obsidian's clearcoat only returns ~4%. ACES compresses highlights, so 0.65x the
    // v8.4 values (16 / 11) gives ~20% less peak light on screen; the boxes are a little bigger so the soft edges do not eat the light
    strip(3.0, 8.2, -4.2, 3.0, 2.6, 10.4, 10.4, 10.4);    // tall white soft box, upper left in front
    var b = strip(0.8, 4.0, 4.4, 1.6, 1.4, 7.2, 7.2, 7.2); b.rotation.z += 0.18;     // smaller white strip, right
    strip(0.3, 5.6, 4.6, -0.6, -2.6, 0.32, 0.11, 0.025);  // thin amber strip, low right behind (barely there)
    var pm = new THREE.PMREMGenerator(renderer); envRT = pm.fromScene(s, 0); pm.dispose();
    s.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    soft.dispose();
    return envRT.texture;
  }

  /* ------------------------------------------------------ liquid obsidian */
  function obsidian() {
    var m = new THREE.MeshPhysicalMaterial({
      color: 0x060606, metalness: 0.96, roughness: 0.08,
      clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.0
    });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = { value: 0 };
      sh.uniforms.uAmp = { value: 0.0075 };
      sh.uniforms.envRot = { value: envRot };
      sh.uniforms.uRim = { value: 0.3 };
      sh.uniforms.uRimSilver = { value: new THREE.Color(0xdfe3ea) };
      sh.uniforms.uRimEmber = { value: new THREE.Color(0xff5500) };
      // microscopic, slow organic breathing: the surface moves a hair and the
      // normals follow it, so the reflected strips drift like liquid glass
      var wave =
        "vec3 lp = position; float wa = 2.6 * lp.x + uTime * 0.31, wb = 2.9 * lp.y + uTime * 0.23, wc = 2.3 * lp.z + uTime * 0.27;\n";
      sh.vertexShader = "uniform float uTime;\nuniform float uAmp;\n" + sh.vertexShader
        .replace("#include <beginnormal_vertex>",
          "vec3 objectNormal = vec3( normal );\n{\n" + wave +
          "vec3 gw = vec3(2.6 * cos(wa) * sin(wb) * sin(wc), 2.9 * sin(wa) * cos(wb) * sin(wc), 2.3 * sin(wa) * sin(wb) * cos(wc));\n" +
          "objectNormal = normalize(objectNormal - uAmp * (gw - dot(gw, objectNormal) * objectNormal));\n}\n" +
          "#ifdef USE_TANGENT\nvec3 objectTangent = vec3( tangent.xyz );\n#endif\n")
        .replace("#include <begin_vertex>",
          "vec3 transformed = vec3( position );\n{\n" + wave + "transformed += normal * uAmp * sin(wa) * sin(wb) * sin(wc);\n}\n");
      // the studio turns with the pointer: rotate the reflection lookups
      var envChunk = THREE.ShaderChunk.envmap_physical_pars_fragment
        .replace("textureCubeUV( envMap, reflectVec, roughness )", "textureCubeUV( envMap, envRot * reflectVec, roughness )")
        .replace("textureCubeUV( envMap, worldNormal, 1.0 )", "textureCubeUV( envMap, envRot * worldNormal, 1.0 )");
      sh.fragmentShader = "uniform mat3 envRot;\nuniform float uRim;\nuniform vec3 uRimSilver;\nuniform vec3 uRimEmber;\n" + sh.fragmentShader
        .replace("#include <envmap_physical_pars_fragment>", envChunk)
        // a soft Fresnel rim cuts the black silhouette out of the black page;
        // a hint of the brand ember towards the lower right
        .replace("#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n{\n" +
          "  float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.2);\n" +
          "  float ew = smoothstep(0.1, 0.95, normal.x * 0.62 - normal.y * 0.78);\n" +
          "  totalEmissiveRadiance += mix(uRimSilver, uRimEmber, ew * 0.28) * fr * uRim;\n}\n");
      sphereShader = sh;
    };
    m.customProgramCacheKey = function () { return "ap-obsidian-1"; };
    return m;
  }

  /* --------------------------------------------------------------- build */
  function hairline(r, opacity) {
    var gm = new THREE.TorusGeometry(r, HAIR, 6, compact ? 220 : 360); geos.push(gm);
    var mt = new THREE.MeshBasicMaterial({ color: 0xd9dbe0, transparent: true, opacity: opacity, depthWrite: false }); mats.push(mt);
    return new THREE.Mesh(gm, mt);
  }

  function build() {
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    } catch (e) { fallback(); return false; }
    if (!renderer.getContext()) { fallback(); return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.75 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.setClearColor(0x000000, 0);
    scene = new THREE.Scene(); scene.environment = studio();
    camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
    root = new THREE.Group(); scene.add(root);

    // the sphere
    var sg = new THREE.SphereGeometry(R_SPHERE, compact ? 128 : 192, compact ? 96 : 144); geos.push(sg);
    var sm = obsidian(); mats.push(sm);
    sphere = new THREE.Mesh(sg, sm); root.add(sphere);

    // the floating type: an open cylinder, drawn twice
    typeTex = new THREE.Texture(drawType()); typeTex.needsUpdate = true;
    typeTex.colorSpace = THREE.SRGBColorSpace;
    typeTex.wrapS = THREE.RepeatWrapping; typeTex.repeat.set(2, 1);
    typeTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    typeTex.generateMipmaps = true; typeTex.minFilter = THREE.LinearMipmapLinearFilter;
    texs.push(typeTex);
    var cg = new THREE.CylinderGeometry(R_TEXT, R_TEXT, TYPE_H, compact ? 220 : 360, 1, true); geos.push(cg);
    var backMat = new THREE.MeshBasicMaterial({ map: typeTex, transparent: true, opacity: BACK_OPACITY, side: THREE.BackSide, depthWrite: false, toneMapped: false });
    var frontMat = new THREE.MeshStandardMaterial({
      map: typeTex, transparent: true, side: THREE.FrontSide, depthWrite: false,
      color: 0xffffff, metalness: 0.55, roughness: 0.26, envMapIntensity: 0.9,
      emissive: 0xffffff, emissiveMap: typeTex, emissiveIntensity: 0.86, toneMapped: false
    });
    mats.push(backMat, frontMat);
    orbit = new THREE.Group(); orbit.rotation.set(TILT_X, 0, TILT_Z); root.add(orbit);
    spinner = new THREE.Group(); orbit.add(spinner);
    var back = new THREE.Mesh(cg, backMat); back.renderOrder = 1; spinner.add(back);
    var front = new THREE.Mesh(cg, frontMat); front.renderOrder = 3; spinner.add(front);
    // precision rails above and below the type
    var railTop = hairline(R_TEXT, 0.25); railTop.rotation.x = Math.PI / 2; railTop.position.y = RAIL_Y; railTop.renderOrder = 2; orbit.add(railTop);
    var railBot = hairline(R_TEXT, 0.25); railBot.rotation.x = Math.PI / 2; railBot.position.y = -RAIL_Y; railBot.renderOrder = 2; orbit.add(railBot);
    // the phrase is centred at a quarter of the circle (u = 0.25 of the cylinder): bring it to the front
    centreAngle = Math.PI / 2;

    // the astrolabe hairline: a little bigger, on another tilt, turning the other way
    astro = new THREE.Group(); astro.rotation.set(0, 0, -0.58); root.add(astro);
    var astroTilt = new THREE.Group(); astroTilt.rotation.x = 1.18; astro.add(astroTilt);
    astroSpin = new THREE.Group(); astroTilt.add(astroSpin);
    var ar = hairline(R_ASTRO, 0.2); ar.renderOrder = 2; astroSpin.add(ar);
    // one small silver bead and a tiny tick opposite it, so the turn can be read
    var bg = new THREE.SphereGeometry(0.014, 16, 12); geos.push(bg);
    var bm = new THREE.MeshBasicMaterial({ color: 0xe9eaee, transparent: true, opacity: 0.75 }); mats.push(bm);
    var bead = new THREE.Mesh(bg, bm); bead.position.set(R_ASTRO, 0, 0); astroSpin.add(bead);
    var tg = new THREE.BoxGeometry(0.004, 0.06, 0.004); geos.push(tg);
    var tick = new THREE.Mesh(tg, bm); tick.position.set(-R_ASTRO, 0, 0); tick.rotation.z = Math.PI / 2; astroSpin.add(tick);

    try { renderer.compile(scene, camera); } catch (e) {}
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; stop(); box.classList.remove("is-live"); fallback(); }, false);
    canvas.addEventListener("webglcontextrestored", function () {
      lost = false; envRT = null; scene.environment = studio();   // the PMREM target came back empty
      if (typeTex) typeTex.needsUpdate = true;
      box.classList.remove("is-still"); box.classList.add("is-live"); start();
    }, false);
    // the words appear once the serif has loaded (see whenSerif)
    whenSerif(function () { if (built) drawType(); });
    built = true; resize(); box.classList.add("is-live");
    return true;
  }

  function resize() {
    if (!built) return;
    var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.75 : 2));
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // generous air: the sphere takes about 44% of the stage height, and the
    // widest hairline always fits the width with a margin
    var vf = camera.fov * Math.PI / 360;
    var needH = (R_SPHERE * 2) / 0.5, needW = (R_ASTRO * 2) * 1.22;
    var visH = Math.max(needH, needW / camera.aspect);
    var dist = visH / 2 / Math.tan(vf);
    camera.position.set(0, dist * 0.07, dist); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  }

  function frame(now) {
    raf = 0; if (!visible) return;
    var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    var sy = window.scrollY, ds = sy - lastScroll; lastScroll = sy; if (Math.abs(ds) > 400) ds = 0;   // a jump, not a scroll
    if (seenAt < 0) seenAt = now;
    var intro = Math.min(1, (now - seenAt) / 2600), ease = 1 - Math.pow(1 - intro, 3);
    spinV += (Math.max(-1.2, Math.min(1.2, ds * 0.002)) - spinV) * Math.min(1, dt * 3);     // scrolling nudges the type
    drift += dt * (Math.PI * 2 / TURN) * Math.pow(intro, 3) + spinV * dt;
    // it arrives turning and settles with the phrase across the front, then keeps turning slowly
    spin = centreAngle - 1.1 * Math.pow(1 - intro, 3) + drift;
    spinner.rotation.y = -spin;
    var t = now / 1000;
    astroSpin.rotation.z = -t * (Math.PI * 2 / ASTRO_TURN);                                  // the other way, slower
    // pointer: damped tilt of the whole piece, and the studio light turns with it
    var k = 1 - Math.exp(-dt * 2.6);
    tilt.x += (tilt.tx - tilt.x) * k; tilt.y += (tilt.ty - tilt.y) * k;
    root.rotation.set(tilt.y * 0.12 + Math.sin(t * 0.31) * 0.012, tilt.x * 0.18 + Math.sin(t * 0.19) * 0.025, 0);
    root.position.y = Math.sin(t * 0.5) * 0.018;
    root.scale.setScalar(0.96 + 0.04 * ease);
    envEuler.set(-tilt.y * 0.35 + Math.sin(t * 0.13) * 0.05, tilt.x * 0.75 + Math.sin(t * 0.09) * 0.12, 0);
    envRot.setFromMatrix4(envM4.makeRotationFromEuler(envEuler));
    if (sphereShader) sphereShader.uniforms.uTime.value = t;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && visible && built && !lost && !document.hidden) { last = 0; lastScroll = window.scrollY; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function dispose() {
    stop(); if (!built) return;
    geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); texs.forEach(function (t) { t.dispose(); });
    if (envRT) envRT.dispose(); renderer.dispose(); built = false;
  }

  // build a little before it comes into view, render only while it is on screen
  var near = new IntersectionObserver(function (es) { if (es[0].isIntersecting && !built) { if (build()) start(); near.disconnect(); } }, { rootMargin: "900px 0px" });
  near.observe(box);
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) start(); else stop(); }, { rootMargin: "40px 0px" }).observe(stage);
  window.addEventListener("pageshow", function (e) { if (e.persisted) start(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(resize, 120); });
  (function watchDpr() {   // moving to another screen changes the pixel ratio without a resize event
    if (!window.matchMedia) return;
    var mq = window.matchMedia("(resolution: " + (window.devicePixelRatio || 1) + "dppx)");
    function on() { if (mq.removeEventListener) mq.removeEventListener("change", on); else mq.removeListener(on); resize(); watchDpr(); }
    if (mq.addEventListener) mq.addEventListener("change", on); else mq.addListener(on);
  })();
  window.addEventListener("pagehide", function (e) { if (e.persisted) stop(); else dispose(); });   // bfcache: keep the scene
  stage.addEventListener("pointermove", function (e) { var r = stage.getBoundingClientRect(); tilt.tx = ((e.clientX - r.left) / r.width - 0.5) * 2; tilt.ty = ((e.clientY - r.top) / r.height - 0.5) * 2; });
  stage.addEventListener("pointerleave", function () { tilt.tx = tilt.ty = 0; });
  window.__orb = { get fonts() { return fontsReady; }, get spin() { return spin; }, set drift(v) { drift = v; }, get drift() { return drift; }, get built() { return built; }, get visible() { return visible; }, get running() { return !!raf; } };
})();
