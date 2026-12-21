/* =========================================================================
   AP Studio · Archive in motion (v7.2, 2026-12-03)
   One WebGL stage, one motion: Orbit. The seven works ride a ring that never
   stops turning. Every card has the same size and the same 16:10 frame (the
   image or clip is cropped like object-fit: cover, never stretched) and always
   faces the camera. The card at the focal point (front of the ring) is a touch
   larger and at full strength; the others sit slightly back.
   The catalogue (order, covers, preview clips, crop focus) lives in
   lib/manifest.js. Every card shows its light .webp cover first; the short
   *-preview.mp4 clip fades in on top only for the card in focus, and only once
   it is really playing. If a clip fails, is blocked or is slow, the cover stays.
   The 720 / 1080 films are loaded only in the viewing room, which opens when
   the card in focus is clicked (main.js listens to [data-open]).
   ========================================================================= */
(function () {
  "use strict";
  var stage = document.querySelector("[data-archive-stage]");
  if (!stage) return;
  var THREE = window.THREE;
  var canvas = stage.querySelector("[data-archive-gl]");
  var nowEl = stage.querySelector("[data-archive-now]");
  var ninEl = stage.querySelector("[data-archive-nin]");
  var progEl = stage.querySelector("[data-archive-prog]");
  var cnumEl = stage.querySelector("[data-archive-cnum]");
  var indexEl = stage.querySelector("[data-archive-index]");
  var countEl = stage.querySelector(".archive__count");
  var indexBtns = [].slice.call(stage.querySelectorAll("[data-archive-index] [data-go]"));
  var workBtns = {};
  [].slice.call(stage.querySelectorAll("[data-archive-list] [data-open]")).forEach(function (b) { workBtns[b.getAttribute("data-open")] = b; });

  function fallback() { stage.classList.add("is-fallback", "is-in"); }
  stage.classList.add("is-armed");                  // the stage hides itself until it is revealed on entry
  if (!THREE || !canvas) { fallback(); return; }
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); }
  catch (e) { fallback(); return; }
  if (!renderer.getContext()) { fallback(); return; }

  /* ---------------------------------------------------------------- tune */
  var BG = [0.914, 0.910, 0.898];                    // = --stage-bg (#e9e8e5)
  var RADIUS = 5;                                    // card corner radius, px
  var ASPECT = 16 / 10;                              // every card, whatever its image or clip
  var GROW = 0.1;                                    // the card in focus is this much larger
  var BACK = 0.75;                                   // strength of the cards out of focus
  var TURN = 54;                                     // seconds for one full turn of the ring on its own
  var MAXV = 7;                                      // top speed after a throw, in cards per second
  var big = window.innerWidth >= 760;
  var isFile = location.protocol === "file:";
  // one cover per work, in the order of lib/manifest.js (the index, the hidden list and the viewing room follow it)
  var CATALOG = (window.__BRAND__ && window.__BRAND__.works) || [];
  if (!CATALOG.length) CATALOG = Object.keys(workBtns).map(function (id) {          // manifest missing: read the covers from the page
    var img = workBtns[id].querySelector("img");
    return { id: id, aspect: 1.5, poster: img ? img.getAttribute("src") : "", posterS: img ? img.getAttribute("src") : "" };
  });
  var CARDS = CATALOG.filter(function (w) { return workBtns[w.id]; }).map(function (w) {
    return { work: w.id, src: big ? w.poster : (w.posterS || w.poster), preview: w.preview || "", aspect: w.aspect || 1.5, focus: w.focus || [0.5, 0.5] };
  });
  if (!CARDS.length) { fallback(); return; }

  /* -------------------------------------------------------------- shaders */
  var VERT = [
    "varying vec2 vUv;",
    "void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
  ].join("\n");
  var SDF = "float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }";
  // uCover / uOff = the part of the picture that fills the card (object-fit: cover, centred on the work's crop focus);
  // uCoverV / uOffV = the same for the preview clip, which may have another shape than its cover.
  var FRAG = [
    "uniform sampler2D uTex; uniform sampler2D uVid; uniform float uVidMix; uniform float uFocus; uniform float uBack; uniform vec2 uSize;",
    "uniform vec2 uCover; uniform vec2 uOff; uniform vec2 uCoverV; uniform vec2 uOffV; uniform vec2 uShift;",
    "uniform float uAlpha; uniform float uReady; uniform float uRadius; uniform float uShade; uniform float uSheen; uniform float uSheenPos;",
    "uniform vec3 uBg;",
    "varying vec2 vUv;",
    SDF,
    "void main(){",
    "  vec2 q = vUv - 0.5;",
    "  float d = sdBox(q * uSize, uSize * 0.5, uRadius);",
    "  float mask = 1.0 - smoothstep(-0.8, 0.6, d);",
    "  vec2 uv = q * uCover + uOff;",
    "  float r = texture2D(uTex, uv + uShift).r;",
    "  float g = texture2D(uTex, uv).g;",
    "  float b = texture2D(uTex, uv - uShift).b;",
    "  vec3 c = mix(vec3(0.85, 0.845, 0.83), vec3(r, g, b), uReady);",
    "  if (uVidMix > 0.003) c = mix(c, texture2D(uVid, q * uCoverV + uOffV).rgb, uVidMix);",   // the preview clip fades in over the cover
    "  float lum = dot(c, vec3(0.299, 0.587, 0.114));",
    "  c = mix(mix(vec3(lum), c, 0.82), c, uFocus);",                                       // out of focus: a little quieter…
    "  c = mix(uBg, c, mix(uBack, 1.0, uFocus));",                                          // …and stepped back into the stage
    "  c *= uShade;",
    "  float band = exp(-pow((vUv.x * 0.8 + (1.0 - vUv.y) * 0.45 - uSheenPos) * 4.2, 2.0));",
    "  c += band * uSheen * 0.16;",                                                         // a soft sheen sliding across
    "  float edge = smoothstep(-2.2, -1.2, d) * (1.0 - smoothstep(-1.2, -0.2, d));",
    "  c = mix(c, vec3(1.0), edge * 0.14);",                                                // hairline edge
    "  gl_FragColor = vec4(c, uAlpha * mask);",
    "}"
  ].join("\n");
  var FRAG_SH = [
    "uniform vec2 uSize; uniform vec2 uBox; uniform float uBlur; uniform float uAlpha;",
    "varying vec2 vUv;",
    SDF,
    "void main(){",
    "  vec2 px = (vUv - 0.5) * uSize;",
    "  float d = sdBox(px, uBox * 0.5, 8.0);",
    "  float a = 1.0 - smoothstep(-uBlur * 0.55, uBlur, d);",
    "  gl_FragColor = vec4(0.06, 0.055, 0.05, a * a * uAlpha);",
    "}"
  ].join("\n");

  // Opened straight from a folder (file://) the browser will not let WebGL read image files, so the covers
  // come from assets/js/archive-covers.js as data URIs. Over http(s) the normal image files are used.
  var coversReady = new Promise(function (resolve) {
    if (!isFile) { resolve(null); return; }
    var s = document.createElement("script");
    s.src = "assets/js/archive-covers.js?v=20261221a";
    s.onload = function () { resolve(window.ARCHIVE_COVERS || null); };
    s.onerror = function () { resolve(null); };
    document.head.appendChild(s);
  });

  // Same story for the preview clips: over http(s) they are the *-preview.mp4 files; from a folder they come from
  // assets/js/archive-clips.js (base64 -> Blob), loaded only when the stage is about to be seen.
  var clipsReady = null;
  function loadClips() {
    if (clipsReady) return clipsReady;
    clipsReady = new Promise(function (resolve) {
      if (!isFile) { resolve(null); return; }
      var s = document.createElement("script");
      s.src = "assets/js/archive-clips.js?v=20261221a";
      s.onload = function () { resolve(window.ARCHIVE_CLIPS || {}); };
      s.onerror = function () { resolve({}); };
      document.head.appendChild(s);
    });
    return clipsReady;
  }
  function blobUrl(b64) {
    var bin = atob(b64), n = bin.length, arr = new Uint8Array(n);
    for (var i = 0; i < n; i++) arr[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([arr], { type: "video/mp4" }));
  }

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(32, 1, 10, 20000);
  var geo = new THREE.PlaneGeometry(1, 1);
  var loader = new THREE.TextureLoader();
  var maxAniso = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;
  var blank = new THREE.DataTexture(new Uint8Array([216, 215, 211, 255]), 1, 1); blank.needsUpdate = true;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  // object-fit: cover for a picture of aspect `ia` inside the 16:10 card, centred on (fx, fy) (0..1 from the top left)
  function cover(ia, fx, fy, scale, off) {
    var sx = 1, sy = 1;
    if (ia > ASPECT) sx = ASPECT / ia; else sy = ia / ASPECT;
    scale.set(sx, sy);
    off.set(clamp(fx, sx / 2, 1 - sx / 2), clamp(1 - fy, sy / 2, 1 - sy / 2));
  }

  var cards = CARDS.map(function (d, i) {
    var u = {
      uTex: { value: blank }, uVid: { value: blank }, uVidMix: { value: 0 }, uFocus: { value: 0 }, uBack: { value: BACK }, uSize: { value: new THREE.Vector2(1, 1) },
      uCover: { value: new THREE.Vector2(1, 1) }, uOff: { value: new THREE.Vector2(0.5, 0.5) }, uCoverV: { value: new THREE.Vector2(1, 1) }, uOffV: { value: new THREE.Vector2(0.5, 0.5) },
      uShift: { value: new THREE.Vector2(0, 0) }, uAlpha: { value: 0 }, uReady: { value: 0 }, uRadius: { value: RADIUS },
      uShade: { value: 1 }, uSheen: { value: 0 }, uSheenPos: { value: 0.5 }, uBg: { value: new THREE.Vector3(BG[0], BG[1], BG[2]) }
    };
    var mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true }));
    var su = { uSize: { value: new THREE.Vector2(1, 1) }, uBox: { value: new THREE.Vector2(1, 1) }, uBlur: { value: 30 }, uAlpha: { value: 0 } };
    var shadow = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: su, vertexShader: VERT, fragmentShader: FRAG_SH, transparent: true, depthWrite: false }));
    mesh.frustumCulled = shadow.frustumCulled = false;
    scene.add(shadow); scene.add(mesh);
    var c = { i: i, work: d.work, mesh: mesh, shadow: shadow, u: u, su: su, aspect: d.aspect, fx: d.focus[0], fy: d.focus[1], preview: d.preview,
      video: null, vtex: null, vmix: 0, vbusy: false, vfail: 0,
      x: 0, y: 0, z: 0, depth: 0, size: 1, near: 0,            // where the ring puts it this frame; near = 1 at the focal point
      alpha: 0, gather: 1, focus: 0, hot: 0, tx: 0, ty: 0, sheenPos: 0.5 };
    cover(c.aspect, c.fx, c.fy, u.uCover.value, u.uOff.value); u.uCoverV.value.copy(u.uCover.value); u.uOffV.value.copy(u.uOff.value);
    function onTex(tex) {
      tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = maxAniso;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      if (tex.image && tex.image.width) { c.aspect = tex.image.width / tex.image.height; cover(c.aspect, c.fx, c.fy, u.uCover.value, u.uOff.value); }
      u.uTex.value = tex; u.uReady.value = 1;
    }
    coversReady.then(function (inline) {                       // opened from a folder: use the embedded copy of the cover
      loader.load(inline && inline[d.work] ? inline[d.work] : d.src, onTex);
    });
    return c;
  });
  var N = cards.length;

  /* ------------------------------------------------- preview clips (video) */
  // Created only when the stage is about to be seen. Each <video> is muted, inline, looped and asks for
  // metadata only; it starts loading for real the first time its card is in focus.
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var clips = { armed: false, off: saveData };
  function dropVideo(c) {                                        // give up on a clip: the cover stays, nothing breaks
    if (!c.video) return;
    try { c.video.pause(); c.video.removeAttribute("src"); c.video.load(); } catch (_) {}
    if (c.vtex) c.vtex.dispose();
    c.video = null; c.vtex = null; c.vmix = 0; c.u.uVid.value = blank; c.u.uVidMix.value = 0;
  }
  function armVideos() {
    if (clips.armed || clips.off) return;
    clips.armed = true;
    loadClips().then(function (inline) {
      cards.forEach(function (c) {
        if (!c.preview || clips.off) return;
        var src = c.preview;
        if (isFile) { if (!inline || !inline[c.work]) return; try { src = blobUrl(inline[c.work]); } catch (_) { return; } }
        var v = document.createElement("video");
        v.crossOrigin = "anonymous";
        v.muted = true; v.defaultMuted = true; v.setAttribute("muted", "");
        v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
        v.loop = true; v.preload = "metadata"; v.disablePictureInPicture = true;
        v.addEventListener("error", function () { dropVideo(c); });
        v.addEventListener("loadedmetadata", function () { if (v.videoWidth && v.videoHeight) cover(v.videoWidth / v.videoHeight, c.fx, c.fy, c.u.uCoverV.value, c.u.uOffV.value); });
        v.src = src;
        var tex = new THREE.VideoTexture(v);
        tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
        tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
        c.video = v; c.vtex = tex;
      });
    });
  }
  function pauseVideos() { cards.forEach(function (c) { if (c.video && !c.video.paused) c.video.pause(); }); }
  var focusCard = null, focusT = 0;
  function runVideos(dt, focus) {
    if (focus !== focusCard) { focusCard = focus; focusT = 0; } else focusT += dt;
    var kv = 1 - Math.exp(-dt * 5);
    cards.forEach(function (c) {
      var v = c.video; if (!v) return;
      var want = c === focus && focusT > 0.35 && c.alpha > 0.5 && c.u.uReady.value > 0;
      if (want && v.paused && !c.vbusy) {
        c.vbusy = true;
        var pr; try { pr = v.play(); } catch (_) { pr = null; }
        if (pr && pr.then) pr.then(function () { c.vbusy = false; }, function () { c.vbusy = false; if (++c.vfail > 2) dropVideo(c); });
        else c.vbusy = false;
      }
      var live = want && !v.paused && v.readyState >= 2 && v.currentTime > 0.05;
      c.vmix += ((live ? 1 : 0) - c.vmix) * kv;
      if (!want && !v.paused && !c.vbusy && c.vmix < 0.02) v.pause();
      var on = c.vmix > 0.004 && c.video;
      c.u.uVid.value = on ? c.vtex : blank; c.u.uVidMix.value = on ? c.vmix : 0;
    });
  }


  /* ---------------------------------------------------------------- state */
  var W = 1, H = 1, small = false;
  var last = performance.now(), introT = -1;
  var ANG = Math.PI * 2 / N;
  var AUTO = N / TURN;                                           // the ring's own speed, in cards per second
  // pos = which card is at the focal point (a whole number = that card dead centre); it only ever moves smoothly
  var pos = 0, vel = 0, goal = null, hold = 0, prevPos = 0;
  var ring = { cx: 0, cy: 0, rx: 1, ry: 1, w: 1, h: 1 };          // centre and radii of the ring on the stage, card size
  var hover = null, missT = 0, featured = null, drag = null, visible = false, mouse = null, overUI = false, ptr = null;

  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function easeOutExpo(t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); }
  function wrapN(v) { return v - Math.round(v / N) * N; }          // shortest way round the ring: -N/2..N/2
  function mod(i) { return ((Math.round(i) % N) + N) % N; }

  /* ----------------------------------------------------------------- ring */
  // The free room is what is left between the index (left), the big counter (right), the corner marks (top) and
  // the label pill (bottom). The ring is centred in it and sized so the six cards read clearly and barely touch:
  //   wide stages : a ring seen from slightly above (wider than tall), the focal point at the front, bottom centre
  //   tall stages : the same ring drawn taller than wide, so the cards can stay a decent size on a phone
  function fitRing() {
    var m = small ? 14 : 30, l = m, r = W - m, t = small ? 44 : 56, b = H - m;
    if (indexEl && indexEl.offsetWidth) l = indexEl.offsetLeft + indexEl.offsetWidth + 44;
    if (countEl && countEl.offsetWidth) r = countEl.offsetLeft - 30;
    if (!(indexEl && indexEl.offsetWidth)) l = Math.max(l, W - r);   // no index on this screen: keep the ring centred over the label
    if (nowEl && nowEl.offsetHeight) b = nowEl.offsetTop - (small ? 18 : 26);
    var aw = Math.max(140, r - l), ah = Math.max(140, b - t), S = 1 + GROW, w, h, rx, ry;
    var wide = Math.min(aw / 3.52, ah * 0.52), tall = Math.min(aw * 0.46, ah * 0.33);
    if (wide >= tall * 0.8) {
      w = Math.min(wide, 400); h = w / ASPECT;
      rx = Math.min((aw - w) / 2, w * 1.42);
      ry = clamp((ah - h * (1 + S) / 2) / 2, h * 0.9, rx * 0.62);
    } else {
      w = tall; h = w / ASPECT;
      rx = (aw - w) / 2;
      ry = Math.min((ah - h * (1 + S) / 2) / 2, h * 1.9);
    }
    ring.w = w; ring.h = h; ring.rx = rx; ring.ry = ry;
    ring.cx = (l + r) / 2 - W / 2;
    ring.cy = H / 2 - (t + b) / 2 + (S * h / 2 - 0.475 * h) / 2;   // the front card is a little larger than the back one
  }

  function resize() {
    var r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height); small = W < 760;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.set(0, 0, (H / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
    fitRing();
  }

  // Six cards, evenly spaced: angle = (index - pos) / total * 2π. 0 rad is the focal point (front of the ring).
  function layout() {
    var best = 1e9;
    cards.forEach(function (c) {
      var a = (c.i - pos) * ANG, sn = Math.sin(a), cs = Math.cos(a);
      var d = Math.abs(wrapN(c.i - pos));                         // distance to the focal point, in cards
      c.near = smooth(0.62, 0.1, d);
      c.x = ring.cx + ring.rx * sn; c.y = ring.cy - ring.ry * cs;
      c.depth = cs * 100 + c.near * 30;                           // front of the ring is drawn last
      c.z = c.depth * 0.14;
      c.size = (0.95 + 0.025 * (cs + 1)) * (1 + GROW * c.near);   // same size all the way round, the focus a touch larger
      if (d < best) { best = d; featured = c; }
    });
  }

  /* ----------------------------------------- label, index and the counter */
  var shownWork = null, swapT = 0;
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function showWork(c) {
    if (!c || c.work === shownWork) return;
    shownWork = c.work;
    var b = workBtns[c.work]; if (!b) return;
    var sub = b.getAttribute("data-sub") || "";
    indexBtns.forEach(function (x) { x.classList.toggle("is-on", +x.getAttribute("data-go") === c.i); });
    if (cnumEl) {
      cnumEl.classList.remove("is-roll"); void cnumEl.offsetWidth;
      cnumEl.textContent = pad2(c.i + 1); cnumEl.classList.add("is-roll");
    }
    if (!ninEl) return;
    nowEl.classList.add("is-swap");
    clearTimeout(swapT);
    swapT = setTimeout(function () {                         // swapped while fully faded out, so two titles never share the pill
      ninEl.innerHTML = '<b class="mono archive__nno">' + b.getAttribute("data-no") + '</b>' +
        '<span class="archive__nt"><span>' + b.getAttribute("data-title") + "</span>" + (sub ? "<em>" + sub + "</em>" : "") + "</span>" +
        '<i class="mono archive__nmeta">' + b.getAttribute("data-meta") + "</i>";
      nowEl.classList.remove("is-swap");
    }, 240);
  }

  /* ------------------------------------------------------------- actions */
  // Bring a card to the focal point by the shortest way round.
  function goTo(i) { i = mod(i); goal = pos + wrapN(i - pos); hold = 0; }
  function goalCard() { return goal === null ? null : cards[mod(goal)]; }
  function openCard(c) { if (c && workBtns[c.work]) workBtns[c.work].click(); }
  // A card that is not in focus comes to the focal point; the one in focus opens.
  function choose(c) { if (!c) return; if (c === featured && (goal === null || goalCard() === c)) openCard(c); else goTo(c.i); }

  indexBtns.forEach(function (b) {
    b.addEventListener("click", function () { choose(cards[+b.getAttribute("data-go")]); });
  });
  // keyboard: the hidden list brings each card forward, the stage turns with the arrows
  Object.keys(workBtns).forEach(function (id) {
    workBtns[id].addEventListener("focus", function () {
      var c = cards.filter(function (k) { return k.work === id; })[0]; if (c) goTo(c.i);
    });
  });
  stage.addEventListener("keydown", function (e) {
    if (e.target !== stage) return;
    var k = e.key, cur = (goalCard() || featured || cards[0]).i;
    if (k === "ArrowRight" || k === "ArrowDown") { e.preventDefault(); goTo(cur + 1); }
    else if (k === "ArrowLeft" || k === "ArrowUp") { e.preventDefault(); goTo(cur - 1); }
    else if (k === "Enter" || k === " ") { e.preventDefault(); openCard(goalCard() || featured); }
  });

  /* ------------------------------------------------------------- cursor */
  var cur = null, curLabel = null, curState = "";
  function cursorState(s) {
    if (s === curState) return;
    if (!cur) { cur = document.querySelector(".cursor"); curLabel = cur && cur.querySelector(".cursor__label"); }
    if (!cur) return;
    curState = s;
    var over = s === "open" || s === "select";
    cur.classList.toggle("is-archive", s === "drag");
    cur.classList.toggle("is-archive-open", over);
    stage.classList.toggle("is-over", over);
    if (curLabel && s) curLabel.textContent = s === "open" ? "Open" : s === "select" ? "Select" : "Drag";
  }

  /* --------------------------------------------------------------- input */
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(x, y) {
    ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var list = cards.filter(function (c) { return c.alpha > 0.5; }).sort(function (a, b) { return b.depth - a.depth; });
    for (var i = 0; i < list.length; i++) if (ray.intersectObject(list[i].mesh, false).length) return list[i];   // the one drawn on top wins
    return null;
  }
  // Where the mouse is relative to the stage RIGHT NOW. Re-measured every frame from the last known position,
  // so the Drag / Open cursor is dropped the moment the stage scrolls away from under the pointer (Lenis included)
  // or something else (top bar, viewing room) sits on top of it.
  function locate() {
    mouse = null; overUI = false;
    if (!ptr) return;
    var r = stage.getBoundingClientRect();
    if (ptr.x < r.left || ptr.x > r.right || ptr.y < r.top || ptr.y > r.bottom) return;
    var el = document.elementFromPoint(ptr.x, ptr.y);
    if (!el || !stage.contains(el)) return;
    overUI = !!el.closest("button, a");
    mouse = { x: ptr.x - r.left, y: ptr.y - r.top };
  }
  function release() { mouse = null; hover = null; cursorState(""); stage.classList.remove("is-over"); }
  function local(e) {
    var r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function reach() { return Math.max(ring.rx, W * 0.3) * ANG; }   // px of horizontal travel that turn the ring by one card

  stage.addEventListener("pointerdown", function (e) {
    if ((e.pointerType === "mouse" && e.button !== 0) || e.target.closest("button, a")) return;
    var p = local(e);
    if (e.pointerType === "mouse") ptr = { x: e.clientX, y: e.clientY };
    drag = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: 0, live: e.pointerType === "mouse", card: hover || pick(p.x, p.y) };
  });
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse") ptr = { x: e.clientX, y: e.clientY };
    if (!drag || e.pointerId !== drag.id) return;
    var p = local(e), dx = p.x - drag.x, dy = p.y - drag.y;
    drag.x = p.x; drag.y = p.y; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (!drag.live) {                                           // touch: decide once between page scroll and turning
      var tx = Math.abs(p.x - drag.sx), ty = Math.abs(p.y - drag.sy);
      if (tx + ty < 8) return;
      if (ty > tx) { drag = null; return; }
      drag.live = true;
    }
    if (drag.moved > 6) { stage.classList.add("is-drag"); goal = null; hold = 0; pos -= dx / reach(); }   // the front of the ring follows the hand
  }, { passive: true });
  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null; stage.classList.remove("is-drag");
    if (!cancelled && d.moved < 7) choose(d.card || pick(d.x, d.y));   // a click, not a drag
  }
  window.addEventListener("pointerup", function (e) { endDrag(e, false); });
  window.addEventListener("pointercancel", function (e) { endDrag(e, true); });
  stage.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse" && !drag) release(); });
  document.documentElement.addEventListener("pointerleave", function () { ptr = null; release(); });
  window.addEventListener("blur", function () { ptr = null; release(); });
  // trackpad: a sideways swipe turns the ring (an up/down scroll is left alone and scrolls the page as always)
  stage.addEventListener("wheel", function (e) {
    var ax = Math.abs(e.deltaX);
    if (ax < 2 || ax <= Math.abs(e.deltaY) * 1.2) return;
    e.preventDefault(); e.stopPropagation();
    var dp = clamp(e.deltaX, -120, 120) / reach() * 0.7;
    goal = null; hold = 0; pos += dp; vel = clamp(vel * 0.5 + dp * 9, -MAXV, MAXV);
  }, { passive: false });

  /* ---------------------------------------------------------------- loop */
  var raf = 0, tq = new THREE.Quaternion(), te = new THREE.Euler();
  function kick() { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop); }
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); cancelAnimationFrame(raf); fallback(); });

  function loop() {
    if (!visible || document.hidden) return;
    raf = requestAnimationFrame(loop);
    var now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (document.documentElement.classList.contains("is-room")) { release(); pauseVideos(); return; }   // the viewing room is open: hold still, save the GPU
    if (introT < 0) introT = 0; else introT += dt;

    // hover is re-checked every frame, so it stays right while the cards move
    locate();
    var dragging = !!(drag && drag.live && drag.moved > 6);
    var want = mouse && !overUI && !dragging ? (drag ? drag.card : pick(mouse.x, mouse.y)) : null;
    if (!want && hover && mouse && !overUI && !drag && missT < 0.18) { missT += dt; want = hover; }   // a little grace at the edges, no flicker
    else missT = 0;
    hover = want;
    cursorState(mouse && !overUI ? (hover ? (hover === featured ? "open" : "select") : "drag") : "");

    // the ring: it follows the hand while dragged, glides on when let go, eases to a chosen card,
    // and otherwise settles back into its own slow turn. Hovering a card eases that turn to a stop.
    if (dragging) {
      vel += (clamp((pos - prevPos) / Math.max(dt, 1e-3), -MAXV, MAXV) - vel) * 0.4;      // remember how fast the hand was going
    } else if (goal !== null) {
      var dg = goal - pos, om = 6.2;                                                      // critically damped: no overshoot, no bounce
      vel += (om * om * dg - 2 * om * vel) * dt; pos += vel * dt;
      if (Math.abs(dg) < 0.004 && Math.abs(vel) < 0.03) { pos = goal; goal = null; vel = 0; hold = 2.6; }
    } else {
      hold = Math.max(0, hold - dt);
      var target = hover || hold > 0 ? 0 : AUTO;
      var rate = hover ? 5 : Math.abs(vel) > AUTO * 1.6 ? 1.9 : 1.1;                      // damping after a throw, then a gentle pick-up
      vel += (target - vel) * (1 - Math.exp(-dt * rate));
      pos += vel * dt;
    }
    prevPos = pos;
    if (Math.abs(pos) > N * 8) { var k = Math.round(pos / N) * N; pos -= k; prevPos -= k; if (goal !== null) goal -= k; }   // keep the numbers small
    if (progEl) progEl.style.transform = "scaleX(" + clamp(pos + 0.5 - Math.floor(pos + 0.5), 0, 1).toFixed(3) + ")";      // how far the card in focus is through its turn

    layout();

    var ka = 1 - Math.exp(-dt * 8), kh = 1 - Math.exp(-dt * 9), kf = 1 - Math.exp(-dt * 7);
    var shift = clamp(vel * 0.0016, -0.008, 0.008);                // a trace of colour split when the ring is thrown
    cards.forEach(function (c, j) {
      // entrance: the cards gather in from the centre, one after another
      var p = introT < 2.4 ? easeOutExpo(clamp((introT - 0.15 - j * 0.09) / 1.1, 0, 1)) : 1;
      c.gather = p;
      c.hot += ((hover === c ? 1 : 0) - c.hot) * kh;
      c.alpha += (p * (c.u.uReady.value ? 1 : 0.5) - c.alpha) * ka;
      c.focus += (Math.max(c.near, hover === c ? 1 : 0) - c.focus) * kf;      // in focus (or under the cursor): full strength

      // hover: a small lift and a slight lean toward the cursor; the sheen follows it
      var w = ring.w * c.size * (1 + c.hot * 0.035), h = w / ASPECT;
      var g = 0.25 + 0.75 * p, x = ring.cx + (c.x - ring.cx) * g, y = ring.cy + (c.y - ring.cy) * g, z = c.z - (1 - p) * 500;
      var mx = 0, my = 0;
      if (hover === c && mouse) {
        mx = clamp((mouse.x - (W / 2 + x)) / (w / 2), -1, 1);
        my = clamp((mouse.y - (H / 2 - y)) / (h / 2), -1, 1);
      }
      c.tx += (mx - c.tx) * kh; c.ty += (my - c.ty) * kh;
      var sp = (0.5 + Math.sin((c.i - pos) * ANG) * 0.8) * (1 - c.hot) + (0.55 + c.tx * 0.55) * c.hot;
      c.sheenPos += (sp - c.sheenPos) * ka;

      te.set(c.ty * 0.1 * c.hot, c.tx * 0.13 * c.hot, 0); tq.setFromEuler(te);
      c.mesh.quaternion.copy(tq);                                // always facing the camera
      c.mesh.position.set(x, y, z + 14 * c.hot);
      c.mesh.scale.set(w, h, 1);
      var u = c.u;
      u.uSize.value.set(w, h);
      u.uAlpha.value = c.alpha; u.uFocus.value = c.focus; u.uShift.value.set(shift, 0);
      u.uShade.value = 0.97 + 0.03 * c.focus; u.uSheen.value = 0.22 * c.near + c.hot * 0.8; u.uSheenPos.value = c.sheenPos;
      c.mesh.renderOrder = Math.round(c.depth + c.hot * 60) * 2;
      c.mesh.visible = c.alpha > 0.01;

      // soft shadow: just behind the card and a little below, wider and fainter as it lifts
      var blur = 22 + 10 * c.focus + 18 * c.hot, sw = w + blur * 2.4, sh = h + blur * 2.4;
      c.shadow.position.set(x, y - h * 0.07 - 8 * c.hot, z - 4);
      c.shadow.scale.set(sw, sh, 1);
      var s = c.su; s.uSize.value.set(sw, sh); s.uBox.value.set(w * 0.94, h * 0.94); s.uBlur.value = blur;
      s.uAlpha.value = c.alpha * (0.12 + 0.1 * c.focus + 0.06 * c.hot);
      c.shadow.renderOrder = c.mesh.renderOrder - 1;
      c.shadow.visible = c.mesh.visible;
    });

    showWork(goalCard() || featured);                            // the label, the index and the counter always name the card at the focal point
    runVideos(dt, hover || featured);
    try { renderer.render(scene, camera); }
    catch (err) {                                               // a clip the browser will not let WebGL read: back to covers only
      clips.off = true; cards.forEach(dropVideo);
      try { renderer.render(scene, camera); } catch (_) { cancelAnimationFrame(raf); fallback(); }
    }
  }

  resize();
  window.addEventListener("resize", resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitRing);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v) stage.classList.add("is-in");
      if (v && !visible) { visible = true; fitRing(); kick(); }
      else { visible = v; if (!v) { release(); pauseVideos(); } }
    }, { rootMargin: "80px" }).observe(stage);
    // lazy: the clips are only set up when the stage is about a screen away
    var near = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { near.disconnect(); armVideos(); } }, { rootMargin: "900px 0px" });
    near.observe(stage);
  } else { visible = true; stage.classList.add("is-in"); armVideos(); kick(); }
  document.addEventListener("visibilitychange", function () { if (document.hidden) pauseVideos(); else if (visible) kick(); });
  window.__archive = { goTo: goTo, mode: "orbit", get featured() { return featured && featured.i; }, get pos() { return pos; }, get vel() { return vel; }, get goal() { return goal; },
    get ring() { return { cx: ring.cx, cy: ring.cy, rx: ring.rx, ry: ring.ry, w: ring.w, h: ring.h, W: W, H: H }; },
    get cards() { return cards.map(function (c) { return { x: W / 2 + c.x, y: H / 2 - c.y, w: ring.w * c.size, h: ring.w * c.size / ASPECT, near: +c.near.toFixed(2), focus: +c.focus.toFixed(2) }; }); },
    get clips() { return cards.map(function (c) { return { work: c.work, video: !!c.video, mix: +c.vmix.toFixed(2), playing: !!(c.video && !c.video.paused), ready: c.u.uReady.value }; }); } };
})();
