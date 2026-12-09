/* AP Studio — Portfolio · main.js v2 (classic script, IIFE) */
(function () {
  "use strict";

  var doc = document.documentElement;
  doc.classList.remove("no-js");

  var data = window.__BRAND__ || {};
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canHover = matchMedia("(hover: hover) and (pointer: fine)").matches;

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var smooth = function (a, b, x) { if (a === b) return x >= b ? 1 : 0; var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

  function safe(fn, name) {
    try { fn(); } catch (e) { console.warn("[" + name + "] failed:", e); }
  }

  // Shared state for the single rAF loop
  var tickers = [];
  var mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  var vh = window.innerHeight;
  var enteredAt = -1;
  var hero = { p: 0, active: true };

  function onEnter(fn) {
    if (doc.classList.contains("is-entered")) { fn(); return; }
    var mo = new MutationObserver(function () {
      if (doc.classList.contains("is-entered")) { mo.disconnect(); fn(); }
    });
    mo.observe(doc, { attributes: true, attributeFilter: ["class"] });
  }

  /* ------------------------------------- Manifesto video (after hero) ----- */
  // Plays muted while it's on screen; «Watch with sound» restarts it
  // from the top with audio. The Drop film carries its own on-screen words.
  function initManifesto() {
    var root = $("[data-mplayer]"), video = $("[data-mp-video]"), D = window.__INTRO__ || null;   // v8.6: the Drop film carries its own words, no HTML subtitles
    if (!root || !video) return;
    var frame = $("[data-mp-frame]", root), sub = $("[data-mp-sub]", root), quote = $("[data-mp-quote]", root);
    var q1 = $("[data-q1]", root), q2 = $("[data-q2]", root), bar = $("[data-mp-progress]", root);
    var watch = $("[data-mp-watch]", root), watchLabel = $("[data-mp-watch-label]", root);
    var soundBtn = $("[data-mp-sound]", root), soundLabel = $("[data-mp-sound-label]", root), fullBtn = $("[data-mp-full]", root);
    var langBtns = $$("[data-lang]", root);
    var store = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (_) {} return null; };
    var lang = store("ap-intro-lang") || (/^es\b/i.test(navigator.language || "") ? "es" : "en");
    var saveData = !!(navigator.connection && navigator.connection.saveData);
    var src = "assets/video/" + (canHover && window.innerWidth >= 1100 && !saveData ? "drop-1080.mp4" : "drop-720.mp4");
    var preview = !reduced && !saveData;            // silent autoplay only when it's welcome
    var visible = false, soundMode = false, raf = 0, cur = -2, qs = "";
    var QF = [["b", "is-box"], ["1", "is-1"], ["2", "is-2"], ["a", "is-a"], ["e", "is-end"]];
    if (!canHover) root.classList.add("is-touch");

    function esc(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    function html(t) {
      var ap = t.indexOf("[[AP]]") === 0; if (ap) t = t.slice(6);
      var i = t.indexOf("*");
      var out = i < 0 ? esc(t) : esc(t.slice(0, i)) + "<em>" + esc(t.slice(i + 1)) + "</em>";
      return ap ? '<span class="ap">' + out + "</span>" : out;
    }
    function setLang(l) {
      lang = l === "es" ? "es" : "en"; store("ap-intro-lang", lang);
      if (!D || !q1 || !q2) return;
      q1.innerHTML = html(D.quote[lang][0]); q2.innerHTML = html(D.quote[lang][1]);
      langBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === lang)); });
      cur = -2; render(video.currentTime || 0);
    }
    function render(t) {
      if (video.duration) setStyle(bar, "transform", "scaleX(" + clamp(t / video.duration, 0, 1).toFixed(4) + ")");
      if (!D || !sub || !quote) return;
      var idx = -1;
      for (var i = 0; i < D.cues.length; i++) { var c = D.cues[i]; if (t < c.s) break; if (t < c.e) { idx = i; break; } }
      if (idx !== cur) {
        cur = idx;
        if (idx < 0) { sub.classList.remove("is-in"); sub.classList.add("is-off"); }
        else {
          var k = D.cues[idx];
          sub.innerHTML = html(k[lang]); sub.classList.toggle("is-clean", !!k.clean);
          sub.classList.remove("is-in", "is-off"); void sub.offsetWidth; sub.classList.add("is-in");
        }
      }
      var q = D.quote, end = q.box[1];
      var st = (t >= q.box[0] && t < end ? "b" : "") + (t >= q.l1 && t < end ? "1" : "") + (t >= q.l2 && t < end ? "2" : "") +
               (t >= q.by && t < end ? "a" : "") + (t >= end && t < end + 0.6 ? "e" : "");
      if (st !== qs) {
        qs = st;
        QF.forEach(function (f) { quote.classList.toggle(f[1], st.indexOf(f[0]) > -1); });
      }
    }
    function loop() { render(video.currentTime); raf = video.paused ? 0 : requestAnimationFrame(loop); }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }
    function load() { if (!video.getAttribute("src")) { video.preload = "auto"; video.src = src; } }
    function play() { load(); var p = video.play(); if (p && p.catch) p.catch(function () {}); }
    function updateSound() {
      var on = !video.muted;
      soundBtn.setAttribute("aria-pressed", String(on));
      soundLabel.textContent = on ? "Sound on" : "Sound off";
    }
    function startSound() {                          // from the top, with audio
      soundMode = true; root.classList.add("is-sound");
      load(); try { video.currentTime = 0; } catch (_) {}
      video.muted = false; video.volume = 1;
      soundBtn.hidden = false; updateSound();
      var p = video.play();
      if (p && p.catch) p.catch(function () { video.muted = true; updateSound(); var p2 = video.play(); if (p2 && p2.catch) p2.catch(function () {}); });
    }
    function backToPreview() {
      soundMode = false; root.classList.remove("is-sound");
      video.muted = true; soundBtn.hidden = true;
      watchLabel.textContent = "Watch again with sound";
      try { video.currentTime = 0; } catch (_) {}
      if (visible && preview) play(); else video.pause();
    }
    function onPicture(e) {                          // a click on the picture: sound if silent, else pause / play
      if (e.target.closest("button")) return;
      if (!soundMode) startSound(); else if (video.paused) play(); else video.pause();
    }

    video.addEventListener("play", kick);
    video.addEventListener("seeked", function () { render(video.currentTime); });
    video.addEventListener("ended", function () {
      if (soundMode) { backToPreview(); return; }
      try { video.currentTime = 0; } catch (_) {}
      play();                                         // the silent preview loops
    });
    watch.addEventListener("click", function (e) { e.stopPropagation(); startSound(); });
    soundBtn.addEventListener("click", function (e) { e.stopPropagation(); video.muted = !video.muted; if (!video.muted) video.volume = 1; updateSound(); });
    langBtns.forEach(function (b) { b.addEventListener("click", function (e) { e.stopPropagation(); setLang(b.getAttribute("data-lang")); }); });
    frame.addEventListener("click", onPicture);
    if (fullBtn && frame.requestFullscreen) {
      fullBtn.hidden = false;
      fullBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (document.fullscreenElement) document.exitFullscreen();
        else { var r = frame.requestFullscreen(); if (r && r.catch) r.catch(function () {}); }
      });
    }

    // Load a little before it scrolls in; play while visible, pause when it leaves.
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: "600px 0px" }).observe(frame);
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) { if (soundMode || preview) play(); }
        else if (!video.paused) video.pause();
      }, { threshold: 0.35 }).observe(frame);
    }
    setLang(lang);

    // The bottom dock steps aside while it would cover the picture (subtitles live there).
    var dock = $(".dock");
    if (dock) tickers.push(function () {
      var f = frame.getBoundingClientRect(), dTop = vh - 86;
      doc.classList.toggle("is-cinema", f.top < dTop && f.bottom > dTop - 10 && f.bottom - f.top > 120);
    });
  }

  /* ----------------------------------------------------------- Entry ----- */
  // No gate any more: the visitor lands straight on the hero. This only stamps the moment the page is ready,
  // which is what the hero entrance (characters, title, lines) is timed from. Nothing here needs a click:
  // every film on the page starts muted and sound is always an explicit button on its own player.
  function initGate() {
    onEnter(function () { enteredAt = performance.now(); });
    doc.classList.add("is-entered");
  }

  /* --------------------------------------------------- Topbar + dock ----- */
  function initChrome() {
    var top = $("[data-topbar]");
    var dockLinks = $$(".dock a");
    tickers.push(function () {
      if (top) top.classList.toggle("is-solid", window.scrollY > 60);
    });
    if (!("IntersectionObserver" in window) || !dockLinks.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        dockLinks.forEach(function (l) { l.classList.toggle("is-active", l.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    $$("main section[id]").forEach(function (s) { io.observe(s); });
  }

  /* ------------------------------------------------- Top menu (glass) --- */
  // A soft light sits behind the section you're in and follows the mouse.
  function initTopnav() {
    var nav = $("[data-topnav]"), glow = $("[data-topnav-glow]"), cta = $("[data-topcta]");
    if (!nav || !glow) return;
    var links = $$("a", nav), active = null, hover = null;
    function place() {
      var a = hover || active;
      nav.classList.toggle("is-hovering", !!hover && hover !== active);
      links.forEach(function (l) { l.classList.toggle("is-active", l === active); });
      if (!a || !a.offsetWidth) { glow.style.opacity = "0"; return; }
      glow.style.opacity = "1";
      glow.style.width = a.offsetWidth + "px";
      glow.style.transform = "translateX(" + a.offsetLeft + "px)";
    }
    links.forEach(function (a) {
      a.addEventListener("mouseenter", function () { hover = a; place(); });
      a.addEventListener("focus", function () { hover = a; place(); });
      a.addEventListener("blur", function () { hover = null; place(); });
    });
    nav.addEventListener("mouseleave", function () { hover = null; place(); });
    window.addEventListener("resize", place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    setTimeout(function () { place(); glow.classList.add("is-ready"); }, 60);

    if (!("IntersectionObserver" in window)) return;
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = e.target.id;
        active = byId[id] || null;
        if (cta) cta.classList.toggle("is-active", id === "contact");
        place();
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    $$("main section[id]").forEach(function (sec) { io.observe(sec); });
  }

  /* -------------------------------------------------------- Progress ----- */
  function initProgress() {
    var bar = $("[data-progress]");
    if (!bar) return;
    tickers.push(function () {
      var max = document.documentElement.scrollHeight - vh;
      setStyle(bar, "transform", "scaleX(" + (max > 0 ? Math.min(1, window.scrollY / max) : 0).toFixed(4) + ")");
    });
  }

  /* Write a style only when its value changed (avoids needless repaints). */
  function setVar(el, k, v) {
    var c = el.__v || (el.__v = {});
    if (c[k] === v) return;
    c[k] = v; el.style.setProperty(k, v);
  }
  function setStyle(el, k, v) {
    var c = el.__s || (el.__s = {});
    if (c[k] === v) return;
    c[k] = v; el.style[k] = v;
  }

  /* --------------------------------------------------------- Cine hero --- */
  function initCine() {
    var section = $(".cine");
    var media = $("[data-cine]");
    if (!section || !media) return;
    var person = $("[data-cine-person]");
    var sweep = $("[data-cine-sweep]");
    var bigname = $("[data-cine-bigname]");
    var phases = $$("[data-phase]", section).map(function (el) {
      return { el: el, r: el.getAttribute("data-phase").split(",").map(Number) };
    });
    var mx = 0, my = 0;
    var backdrop = $("[data-backdrop]");

    tickers.push(function (now) {
      var rect = section.getBoundingClientRect();
      hero.active = rect.bottom > vh * 0.55;
      if (backdrop) {
        var fade = smooth(vh * 0.1, vh * 0.95, rect.bottom);
        setStyle(backdrop, "opacity", fade.toFixed(3));
        setStyle(backdrop, "visibility", fade < 0.01 ? "hidden" : "visible");
      }
      if (rect.bottom < -50 || rect.top > vh + 50) return;
      var p = clamp(-rect.top / Math.max(1, rect.height - vh), 0, 1);
      hero.p = p;

      // entrance after the gate: AP STUDIO letter by letter, then the headline
      var since = enteredAt < 0 ? -1 : (now - enteredAt) / 1000;
      var e = since < 0 ? 0 : easeOut(clamp(since / 1.7, 0, 1));
      var eIn = since < 0 ? 0 : easeOut(clamp((since - 1.0) / 1.2, 0, 1));
      if (person) person.style.opacity = e.toFixed(3);
      if (bigname) {
        setVar(bigname, "--e", (since < 0 ? 0 : easeOut(clamp(since / 3.4, 0, 1))).toFixed(3));
        setVar(bigname, "--est", smooth(2.1, 3.0, since).toFixed(3));
        setVar(bigname, "--lift", (since < 0 ? 1 : 1 - smooth(2.8, 5.0, since)).toFixed(3));
      }

      // light: warm → cool → warm-ish as you scroll
      var warm = 1 - smooth(0.22, 0.5, p) + smooth(0.62, 0.92, p) * 0.75;
      // light sweep: once on entrance, then scroll-driven
      var sw = e < 1 ? -0.3 + e * 1.6 : -0.3 + smooth(0.3, 0.6, p) * 1.6;

      mx += (mouse.tx - mx) * 0.06; my += (mouse.ty - my) * 0.06;

      [media, backdrop].forEach(function (m) {
        if (!m) return;
        setVar(m, "--p", p.toFixed(4));
        setVar(m, "--warm", clamp(warm, 0, 1).toFixed(3));
        setVar(m, "--mx", mx.toFixed(3));
        setVar(m, "--my", my.toFixed(3));
      });
      if (sweep) setVar(sweep, "--sweep", sw.toFixed(3));

      // a one-screen hero has no scroll range of its own: its texts fade against the distance scrolled,
      // so «AP Studio.» is gone before it can reach the logo and the menu
      var pf = rect.height > vh * 1.2 ? p : clamp(-rect.top / vh, 0, 1);
      phases.forEach(function (ph) {
        var r = ph.r;
        var inn = (r[0] === 0 && r[1] === 0) ? eIn : smooth(r[0], r[1], pf);
        var op = inn * (1 - smooth(r[2], r[3], pf));
        setStyle(ph.el, "opacity", op.toFixed(3));
        setStyle(ph.el, "translate", "0 " + ((1 - op) * 22).toFixed(1) + "px");
        setStyle(ph.el, "visibility", op < 0.02 ? "hidden" : "visible");
      });
    });
  }


  /* --------------------------------------------- Hero: ASCII sphere --- */
  // A globe drawn with characters. It stays a globe: it no longer dissolves into a giant «AP»
  // (the logo and the title already say it). Set MORPH to true to bring that loop back.
  function initAscii() {
    var cv = $("[data-ascii]");
    if (!cv) return;
    var ctx = cv.getContext("2d");
    var RAMP = " .:-=+*#%@", MORPH = false;
    var DPR = 1, W = 0, H = 0, cs = 10, rowH = 13, R = 200, cx = 0, cy = 0, grid = [], mask = null;
    var mob = false, lite = false, ready = false;
    var L = [-0.55, -0.45, 0.7], ll = Math.hypot(L[0], L[1], L[2]); L = L.map(function (a) { return a / ll; });
    var mx = -9999, my = -9999;
    window.addEventListener("pointermove", function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
    window.addEventListener("pointerleave", function () { mx = my = -9999; });
    var lerp = function (a, b, t) { return a + (b - a) * t; };
    function col(t) { t = clamp(t, 0, 1); return [lerp(255, 79, t) | 0, lerp(106, 125, t) | 0, lerp(43, 255, t) | 0]; }

    function build() {
      W = cv.clientWidth; H = cv.clientHeight;
      if (!W || !H) return;
      lite = doc.classList.contains("is-lite");
      DPR = Math.min(window.devicePixelRatio || 1, lite ? 1 : 2);
      cv.width = W * DPR; cv.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      mob = W < 760;
      cs = mob ? 8 : (lite ? 12 : 10); rowH = cs * 1.3;
      R = mob ? Math.min(W * 0.36, H * 0.2) : Math.min(W * 0.22, H * 0.37);
      cx = W / 2; cy = mob ? H * 0.5 : H / 2;
      var off = document.createElement("canvas"); off.width = W; off.height = H;
      var o = off.getContext("2d"), size = R * 1.55;
      o.fillStyle = "#fff"; o.textAlign = "center"; o.textBaseline = "middle";
      o.font = "700 " + size + 'px "Space Grotesk", sans-serif';
      o.fillText("AP", cx, cy + size * 0.04);
      var d = o.getImageData(0, 0, W, H).data;
      grid = [];
      var ext = R * 1.25;
      for (var y = cy - ext; y <= cy + ext; y += rowH) for (var x = cx - ext * 1.1; x <= cx + ext * 1.1; x += cs) {
        if (x < 0 || x >= W || y < 0 || y >= H) continue;
        grid.push({ x: x, y: y, d: Math.random(), ap: d[((y | 0) * W + (x | 0)) * 4 + 3] > 60 });
      }
      ready = true;
    }
    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(build, 150); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();

    var start = performance.now();
    tickers.push(function (now) {
      if (!ready || !hero.active || document.hidden) return;
      if (lite !== doc.classList.contains("is-lite")) build();
      var t = (now - start) / 1000;
      var since = enteredAt < 0 ? -1 : (now - enteredAt) / 1000;
      ctx.clearRect(0, 0, W, H);
      if (since < 0) return;
      // runs even with "reduce motion" on (Windows animation effects off), with a slower spin
      var ph = (since % 10) / 10;
      var m = !MORPH ? 0 : ph < 0.35 ? 0 : ph < 0.5 ? smooth(0.35, 0.5, ph) : ph < 0.85 ? 1 : 1 - smooth(0.85, 1, ph);
      var rot = t * (reduced ? 0.1 : 0.25);
      ctx.font = "500 " + (cs * 1.15) + 'px "JetBrains Mono", monospace';
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (var i = 0; i < grid.length; i++) {
        var c = grid[i];
        var born = clamp((since - 0.2 - c.d * 1.6) / 0.4, 0, 1);  // entrance: chars appear one by one
        if (born <= 0) continue;
        var local = clamp(m * 1.4 - c.d * 0.4, 0, 1), v = -1, rgb;
        if (local < 0.5) {
          var nx = (c.x - cx) / R, ny = (c.y - cy) / R, rr = nx * nx + ny * ny;
          if (rr > 1) continue;
          var nz = Math.sqrt(1 - rr), lon = Math.atan2(nx, nz) + rot, lat = Math.asin(-ny);
          var lines = Math.max(Math.pow(Math.abs(Math.cos(lon * 6)), 40), Math.pow(Math.abs(Math.cos(lat * 6)), 40));
          var light = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
          v = 0.12 + light * 0.6 + lines * 0.35;
          rgb = col(0.55 + nx * 0.45 - lines * 0.3);
        } else {
          if (!c.ap) continue;
          v = 0.35 + (Math.sin(c.x * 0.012 + c.y * 0.008 - t * 1.6) * 0.5 + 0.5) * 0.65;
          rgb = col((c.x - (cx - R * 1.3)) / (R * 2.6));
        }
        var dx = c.x - mx, dy = c.y - my, dist = Math.sqrt(dx * dx + dy * dy), hover = Math.max(0, 1 - dist / 140);
        v = clamp(v + hover * 0.4 + Math.sin(t * 2 + c.x * 0.05 + c.y * 0.03) * 0.04, 0, 0.999);
        var ch = RAMP[1 + ((v * (RAMP.length - 1)) | 0)];
        ctx.fillStyle = "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + ((0.18 + v * 0.8) * born).toFixed(3) + ")";
        var push = hover && dist ? hover * 10 / dist : 0;
        ctx.fillText(ch, c.x + dx * push, c.y + dy * push);
      }
    });
  }

  /* ----------------------------- Three acts (v8.0): the three scenes --- */
  // Each of the next three functions builds one act of «What I do» for the host below (initActs): see the
  // contract in its header. They only create Three.js objects; the host owns the renderer, the canvas and the loop.

  /* Act 01 — Web Design: an exploded stack of four UI layers (luminous grid · smoked glass layout · incandescent block ·
     micro UI) that assembles into one slab, then reflows from Desktop to Mobile under a hair-thin ember scan beam. */
  function actWeb(THREE, env) {
    var compact = !!env.compact;
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function span(a, b, v) { return clamp((v - a) / (b - a), 0, 1); }
    function ease(t) { return t * t * (3 - 2 * t); }
    function mix(a, b, t) { return a + (b - a) * t; }
    function glv(c) { return "vec3(" + c[0].toFixed(4) + ", " + c[1].toFixed(4) + ", " + c[2].toFixed(4) + ")"; }

    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1.5, 0.1, 100);
    var stack = new THREE.Group(); scene.add(stack);
    camera.position.set(0, 0, 9);

    /* ------------------------------------------------------------ shaders */
    var LH = 0.42;
    var DEFS = [
      "#define EMBER " + glv(env.ember), "#define AMBER " + glv(env.amber), "#define BONE " + glv(env.bone),
      "#define HOT vec3(1.0, 0.93, 0.84)",
      "#define LH " + LH.toFixed(2)                              // height of the pointer light above the top layer
    ].join("\n");

    // Shared by every layer: presence, clock, camera and pointer light in stack space, scan beam, hot block, page box.
    var U = {
      uW: { value: 0 }, uTime: { value: 0 },
      uCam: { value: new THREE.Vector3(0, 0, 9) },
      uLight: { value: new THREE.Vector3(0, 0, 0.5) }, uLightI: { value: 0.6 },
      uScan: { value: new THREE.Vector4(0, 0.2, 0, 0) },        // y of the beam · signed afterglow length · intensity
      uHot: { value: new THREE.Vector4(0, 0, 0.5, 0.4) },       // centre and half size of the incandescent block
      uHotS: { value: new THREE.Vector2(1, 0.15) },             // how much of its light reaches the glass · how soft
      uPage: { value: new THREE.Vector4(0, 0, 1.6, 1.0) }       // centre and half size of the page
    };
    function uni(extra) { var o = {}, k; for (k in U) o[k] = U[k]; for (k in extra) o[k] = extra[k]; return o; }

    var COMMON = [
      DEFS,
      "uniform vec3 uCam; uniform vec3 uLight; uniform float uLightI; uniform float uW; uniform float uTime;",
      "uniform vec4 uScan; uniform vec4 uHot; uniform vec2 uHotS; uniform vec4 uPage;",
      "float sdRR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }",
      "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
      // scan beam in page space: x = hairline, y = warm afterglow on the side it has already crossed
      "vec2 scan(float y, float px){",
      "  float sy = (y - uScan.x) * sign(uScan.y); float len = abs(uScan.y);",
      "  float w = max(px * 0.9, 0.0025);",
      "  float beam = exp(-sy * sy / (w * w));",
      "  float after = sy > 0.0 ? exp(-sy / len) : exp(sy / 0.012);",
      "  return vec2(beam, after) * uScan.z;",
      "}"
    ].join("\n");

    // One instanced quad per element: aRect = centre + size, aA = radius · alpha · z · (thickness | kind), aB = style · style · pad · seed
    var VS = [
      "attribute vec4 aRect; attribute vec4 aA; attribute vec4 aB;",
      "uniform vec3 uLayer;",
      "varying vec2 vP; varying vec2 vHalf; varying vec3 vPos; varying vec4 vA; varying vec4 vB;",
      "void main(){",
      "  vHalf = aRect.zw * 0.5; vA = aA; vB = aB;",
      "  vP = position.xy * (aRect.zw + 2.0 * aB.z);",
      "  vPos = vec3(aRect.xy + vP, aA.z) + uLayer;",
      "  gl_Position = aA.y > 0.003 ? projectionMatrix * modelViewMatrix * vec4(vPos, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);",
      "}"
    ].join("\n");

    // Slab geometry shared by glass and ember: front face, back face seen through / beside it, bevel normal, lighting terms.
    var SLAB = [
      "  float r = min(vA.x, min(vHalf.x, vHalf.y));",
      "  vec3 V = normalize(uCam - vPos);",
      "  vec2 sh = V.xy / max(V.z, 0.3) * vA.w;",
      "  float dF = sdRR(vP, vHalf, r);",
      "  float dB = sdRR(vP - sh, vHalf, r);",
      "  float dH = min(dF, min(dB, sdRR(vP - sh * 0.5, vHalf, r)));",
      "  float aa = max(fwidth(dF), 0.0005);",
      "  float inF = clamp(0.5 - dF / aa, 0.0, 1.0);",
      "  float inH = clamp(0.5 - dH / aa, 0.0, 1.0);",
      "  float wall = inH * (1.0 - inF);",
      "  vec2 q = abs(vP) - vHalf + r;",
      "  vec2 g = (q.x > 0.0 && q.y > 0.0) ? normalize(q) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));",
      "  g *= sign(vP);",
      "  float bev = smoothstep(-0.022, 0.0, dF);",
      "  vec3 N = normalize(vec3(g * bev * 0.8, 1.0));",
      // the pointer light follows the pointer ray down through the layers, so its highlight stays under the cursor on each of them
      "  vec2 lxy = uLight.xy + V.xy / max(V.z, 0.3) * (vPos.z - uLight.z + LH);",
      "  vec3 Lv = vec3(lxy, uLight.z) - vPos; float ld = length(Lv); vec3 L = Lv / ld;",
      "  float ndh = max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0);",
      "  float att = uLightI / (1.0 + ld * ld * 1.4);",
      "  float fr = pow(1.0 - max(dot(N, V), 0.0), 2.5);",
      "  vec2 dl = vPos.xy - lxy; float pool = exp(-dot(dl, dl) * 2.0) * uLightI, core = exp(-dot(dl, dl) * 8.0) * uLightI;",
      "  float key = max(dot(g, vec2(-0.35, 0.937)), 0.0);",
      "  vec2 sc = scan(vPos.y, aa);",
      "  float w1 = aa * 0.72;",
      "  float edge = exp(-pow((dF + w1) / w1, 2.0));",
      "  float gy = clamp(vP.y / max(vHalf.y, 0.001) * 0.5 + 0.5, 0.0, 1.0);",
      "  vec3 R = reflect(-V, N);",
      "  float st = vPos.x * 0.42 + vPos.y * 0.25 + R.x * 1.7 + R.y * 1.2;",
      "  float streak = exp(-pow((st - 0.35) / 0.13, 2.0)) + 0.55 * exp(-pow((st + 0.62) / 0.045, 2.0));",
      "  float fadeOut = 1.0 - smoothstep(vB.z * 0.45, vB.z * 0.95, max(dH, 0.0));"
    ].join("\n");

    // Layer 1 — smoked glass cards: dark body, thin bright edge (fresnel + pointer light), specular, visible thickness.
    var FS_GLASS = [
      COMMON,
      "varying vec2 vP; varying vec2 vHalf; varying vec3 vPos; varying vec4 vA; varying vec4 vB;",
      "void main(){",
      SLAB,
      "  vec2 hq = abs(vPos.xy - uHot.xy) - uHot.zw; float hd = length(max(hq, 0.0)) + min(max(hq.x, hq.y), 0.0);",
      "  float spill = exp(-max(hd, 0.0) / uHotS.y) * uHotS.x;",
      "  float warm = clamp(pool * 0.9 + core * 0.6 + spill * 0.8 + sc.y, 0.0, 1.0);",
      "  vec3 eCol = mix(BONE, mix(AMBER, HOT, clamp(core * 0.9 + sc.x, 0.0, 1.0)), warm);",
      // body: smoked, lighter at the top, a soft-box streak that slides with the view, warm light soaking in
      "  vec3 body = vec3(0.092, 0.082, 0.075) * (0.38 + 0.9 * gy * gy) * vB.y;",
      "  body += vec3(0.15, 0.135, 0.12) * streak * (0.42 + 1.3 * fr);",
      "  body += vec3(0.30, 0.27, 0.24) * fr * 0.5;",
      "  body += vec3(0.085, 0.076, 0.068) * exp(-(vHalf.y - vP.y) / 0.05) * vB.y;",       // sheen under the top edge
      "  body += AMBER * pool * 0.07 + EMBER * spill * 0.10 + EMBER * sc.y * 0.10;",
      "  body *= 1.0 - 0.35 * bev * (1.0 - key);",                                        // the bevel away from the key light sinks
      "  float aBody = clamp(0.58 * vB.y + 0.3 * fr, 0.0, 0.95);",
      // light: a hairline rim, the bevel that faces the pointer, a specular spot, the beam crossing the surface
      "  float eI = (0.15 + 0.40 * key + 1.0 * fr + 0.55 * pool + 2.1 * core + pow(ndh, 9.0) * att * 2.4 + spill * 1.0 + sc.y * 1.3 + sc.x * 3.0) * vB.x;",
      "  vec3 emis = eCol * edge * eI;",
      "  emis += eCol * bev * inF * (0.015 + 0.09 * key + 0.20 * pow(ndh, 5.0) * att);",
      "  emis += mix(AMBER, HOT, 0.7) * (pow(ndh, 150.0) * 0.75 + pow(ndh, 18.0) * 0.12) * att * inF;",
      "  emis += mix(EMBER, HOT, 0.45) * sc.x * inF * 0.5;",
      "  emis += eCol * exp(-pow(dB / w1, 2.0)) * inF * 0.12 * eI;",                       // back edge, seen through the glass
      // side wall and its far edge
      "  vec3 wcol = vec3(0.105, 0.094, 0.086) * (0.55 + 0.7 * gy) + eCol * (0.10 * pool + 0.12 * spill + 0.25 * sc.y);",
      "  emis += eCol * exp(-pow((dH + w1) / w1, 2.0)) * wall * 0.22 * eI;",
      // bloom of the rim where light is intense
      "  float bloom = exp(-max(dH, 0.0) / 0.028) * (1.0 - inH) * fadeOut * (core * 0.45 + pool * 0.08 + spill * 0.12 + sc.y * 0.25 + sc.x * 0.5) * vB.x;",
      "  emis += eCol * bloom;",
      "  float a = (inF * aBody + wall * 0.82) * vA.y;",
      "  vec3 col = (body * inF * aBody + wcol * wall * 0.82 + emis) * vA.y;",
      "  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0 * inH;",
      "  gl_FragColor = vec4(col * uW, a * uW);",
      "}"
    ].join("\n");

    // Layer 2 — the one incandescent element: ember gradient with a slow molten drift, white-hot rim, soft halo.
    var FS_HOT = [
      COMMON, env.noise,
      "varying vec2 vP; varying vec2 vHalf; varying vec3 vPos; varying vec4 vA; varying vec4 vB;",
      "void main(){",
      SLAB,
      "  vec2 un = vP / max(vHalf, vec2(0.001));",
      "  vec2 c = vHalf * vec2(0.34, 0.22) + (lxy - (vPos.xy - vP)) * 0.20;",
      "  vec2 e = (vP - c) / (max(vHalf.x, vHalf.y) * 1.2);",
      "  float glowc = exp(-dot(e, e) * 1.6);",
      "  float n = 0.0, n2 = 0.0;",
      "  if (inH > 0.0) {",                                                                // no noise spent on the halo
      "    n = snoise(vec3(vP * 1.3 + vec2(uTime * 0.03, -uTime * 0.045), uTime * 0.06 + vB.w));",
      "    n2 = snoise(vec3(vP * 3.4 - vec2(uTime * 0.05, 0.0), uTime * 0.1 + vB.w * 2.0));",
      "  }",
      "  float heat = clamp((0.26 + 0.40 * glowc + 0.13 * n + 0.045 * n2 + 0.09 * (un.x + un.y) + 0.22 * core + sc.y * 0.10) * vB.x, 0.0, 1.0);",
      "  vec3 body = mix(vec3(0.46, 0.085, 0.0), EMBER, smoothstep(0.0, 0.40, heat));",
      "  body = mix(body, AMBER, smoothstep(0.40, 0.80, heat));",
      "  body = mix(body, HOT, smoothstep(0.84, 1.0, heat));",
      "  body *= 1.0 - 0.32 * smoothstep(-0.20, 0.0, dF) * (1.0 - bev * key);",             // darker toward the border
      "  body += HOT * (streak * (0.04 + 0.22 * fr) + pow(ndh, 60.0) * att * 0.8 + sc.x * 0.35);",
      "  float eI = 0.35 + 0.5 * key + 0.7 * fr + 0.5 * pool + 1.2 * core + pow(ndh, 9.0) * att * 2.0 + sc.x * 2.0;",
      "  vec3 emis = mix(AMBER, HOT, 0.6) * edge * eI;",
      "  emis += HOT * bev * inF * (0.03 + 0.10 * key + 0.20 * pow(ndh, 5.0) * att);",
      "  vec3 wcol = mix(vec3(0.26, 0.04, 0.0), EMBER, 0.25 + 0.4 * gy);",
      "  emis += AMBER * exp(-pow((dH + w1) / w1, 2.0)) * wall * 0.4;",
      // halo: gaussian in the padding, gone before the quad ends
      "  float dn = max(dH, 0.0) / vB.z;",
      "  float breath = 0.9 + 0.1 * sin(uTime * 0.9 + vB.w);",
      "  float halo = (exp(-dn * dn * 9.0) * 0.20 + exp(-dn * 16.0) * 0.30) * (1.0 - inH) * (1.0 - smoothstep(0.6, 1.0, dn)) * vB.y * breath;",
      "  emis += mix(EMBER, AMBER, exp(-dn * 10.0) * 0.6) * halo;",
      "  float a = inH * vA.y;",
      "  vec3 col = (body * inF + wcol * wall + emis) * vA.y;",
      "  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;",
      "  gl_FragColor = vec4(max(col, 0.0) * uW, a * uW);",
      "}"
    ].join("\n");

    // Layer 3 — micro UI: bars, pills, dots, outlines, hairlines and a cursor. Pure light (no occlusion) except dark tags.
    var FS_UI = [
      COMMON,
      "varying vec2 vP; varying vec2 vHalf; varying vec3 vPos; varying vec4 vA; varying vec4 vB;",
      "float sdTri(vec2 p, vec2 p0, vec2 p1, vec2 p2){",
      "  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2; vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;",
      "  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);",
      "  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);",
      "  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);",
      "  float s = sign(e0.x * e2.y - e0.y * e2.x);",
      "  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));",
      "  return -sqrt(d.x) * sign(d.y);",
      "}",
      "void main(){",
      "  float kind = vA.w;",
      "  float r = min(vA.x, min(vHalf.x, vHalf.y));",
      "  float d = sdRR(vP, vHalf, r);",
      "  float aa = max(fwidth(d), 0.0005);",
      "  if (kind > 1.5 && kind < 2.5) {",
      "    vec2 u = vP / vHalf;",
      "    d = sdTri(u, vec2(-0.62, 0.9), vec2(-0.62, -0.78), vec2(0.66, -0.30)) * min(vHalf.x, vHalf.y) - 0.006;",
      "    aa = max(fwidth(d), 0.0005);",
      "  }",
      "  float lw = max(aa * 1.1, 0.0045);",
      "  float dl = kind > 0.5 && kind < 1.5 ? abs(d + lw * 0.5) - lw * 0.5 : d;",
      "  float cov = clamp(0.5 - dl / aa, 0.0, 1.0);",
      "  vec2 lp = vPos.xy - uLight.xy; float pool = exp(-dot(lp, lp) * 2.0) * uLightI;",
      "  vec2 sc = scan(vPos.y, aa);",
      "  vec3 base = mix(BONE, mix(EMBER, AMBER, 0.35 + 0.5 * pool), vB.x);",
      "  base = mix(base, mix(AMBER, HOT, 0.5), clamp(sc.y * 0.8 + sc.x, 0.0, 1.0) * (1.0 - vB.x));",
      "  float lum = (0.50 + 0.80 * pool + 0.9 * sc.y + 2.0 * sc.x) * vB.y;",
      "  float glow = exp(-max(d, 0.0) / 0.014) * (1.0 - cov) * (1.0 - smoothstep(vB.z * 0.4, vB.z * 0.95, max(d, 0.0)));",
      "  vec3 col = base * (cov * lum + glow * (0.10 + 0.30 * vB.x + 0.3 * pool) * vB.y);",
      "  float dark = step(2.5, kind);",
      "  col = mix(col, vec3(0.05, 0.02, 0.01) * cov, dark);",
      "  float a = cov * 0.78 * dark;",
      "  gl_FragColor = vec4(col * vA.y * uW, a * vA.y * uW);",
      "}"
    ].join("\n");

    // Layer 0 — luminous base grid: column fields (12 -> 8 -> 4), baseline rows, guides, crop marks, a dot lattice around it.
    var VS_GRID = [
      "uniform vec4 uPage; uniform vec3 uLayer; uniform float uPadG; varying vec3 vPos;",
      "void main(){",
      "  vPos = vec3(uPage.xy + position.xy * 2.0 * max(uPage.zw + uPadG, vec2(1.78, 1.18)), 0.0) + uLayer;",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);",
      "}"
    ].join("\n");
    var FS_GRID = [
      COMMON,
      "uniform float uCols; uniform float uMrg; uniform float uGuide; uniform float uPadG; uniform float uOpen; uniform float uGhost; uniform vec3 uLayer;",
      "varying vec3 vPos;",
      "float ln(float d, float w){ return 1.0 - smoothstep(0.0, w, abs(d)); }",
      "vec2 cols(float u, float n, float iw, float fw){",
      "  float f = fract(u * n), g = 0.11, pitch = 2.0 * iw / n, e = fw / pitch;",
      "  float fill = smoothstep(g - e, g + e, f) * (1.0 - smoothstep(1.0 - g - e, 1.0 - g + e, f));",
      "  float de = min(abs(f - g), abs(f - 1.0 + g)) * pitch;",
      "  return vec2(fill, 1.0 - smoothstep(0.0, fw, de));",
      "}",
      "void main(){",
      "  vec2 p = vPos.xy - uLayer.xy - uPage.xy; vec2 hp = uPage.zw;",
      "  vec2 fw = vec2(fwidth(p.x), fwidth(p.y)) * 1.15 + 0.00002; float fwd = max(fw.x, fw.y);",
      "  float dPage = sdRR(p, hp, 0.06);",
      "  float inP = clamp(0.5 - dPage / fwd, 0.0, 1.0);",
      "  float iw = hp.x - uMrg, ih = hp.y - uMrg;",
      "  float u = (p.x + iw) / (2.0 * iw);",
      "  float inC = step(0.0, u) * step(u, 1.0) * step(abs(p.y), ih) * inP;",
      "  float w12 = 1.0 - smoothstep(0.45, 0.8, uCols), w4 = smoothstep(1.2, 1.55, uCols), w8 = 1.0 - w12 - w4;",
      "  vec2 cc = cols(u, 12.0, iw, fw.x) * w12 + cols(u, 8.0, iw, fw.x) * w8 + cols(u, 4.0, iw, fw.x) * w4;",
      "  float rows = ln((fract((ih - p.y) / 0.1 + 0.5) - 0.5) * 0.1, fw.y) * inC;",
      "  float frame = ln(dPage, fwd);",
      "  float ext = 0.16;",
      "  float gx = ln(abs(p.x) - iw, fw.x) * (1.0 - smoothstep(hp.y + ext * 0.5, hp.y + ext, abs(p.y)));",
      "  float gyy = (ln(abs(p.y) - ih, fw.y) + ln(p.y - uGuide, fw.y) * 0.7) * (1.0 - smoothstep(hp.x + ext * 0.5, hp.x + ext, abs(p.x)));",
      "  vec2 a = abs(p) - hp;",
      "  float crop = ln(a.y, fw.y) * smoothstep(0.045, 0.055, a.x) * (1.0 - smoothstep(0.15, 0.16, a.x)) + ln(a.x, fw.x) * smoothstep(0.045, 0.055, a.y) * (1.0 - smoothstep(0.15, 0.16, a.y));",
      "  vec2 c = (fract(p / 0.16 + 0.5) - 0.5) * 0.16;",
      "  float dotv = 1.0 - smoothstep(0.0035, 0.0035 + fwd, length(c));",
      "  float outer = (1.0 - inP) * exp(-max(dPage, 0.0) / 0.26) * (1.0 - smoothstep(uPadG * 0.45, uPadG * 0.92, dPage));",
      "  vec3 Vg = normalize(uCam - vPos);",
      "  vec2 lp = vPos.xy - uLight.xy - Vg.xy / max(Vg.z, 0.3) * (vPos.z - uLight.z + LH); float pool = exp(-dot(lp, lp) * 1.6) * uLightI;",
      "  vec2 sc = scan(vPos.y, fw.y) * (inP + 0.4 * outer);",
      // the desktop footprint stays behind as a dashed ghost once the page has narrowed
      "  vec2 gp = vPos.xy - uLayer.xy;",
      "  float ghost = ln(sdRR(gp, vec2(1.6, 1.0), 0.06), fwd) * step(0.5, fract((gp.x + gp.y) * 14.0)) * (1.0 - inP) * uGhost;",
      "  float lit = 0.40 + 0.6 * uOpen + 1.7 * pool + sc.y * 1.5;",
      "  float bone = cc.y * 0.17 * inC + rows * 0.06 + frame * 0.34 + crop * 0.5 * (0.4 + 0.6 * uOpen) + dotv * outer * 0.55 + ghost * 0.34;",
      "  float emb = cc.x * (0.035 + 0.035 * uOpen) * inC + (gx + gyy) * 0.42 + cc.x * inC * pool * 0.06;",
      "  vec3 col = BONE * bone * lit + mix(EMBER, AMBER, 0.2 + 0.6 * pool) * emb * (0.75 + 1.2 * pool + sc.y) + mix(EMBER, HOT, 0.4) * sc.x * 0.8;",
      "  gl_FragColor = vec4(col * uW, 0.0);",
      "}"
    ].join("\n");

    // Scan beam: a hairline lying on the slab and a faint sheet of light standing on it.
    var VS_BEAM = [
      "uniform vec4 uPage; uniform vec4 uScan; uniform float uZ; varying vec3 vB;",
      "void main(){",
      "  vB = position;",
      "  float x = uPage.x + position.x * (uPage.z + 0.14);",
      "  vec3 p = position.z < 0.5 ? vec3(x, uScan.x + (position.y - 0.5) * 0.24, uZ) : vec3(x, uScan.x, uZ + position.y * 0.7);",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);",
      "}"
    ].join("\n");
    var FS_BEAM = [
      DEFS,
      "uniform vec4 uScan; uniform float uW; uniform float uTime; varying vec3 vB;",
      "void main(){",
      "  float ends = 1.0 - smoothstep(0.78, 1.0, abs(vB.x)); vec3 col;",
      "  if (vB.z < 0.5) {",
      "    float y = (vB.y - 0.5) * 0.24; float w = max(fwidth(y) * 0.85, 0.002);",
      "    float core = exp(-y * y / (w * w));",
      "    float glow = exp(-abs(y) / 0.011) * 0.30 + exp(-y * y / 0.0022) * 0.10;",
      "    float head = exp(-pow((vB.x - sin(uTime * 0.9) * 0.6) / 0.22, 2.0));",
      "    col = HOT * core * (0.85 + 0.5 * head) + mix(EMBER, AMBER, 0.3) * glow * (0.8 + 0.6 * head);",
      "  } else {",
      "    float h = vB.y;",
      "    float rays = 0.72 + 0.28 * sin(vB.x * 23.0 + uTime * 1.3) * sin(vB.x * 7.1 - uTime * 0.7);",
      "    col = EMBER * pow(1.0 - h, 2.6) * 0.15 * rays * (1.0 - smoothstep(0.7, 1.0, h));",
      "  }",
      "  gl_FragColor = vec4(col * ends * uScan.z * uW, 0.0);",
      "}"
    ].join("\n");

    // Explosion lines: dashed hairlines through the page corners, tying the layers together while they are apart.
    var VS_LINK = [
      "uniform vec4 uPage; uniform vec2 uZ; varying float vT;",
      "void main(){",
      "  vT = position.z * (uZ.y - uZ.x);",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(uPage.xy + position.xy * uPage.zw, mix(uZ.x, uZ.y, position.z), 1.0);",
      "}"
    ].join("\n");
    var FS_LINK = [
      DEFS, "uniform float uW; uniform float uOpen; varying float vT;",
      "void main(){ float d = step(0.42, fract(vT * 22.0)); gl_FragColor = vec4(mix(BONE, AMBER, 0.35) * d * 0.5 * uOpen * uW, 0.0); }"
    ].join("\n");

    // Call-outs: one small mono label per layer, facing the camera at the layer's left corner, only while the stack is apart.
    var VS_TAG = [
      "uniform vec4 uPage; uniform vec4 uZs; uniform vec2 uSize; varying vec2 vUv;",
      "void main(){",
      "  float l = position.z;",
      "  float zi = l < 0.5 ? uZs.x : l < 1.5 ? uZs.y : l < 2.5 ? uZs.z : uZs.w;",
      "  vec4 mv = modelViewMatrix * vec4(uPage.x - uPage.z, uPage.y + uPage.w, zi, 1.0);",
      "  mv.xy += vec2((position.x - 1.0) * uSize.x - 0.05, (position.y - 0.5) * uSize.y);",
      "  vUv = vec2(position.x, 1.0 - (l + 1.0 - position.y) * 0.25);",
      "  gl_Position = projectionMatrix * mv;",
      "}"
    ].join("\n");
    var FS_TAG = [
      DEFS, "uniform sampler2D uTex; uniform float uW; uniform float uOpen; varying vec2 vUv;",
      "void main(){ float a = texture2D(uTex, vUv).r; gl_FragColor = vec4(BONE * a * 0.7 * uOpen * uW, 0.0); }"
    ].join("\n");

    /* ----------------------------------------------------------- materials */
    // The canvas is premultiplied: light-only layers add with alpha 0, glass occludes with (ONE, ONE_MINUS_SRC_ALPHA).
    function material(vs, fs, extra, additive) {
      return new THREE.ShaderMaterial({
        uniforms: uni(extra), vertexShader: vs, fragmentShader: fs, transparent: true, depthTest: false, depthWrite: false,
        premultipliedAlpha: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide,
        extensions: { derivatives: true }
      });
    }
    var layerU = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    var PADG = 0.55;
    var gridU = { uLayer: { value: layerU[0] }, uCols: { value: 0 }, uMrg: { value: 0.12 }, uGuide: { value: 0 }, uPadG: { value: PADG }, uOpen: { value: 0 }, uGhost: { value: 0 } };
    var beamU = { uZ: { value: 0 } }, linkU = { uZ: { value: new THREE.Vector2() }, uOpen: { value: 0 } };
    var matGrid = material(VS_GRID, FS_GRID, gridU, true);
    var matGlass = material(VS, FS_GLASS, { uLayer: { value: layerU[1] } }, false);
    var matHot = material(VS, FS_HOT, { uLayer: { value: layerU[2] } }, false);
    var matUI = material(VS, FS_UI, { uLayer: { value: layerU[3] } }, false);
    var matBeam = material(VS_BEAM, FS_BEAM, beamU, true);
    var matLink = material(VS_LINK, FS_LINK, linkU, true);

    // label atlas: four rows of small caps drawn once on a 2D canvas (redrawn when the web font arrives)
    var TAGW = 1.0, tagTex = null, matTag = null, tagGeo = null, tagU = null, gone = false;
    function drawTags(cv) {
      var c = cv.getContext("2d"), names = ["01  GRID", "02  LAYOUT", "03  FOCUS", "04  INTERFACE"], r, n, x, ch;
      c.fillStyle = "#000"; c.fillRect(0, 0, 384, 256);
      c.fillStyle = "#fff"; c.textBaseline = "middle"; c.textAlign = "center";
      c.font = '500 30px "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
      for (r = 0; r < 4; r++) {
        c.fillRect(338, r * 64 + 31, 42, 2);                     // leader toward the corner
        for (n = names[r].length - 1, x = 312; n >= 0; n--, x -= 23) { ch = names[r].charAt(n); if (ch !== " ") c.fillText(ch, x, r * 64 + 33); }
      }
    }
    if (!compact && typeof document !== "undefined") {
      var tagCv = document.createElement("canvas"); tagCv.width = 384; tagCv.height = 256;
      drawTags(tagCv);
      tagTex = new THREE.CanvasTexture(tagCv);
      tagTex.minFilter = THREE.LinearFilter; tagTex.magFilter = THREE.LinearFilter; tagTex.generateMipmaps = false;
      tagU = { uTex: { value: tagTex }, uZs: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector2(TAGW, TAGW / 6) }, uOpen: { value: 0 } };
      matTag = material(VS_TAG, FS_TAG, tagU, true);
      if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(function () { if (!gone) { drawTags(tagCv); tagTex.needsUpdate = true; } });
    }

    /* ------------------------------------------------------------- layout */
    // Top-level blocks carry a Desktop and a Mobile box [x0, y0, x1, y1] and two springs (rows first, then columns).
    var tops = [];
    function top(D, M, st, k, rad, thick) {
      var e = { D: D, M: M, st: st, k: k, rad: rad, thick: thick, mx: 0, vx: 0, my: 0, vy: 0, lz: 0, vz: 0, cx: 0, cy: 0, w: 1, h: 1 };
      tops.push(e); return e;
    }
    var NAV = top([-1.48, 0.76, 1.48, 0.88], [-0.47, 1.015, 0.47, 1.115], 0.00, 120, 0.035, 0.026);
    var HERO = top([-1.48, -0.10, 0.34, 0.66], [-0.47, 0.335, 0.47, 0.935], 0.02, 96, 0.05, 0.036);
    var BLOCK = top([0.44, -0.10, 1.48, 0.66], [-0.47, -0.125, 0.47, 0.275], 0.04, 78, 0.05, 0.05);
    var C1 = top([-1.48, -0.88, -0.56, -0.20], [-0.47, -0.455, 0.47, -0.185], 0.05, 104, 0.045, 0.034);
    var C2 = top([-0.46, -0.88, 0.46, -0.20], [-0.47, -0.785, 0.47, -0.515], 0.07, 88, 0.045, 0.034);
    var C3 = top([0.56, -0.88, 1.48, -0.20], [-0.47, -1.115, 0.47, -0.845], 0.09, 72, 0.045, 0.034);
    var PAGE = { cx: 0, cy: 0, w: 3.2, h: 2.0, mx: 0, lz: 0 };
    var glassTops = [NAV, HERO, C1, C2, C3];

    // Children hang from a parent box: anchor (ax, ay) + offset (ox, oy), aligned by (al, va), sized by fraction + absolute.
    var KEYS = ["ax", "ox", "al", "ay", "oy", "va", "wf", "wa", "hf", "ha", "a"], DEF = [0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1];
    var kids = [], nUI = 0;
    function kid(par, o, m, hot) {
      var d = new Float32Array(11), q = new Float32Array(11), i;
      for (i = 0; i < 11; i++) {
        d[i] = o[KEYS[i]] !== undefined ? o[KEYS[i]] : DEF[i];
        q[i] = m && m[KEYS[i]] !== undefined ? m[KEYS[i]] : d[i];
      }
      var e = { par: par, d: d, m: q, hot: !!hot, i: hot ? 1 : nUI++, r: o.r === undefined ? 1 : o.r, kind: o.kind || 0, tint: o.tint || 0,
        gain: o.gain === undefined ? 1 : o.gain, pad: o.pad || 0.03, dyn: o.dyn || 0, dz: o.dz || 0, cx: 0, cy: 0, w: 0, h: 0 };
      kids.push(e); return e;
    }
    var i, j;
    // ghost frames: the outline of the page on the two upper layers, only while the stack is apart
    var GHOST_HOT = kid(PAGE, { ax: 0.5, al: 0.5, ay: 0.5, va: 0.5, wf: 1, hf: 1, r: 0.06, kind: 1, a: 0.5, dyn: 1 });
    kid(PAGE, { ax: 0.5, al: 0.5, ay: 0.5, va: 0.5, wf: 1, hf: 1, r: 0.06, kind: 1, a: 0.5, dyn: 1 });
    // nav bar: mark, wordmark, links and a button (desktop) that fold into a burger (mobile)
    kid(NAV, { ox: 0.05, ay: 0.5, va: 0.5, wa: 0.036, ha: 0.036, tint: 1, gain: 1.3 });
    kid(NAV, { ox: 0.105, ay: 0.5, va: 0.5, wa: 0.15, ha: 0.018, a: 0.85 });
    for (i = 0; i < 3; i++) kid(NAV, { ax: 1, ox: -0.36 - i * 0.19, al: 1, ay: 0.5, va: 0.5, wa: 0.12, ha: 0.012, a: 0.45 }, { a: 0 });
    kid(NAV, { ax: 1, ox: -0.035, al: 1, ay: 0.5, va: 0.5, wa: 0.22, ha: 0.058, kind: 1, a: 0.7 }, { a: 0 });
    kid(NAV, { ax: 1, ox: -0.045, al: 1, ay: 0.5, oy: 0.013, va: 0.5, wa: 0.07, ha: 0.008, a: 0 }, { a: 0.85 });
    kid(NAV, { ax: 1, ox: -0.045, al: 1, ay: 0.5, oy: -0.013, va: 0.5, wa: 0.07, ha: 0.008, a: 0 }, { a: 0.85 });
    // hero: eyebrow, two heading bars, two lines of copy, a ghost button; the call to action lives on the ember layer
    kid(HERO, { ox: 0.09, oy: -0.085, wa: 0.24, ha: 0.044, kind: 1, tint: 1, a: 0.9 });
    kid(HERO, { ox: 0.09, oy: -0.175, wf: 0.60, ha: 0.062, r: 0.014, a: 0.9 }, { wf: 0.78 });
    kid(HERO, { ox: 0.09, oy: -0.265, wf: 0.40, ha: 0.062, r: 0.014, a: 0.9 }, { wf: 0.55 });
    kid(HERO, { ox: 0.09, oy: -0.385, wf: 0.52, ha: 0.016, a: 0.38 }, { wf: 0.76 });
    kid(HERO, { ox: 0.09, oy: -0.425, wf: 0.38, ha: 0.016, a: 0.38 }, { wf: 0.60 });
    kid(HERO, { ox: 0.50, ay: 0, oy: 0.085, va: 0, wa: 0.26, ha: 0.085, kind: 1, a: 0.5 }, { a: 0 });
    var CTA = kid(HERO, { ox: 0.09, ay: 0, oy: 0.085, va: 0, wa: 0.36, ha: 0.085 }, { wf: 1, wa: -0.18, oy: 0.05, ha: 0.08 }, true);
    // cards: icon, title, two lines, a footer rule with a tag and an arrow
    var cards = [C1, C2, C3];
    for (j = 0; j < 3; j++) {
      kid(cards[j], { ox: 0.07, oy: -0.07, wa: 0.10, ha: 0.10, r: 0.028, kind: 1, a: 0.8 }, { wa: 0.13, ha: 0.13 });
      kid(cards[j], { ox: 0.12, al: 0.5, oy: -0.12, va: 0.5, wa: 0.03, ha: 0.03, tint: 1, gain: 1.2 }, { ox: 0.135, oy: -0.135 });
      kid(cards[j], { ox: 0.07, oy: -0.25, wf: 0.50, ha: 0.034, r: 0.01, a: 0.9 }, { ox: 0.26, oy: -0.072, wf: 0.42 });
      kid(cards[j], { ox: 0.07, oy: -0.335, wf: 0.72, ha: 0.014, a: 0.36 }, { ox: 0.26, oy: -0.14, wf: 0.52 });
      kid(cards[j], { ox: 0.07, oy: -0.375, wf: 0.55 - j * 0.07, ha: 0.014, a: 0.36 }, { ox: 0.26, oy: -0.175, wf: 0.40 - j * 0.05 });
      kid(cards[j], { ox: 0.07, ay: 0, oy: 0.16, va: 0.5, wf: 1, wa: -0.14, ha: 0.003, a: 0.3 }, { a: 0 });
      kid(cards[j], { ox: 0.07, ay: 0, oy: 0.06, va: 0, wa: 0.20, ha: 0.05, kind: 1, a: 0.5 }, { a: 0 });
      kid(cards[j], { ax: 1, ox: -0.07, al: 1, ay: 0, oy: 0.06, va: 0, wa: 0.05, ha: 0.05, kind: 1, a: 0.7 }, { ay: 0.5, oy: 0, va: 0.5 });
    }
    // incandescent block: a dark tag, a ring, three pager dots
    kid(BLOCK, { ox: 0.06, oy: -0.06, wa: 0.20, ha: 0.05, kind: 3, a: 1 });
    kid(BLOCK, { ax: 1, ox: -0.06, al: 1, oy: -0.06, wa: 0.056, ha: 0.056, kind: 1, a: 0.9 });
    for (i = 0; i < 3; i++) kid(BLOCK, { ax: 0.5, ox: (i - 1) * 0.05, al: 0.5, ay: 0, oy: 0.07, va: 0.5, wa: 0.018, ha: 0.018, a: i === 0 ? 1 : 0.5 });
    // measurements: a width line above the page and a height line beside it, each with end ticks and a label pill
    var DM = 0.10;
    kid(PAGE, { oy: DM, va: 0.5, wf: 0.5, wa: -0.13, ha: 0.003, a: 0.5 });
    kid(PAGE, { ax: 1, al: 1, oy: DM, va: 0.5, wf: 0.5, wa: -0.13, ha: 0.003, a: 0.5 });
    kid(PAGE, { al: 0.5, oy: DM, va: 0.5, wa: 0.003, ha: 0.05, a: 0.6 });
    kid(PAGE, { ax: 1, al: 0.5, oy: DM, va: 0.5, wa: 0.003, ha: 0.05, a: 0.6 });
    kid(PAGE, { ax: 0.5, al: 0.5, oy: DM, va: 0.5, wa: 0.20, ha: 0.046, kind: 1, a: 0.6 });
    kid(PAGE, { ax: 1, ox: DM, al: 0.5, ay: 0, va: 0, wa: 0.003, hf: 0.5, ha: -0.11, a: 0.5 });
    kid(PAGE, { ax: 1, ox: DM, al: 0.5, ay: 1, va: 1, wa: 0.003, hf: 0.5, ha: -0.11, a: 0.5 });
    kid(PAGE, { ax: 1, ox: DM, al: 0.5, ay: 0, va: 0.5, wa: 0.05, ha: 0.003, a: 0.6 });
    kid(PAGE, { ax: 1, ox: DM, al: 0.5, ay: 1, va: 0.5, wa: 0.05, ha: 0.003, a: 0.6 });
    kid(PAGE, { ax: 1, ox: DM, al: 0.5, ay: 0.5, va: 0.5, wa: 0.046, ha: 0.16, kind: 1, a: 0.6 });
    // a cursor resting by the call to action, with its name tag
    var CUR = kid(HERO, { ox: 0.40, ay: 0, oy: 0.075, wa: 0.075, ha: 0.095, kind: 2, r: 0, a: 1, dyn: 2, gain: 1.25, dz: 0.03 }, { ax: 1, ox: -0.20, oy: 0.045 });
    var CURTAG = kid(HERO, { ox: 0.47, ay: 0, oy: -0.01, wa: 0.15, ha: 0.042, kind: 1, a: 0.75, dyn: 2, dz: 0.03 }, { ax: 1, ox: -0.13, oy: -0.04, a: 0 });

    /* ------------------------------------------------------------ geometry */
    var quad = new THREE.PlaneGeometry(1, 1);
    function batch(n, mat, order) {
      var g = new THREE.InstancedBufferGeometry();
      g.index = quad.index; g.setAttribute("position", quad.attributes.position);
      var b = { geo: g, n: n, rect: new Float32Array(n * 4), a: new Float32Array(n * 4), b: new Float32Array(n * 4) };
      b.aRect = new THREE.InstancedBufferAttribute(b.rect, 4); b.aA = new THREE.InstancedBufferAttribute(b.a, 4); b.aB = new THREE.InstancedBufferAttribute(b.b, 4);
      b.aRect.setUsage(THREE.DynamicDrawUsage); b.aA.setUsage(THREE.DynamicDrawUsage); b.aB.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute("aRect", b.aRect); g.setAttribute("aA", b.aA); g.setAttribute("aB", b.aB);
      g.instanceCount = n;
      b.mesh = new THREE.Mesh(g, mat); b.mesh.frustumCulled = false; b.mesh.renderOrder = order; stack.add(b.mesh);
      return b;
    }
    function put(b, n, cx, cy, w, h, a0, a1, a2, a3, b0, b1, b2, b3) {
      var o = n * 4;
      b.rect[o] = cx; b.rect[o + 1] = cy; b.rect[o + 2] = w; b.rect[o + 3] = h;
      b.a[o] = a0; b.a[o + 1] = a1; b.a[o + 2] = a2; b.a[o + 3] = a3;
      b.b[o] = b0; b.b[o + 1] = b1; b.b[o + 2] = b2; b.b[o + 3] = b3;
    }
    function flush(b) { b.aRect.needsUpdate = true; b.aA.needsUpdate = true; b.aB.needsUpdate = true; }

    var gridMesh = new THREE.Mesh(quad, matGrid); gridMesh.frustumCulled = false; gridMesh.renderOrder = 0; stack.add(gridMesh);
    var bGlass = batch(6, matGlass, 10), bHot = batch(2, matHot, 20), bUI = batch(nUI, matUI, 30);

    var beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0, -1, 0, 1, 1, 0, 1, 1, 1, 1, -1, 1, 1]), 3));
    beamGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    var beamMesh = new THREE.Mesh(beamGeo, matBeam); beamMesh.frustumCulled = false; beamMesh.renderOrder = 40; stack.add(beamMesh);

    var linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, -1, -1, 1, 1, -1, 0, 1, -1, 1, 1, 1, 0, 1, 1, 1, -1, 1, 0, -1, 1, 1]), 3));
    var linkMesh = new THREE.LineSegments(linkGeo, matLink); linkMesh.frustumCulled = false; linkMesh.renderOrder = 5; stack.add(linkMesh);

    if (matTag) {
      var tp = [], ti = [];
      for (i = 0; i < 4; i++) { tp.push(0, 0, i, 1, 0, i, 1, 1, i, 0, 1, i); ti.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
      tagGeo = new THREE.BufferGeometry();
      tagGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tp), 3)); tagGeo.setIndex(ti);
      var tagMesh = new THREE.Mesh(tagGeo, matTag); tagMesh.frustumCulled = false; tagMesh.renderOrder = 45; stack.add(tagMesh);
    }

    /* -------------------------------------------------------------- state */
    var GAP_REST = [0, 0.10, 0.036, 0.03], REST_SUM = 0.166, GAP_OPEN = 0.58;
    var gap = [0, GAP_OPEN, GAP_OPEN, GAP_OPEN], gapV = [0, 0, 0, 0], gapK = [0, 120, 92, 70], gapAt = [0, 0.03, 0.11, 0.19];
    var z = [0, 0, 0, 0];
    var tilt = { x: 0, y: 0, vx: 0, vy: 0 }, light = { x: 0, y: 0, vx: 0, vy: 0 };
    var par = [0, 0, 0, 0, 0, 0, 0, 0], parV = [0, 0, 0, 0, 0, 0, 0, 0];
    var rotY = { x: -0.3, v: 0 }, dist = { x: 9, v: 0 };
    var lagY = 0, scanDir = 1, pulse = 0, ready = false, open = 1, scanI = 0;
    var tanV = Math.tan(15 * Math.PI / 180), tanH = tanV * 1.5, SAFE = 0.76, aspect = 1.5;
    var qB = new THREE.Quaternion(), qT = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3(), camL = new THREE.Vector3(), inv = new THREE.Matrix4();
    var hudOut = ["", "", "", ""];

    // damped spring, semi-implicit; o = { x, v } style fields addressed by name
    function spring(o, px, pv, target, k, zeta, dt) {
      var c = 2 * zeta * Math.sqrt(k), n = dt > 0.02 ? 2 : 1, h = dt / n, q;
      for (q = 0; q < n; q++) { o[pv] += ((target - o[px]) * k - o[pv] * c) * h; o[px] += o[pv] * h; }
    }
    function fitDist(hw, hh, zb, zt, side) {
      var mxX = 0, mxY = 0, mxZ = 0, q;
      for (q = 0; q < 8; q++) {
        v.set((q & 1 ? 1 : -1) * hw, (q & 2 ? 1 : -1) * hh, q & 4 ? zt : zb).applyQuaternion(qB);
        mxX = Math.max(mxX, Math.abs(v.x)); mxY = Math.max(mxY, Math.abs(v.y)); mxZ = Math.max(mxZ, v.z);
      }
      return Math.max((mxX + side) / (tanH * SAFE), mxY / (tanV * SAFE)) + mxZ * 0.6;
    }

    function update(s) {
      var dt = Math.min(Math.max(s.dt, 0.001), 0.05), t = s.t, w = s.w, time = s.time, m = s.mouse, q, e, k;
      var R = span(0.47, 0.84, t), ins = m.inside;

      /* layers: born apart, landing one after another; scroll speed and a click pull them apart again */
      pulse *= Math.exp(-dt * 2.6);
      var total = 0;
      for (q = 1; q < 4; q++) {
        var tg = mix(GAP_REST[q], GAP_OPEN, 1 - ease(span(gapAt[q], gapAt[q] + 0.25, t))) + s.sv * 0.075 + (1 - w) * 0.22 + pulse * 0.07 * q;
        if (!ready) { gap[q] = tg; gapV[q] = 0; }
        var c = 2 * 0.62 * Math.sqrt(gapK[q]);
        gapV[q] += ((tg - gap[q]) * gapK[q] - gapV[q] * c) * dt; gap[q] += gapV[q] * dt;
        total += gap[q];
      }
      z[0] = -total / 2; for (q = 1; q < 4; q++) z[q] = z[q - 1] + gap[q];
      open = clamp((total - REST_SUM) / (3 * GAP_OPEN - REST_SUM), 0, 1.3);
      var ex = ease(clamp(open, 0, 1));

      /* reflow: every block has its own springs; rows settle first, then columns */
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, pm = 0;
      for (q = 0; q < tops.length; q++) {
        e = tops[q];
        var ty = ease(span(e.st, e.st + 0.60, R)), tx = ease(span(0.18 + e.st, 0.86 + e.st, R));
        if (!ready) { e.mx = tx; e.my = ty; e.vx = e.vy = 0; }
        spring(e, "my", "vy", ty, e.k, 0.7, dt); spring(e, "mx", "vx", tx, e.k * 0.8, 0.7, dt);
        var ax0 = mix(e.D[0], e.M[0], e.mx), ax1 = mix(e.D[2], e.M[2], e.mx), ay0 = mix(e.D[1], e.M[1], e.my), ay1 = mix(e.D[3], e.M[3], e.my);
        e.cx = (ax0 + ax1) / 2; e.cy = (ay0 + ay1) / 2; e.w = Math.max(0.05, ax1 - ax0); e.h = Math.max(0.03, ay1 - ay0);
        x0 = Math.min(x0, ax0); x1 = Math.max(x1, ax1); y0 = Math.min(y0, ay0); y1 = Math.max(y1, ay1); pm += e.mx;
        // blocks lift while they travel and when the pointer light is over them
        var hx = Math.max(Math.abs(light.x - e.cx) - e.w / 2, 0), hy = Math.max(Math.abs(light.y - e.cy) - e.h / 2, 0);
        var lt = Math.min(1, (Math.abs(e.vx) + Math.abs(e.vy)) * 0.45) * (0.05 + 0.035 * q) + ins * Math.exp(-(hx * hx + hy * hy) * 30) * 0.05;
        spring(e, "lz", "vz", lt, 90, 0.6, dt);
      }
      pm /= tops.length;
      var mrg = mix(0.12, 0.07, pm);
      PAGE.cx = (x0 + x1) / 2; PAGE.cy = (y0 + y1) / 2; PAGE.w = x1 - x0 + 2 * mrg; PAGE.h = y1 - y0 + 2 * mrg; PAGE.mx = pm;
      var hw = PAGE.w / 2, hh = PAGE.h / 2;
      var wf = clamp((PAGE.w - 1.08) / (3.2 - 1.08), 0, 1);

      /* view: axonometric while apart, near frontal once assembled, turning a little as the page goes mobile */
      var ryT = mix(-0.30, 0.44, ease(R));
      if (!ready) { rotY.x = ryT; rotY.v = 0; }
      spring(rotY, "x", "v", ryT, 22, 1, dt);
      var rr = (rotY.x + 0.30) / 0.74;
      eu.set(mix(mix(-0.36, -0.24, rr), -1.08, ex), mix(rotY.x, 0.0, ex), mix(-0.05 * rr, 0.60, ex), "XYZ");
      qB.setFromEuler(eu);
      var side = matTag ? 0.5 * TAGW * clamp(ex * 1.5, 0, 1) : 0;                       // room for the call-outs on the left
      var dT = fitDist(hw + 0.17, hh + 0.17, z[0], z[3], side) * (1 + 0.14 * (1 - w));
      if (!ready) { dist.x = dT; dist.v = 0; }
      spring(dist, "x", "v", dT, 34, 1, dt);
      camera.position.set(0, 0, dist.x);

      /* tilt: the stack leans toward the pointer (spring, slightly underdamped); at rest it drifts on its own */
      var idle = 1 - 0.7 * ins;
      var ttx = -m.y * 0.15 * ins + Math.sin(time * 0.37) * 0.028 * idle + s.svs * 0.07;
      var tty = m.x * 0.20 * ins + Math.sin(time * 0.29 + 1.3) * 0.04 * idle;
      if (!ready) { tilt.x = ttx; tilt.y = tty; }
      spring(tilt, "x", "vx", ttx, 40, 0.55, dt); spring(tilt, "y", "vy", tty, 40, 0.55, dt);
      eu.set(tilt.x, tilt.y, 0, "XYZ"); qT.setFromEuler(eu);
      stack.quaternion.copy(qT).multiply(qB);
      stack.scale.setScalar(0.9 + 0.1 * w);
      stack.position.x = side;
      stack.updateMatrixWorld(true); camera.updateMatrixWorld(true);

      // each layer slides a little differently for the same tilt: parallax beyond what perspective already gives
      for (q = 0; q < 4; q++) {
        var amp = (q - 1.5) * 0.05, kk = 26 + q * 16;
        var c2 = 2 * 0.6 * Math.sqrt(kk);
        parV[q * 2] += ((tilt.y * 2.2 * amp - par[q * 2]) * kk - parV[q * 2] * c2) * dt; par[q * 2] += parV[q * 2] * dt;
        parV[q * 2 + 1] += ((-tilt.x * 2.2 * amp - par[q * 2 + 1]) * kk - parV[q * 2 + 1] * c2) * dt; par[q * 2 + 1] += parV[q * 2 + 1] * dt;
        layerU[q].set(par[q * 2], par[q * 2 + 1], z[q]);
      }

      /* pointer light: where the pointer ray meets the slab; a slow orbit when there is no pointer */
      inv.copy(stack.matrixWorld).invert();
      camL.copy(camera.position).applyMatrix4(inv);
      v.set(m.x, m.y, 0.5).unproject(camera).applyMatrix4(inv).sub(camL);
      var lx = Math.sin(time * 0.31) * hw * 0.62, ly = Math.sin(time * 0.43 + 1.0) * hh * 0.55;
      if (ins > 0.001 && Math.abs(v.z) > 1e-4) {
        k = (z[3] - camL.z) / v.z;
        if (k > 0) {
          var reach = 0.5 + (z[3] - z[0]) * 2;                                           // the ray meets the top plane far from the page while the stack is apart
          lx = mix(lx, clamp(camL.x + v.x * k, PAGE.cx - hw - reach, PAGE.cx + hw + reach), ins);
          ly = mix(ly, clamp(camL.y + v.y * k, PAGE.cy - hh - reach, PAGE.cy + hh + reach), ins);
        }
      }
      if (!ready) { light.x = lx; light.y = ly; }
      spring(light, "x", "vx", lx, 70, 1, dt); spring(light, "y", "vy", ly, 70, 1, dt);
      U.uLight.value.set(light.x, light.y, z[3] + LH);
      U.uLightI.value = 0.62 + 0.38 * ins + 0.25 * s.sv;
      U.uCam.value.copy(camL);

      /* scan beam: crosses the page top to bottom while it reflows; the afterglow stretches with speed */
      var sp = span(0.45, 0.87, t);
      scanI = ease(span(0, 0.07, sp)) * (1 - ease(span(0.93, 1, sp)));
      var sy = mix(PAGE.cy + hh - 0.05, PAGE.cy - hh + 0.05, sp);
      if (!ready) lagY = sy;
      lagY += (sy - lagY) * (1 - Math.exp(-dt * 3));
      if (Math.abs(lagY - sy) > 0.004) scanDir = lagY > sy ? 1 : -1;
      U.uScan.value.set(sy, scanDir * (0.15 + Math.min(0.9, Math.abs(lagY - sy) * 1.3)), scanI, 0);

      /* uniforms */
      U.uW.value = w; U.uTime.value = time;
      U.uPage.value.set(PAGE.cx, PAGE.cy, hw, hh);
      U.uHot.value.set(BLOCK.cx, BLOCK.cy, BLOCK.w / 2, BLOCK.h / 2);
      var dz = z[2] - z[1] + BLOCK.lz;
      U.uHotS.value.set(1 / (1 + 2.2 * dz), 0.10 + 0.5 * dz);
      gridU.uCols.value = (1 - wf) * 2; gridU.uMrg.value = mrg; gridU.uGuide.value = HERO.cy - HERO.h / 2 - PAGE.cy - 0.05; gridU.uOpen.value = ex;
      gridU.uGhost.value = aspect < 1.2 ? 0 : ease(span(0.25, 0.9, 1 - wf));
      beamU.uZ.value = z[3] + 0.012;
      linkU.uZ.value.set(z[0], z[3]); linkU.uOpen.value = ex;
      if (tagU) { tagU.uZs.value.set(z[0], z[1], z[2], z[3]); tagU.uOpen.value = clamp(ex * 1.6 - 0.6, 0, 1); }

      /* instances */
      put(bGlass, 0, PAGE.cx, PAGE.cy, PAGE.w, PAGE.h, 0.06, 1, 0, 0.03, 1.0, 0.6, 0.12, 0.0);
      for (q = 0; q < glassTops.length; q++) {
        e = glassTops[q];
        put(bGlass, q + 1, e.cx, e.cy, e.w, e.h, e.rad, 1, 0.01 + e.lz, e.thick, 1.0, 1.0, 0.13, q * 1.7);
      }
      put(bHot, 0, BLOCK.cx, BLOCK.cy, BLOCK.w, BLOCK.h, BLOCK.rad, 1, BLOCK.lz, BLOCK.thick, 1.0, 1.0 + 0.25 * scanI, compact ? 0.6 : 0.8, 0.0);
      for (q = 0; q < kids.length; q++) {
        e = kids[q];
        var p = e.par, d = e.d, mm = e.m; k = clamp(p.mx, -0.15, 1.15);
        var cw = mix(d[6], mm[6], k) * p.w + mix(d[7], mm[7], k), ch = mix(d[8], mm[8], k) * p.h + mix(d[9], mm[9], k);
        var cx = p.cx - p.w / 2 + mix(d[0], mm[0], k) * p.w + mix(d[1], mm[1], k) + cw * (0.5 - mix(d[2], mm[2], k));
        var cy = p.cy - p.h / 2 + mix(d[3], mm[3], k) * p.h + mix(d[4], mm[4], k) + ch * (0.5 - mix(d[5], mm[5], k));
        var al = clamp(mix(d[10], mm[10], k), 0, 1), zz = p.lz + e.dz;
        if (e.dyn === 1) { al *= clamp(ex * 1.4, 0, 1); if (e === GHOST_HOT) zz += z[2] - z[3]; }
        if (e.dyn === 2) { cx += Math.sin(time * 0.5) * 0.02; cy += Math.sin(time * 0.37 + 0.8) * 0.014; }
        cw = Math.max(cw, 0.002); ch = Math.max(ch, 0.002);
        if (e.hot) put(bHot, 1, cx, cy, cw, ch, 1, 1, p.lz + 0.01, 0.018, 1.15, 0.55, 0.22, 3.0);
        else put(bUI, e.i, cx, cy, cw, ch, e.r, al, zz, e.kind, e.tint, e.gain, e.pad, 0);
      }
      flush(bGlass); flush(bHot); flush(bUI);

      act.glow = clamp(0.16 + 0.22 * scanI + 0.35 * pulse + 0.12 * s.sv, 0, 1);
      ready = true;
    }

    function hud(s) {
      var wf = clamp((PAGE.w - 1.08) / (3.2 - 1.08), 0, 1);
      var cols = wf > 0.66 ? "12" : wf > 0.3 ? "08" : "04";
      var px = Math.round(mix(390, 1440, wf) / 2) * 2;
      hudOut[0] = "GRID " + cols + " · " + px + "PX";
      hudOut[1] = wf > 0.66 ? "DESKTOP" : wf > 0.3 ? "TABLET" : "MOBILE";
      hudOut[2] = "Z-SPREAD " + (z[3] - z[0]).toFixed(2);
      hudOut[3] = scanI > 0.05 ? "SCAN " + ("00" + Math.round(span(0.45, 0.87, s.t) * 100)).slice(-3) + "%" : "LAYERS " + Math.round(4 - 3 * clamp(open, 0, 1)) + "/4";
      return hudOut;
    }

    // a click knocks the layers apart; the springs bring them back
    function click() { pulse = 1; gapV[1] += 1.0; gapV[2] += 1.6; gapV[3] += 2.2; }

    function resize(W, H) {
      aspect = W / Math.max(1, H);
      camera.aspect = aspect; camera.updateProjectionMatrix();
      tanV = Math.tan(camera.fov * Math.PI / 360); tanH = tanV * aspect;
      SAFE = aspect < 1 ? 0.80 : 0.76;
      ready = false;
    }

    function dispose() {
      quad.dispose(); bGlass.geo.dispose(); bHot.geo.dispose(); bUI.geo.dispose(); beamGeo.dispose(); linkGeo.dispose();
      gone = true;
      if (tagTex) { tagTex.dispose(); matTag.dispose(); tagGeo.dispose(); }
      matGrid.dispose(); matGlass.dispose(); matHot.dispose(); matUI.dispose(); matBeam.dispose(); matLink.dispose();
    }

    var act = { scene: scene, camera: camera, resize: resize, update: update, hud: hud, click: click, glow: 0, dispose: dispose };
    return act;
  }

  /* Act 02 · Motion & Video: a kinetic spectrum of filaments crossed by a laser playhead. */
  function actMotion(THREE, env) {
    var compact = !!env.compact;
    var ROWS = compact ? 30 : 40, SEG = compact ? 120 : 220;      // filaments · samples per filament
    var TL_SEC = 12, FPS = 24;                                     // the timeline the playhead runs through

    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1.5, 0.1, 80);
    var root = new THREE.Group(); scene.add(root);
    var geos = [], mats = [];

    /* ------------------------------------------------------------ uniforms */
    // one set of shared values (same objects in every material), plus a few per material
    var U = {
      uT: { value: 0 },                                    // wave clock: runs faster with scroll speed
      uPlay: { value: 0 },                                 // playhead along the filaments, -1..1
      uEn: { value: 0 },                                   // scroll energy 0..1 (sprung)
      uAmp: { value: 1 },                                  // amplitude (presence of the act)
      uW: { value: 0 },                                    // presence of the act (opacity)
      uPtr: { value: new THREE.Vector3(0, 0, 0) },         // pointer on the ribbon plane: x, z, strength
      uHit: { value: new THREE.Vector3(0, 9, 0) },         // click pulse: x (-1..1), age (s), strength
      uDim: { value: new THREE.Vector3(3, -2.8, 2) },      // ribbon: half length, far z, near z
      uRes: { value: new THREE.Vector2(1000, 650) },       // canvas in device px
      uPx: { value: 1 },                                   // device px per CSS px, times a line scale for small stages
      uFocus: { value: new THREE.Vector2(9.5, 3.2) },      // focus distance · depth over which lines go soft
      uTop: { value: 2.3 },                                // height of the laser emitter
      uBeamV: { value: 0.52 },                             // row (0..1) the beam comes down on
      uEmber: { value: new THREE.Vector3(env.ember[0], env.ember[1], env.ember[2]) },
      uAmber: { value: new THREE.Vector3(env.amber[0], env.amber[1], env.amber[2]) },
      uBone: { value: new THREE.Vector3(env.bone[0], env.bone[1], env.bone[2]) }
    };
    function uni(extra) {
      var o = {}, k;
      for (k in U) if (U.hasOwnProperty(k)) o[k] = U[k];
      if (extra) for (k in extra) if (extra.hasOwnProperty(k)) o[k] = extra[k];
      return o;
    }
    function material(def, o) {
      var m = new THREE.ShaderMaterial({
        uniforms: uni(o.uniforms), vertexShader: def + o.vs, fragmentShader: def + o.fs,
        transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
        // pure light, as a "screen": it adds where it is dark and rolls off towards white where light piles up (no hard
        // clipping to yellow); the canvas alpha is left alone, so a faint halo never darkens the page behind
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
      });
      mats.push(m); return m;
    }
    function add(geo, mat, order) {
      var m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; root.add(m); return m;
    }

    /* ---------------------------------------------------------- the signal */
    // height of the signal at (x along the filament -1..1, v row 0..1): harmonics, eased "acceleration curve"
    // steps and simplex noise; raw ahead of the playhead, ordered behind it, lifted and ringing where it is.
    var WAVE = [
      "uniform float uT; uniform float uPlay; uniform float uEn; uniform float uAmp;",
      "uniform vec3 uPtr; uniform vec3 uHit; uniform vec3 uDim;",
      env.noise,
      "float ease5(float t){ return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }",
      "float lvl(float i, float z, float t){ return sin(i * 12.9898 + z * 1.7 + 0.7 * sin(i * 4.13 + t * 0.21)); }",
      "float height(float x, float v, float gh){",
      "  float z = v * 2.0 - 1.0, d = x - uPlay, t = uT + gh * 0.22 * uEn;",
      "  float g = exp(-d * d * 190.0), gw = exp(-d * d * 9.0);",
      "  float played = smoothstep(0.12, -0.12, d);",
      "  float h = 0.30 * sin(x * 2.3 + z * 1.9 + t * 0.50) + 0.17 * sin(x * 5.3 - z * 3.1 - t * 0.83 + 1.3) + 0.07 * sin(x * 10.1 + z * 5.7 + t * 1.31);",
      "  float q = x * 2.6 - t * 0.16 + z * 0.35, i = floor(q);",
      "  float ec = mix(lvl(i, z, t), lvl(i + 1.0, z, t), ease5(q - i));",                        // keyframes joined by ease curves
      "  float n1 = snoise(vec3(x * 1.5 + t * 0.10, z * 1.3, t * 0.16));",
      "  float n2 = snoise(vec3(x * 4.4, z * 3.0 - t * 0.25, t * 0.55));",
      "  float raw = h * 0.55 + n1 * 0.30 + n2 * (0.06 + 0.17 * uEn);",
      "  float ord = h * 0.82 + ec * 0.20 + n1 * 0.08 + n2 * 0.13 * uEn;",
      "  float y = mix(raw, ord, played);",
      "  y *= 0.78 * (1.0 + 0.45 * g + 0.25 * gw + 0.26 * uEn);",
      "  float lv = 0.5 + 0.5 * sin(z * 5.1 + t * 1.9) * sin(z * 2.3 - t * 1.2 + 1.0);",
      "  y += g * (0.13 + 0.36 * lv * lv) * (1.0 + 0.35 * uEn);",                                // the light lifts the signal into a crest
      "  y += exp(-d * d * 22.0) * 0.036 * sin(d * 42.0 - t * 8.0 + z * 4.0);",                  // and makes it ring around it
      "  float ring = abs(x - uHit.x) - uHit.y * 1.4;",
      "  y += exp(-ring * ring * 70.0) * uHit.z * 0.42;",                                        // click: a pulse runs both ways
      "  vec2 dp = vec2(x * uDim.x, mix(uDim.y, uDim.z, v)) - uPtr.xy; float dd = dot(dp, dp);",
      "  y += uPtr.z * (exp(-dd * 2.4) * 0.26 + exp(-dd * 0.9) * 0.09 * sin(sqrt(dd) * 7.0 - uT * 4.0));",   // pointer: a swell and a ripple
      "  float tap = smoothstep(1.0, 0.5, abs(x)); tap *= tap;",                                 // ends settle to rest
      "  return y * tap * uAmp;",
      "}",
      "vec3 wpos(float x, float v, float gh){ return vec3(x * uDim.x, height(x, v, gh), mix(uDim.y, uDim.z, v)); }"
    ].join("\n");

    /* ----------------------------------------------- lines (screen ribbons) */
    // MODE 0 filaments along x · 1 the laser's scan line along z · 2 the vertical beam
    var LINE_VS = [
      WAVE,
      "uniform vec2 uRes; uniform float uPx; uniform vec2 uFocus; uniform float uGhost; uniform float uTop; uniform float uBeamV; uniform vec2 uLine;",
      "varying float vSide; varying float vD; varying float vFade; varying float vK; varying float vAl; varying float vPtr;",
      "void main(){",
      "  float side = position.z, fade = 1.0; vec3 P, Q;",
      "#if MODE == 0",
      "  float x = position.x, v = position.y, xs = x - uGhost * 0.016 * uEn;",
      "  P = wpos(xs, v, uGhost); Q = wpos(xs + 0.006, v, uGhost);",
      "  P.y += uGhost * 0.03 * uEn; Q.y += uGhost * 0.03 * uEn;",
      "  vD = x - uPlay; vAl = v;",
      "  fade = smoothstep(1.0, 0.6, abs(x)) * mix(0.16, 1.0, smoothstep(0.0, 0.5, v)) * mix(1.0, 0.5, smoothstep(0.78, 1.0, v));",
      "#elif MODE == 1",
      "  float v = position.x * 0.5 + 0.5;",
      "  P = wpos(uPlay, v, 0.0); Q = wpos(uPlay, v + 0.004, 0.0);",
      "  vD = 0.0; vAl = v;",
      "  fade = smoothstep(0.0, 0.16, v) * smoothstep(1.0, 0.84, v);",
      "#else",
      "  float k = position.x * 0.5 + 0.5;",
      "  vec3 foot = wpos(uPlay, uBeamV, 0.0), top = vec3(foot.x, uTop, foot.z);",
      "  P = mix(top, foot, k); Q = P + (foot - top) * 0.01;",
      "  vD = 0.0; vAl = k;",
      "#endif",
      "  vec2 pd = P.xz - uPtr.xy; vPtr = exp(-dot(pd, pd) * 1.7) * uPtr.z;",                     // light under the pointer
      "  vec4 mp = modelViewMatrix * vec4(P, 1.0);",
      "  vec4 cp = projectionMatrix * mp, cq = projectionMatrix * (modelViewMatrix * vec4(Q, 1.0));",
      "  vec2 hr = uRes * 0.5, ndc = cp.xy / cp.w;",
      "  vec2 dir = normalize((cq.xy / cq.w - ndc) * hr + vec2(1e-5, 0.0));",
      "  float dz = uFocus.x + mp.z;",                                                          // > 0 nearer than the focal plane
      "  float blur = smoothstep(0.0, 1.0, (dz > 0.0 ? dz : -dz * 0.3) / uFocus.y); blur *= blur;",   // soft focus, mostly towards the camera
      "  float coreR = uLine.x * uPx * (1.0 + 5.0 * blur);",
      "  float halfW = max(uLine.y * uPx * (1.0 + 0.25 * uEn) * (1.0 - 0.3 * blur), coreR * 2.1);",
      "  cp.xy += vec2(-dir.y, dir.x) * side * halfW / hr * cp.w;",
      "  fade *= smoothstep(0.96, 0.66, abs(ndc.x)) * smoothstep(0.96, 0.68, abs(ndc.y));",      // nothing reaches the border
      "  vSide = side; vK = halfW / coreR; vFade = fade / (1.0 + 2.6 * blur);",
      "  gl_Position = cp;",
      "}"
    ].join("\n");
    var LINE_HEAD = "uniform vec3 uEmber; uniform vec3 uAmber; uniform vec3 uBone; uniform float uW; uniform float uEn; uniform float uGhost; uniform float uT; uniform float uPlay; uniform vec3 uHit;\nvarying float vSide; varying float vD; varying float vFade; varying float vK; varying float vAl; varying float vPtr;\nconst vec3 HOT = vec3(1.0, 0.93, 0.82);\n";
    var FIL_FS = LINE_HEAD + [
      "void main(){",
      "  float a = abs(vSide), core = exp(-a * a * vK * vK), halo = exp(-a * a * 5.0) * (1.0 - a * a);",
      "  float d = vD, g = exp(-d * d * 210.0), gw = exp(-d * d * 8.0);",
      "  float played = smoothstep(0.03, -0.03, d), wake = played * exp(d * 2.6);",              // the trail the playhead leaves
      "  if (abs(uGhost) > 0.5) {",                                                             // warm chromatic ghosts (only while scrolling)
      "    vec3 gc = uGhost > 0.0 ? uEmber : uAmber;",
      "    gl_FragColor = vec4(gc * ((core * 0.5 + halo * 0.07) * uEn * (0.4 + 0.3 * played + 0.2 * g) * vFade * uW), 0.0);",
      "    return;",
      "  }",
      "  vec3 col = mix(vec3(0.60, 0.55, 0.50), uBone, played * 0.7) * (0.30 + 0.14 * played + 0.16 * wake);",
      "  col += uEmber * gw * 0.5 + mix(uEmber, uAmber, 0.55) * wake * 0.26 + mix(uAmber, HOT, g) * g * 1.35;",   // the burst where the laser crosses
      "  float pulse = pow(0.5 + 0.5 * sin(vAl * 47.0 + d * 7.0 + uT * 0.9), 10.0);",            // packets of light running along the filaments
      "  col += mix(uEmber, uAmber, 0.5) * pulse * (0.10 + 0.25 * played);",
      "  col += mix(uEmber, uAmber, 0.6) * vPtr * 0.5;",
      "  float ring = abs(d + uPlay - uHit.x) - uHit.y * 1.4, rp = exp(-ring * ring * 90.0) * uHit.z;",   // click: the pulse carries light
      "  col += mix(uAmber, HOT, rp) * rp * 1.1;",
      "  float I = core + halo * (0.07 + 0.34 * g + 0.10 * wake + 0.07 * uEn + 0.2 * vPtr + 0.3 * rp);",
      "  gl_FragColor = vec4(col * (I * (1.0 - 0.2 * uEn) * vFade * uW), 0.0);",
      "}"
    ].join("\n");
    var SCAN_FS = LINE_HEAD + [
      "void main(){",
      "  float a = abs(vSide), core = exp(-a * a * vK * vK), halo = exp(-a * a * 4.5) * (1.0 - a * a);",
      "  vec3 col = HOT * core * 1.3 + mix(uEmber, uAmber, 0.3) * halo * 0.8;",
      "  gl_FragColor = vec4(col * (vFade * uW * (0.9 + 0.1 * sin(uT * 9.0))), 0.0);",
      "}"
    ].join("\n");
    var BEAM_FS = LINE_HEAD + [
      "void main(){",
      "  float a = abs(vSide), core = exp(-a * a * vK * vK), halo = exp(-a * a * 4.5) * (1.0 - a * a);",
      "  float k = vAl, along = 0.5 + 0.5 * (exp(-k * 5.0) + exp(-(1.0 - k) * 5.0));",
      "  vec3 col = HOT * core * 1.35 + uEmber * halo * 0.7;",
      "  gl_FragColor = vec4(col * (vFade * uW * along), 0.0);",
      "}"
    ].join("\n");

    // ribbon geometry: (along, row, side) per vertex; the shader places and widens it on screen
    function ribbonGeo(rows, seg) {
      var n = rows * seg * 2, pos = new Float32Array(n * 3), idx = new (n > 65535 ? Uint32Array : Uint16Array)(rows * (seg - 1) * 6);
      var p = 0, q = 0, r, i, b;
      for (r = 0; r < rows; r++) {
        for (i = 0; i < seg; i++) {
          var x = i / (seg - 1) * 2 - 1, v = rows > 1 ? r / (rows - 1) : 0;
          pos[p++] = x; pos[p++] = v; pos[p++] = -1;
          pos[p++] = x; pos[p++] = v; pos[p++] = 1;
        }
        for (i = 0; i < seg - 1; i++) {
          b = (r * seg + i) * 2;
          idx[q++] = b; idx[q++] = b + 1; idx[q++] = b + 2; idx[q++] = b + 1; idx[q++] = b + 3; idx[q++] = b + 2;
        }
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
      geos.push(g); return g;
    }
    var filGeo = ribbonGeo(ROWS, SEG), scanGeo = ribbonGeo(1, compact ? 70 : 110), beamGeo = ribbonGeo(1, 2);
    function lineMat(mode, fs, ghost, core, halo) {
      return material("#define MODE " + mode + "\n", { vs: LINE_VS, fs: fs, uniforms: { uGhost: { value: ghost }, uLine: { value: new THREE.Vector2(core, halo) } } });
    }
    var ghostA = add(filGeo, lineMat(0, FIL_FS, 1, 0.9, 8), 2), ghostB = add(filGeo, lineMat(0, FIL_FS, -1, 0.9, 8), 2);
    add(filGeo, lineMat(0, FIL_FS, 0, 0.7, 7), 3);
    add(scanGeo, lineMat(1, SCAN_FS, 0, 1.0, 13), 4);
    add(beamGeo, lineMat(2, BEAM_FS, 0, 0.9, 12), 12);

    /* -------------------------------------------- the laser's volume and floor */
    // a fan of light from the emitter down to the scan line (three thin layers), with rays in the haze
    var fanGeo = (function () {
      var pos = new Float32Array(3 * 4 * 3), idx = new Uint16Array(18), l, p = 0, q = 0;
      for (l = 0; l < 3; l++) {
        var o = (l - 1) * 0.022, b = l * 4;
        pos[p++] = 0; pos[p++] = 0; pos[p++] = o;  pos[p++] = 1; pos[p++] = 0; pos[p++] = o;
        pos[p++] = 0; pos[p++] = 1; pos[p++] = o;  pos[p++] = 1; pos[p++] = 1; pos[p++] = o;
        idx[q++] = b; idx[q++] = b + 1; idx[q++] = b + 2; idx[q++] = b + 1; idx[q++] = b + 3; idx[q++] = b + 2;
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
      geos.push(g); return g;
    })();
    add(fanGeo, material("", {
      vs: [
        "uniform float uPlay; uniform vec3 uDim; uniform float uTop;",
        "varying vec2 vZY; varying float vView; varying float vVig;",
        "void main(){",
        "  vec3 P = vec3(uPlay * uDim.x + position.z, mix(-0.1, uTop, position.y), mix(uDim.y, uDim.z, position.x));",
        "  vZY = P.zy;",
        "  vec3 vd = normalize((modelMatrix * vec4(P, 1.0)).xyz - cameraPosition);",
        "  vView = 1.0 / max(abs(vd.x), 0.2);",                                                  // seen edge-on the sheet is a hot line
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0);",
        "  vec2 ndc = gl_Position.xy / gl_Position.w;",
        "  vVig = smoothstep(0.96, 0.66, abs(ndc.x)) * smoothstep(0.96, 0.68, abs(ndc.y));",
        "}"
      ].join("\n"),
      fs: [
        "uniform vec3 uEmber; uniform vec3 uAmber; uniform float uW; uniform float uEn; uniform float uT; uniform vec3 uDim; uniform float uTop; uniform float uBeamV;",
        "varying vec2 vZY; varying float vView; varying float vVig;",
        "void main(){",
        "  float zE = mix(uDim.y, uDim.z, uBeamV);",
        "  vec2 q = vec2(vZY.x - zE, uTop - vZY.y);",
        "  float ang = atan(q.x, max(q.y, 1e-3)), r = length(q);",
        "  float a0 = atan(uDim.y - zE, uTop), a1 = atan(uDim.z - zE, uTop);",
        "  float fan = smoothstep(a0, a0 * 0.62, ang) * smoothstep(a1, a1 * 0.62, ang);",
        "  float rays = 0.68 + 0.2 * sin(ang * 23.0 + uT * 0.5) + 0.12 * sin(ang * 57.0 - uT * 0.8);",
        "  float fall = 1.0 / (0.55 + r * 0.9) + 0.55 * exp(-max(vZY.y, 0.0) * 2.2);",              // brighter near the emitter and near the signal
        "  float base = smoothstep(-0.1, 0.2, vZY.y) * smoothstep(0.0, 0.25, q.y);",
        "  float a = fan * rays * fall * base * vView * 0.05 * (1.0 + 0.4 * uEn) * vVig * uW;",
        "  gl_FragColor = vec4(mix(uEmber, uAmber, clamp(a * 2.5, 0.0, 1.0)) * min(a, 0.9), 0.0);",
        "}"
      ].join("\n")
    }), 10);

    // the laser on the floor: a narrow hot band and a wide warm bloom under the filaments
    var floorGeo = new THREE.PlaneGeometry(2, 1, 1, 1); geos.push(floorGeo);
    add(floorGeo, material("", {
      vs: [
        "uniform float uPlay; uniform vec3 uDim;",
        "varying vec2 vP; varying float vVig;",
        "void main(){",
        "  vP = vec2(position.x, position.y + 0.5);",
        "  vec3 P = vec3(uPlay * uDim.x + position.x * 1.5, -0.22, mix(uDim.y, uDim.z, vP.y));",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0);",
        "  vec2 ndc = gl_Position.xy / gl_Position.w;",
        "  vVig = smoothstep(0.96, 0.66, abs(ndc.x)) * smoothstep(0.96, 0.68, abs(ndc.y));",
        "}"
      ].join("\n"),
      fs: [
        "uniform vec3 uEmber; uniform vec3 uAmber; uniform float uW; uniform float uEn;",
        "varying vec2 vP; varying float vVig;",
        "void main(){",
        "  float x = vP.x, e = (1.0 - x * x); e *= e;",
        "  float a = (exp(-x * x * 22.0) * 0.16 + exp(-x * x * 160.0) * 0.10) * e;",
        "  a *= smoothstep(0.0, 0.3, vP.y) * smoothstep(1.0, 0.7, vP.y) * (1.0 + 0.6 * uEn) * vVig * uW;",
        "  gl_FragColor = vec4(mix(uEmber, uAmber, exp(-x * x * 300.0)) * a, 0.0);",
        "}"
      ].join("\n")
    }), 1);

    /* ------------------------------------------------- hot points and flares */
    // one spark on every filament, exactly where the laser plane cuts it
    var nodeGeo = (function () {
      var pos = new Float32Array(ROWS * 3), r;
      for (r = 0; r < ROWS; r++) pos[r * 3 + 1] = r / (ROWS - 1);
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geos.push(g); return g;
    })();
    var nodeMat = material("", {
      uniforms: { uSize: { value: 10 } },
      vs: [
        WAVE,
        "uniform vec2 uRes; uniform float uPx; uniform vec2 uFocus; uniform float uSize;",
        "varying float vFade;",
        "void main(){",
        "  float v = position.y; vec3 P = wpos(uPlay, v, 0.0);",
        "  vec4 mp = modelViewMatrix * vec4(P, 1.0); gl_Position = projectionMatrix * mp;",
        "  float blur = smoothstep(0.0, 1.0, abs(-mp.z - uFocus.x) / uFocus.y); blur *= blur;",
        "  gl_PointSize = uSize * uPx * (uFocus.x / max(-mp.z, 0.1)) * (1.0 + 1.6 * blur) * (1.0 + 0.2 * uEn);",
        "  vec2 ndc = gl_Position.xy / gl_Position.w;",
        "  vFade = mix(0.3, 1.0, smoothstep(0.0, 0.45, v)) * mix(1.0, 0.5, smoothstep(0.78, 1.0, v)) / (1.0 + 2.0 * blur)",
        "    * smoothstep(0.96, 0.66, abs(ndc.x)) * smoothstep(0.96, 0.68, abs(ndc.y));",
        "}"
      ].join("\n"),
      fs: [
        "uniform vec3 uEmber; uniform vec3 uAmber; uniform float uW; varying float vFade;",
        "void main(){",
        "  vec2 p = gl_PointCoord * 2.0 - 1.0; float d = dot(p, p);",
        "  float core = exp(-d * 42.0), halo = exp(-d * 5.5) * max(1.0 - d, 0.0);",
        "  vec3 col = vec3(1.0, 0.93, 0.82) * core * 1.2 + mix(uEmber, uAmber, 0.5) * halo * 0.32;",
        "  gl_FragColor = vec4(col * (vFade * uW), 0.0);",
        "}"
      ].join("\n")
    });
    var nodes = new THREE.Points(nodeGeo, nodeMat); nodes.frustumCulled = false; nodes.renderOrder = 11; root.add(nodes);

    // billboard flares: the emitter (with an anamorphic streak) and the beam's foot
    var quadGeo = new THREE.PlaneGeometry(2, 2); geos.push(quadGeo);
    var FLARE_VS = [
      WAVE,
      "uniform float uTop; uniform float uBeamV; uniform vec2 uSize; uniform float uFoot;",
      "varying vec2 vP; varying float vVig;",
      "void main(){",
      "  vec3 foot = wpos(uPlay, uBeamV, 0.0);",
      "  vec3 C = mix(vec3(foot.x, uTop, foot.z), foot, uFoot);",
      "  vec4 mp = modelViewMatrix * vec4(C, 1.0);",
      "  vec4 c0 = projectionMatrix * mp; vec2 ndc = c0.xy / c0.w;",
      "  vVig = smoothstep(0.92, 0.62, abs(ndc.x)) * smoothstep(0.92, 0.64, abs(ndc.y));",
      "  mp.xy += position.xy * uSize; vP = position.xy;",
      "  gl_Position = projectionMatrix * mp;",
      "}"
    ].join("\n");
    var FLARE_FS = [
      "uniform vec3 uEmber; uniform vec3 uAmber; uniform float uW; uniform float uEn; uniform float uStreak; uniform float uGain; uniform float uT;",
      "varying vec2 vP; varying float vVig;",
      "void main(){",
      "  float d = dot(vP, vP), e = max(1.0 - d, 0.0); e *= e;",
      "  float core = exp(-d * 260.0), mid = exp(-d * 28.0), halo = exp(-d * 4.5) * e;",
      "  float ex = max(1.0 - vP.x * vP.x, 0.0);",
      "  float streak = exp(-vP.y * vP.y * 2600.0) * ex * ex * exp(-vP.x * vP.x * 3.0) * uStreak;",   // anamorphic
      "  float fl = 0.92 + 0.08 * sin(uT * 13.0);",
      "  vec3 col = vec3(1.0, 0.93, 0.82) * (core * 1.4 + streak * 0.55) + uAmber * (mid * 0.5 + streak * 0.35) + uEmber * halo * 0.26;",
      "  gl_FragColor = vec4(col * (uGain * fl * (1.0 + 0.25 * uEn) * vVig * uW), 0.0);",
      "}"
    ].join("\n");
    function flare(foot, sx, sy, streak, gain, order) {
      return add(quadGeo, material("", { vs: FLARE_VS, fs: FLARE_FS, uniforms: {
        uSize: { value: new THREE.Vector2(sx, sy) }, uFoot: { value: foot }, uStreak: { value: streak }, uGain: { value: gain } } }), order);
    }
    flare(0, 1.25, 1.25, 1, 0.95, 13);
    flare(1, 0.85, 0.85, 0.35, 0.6, 13);

    /* ------------------------------------------------------- cinema frames */
    // 2.39:1 panes of smoked glass: a fine lit edge, gate marks, a faint out-of-focus "shot" inside;
    // the laser draws a hot line across the one it is crossing and wakes it up.
    var PAD = 0.16;                                                // the quad is larger than the frame so its glow can die out
    var FRAME_VS = [
      "varying vec2 vUv; varying float vWx; varying float vVig;",
      "void main(){",
      "  vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vWx = wp.x;",
      "  gl_Position = projectionMatrix * viewMatrix * wp;",
      "  vec2 ndc = gl_Position.xy / gl_Position.w;",
      "  vVig = smoothstep(1.0, 0.76, abs(ndc.x)) * smoothstep(1.0, 0.76, abs(ndc.y));",
      "}"
    ].join("\n");
    var FRAME_FS = [
      "uniform vec3 uEmber; uniform vec3 uAmber; uniform vec3 uBone; uniform float uW; uniform float uEn; uniform float uT;",
      "uniform float uAct; uniform float uSeed; uniform float uPlayW; uniform float uPast; uniform float uCut;",
      "varying vec2 vUv; varying float vWx; varying float vVig;",
      "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
      "float ln(float d, float aa){ return 1.0 - smoothstep(aa * 0.5, aa * 1.6, abs(d)); }",
      "float lf(float d, float aa){ return 1.0 - smoothstep(aa * 0.25, aa * 1.15, abs(d)); }",
      "void main(){",
      "  vec2 p = (vUv - 0.5) * vec2(2.39 + 2.0 * " + PAD.toFixed(2) + ", 1.0 + 2.0 * " + PAD.toFixed(2) + ");",
      "  vec2 b = vec2(1.195, 0.5); float r = 0.055;",
      "  vec2 qd = abs(p) - b + r;",
      "  float d = length(max(qd, 0.0)) + min(max(qd.x, qd.y), 0.0) - r;",                        // rounded 2.39:1 gate
      "  float aa = fwidth(d) + 1e-4;",
      "  float inside = 1.0 - smoothstep(-aa, aa, d);",
      "  float edge = ln(d, aa);",
      "  float dOut = max(d, 0.0), glowOut = exp(-dOut * dOut * 520.0) * (1.0 - inside);",
      "  float glowIn = exp(min(d, 0.0) * 13.0) * inside;",
      "  vec2 n = p / b, c = b - abs(p);",
      "  float dx = vWx - uPlayW, lz = exp(-dx * dx * 7000.0), lw = exp(-dx * dx * 34.0);",        // where the laser plane cuts the glass
      "  float lit = uAct;",
      // gate marks: corner brackets, a centre cross, edge ticks
      "  float m = 0.075, len = 0.12;",
      "  float marks = max(lf(c.y - m, aa) * step(m, c.x) * step(c.x, m + len), lf(c.x - m, aa) * step(m, c.y) * step(c.y, m + len));",
      "  marks = max(marks, max(lf(p.x, aa) * step(abs(p.y), 0.03), lf(p.y, aa) * step(abs(p.x), 0.03)));",
      "  float tk = abs(fract(p.x * 8.0 + 0.5) - 0.5) / 8.0;",
      "  marks = max(marks, 0.8 * lf(tk, aa) * step(c.y, 0.04) * step(0.012, c.y) * step(p.y, 0.0) * step(0.2, c.x));",
      // the shot: a soft horizon and a low sun, never sharp
      "  float hy = n.y + 0.24 * sin(n.x * 1.7 + uSeed * 6.0) + 0.07 * sin(n.x * 5.0 + uSeed * 13.0 + uT * 0.15);",
      "  float sky = smoothstep(-0.5, 0.9, hy), land = smoothstep(0.12, -0.2, hy);",
      "  vec2 sp = n - vec2(sin(uSeed * 9.0) * 0.45, 0.05 - 0.2 * sin(uSeed * 4.0));",
      "  float sun = exp(-dot(sp * vec2(1.0, 2.2), sp * vec2(1.0, 2.2)) * 2.2);",
      "  float shot = (sky * 0.16 + sun * 0.75) * (1.0 - land * 0.7);",
      "  float sheen = pow(clamp(0.5 + 0.5 * (n.y * 0.55 - n.x * 0.6), 0.0, 1.0), 3.0);",          // light sliding over the glass
      "  float grain = hash(floor(gl_FragCoord.xy) + floor(uT * 24.0)) - 0.5;",
      "  vec3 hot = vec3(1.0, 0.93, 0.82);",
      "  vec3 L = vec3(0.0);",
      "  float near = exp(-dx * dx * 0.9);",                                                     // warmth from the laser before it arrives
      "  float rim = 0.22 + 0.78 * pow(clamp(0.5 + 0.5 * (n.y * 0.75 - n.x * 0.45), 0.0, 1.0), 1.6);",   // lit from above: the edge is not a uniform outline
      "  vec3 ec = mix(mix(uBone * 0.5, uAmber * 0.75, near * 0.75), mix(uAmber, hot, 0.3), lit);",
      "  L += ec * edge * (rim * (0.8 + 0.5 * near) + 0.3 * lit + 1.5 * lw);",                  // fine lit edge
      "  L += ec * ln(d + 0.03, aa) * inside * (0.05 + 0.20 * (1.0 - rim) + 0.16 * lit + 0.5 * lw);",   // inner bevel: the pane has thickness
      "  L += mix(uBone * 0.07, uEmber * 0.5, max(lit, near * 0.35)) * glowOut * (0.45 + 0.3 * lit);",
      "  L += mix(uBone * 0.06, uAmber * 0.26, max(lit, near * 0.4)) * glowIn * (0.4 + 0.6 * rim);",
      "  float band = exp(-pow((n.y * 0.5 - n.x * 0.62 - 0.35 + 0.25 * sin(uT * 0.11 + uSeed * 7.0)) * 3.2, 2.0));",   // a slow specular band
      "  L += inside * uBone * (sheen * 0.05 + band * 0.035);",
      "  L += inside * mix(vec3(0.55, 0.38, 0.25), uAmber, 0.5) * shot * (0.13 + 0.40 * lit + 0.05 * uPast + 0.06 * near);",
      "  L += inside * uBone * marks * (0.20 + 0.25 * lit);",
      "  L += inside * (hot * lz * 1.15 + uEmber * lw * 0.26) * uCut;",                           // the beam going through the glass
      "  L += inside * grain * 0.018;",
      "  gl_FragColor = vec4(max(L, 0.0) * (uW * vVig), 0.0);",
      "}"
    ].join("\n");
    // the smoke itself: a warm absorption that multiplies whatever is behind the pane
    var SMOKE_FS = [
      "uniform float uW; uniform float uAct;",
      "varying vec2 vUv; varying float vWx; varying float vVig;",
      "void main(){",
      "  vec2 p = (vUv - 0.5) * vec2(2.39 + 2.0 * " + PAD.toFixed(2) + ", 1.0 + 2.0 * " + PAD.toFixed(2) + ");",
      "  vec2 qd = abs(p) - vec2(1.195, 0.5) + 0.055;",
      "  float d = length(max(qd, 0.0)) + min(max(qd.x, qd.y), 0.0) - 0.055;",
      "  float aa = fwidth(d) + 1e-4, inside = 1.0 - smoothstep(-aa, aa, d);",
      "  vec3 T = mix(vec3(0.76, 0.66, 0.55), vec3(0.84, 0.70, 0.56), uAct);",
      "  gl_FragColor = vec4(mix(vec3(1.0), T, inside * uW * vVig), 1.0);",
      "}"
    ].join("\n");
    var frameGeo = new THREE.PlaneGeometry(1, 1); geos.push(frameGeo);
    // per frame: landscape [x, y, z, width, rotY] · portrait [x, y, z, width, rotY]
    var FR = [
      { l: [-2.05, 1.72, -2.3, 1.7, 0.30], p: [-0.78, 3.42, -2.2, 1.5, 0.30] },
      { l: [-0.95, 1.52, -1.1, 1.7, 0.30], p: [-0.28, 2.84, -1.0, 1.5, 0.30] },
      { l: [0.2, 1.32, 0.1, 1.7, 0.30], p: [0.22, 2.26, 0.2, 1.5, 0.30] },
      { l: [1.3, 1.12, 1.2, 1.7, 0.30], p: [0.7, 1.7, 1.4, 1.5, 0.30] }
    ];
    var frames = [];
    (function () {
      for (var i = 0; i < FR.length; i++) {
        var fu = { uAct: { value: 0 }, uSeed: { value: 0.17 + i * 0.31 }, uPlayW: { value: 0 }, uPast: { value: 0 }, uCut: { value: 0 } };
        var mat = material("", { vs: FRAME_VS, fs: FRAME_FS, uniforms: fu });
        var smoke = new THREE.ShaderMaterial({
          uniforms: uni({ uAct: fu.uAct }), vertexShader: FRAME_VS, fragmentShader: SMOKE_FS,
          transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
          blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
          blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
        });
        mat.extensions.derivatives = true; smoke.extensions.derivatives = true;
        mats.push(smoke);
        var mesh = new THREE.Mesh(frameGeo, mat); mesh.frustumCulled = false; root.add(mesh);
        var pane = new THREE.Mesh(frameGeo, smoke); pane.frustumCulled = false; mesh.add(pane);   // same transform, drawn just before the light
        frames.push({ mesh: mesh, pane: pane, mat: mat, x: 0, y: 0, z: 0, w: 1, ry: 0, sp: null, ph: i * 1.7, dx: 0, cz: 0 });
      }
    })();

    /* --------------------------------------------------------------- layout */
    var W = 1000, H = 650, mixL = 1, lineK = 1, lastDpr = 0;                               // mixL: 1 landscape, 0 portrait
    var cam = { x: -1.0, y: 2.5, z: 9.6, tx: 0.1, ty: 0.72, fov: 30 };
    function lerp(a, b, t) { return a + (b - a) * t; }
    function resize(w, h) {
      W = Math.max(2, w); H = Math.max(2, h);
      var asp = W / H, dpr = env.dpr || 1, i;
      mixL = Math.max(0, Math.min(1, (asp - 0.85) / (1.42 - 0.85)));
      lineK = Math.max(0.58, Math.min(1, Math.min(W, H * 1.5) / 700));     // finer lines on a small stage
      U.uRes.value.set(W * dpr, H * dpr); U.uPx.value = dpr * lineK;
      U.uDim.value.set(lerp(2.3, 3.0, mixL), lerp(-3.2, -2.8, mixL), lerp(2.2, 2.0, mixL));
      U.uTop.value = lerp(4.0, 2.36, mixL);
      cam.fov = lerp(36, 30, mixL);
      cam.x = lerp(-0.5, -1.0, mixL); cam.y = lerp(5.4, 3.3, mixL); cam.z = lerp(12.2, 9.6, mixL);
      cam.tx = lerp(0, 0.1, mixL); cam.ty = lerp(1.3, 0.85, mixL);
      cam.z *= Math.max(1, 0.85 / asp);                             // narrower than the portrait reference: step back so the ribbon still fits
      U.uFocus.value.set(Math.sqrt(cam.z * cam.z + cam.y * cam.y), lerp(4.6, 3.2, mixL));
      camera.fov = cam.fov; camera.aspect = asp; camera.updateProjectionMatrix();
      for (i = 0; i < frames.length; i++) {
        var f = frames[i], L = FR[i].l, P = FR[i].p;
        f.x = lerp(P[0], L[0], mixL); f.y = lerp(P[1], L[1], mixL); f.z = lerp(P[2], L[2], mixL); f.w = lerp(P[3], L[3], mixL); f.ry = lerp(P[4], L[4], mixL);
        var fh = f.w / 2.39;
        f.mesh.scale.set(f.w + 2 * PAD * fh, fh + 2 * PAD * fh, 1);
        f.mesh.renderOrder = 5 + (f.z + 4) * 0.5;                  // far panes first
        f.pane.renderOrder = f.mesh.renderOrder - 0.1;
      }
    }

    /* --------------------------------------------------------------- motion */
    // damped springs, integrated here (semi-implicit Euler, sub-stepped so a slow frame cannot make them ring)
    function Spring(k, z) { this.x = 0; this.v = 0; this.k = k; this.c = 2 * Math.sqrt(k) * z; }   // z: damping ratio (1 = critical)
    function step(sp, target, dt) {
      var n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, i;
      for (i = 0; i < n; i++) { sp.v += (sp.k * (target - sp.x) - sp.c * sp.v) * h; sp.x += sp.v * h; }
      return sp.x;
    }
    var spCX = new Spring(34, 0.82), spCY = new Spring(34, 0.82), spEn = new Spring(70, 0.62), spPlay = new Spring(190, 0.9);
    var spPX = new Spring(60, 0.8), spPZ = new Spring(60, 0.8), spPS = new Spring(40, 1);
    var spBZ = new Spring(80, 0.9), beamZT = 0;                                              // the depth the beam comes down at
    var clock = 0, started = false, aimed = false, hitAge = 9, hitPow = 0, fi;
    for (fi = 0; fi < frames.length; fi++) frames[fi].sp = new Spring(120, 0.75);
    var v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), look = new THREE.Vector3();
    var act = { scene: scene, camera: camera, resize: resize, update: update, hud: hud, click: click, glow: 0, dispose: dispose };

    function playTarget(t) { return -0.84 + 1.68 * t; }
    function update(s) {
      var dt = Math.min(0.05, s.dt || 0.016), w = s.w, m = s.mouse, i;
      if (s.dpr && s.dpr !== lastDpr) { lastDpr = s.dpr; U.uPx.value = s.dpr * lineK; U.uRes.value.set(W * s.dpr, H * s.dpr); }
      if (!started) { started = true; spPlay.x = playTarget(s.t); }

      // scroll energy: quick to rise, settles with a small organic overshoot
      var en = Math.max(0, Math.min(1.2, step(spEn, s.sv, dt)));
      clock += dt * (1 + 2.4 * en);
      var play = step(spPlay, playTarget(s.t), dt);
      hitAge += dt; hitPow *= Math.exp(-dt * 1.5);

      U.uT.value = clock; U.uPlay.value = play; U.uEn.value = Math.min(en, 1);
      U.uW.value = w; U.uAmp.value = 0.3 + 0.7 * w;
      U.uHit.value.y = hitAge; U.uHit.value.z = hitPow;

      // presence: scale and a push in depth, never a cut
      var sc = 0.9 + 0.1 * w;
      root.scale.set(sc, sc, sc);

      // camera: pointer tilt on a spring, a slow drift of its own when the pointer is away, a little follow of the playhead
      var ins = m.inside, time = s.time;
      var gx = lerp(Math.sin(time * 0.23) * 0.45, m.x, ins), gy = lerp(Math.sin(time * 0.31 + 1.0) * 0.35, m.y, ins);
      var cx = step(spCX, gx, dt), cy = step(spCY, gy, dt);
      var px = play * U.uDim.value.x;
      camera.fov = cam.fov + en * 2.2; camera.updateProjectionMatrix();
      camera.position.set(cam.x + cx * lerp(0.5, 1.0, mixL) + px * 0.16, cam.y + cy * 0.5 + en * 0.12, cam.z + (1 - w) * 1.6);
      look.set(cam.tx + px * 0.05 + cx * 0.12, cam.ty + cy * 0.06, 0);
      camera.lookAt(look);
      camera.rotateZ(-cx * 0.012 + s.svs * 0.016);
      camera.updateMatrixWorld();

      // pointer on the ribbon plane (y = 0); away: a slow wandering swell
      var tx = Math.sin(time * 0.37) * 1.6, tz = Math.cos(time * 0.29) * 1.0, hit = 0;
      if (ins > 0.02) {
        v0.set(m.x, m.y, 0.5).unproject(camera).sub(camera.position);
        if (v0.y < -1e-4) {
          var k = -camera.position.y / v0.y;
          v1.copy(camera.position).addScaledVector(v0, k);
          var lim = U.uDim.value;
          tx = lerp(tx, Math.max(-lim.x, Math.min(lim.x, v1.x / sc)), ins); tz = lerp(tz, Math.max(lim.y, Math.min(lim.z, v1.z / sc)), ins);
          hit = 1;
        }
      }
      U.uPtr.value.set(step(spPX, tx, dt), step(spPZ, tz, dt), step(spPS, lerp(0.42, hit ? 1 : 0.42, ins), dt));

      // frames: float and lean with the pointer; the one the playhead is over (the nearest along x) is the one being read
      var pw = px * sc, dim = U.uDim.value, best = -1, bestD = 1e9, f, bob;
      for (i = 0; i < frames.length; i++) {
        f = frames[i]; bob = Math.sin(time * 0.5 + f.ph);
        f.mesh.position.set(f.x + cx * 0.05 * (f.z + 1.5), f.y + bob * 0.035 + cy * 0.03 * (f.z + 1.5) + en * 0.05 * Math.sin(f.ph * 3), f.z);
        f.mesh.rotation.set(-0.05 - cy * 0.07 + bob * 0.012, f.ry + cx * 0.10, Math.sin(time * 0.37 + f.ph * 2) * 0.01 + s.svs * 0.012 * (i % 2 ? 1 : -1));
        f.dx = px - f.mesh.position.x;
        f.cz = f.z - f.dx * Math.tan(f.mesh.rotation.y);          // depth at which the laser plane cuts this pane
        if (Math.abs(f.dx) < bestD) { bestD = Math.abs(f.dx); best = i; }
      }
      if (best >= 0 && bestD > frames[best].w * 0.5 * Math.cos(frames[best].mesh.rotation.y) - 0.03) best = -1;   // past its edge: no pane under the laser
      // the beam comes down through the pane it reads, so the beam and its cut on the glass are one line
      if (best >= 0) beamZT = Math.max(dim.y + 0.3, Math.min(dim.z - 0.4, frames[best].cz));
      if (!aimed) { aimed = true; spBZ.x = beamZT; }
      var bz = step(spBZ, beamZT, dt);
      U.uBeamV.value = (bz - dim.y) / (dim.z - dim.y);
      for (i = 0; i < frames.length; i++) {
        f = frames[i];
        var lit = Math.max(0, Math.min(1.15, step(f.sp, i === best ? 1 : 0, dt))), dz = bz - f.cz;
        f.mat.uniforms.uAct.value = lit;
        f.mat.uniforms.uCut.value = Math.min(1, lit) * Math.exp(-dz * dz * 30);      // the hot line only while the beam is really there
        f.mat.uniforms.uPlayW.value = pw;
        f.mat.uniforms.uPast.value = px > f.x ? 1 : 0;
      }

      ghostA.visible = ghostB.visible = en > 0.012;
      act.glow = Math.min(1, en * 0.2 + hitPow * 0.25);
    }

    // click: a pulse leaves the playhead in both directions
    function click(s) {
      hitAge = 0; hitPow = 1; U.uHit.value.x = U.uPlay.value;
    }

    /* ------------------------------------------------------------------ hud */
    var out = ["", "", "", ""], lastF = -1, lastE = -1, lastR = -1;
    function pad(n, l) { var t = String(n); while (t.length < l) t = "0" + t; return t; }
    function hud(s) {
      var total = TL_SEC * FPS, f = Math.max(0, Math.min(total - 1, Math.floor(s.t * total)));
      var e = Math.max(0, Math.min(100, Math.round((0.06 + 0.02 * Math.sin(s.time * 0.9) + 0.92 * Math.min(1, Math.max(0, spEn.x))) * 100)));
      var rec = Math.floor(s.time * 1.25) % 2;
      if (rec !== lastR) { lastR = rec; out[0] = (rec ? "REC \u25CF" : "REC \u25CB") + " SEQ 01 \u00B7 2.39:1"; }
      if (e !== lastE) { lastE = e; out[1] = "ENERGY " + pad(e, 3) + "%"; }
      if (f !== lastF) {
        lastF = f;
        out[2] = "00:00:" + pad(Math.floor(f / FPS), 2) + ":" + pad(f % FPS, 2) + " \u00B7 " + FPS + " FPS";
        out[3] = "F " + pad(f + 1, 3) + " / " + total;
      }
      return out;
    }

    function dispose() {
      var i;
      for (i = 0; i < geos.length; i++) geos[i].dispose();
      for (i = 0; i < mats.length; i++) mats[i].dispose();
      while (root.children.length) root.remove(root.children[0]);
      scene.remove(root);
    }

    resize(W, H);
    return act;
  }

  /* Act 03 · Interactive 3D — a sculpture of liquid obsidian (GLSL ferrofluid).
     A welded icosphere flows in the vertex shader (simplex lobes, and a regular lattice of spikes that the magnetic
     field raises), is lit like a studio object in the fragment shader (soft boxes, ember fresnel on the limb, hot
     spike tips) and sits in front of a corona of light. The pointer is a magnet, a halo of micro-particles orbits
     it, and a click sends a shockwave over the surface. */
  function act3D(THREE, env) {
    var compact = !!env.compact;
    var DETAIL = compact ? 36 : 64;                 // same subdivision as IcosahedronGeometry(1, DETAIL)
    var NP = compact ? 440 : 880;                   // particles in the halo
    var PULSES = 3, PULSE_DUR = 2.1;                // shockwaves alive at once · seconds one takes to cross the form
    var FOV = 30, DIST = 9.3;
    var CELLS = compact ? 210 : 340;                // spikes of the ferrofluid: a regular lattice over the sphere
    var CELL_R = 0.6 * Math.sqrt(14.51 / CELLS);    // foot radius of one spike (0.6 of the spacing between neighbours)

    function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function span(a, b, v) { return clamp01((v - a) / (b - a)); }
    function ease(v) { return v * v * (3 - 2 * v); }
    function glv(v) { return "vec3(" + v[0].toFixed(4) + ", " + v[1].toFixed(4) + ", " + v[2].toFixed(4) + ")"; }

    /* ------------------------------------------------------------ geometry */
    // IcosahedronGeometry gives the 20 faces; each one is subdivided exactly like detail N but with shared
    // vertices (indexed), so the vertex shader runs six times less than on the stock, non-indexed geometry.
    function icosphere(detail) {
      var base = new THREE.IcosahedronGeometry(1, 0), bp = base.attributes.position.array;
      var n = detail + 1, count = 10 * n * n + 2;
      var pos = new Float32Array(count * 3), idx = new (count > 65535 ? Uint32Array : Uint16Array)(20 * n * n * 3);
      var corner = {}, nc = 0, shared = {}, nv = 0, ni = 0;
      var local = new Int32Array((n + 1) * (n + 2) / 2), ids = [0, 0, 0];
      function start(i) { return i * (n + 1) - (i * (i - 1)) / 2; }
      function edgeKey(a, b, k) { return a < b ? a + "_" + b + "_" + k : b + "_" + a + "_" + (n - k); }
      for (var f = 0; f < 20; f++) {
        var o = f * 9, c;
        for (c = 0; c < 3; c++) {
          var ck = bp[o + c * 3] + "," + bp[o + c * 3 + 1] + "," + bp[o + c * 3 + 2];
          if (corner[ck] === undefined) corner[ck] = nc++;
          ids[c] = corner[ck];
        }
        for (var i = 0; i <= n; i++) {
          for (var j = 0; j <= n - i; j++) {
            var key = null;
            if (i === 0 && j === 0) key = "c" + ids[0];
            else if (i === n) key = "c" + ids[1];
            else if (j === n) key = "c" + ids[2];
            else if (j === 0) key = edgeKey(ids[0], ids[1], i);
            else if (i === 0) key = edgeKey(ids[0], ids[2], j);
            else if (i + j === n) key = edgeKey(ids[1], ids[2], j);
            var id = key !== null && shared[key] !== undefined ? shared[key] : -1;
            if (id < 0) {
              var u = i / n, v = j / n, w0 = 1 - u - v;
              var x = bp[o] * w0 + bp[o + 3] * u + bp[o + 6] * v, y = bp[o + 1] * w0 + bp[o + 4] * u + bp[o + 7] * v, z = bp[o + 2] * w0 + bp[o + 5] * u + bp[o + 8] * v;
              var l = 1 / Math.sqrt(x * x + y * y + z * z);
              id = nv++; pos[id * 3] = x * l; pos[id * 3 + 1] = y * l; pos[id * 3 + 2] = z * l;
              if (key !== null) shared[key] = id;
            }
            local[start(i) + j] = id;
          }
        }
        for (i = 0; i < n; i++) {
          for (j = 0; j < n - i; j++) {
            var a = local[start(i) + j], b = local[start(i + 1) + j], d = local[start(i) + j + 1];
            idx[ni++] = a; idx[ni++] = b; idx[ni++] = d;
            if (j < n - 1 - i) { idx[ni++] = b; idx[ni++] = local[start(i + 1) + j + 1]; idx[ni++] = d; }
          }
        }
      }
      base.dispose();
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.setAttribute("aCell", new THREE.BufferAttribute(lattice(pos, count, CELLS), 4));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
      return g;
    }

    // Ferrofluid raises its spikes in a regular, hexagon-like pattern. The lattice is a Fibonacci spiral on the sphere;
    // every vertex stores the lattice point it belongs to (xyz) and that spike's own height (w), found once here.
    function lattice(pos, count, n) {
      var out = new Float32Array(count * 4), L = new Float32Array(n * 4), k, v;
      for (k = 0; k < n; k++) {
        var ly = 1 - (2 * k + 1) / n, lr = Math.sqrt(1 - ly * ly), la = k * 2.399963229728653, h = Math.sin(k * 12.9898) * 43758.5453;
        L[k * 4] = Math.cos(la) * lr; L[k * 4 + 1] = ly; L[k * 4 + 2] = Math.sin(la) * lr; L[k * 4 + 3] = 0.7 + 0.3 * (h - Math.floor(h));
      }
      var reach = Math.ceil(1.6 * Math.sqrt(14.51 / n) * n / 2);       // only the lattice rows near the vertex can hold its nearest point
      for (v = 0; v < count; v++) {
        var x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], mid = Math.round((1 - y) * n / 2 - 0.5);
        var k0 = Math.max(0, mid - reach), k1 = Math.min(n - 1, mid + reach), best = -2, bk = k0;
        for (k = k0; k <= k1; k++) {
          var dp = x * L[k * 4] + y * L[k * 4 + 1] + z * L[k * 4 + 2];
          if (dp > best) { best = dp; bk = k; }
        }
        out[v * 4] = L[bk * 4]; out[v * 4 + 1] = L[bk * 4 + 1]; out[v * 4 + 2] = L[bk * 4 + 2]; out[v * 4 + 3] = L[bk * 4 + 3];
      }
      return out;
    }

    /* ------------------------------------------------------------- shaders */
    // The liquid: the displacement field of the sculpture and its true normal.
    var FIELD = [
      "attribute vec4 aCell;",                                 // the spike this vertex belongs to: xyz its tip (unit vector) · w its own height
      "uniform float uFlow; uniform float uAmp; uniform float uSpike; uniform float uMag;",
      "uniform vec3 uAttr;",                                   // where the magnet pulls (unit vector, object space)
      "uniform vec4 uPulse[" + PULSES + "];",                  // shockwaves: xyz origin (unit, object space) · w age 0..1 (< 0 = off)
      "varying vec3 vN; varying vec3 vS; varying vec3 vV; varying vec3 vP; varying float vH; varying float vMg; varying float vTip;",
      env.noise,
      "float field(vec3 p, out float mg, out float tip){",
      "  vec3 f = vec3(0.0, uFlow * 0.31, uFlow * 0.19);",
      "  float n1 = snoise(p * 0.72 + f);",                                   // slow, heavy lobes
      "  float n2 = snoise(p * 1.7 - f.zxy * 1.4 + n1 * 0.4);",              // a second, smaller swell riding on them
      "  vec3 da = p - uAttr; mg = exp(-dot(da, da) * 2.2) * uMag;",          // the magnet: a gaussian swell ...
      "  vec3 dc = p - aCell.xyz;",
      "  float c = clamp(1.0 - sqrt(dot(dc, dc) + 0.00016) / " + CELL_R.toFixed(4) + ", 0.0, 1.0);",
      "  float cone = c * c;",                                                // one spike of the lattice: smooth foot, sharp tip
      "  float crown = smoothstep(0.1, 0.7, n1 + 0.3 * n2);",                 // spikes gather on the swells, the hollows stay liquid
      "  float pull = (max(uSpike - 0.2, 0.0) * 0.34 * crown + mg * 0.56) * aCell.w;",   // ... that raises the spikes around it
      "  float d = uAmp * (0.225 * n1 + 0.08 * n2) + mg * 0.2 + (cone - 0.12) * pull;",
      "  tip = cone * clamp(pull * 5.0, 0.0, 1.0);",
      "  for (int i = 0; i < " + PULSES + "; i++){",
      "    float age = uPulse[i].w, on = step(0.0, age);",
      "    float ang = acos(clamp(dot(p, uPulse[i].xyz), -1.0, 1.0));",
      "    float x = (ang - age * 3.7) / 0.19;",                              // a ring that travels from the origin to its antipode
      "    float ring = exp(-x * x) * on * pow(1.0 - clamp(age, 0.0, 1.0), 1.2) * smoothstep(0.0, 0.05, age);",
      "    d += ring * (0.05 + 0.24 * cone * aCell.w) - exp(-(x + 1.9) * (x + 1.9) * 0.6) * on * (1.0 - age) * 0.035;",   // it lifts a ring of spikes as it passes
      "    tip = max(tip, cone * ring * 0.8);",
      "  }",
      "  return d;",
      "}",
      "void main(){",
      "  vec3 p = normalize(position);",
      "  vec3 up = abs(p.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);",
      "  vec3 t1 = normalize(cross(up, p)), t2 = cross(p, t1);",
      "  float mg, tp, m2, tp2;",
      "  float d0 = field(p, mg, tp);",
      "  vec3 pa = normalize(p + t1 * 0.014), pb = normalize(p + t2 * 0.014);",   // two neighbours on the sphere: the true normal of the liquid
      "  vec3 P0 = p * (1.0 + d0), PA = pa * (1.0 + field(pa, m2, tp2)), PB = pb * (1.0 + field(pb, m2, tp2));",
      "  vec3 n = normalize(cross(PA - P0, PB - P0));",
      "  vec4 mv = modelViewMatrix * vec4(P0, 1.0);",
      "  vN = normalize(normalMatrix * n); vS = normalize(normalMatrix * p); vV = -mv.xyz; vP = p; vH = d0; vMg = mg; vTip = tp;",
      "  gl_Position = projectionMatrix * mv;",
      "}"
    ].join("\n");

    // studio lights, in view space: direction, and the two axes of each soft box
    function box(name, dir) {
      var L = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
      var T = new THREE.Vector3(0, 1, 0).cross(L).normalize(), B = new THREE.Vector3().crossVectors(L, T);
      return "const vec3 " + name + "L = " + glv(L.toArray()) + "; const vec3 " + name + "T = " + glv(T.toArray()) + "; const vec3 " + name + "B = " + glv(B.toArray()) + ";";
    }
    var BODY_FRAG = [
      "uniform float uW; uniform vec2 uEnv; uniform vec3 uEmber; uniform vec3 uAmber; uniform vec3 uBone;",
      "uniform vec4 uPulse[" + PULSES + "];",
      "varying vec3 vN; varying vec3 vS; varying vec3 vV; varying vec3 vP; varying float vH; varying float vMg; varying float vTip;",
      box("KEY", [-0.55, 0.7, 0.5]), box("STR", [0.86, 0.02, 0.5]), box("TOP", [0.2, 0.9, -0.38]), box("FIL", [-0.18, 0.3, 0.94]), box("LIN", [0.1, 0.5, 0.86]),
      "const vec3 LOW = " + glv(new THREE.Vector3(0.2, -0.86, 0.36).normalize().toArray()) + ";",
      "float softbox(vec3 R, vec3 L, vec3 T, vec3 B, vec2 size, float soft){",
      "  float z = dot(R, L);",
      "  vec2 q = abs(vec2(dot(R, T), dot(R, B))) / max(z, 0.001);",
      "  vec2 m = 1.0 - smoothstep(size - soft, size + soft, q);",
      "  return m.x * m.y * smoothstep(0.0, 0.25, z);",
      "}",
      "void main(){",
      "  vec3 N = normalize(vN), V = normalize(vV);",
      "  float ndv = clamp(dot(N, V), 0.0, 1.0);",
      "  vec3 R = normalize(reflect(-V, N) + vec3(uEnv * 0.3, 0.0));",          // the room slides a little with the pointer
      "  float fres = pow(1.0 - ndv, 5.0);",
      "  float key = softbox(R, KEYL, KEYT, KEYB, vec2(0.46, 0.17), 0.17);",      // large soft box, upper left
      "  float strip = softbox(R, STRL, STRT, STRB, vec2(0.06, 1.25), 0.075);",  // thin strip light on the right
      "  float top = softbox(R, TOPL, TOPT, TOPB, vec2(1.3, 0.2), 0.2);",        // a bar behind: only seen at grazing angles
      "  float hy = (R.y + 0.1) * 5.5, hor = exp(-hy * hy);",                        // horizon of the room
      "  float low = pow(max(dot(R, LOW), 0.0), 2.6);",                          // ember bounce from below
      "  vec3 warm = vec3(1.0, 0.94, 0.85);",
      "  float fill = softbox(R, FILL, FILT, FILB, vec2(0.9, 0.5), 0.45);",      // wide, dim card near the camera: the black keeps a sheen
      "  float sheen = pow(max(dot(N, normalize(KEYL + V)), 0.0), 9.0);",        // broad lobe of the key light: the volume reads
      "  float line = softbox(R, LINL, LINT, LINB, vec2(1.5, 0.05), 0.09);",    // a thin tube: it bends over every swell
      "  vec3 refl = warm * (key * 3.0 + strip * 2.2 + top * 1.1 + line * 0.4 + fill * 0.13 + sheen * 0.2) + uBone * (hor * 0.05 + smoothstep(-0.2, 1.0, R.y) * 0.03) + mix(uEmber, uAmber, low) * low * 0.14;",
      "  float ao = 0.42 + 0.58 * smoothstep(-0.2, 0.16, vH);",                  // valleys sink into the dark
      "  vec3 col = vec3(0.017, 0.015, 0.014) * ao;",                            // obsidian
      "  col += refl * (0.36 + 0.64 * fres) * ao;",
      "  float inv = 1.0 - ndv, fr = smoothstep(0.34, 1.0, inv), hot = pow(inv, 7.0); fr *= fr;",  // incandescent rim: broad ember, then a thin amber -> white-hot edge
      "  float limb = smoothstep(0.04, 0.6, 1.0 - clamp(dot(normalize(vS), V), 0.0, 1.0));",       // the light is behind: it wraps the limb of the whole form, the heart stays black
      "  fr *= 0.05 + 0.95 * limb; hot *= 0.1 + 0.9 * limb;",
      "  col += mix(uEmber, uAmber, fr * 0.55) * fr * 1.7 + mix(uAmber, vec3(1.0, 0.9, 0.74), smoothstep(0.35, 0.95, hot)) * hot * 1.8;",
      "  float tip = smoothstep(0.3, 1.0, vTip);",                              // the tips of the spikes glow like a filament
      "  col += mix(uEmber, uAmber, tip * 0.7) * tip * (0.04 + 0.96 * fr) * 1.3 + mix(uEmber, uAmber, 0.4) * vMg * fr * 0.4;",
      "  float heat = smoothstep(0.6, 1.0, vTip) * 0.5 + vMg * smoothstep(0.3, 0.85, vTip) * 1.1;",   // ... their very point is hot from any side, and the magnet heats the ones it raises
      "  col += mix(uEmber, uAmber, smoothstep(0.75, 1.6, heat)) * heat * 1.15 + vec3(1.0, 0.9, 0.74) * smoothstep(1.25, 1.9, heat) * 0.5;",
      "  float crest = smoothstep(0.06, 0.4, vH);",
      "  vec3 P = normalize(vP); float band = 0.0, core = 0.0, trail = 0.0;",    // the shockwave passing, drawn per pixel
      "  for (int i = 0; i < " + PULSES + "; i++){",
      "    float age = uPulse[i].w;",
      "    float x = acos(clamp(dot(P, uPulse[i].xyz), -1.0, 1.0)) - age * 3.7;",
      "    float e = step(0.0, age) * pow(1.0 - clamp(age, 0.0, 1.0), 1.2) * smoothstep(0.0, 0.05, age);",
      "    band += exp(-x * x * 26.0) * e; core += exp(-x * x * 520.0) * e;",   // a soft ember band around a thin white-hot line ...
      "    trail += step(x, 0.0) * exp(x * 3.2) * e;",                          // ... and the metal cooling behind it
      "  }",
      "  col += uEmber * (band * 0.5 + trail * 0.34) * (0.16 + 1.25 * fr + 0.5 * crest) + mix(uAmber, vec3(1.0, 0.95, 0.85), clamp(core, 0.0, 1.0)) * core * 1.5;",
      "  float mx = max(col.r, max(col.g, col.b));",                             // soft shoulder that keeps the hue: ember stays ember
      "  col *= (1.0 - exp(-mx * 1.35)) / max(mx, 0.0001);",
      "  gl_FragColor = vec4(col * (0.3 + 0.7 * uW), smoothstep(0.0, 0.5, uW));",
      "}"
    ].join("\n");

    // corona: the light behind the sculpture
    var AURA_VERT = "varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
    var AURA_FRAG = [
      "uniform float uW; uniform float uTime; uniform float uHeat; uniform float uK; uniform vec3 uEmber; uniform vec3 uAmber;",
      "varying vec2 vUv;",
      env.noise,
      "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
      "void main(){",
      "  float r = length(vUv), x = r * uK;",                                       // x: distance in radii of the sculpture
      "  vec2 dir = vUv / max(r, 0.001);",
      "  float rays = 0.72 + 0.28 * snoise(vec3(dir * 1.7, uTime * 0.07 + x * 0.35));", // uneven, slowly turning
      "  float rx = (x - 0.98) * 2.9, ring = exp(-rx * rx);",                           // tight halo hugging the silhouette
      "  float haze = exp(-x * x * 0.62);",
      "  float a = (ring * (0.5 + 0.35 * uHeat) * rays + haze * (0.15 + 0.25 * uHeat)) * (1.0 - smoothstep(0.5, 0.96, r));",
      "  vec3 col = mix(vec3(0.62, 0.15, 0.0), uAmber, clamp(ring * 0.75 + uHeat * 0.3, 0.0, 1.0));",
      "  col = mix(col, uEmber, 0.35);",
      "  a = a * uW + (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0 * 1.5;",        // dither
      "  gl_FragColor = vec4(col, max(a, 0.0));",
      "}"
    ].join("\n");

    // halo of micro-particles: orbits, drift, pointer and shockwave all live in the vertex shader
    var PTS_VERT = [
      "attribute vec4 aA; attribute vec4 aB;",                 // aA: phase, radius, speed, inclination · aB: size, tint, seed, node
      "uniform float uTime; uniform float uOrbit; uniform float uBand; uniform float uPx; uniform float uW; uniform float uPush; uniform float uFocus;",
      "uniform vec3 uRayO; uniform vec3 uRayD; uniform vec3 uC; uniform float uShock[" + PULSES + "];",
      "uniform vec3 uEmber; uniform vec3 uAmber; uniform vec3 uBone;",
      "varying vec3 vCol; varying float vA;",
      env.noise,
      "void main(){",
      "  float ang = aA.x + uOrbit * aA.z;",
      "  vec3 q = vec3(cos(ang), 0.0, sin(ang)) * aA.y;",
      "  float ci = cos(aA.w), si = sin(aA.w); q = vec3(q.x, q.y * ci - q.z * si, q.y * si + q.z * ci);",   // each orbit has its own plane
      "  float cn = cos(aB.w), sn = sin(aB.w); q = vec3(q.x * cn + q.z * sn, q.y, -q.x * sn + q.z * cn);",
      "  vec3 sd = vec3(aB.z * 37.0, aB.z * 91.0, uTime * 0.1);",                                          // organic drift
      "  q += 0.16 * vec3(snoise(q * 0.6 + sd), snoise(q * 0.6 + sd.yzx + 11.0), snoise(q * 0.6 + sd.zxy + 23.0));",
      "  q *= uBand;",
      "  vec4 wp = modelMatrix * vec4(q, 1.0);",
      "  vec3 rel = wp.xyz - uC; float r = length(rel);",
      "  float kick = 0.0;",                                                                              // shockwave: a short outward shove, later the farther out
      "  for (int i = 0; i < " + PULSES + "; i++){",
      "    float x = max(uShock[i] - (r - 1.0) * 0.1, 0.0) / 0.21;",
      "    kick += step(0.0, uShock[i]) * x * exp(1.0 - x);",
      "  }",
      "  wp.xyz += rel / max(r, 0.001) * kick * (0.3 + 0.35 * aB.z);",
      "  vec3 v = wp.xyz - uRayO; vec3 perp = v - uRayD * dot(v, uRayD); float d2 = dot(perp, perp);",    // step aside from the pointer ray
      "  wp.xyz += perp / sqrt(d2 + 0.0004) * exp(-d2 * 2.2) * 0.6 * uPush;",
      "  vec4 mv = viewMatrix * wp;",
      "  float depth = -mv.z;",
      "  float blur = 1.0 + abs(depth - uFocus) * 0.3;",                                                 // out of focus: larger and fainter
      "  float size = aB.x * uPx / depth * blur * (1.0 + 0.3 * kick);",
      "  float tw = 0.62 + 0.38 * sin(uTime * (0.5 + aB.z * 1.9) + aB.z * 43.0);",
      "  vA = uW * tw * (1.0 + 0.9 * kick) / (blur * sqrt(blur)) * min(1.0, size * size / 4.0);",
      "  vec3 warm = mix(uAmber, uEmber, fract(aB.y * 7.3));",
      "  vCol = mix(aB.y < 0.56 ? uBone : warm, vec3(1.0, 0.82, 0.6), clamp(kick, 0.0, 1.0) * 0.6);",
      "  gl_PointSize = max(size, 2.0);",
      "  gl_Position = projectionMatrix * mv;",
      "}"
    ].join("\n");
    var PTS_FRAG = [
      "varying vec3 vCol; varying float vA;",
      "void main(){",
      "  vec2 c = gl_PointCoord - 0.5; float d2 = dot(c, c) * 4.0;",
      "  float g = max(exp(-d2 * 3.4) - 0.0334, 0.0) * 1.035;",                 // soft, and exactly zero at the edge of the sprite
      "  gl_FragColor = vec4(vCol * (0.75 + 1.1 * exp(-d2 * 16.0)), g * vA);",
      "}"
    ].join("\n");

    // orbit traces: two hairlines in the plane of the halo, each with a slow comet of light running along it
    var RING_VERT = [
      "attribute float aAng; attribute float aRing;",
      "uniform float uOrbit; uniform float uBand; uniform float uW; uniform float uLine; uniform vec3 uC; uniform float uShock[" + PULSES + "];",
      "varying float vA; varying float vHot;",
      "void main(){",
      "  vec4 wp = modelMatrix * vec4(position * uBand, 1.0);",
      "  vec3 rel = wp.xyz - uC; float r = length(rel), kick = 0.0;",
      "  for (int i = 0; i < " + PULSES + "; i++){",
      "    float x = max(uShock[i] - (r - 1.0) * 0.1, 0.0) / 0.21;",
      "    kick += step(0.0, uShock[i]) * x * exp(1.0 - x);",
      "  }",
      "  wp.xyz += rel / max(r, 0.001) * kick * 0.14;",                             // the shockwave swells the orbits too
      "  float c = fract((aAng - uOrbit * (0.2 - 0.07 * aRing)) / 6.2832 + aRing * 0.43);",
      "  vA = (0.05 + 0.5 * pow(c, 7.0) + 0.35 * kick) * uW * uLine; vHot = pow(c, 16.0) + kick * 0.5;",
      "  gl_Position = projectionMatrix * viewMatrix * wp;",
      "}"
    ].join("\n");
    var RING_FRAG = [
      "uniform vec3 uAmber; uniform vec3 uBone; varying float vA; varying float vHot;",
      "void main(){ gl_FragColor = vec4(mix(uAmber, uBone, clamp(vHot, 0.0, 1.0)), vA); }"
    ].join("\n");

    /* --------------------------------------------------------------- scene */
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(FOV, 1.5, 0.1, 60);
    camera.position.set(0, 0, DIST);
    var root = new THREE.Group(); scene.add(root);

    var cEmber = new THREE.Vector3(env.ember[0], env.ember[1], env.ember[2]);
    var cAmber = new THREE.Vector3(env.amber[0], env.amber[1], env.amber[2]);
    var cBone = new THREE.Vector3(env.bone[0], env.bone[1], env.bone[2]);
    var pulseU = [], shockU = [], pAge = [], pi;
    for (pi = 0; pi < PULSES; pi++) { pulseU.push(new THREE.Vector4(0, 1, 0, -1)); shockU.push(-1); pAge.push(-1); }

    var U = {
      uFlow: { value: 0 }, uAmp: { value: 0 }, uSpike: { value: 0 }, uMag: { value: 0 }, uAttr: { value: new THREE.Vector3(0, 0, 1) },
      uPulse: { value: pulseU }, uW: { value: 0 }, uEnv: { value: new THREE.Vector2() },
      uEmber: { value: cEmber }, uAmber: { value: cAmber }, uBone: { value: cBone }
    };
    var bodyGeo = icosphere(DETAIL);
    var bodyMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: FIELD, fragmentShader: BODY_FRAG, transparent: true });
    var body = new THREE.Mesh(bodyGeo, bodyMat); body.frustumCulled = false; body.renderOrder = 2; root.add(body);

    var AURA_K = 3.1;                                   // the corona quad spans this many radii of the sculpture
    var auraU = { uW: U.uW, uTime: { value: 0 }, uHeat: { value: 0 }, uK: { value: AURA_K }, uEmber: U.uEmber, uAmber: U.uAmber };
    var auraGeo = new THREE.PlaneGeometry(2, 2);
    var auraMat = new THREE.ShaderMaterial({ uniforms: auraU, vertexShader: AURA_VERT, fragmentShader: AURA_FRAG, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
    var aura = new THREE.Mesh(auraGeo, auraMat); aura.frustumCulled = false; aura.renderOrder = 0; root.add(aura);

    // particles: a tilted band (most of them) inside a sparse shell, with a deterministic scatter
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    var aA = new Float32Array(NP * 4), aB = new Float32Array(NP * 4), pp = new Float32Array(NP * 3);
    for (pi = 0; pi < NP; pi++) {
      var band = rnd() < 0.8, rad, inc, node, spd;
      if (band) {
        rad = 1.52 + 0.78 * Math.pow(rnd(), 1.6);
        inc = (rnd() + rnd() + rnd() - 1.5) * 0.2; node = rnd() * 6.2832;
        spd = 0.34 * Math.pow(1.6 / rad, 1.5) * (0.8 + 0.4 * rnd());
      } else {
        rad = 1.42 + 0.72 * rnd(); inc = (rnd() - 0.5) * 3.1416; node = rnd() * 6.2832;
        spd = 0.2 * (0.6 + 0.8 * rnd()) * (rnd() < 0.5 ? -1 : 1);
      }
      var big = rnd();
      aA[pi * 4] = rnd() * 6.2832; aA[pi * 4 + 1] = rad; aA[pi * 4 + 2] = spd; aA[pi * 4 + 3] = inc;
      aB[pi * 4] = big > 0.965 ? 0.1 + 0.07 * rnd() : 0.026 + 0.04 * rnd() * rnd(); aB[pi * 4 + 1] = rnd(); aB[pi * 4 + 2] = rnd(); aB[pi * 4 + 3] = node;
    }
    var ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute("position", new THREE.BufferAttribute(pp, 3));
    ptsGeo.setAttribute("aA", new THREE.BufferAttribute(aA, 4));
    ptsGeo.setAttribute("aB", new THREE.BufferAttribute(aB, 4));
    ptsGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
    var ptsU = { uTime: { value: 0 }, uOrbit: { value: 0 }, uBand: { value: 1 }, uPx: { value: 1000 }, uW: U.uW, uPush: { value: 0 }, uFocus: { value: DIST },
      uRayO: { value: new THREE.Vector3(0, 0, DIST) }, uRayD: { value: new THREE.Vector3(0, 0, -1) }, uC: { value: new THREE.Vector3() }, uShock: { value: shockU },
      uEmber: U.uEmber, uAmber: U.uAmber, uBone: U.uBone };
    var ptsMat = new THREE.ShaderMaterial({ uniforms: ptsU, vertexShader: PTS_VERT, fragmentShader: PTS_FRAG, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false });
    var pts = new THREE.Points(ptsGeo, ptsMat); pts.frustumCulled = false; pts.renderOrder = 3; pts.rotation.order = "ZXY"; root.add(pts);

    var RSEG = compact ? 120 : 200, RR = [1.5, 2.36];
    var rPos = new Float32Array(RSEG * 2 * 2 * 3), rAng = new Float32Array(RSEG * 2 * 2), rRing = new Float32Array(RSEG * 2 * 2), rk = 0;
    for (var ri = 0; ri < 2; ri++) {
      for (pi = 0; pi < RSEG; pi++) {
        for (var re = 0; re < 2; re++) {
          var ra = ((pi + re) / RSEG) * 6.2832;
          rPos[rk * 3] = Math.cos(ra) * RR[ri]; rPos[rk * 3 + 1] = 0; rPos[rk * 3 + 2] = Math.sin(ra) * RR[ri];
          rAng[rk] = ra; rRing[rk] = ri; rk++;
        }
      }
    }
    var ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
    ringGeo.setAttribute("aAng", new THREE.BufferAttribute(rAng, 1));
    ringGeo.setAttribute("aRing", new THREE.BufferAttribute(rRing, 1));
    ringGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
    var ringMat = new THREE.ShaderMaterial({ uniforms: { uOrbit: ptsU.uOrbit, uBand: ptsU.uBand, uW: U.uW, uLine: { value: 1 }, uC: ptsU.uC, uShock: ptsU.uShock, uAmber: U.uAmber, uBone: U.uBone },
      vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    var rings = new THREE.LineSegments(ringGeo, ringMat); rings.frustumCulled = false; rings.renderOrder = 3; pts.add(rings);

    /* --------------------------------------------------------------- state */
    var dist = DIST, roll = 0.3, incl = 0.46, bandFit = 1, ready = false;
    var flow = 0, orbit = 0, fieldV = 0, baseScale = 0.5;
    var str = 0, strV = 0;                       // squash and stretch (spring)
    var tiltX = 0, tiltXV = 0, tiltY = 0, tiltYV = 0;   // the form leans to the pointer (spring)
    var camX = 0, camXV = 0, camY = 0, camYV = 0;       // camera parallax (spring)
    var mag = 0, magV = 0, heat = 0, pulseNext = 0, pulseLive = -1;
    var attr = new THREE.Vector3(0, 0, 1), attrV = new THREE.Vector3(), aim = new THREE.Vector3(), tmp = new THREE.Vector3();
    var centre = new THREE.Vector3(), qInv = new THREE.Quaternion(), ndc = new THREE.Vector2(), ray = new THREE.Raycaster();
    var hud = ["MESH · ICOSPHERE " + DETAIL, "PARTICLES " + NP, "FIELD 0.00", "PULSE READY"], hudField = -1, hudPulse = -2;

    // where the pointer ray meets the sculpture (or the point of it nearest to the ray): unit vector from the centre in
    // "aim"; returns how strongly the magnet reaches it (1 on the surface, fading with distance)
    function aimAt(mx, my) {
      ray.setFromCamera(ndc.set(mx, my), camera);
      var o = ray.ray.origin, d = ray.ray.direction, R = baseScale * 1.06;
      var tca = tmp.copy(centre).sub(o).dot(d);
      aim.copy(d).multiplyScalar(tca).add(o).sub(centre);           // closest approach of the ray, seen from the centre
      var m = aim.length();
      if (m < R) { aim.copy(d).multiplyScalar(tca - Math.sqrt(R * R - m * m)).add(o).sub(centre).normalize(); return 1; }
      aim.multiplyScalar(1 / m);
      var k = (m - R) / (R * 1.4);
      return Math.exp(-k * k);
    }

    function resize(W, H) {
      var a = W / Math.max(1, H);
      camera.aspect = a; camera.updateProjectionMatrix();
      dist = DIST / Math.min(1, a * 1.04);                           // portrait: step back until the form fits the width
      var p = clamp01((1.25 - a) / 0.4);                             // 0 landscape .. 1 portrait
      roll = 0.3 + 0.78 * p;                                         // the band stands up where the stage is tall
      incl = 0.46 - 0.1 * p;
      bandFit = 1 - 0.1 * p;
      ptsU.uPx.value = H * (env.dpr || 1) / (2 * Math.tan(FOV * Math.PI / 360));
      ringMat.uniforms.uLine.value = 1 + 0.7 * ((env.dpr || 1) - 1);     // a 1 px line is thinner on a dense screen: keep its weight
    }

    function update(s) {
      var dt = s.dt, time = s.time, t = s.t, m = s.mouse, ins = m.inside, sv = s.sv;
      var we = ease(clamp01(s.w)), grow = ease(span(0.0, 0.46, t)), i;

      // energy of the liquid: condenses with the scroll, agitated by its speed
      fieldV += ((0.16 + 0.84 * ease(span(0.06, 0.82, t))) * (1 + 0.35 * sv) - fieldV) * (1 - Math.exp(-dt * 3.5));
      flow += dt * (0.18 + 0.12 * grow + 1.0 * sv);
      orbit += dt * (1 + 2.8 * sv);

      // springs: stretch along the scroll, lean to the pointer, camera parallax
      strV += ((s.svs * 0.12 - str) * 95 - strV * 8.5) * dt; str += strV * dt;
      tiltXV += ((-m.y * 0.3 * ins - tiltX) * 38 - tiltXV * 7.4) * dt; tiltX += tiltXV * dt;
      tiltYV += ((m.x * 0.42 * ins - tiltY) * 38 - tiltYV * 7.4) * dt; tiltY += tiltYV * dt;
      camXV += ((m.x * 0.7 * ins - camX) * 22 - camXV * 9.4) * dt; camX += camXV * dt;
      camYV += ((m.y * 0.45 * ins - camY) * 22 - camYV * 9.4) * dt; camY += camYV * dt;

      // camera: a slow arc with the scroll plus the parallax; always looking at the sculpture
      var ca = (t - 0.5) * 0.4 + Math.sin(time * 0.13) * 0.04;
      camera.position.set(Math.sin(ca) * dist + camX, 0.22 + camY + (0.5 - t) * 0.5, Math.cos(ca) * dist);
      camera.lookAt(0, 0, 0); camera.updateMatrixWorld();

      // the sculpture: breathes in with its presence, grows with the scroll
      baseScale = (0.5 + 0.5 * grow) * (0.9 + 0.1 * we);
      root.position.z = -(1 - we) * 1.8;
      body.position.y = Math.sin(time * 0.55) * 0.035;
      body.scale.set(baseScale * (1 - str * 0.5), baseScale * (1 + str), baseScale * (1 - str * 0.5));
      body.rotation.set(0.2 + tiltX + Math.sin(time * 0.21) * 0.05, time * 0.085 + t * 2.3 + tiltY, Math.sin(time * 0.17) * 0.06);
      centre.set(0, body.position.y, root.position.z);

      // the magnet: the pointer on the surface, or a point that wanders on its own when there is no pointer
      var reach = aimAt(m.x, m.y);
      ptsU.uRayO.value.copy(ray.ray.origin); ptsU.uRayD.value.copy(ray.ray.direction); ptsU.uPush.value = ins;
      tmp.set(Math.sin(time * 0.29) * 0.8, Math.sin(time * 0.21 + 1.3) * 0.55, 0.62).normalize();
      aim.multiplyScalar(ins).addScaledVector(tmp, 1 - ins);
      if (aim.lengthSq() < 1e-6) aim.copy(tmp);
      aim.normalize();
      attrV.x += ((aim.x - attr.x) * 64 - attrV.x * 9.6) * dt; attrV.y += ((aim.y - attr.y) * 64 - attrV.y * 9.6) * dt; attrV.z += ((aim.z - attr.z) * 64 - attrV.z * 9.6) * dt;
      attr.addScaledVector(attrV, dt);
      qInv.copy(body.quaternion).invert();
      U.uAttr.value.copy(attr).normalize().applyQuaternion(qInv);
      var magT = (0.5 + (reach - 0.5) * ins) * (0.14 + 0.86 * grow) * (1 + 0.3 * sv);
      magV += ((magT - mag) * 50 - magV * 8.5) * dt; mag += magV * dt;

      // shockwaves
      var glow = 0;
      pulseLive = -1;
      for (i = 0; i < PULSES; i++) {
        if (pAge[i] >= 0) { pAge[i] += dt / PULSE_DUR; if (pAge[i] >= 1) pAge[i] = -1; }
        pulseU[i].w = pAge[i]; shockU[i] = pAge[i] < 0 ? -1 : pAge[i] * PULSE_DUR;
        if (pAge[i] >= 0) { glow = Math.max(glow, (1 - pAge[i]) * (1 - pAge[i])); if (pulseLive < 0 || pAge[i] < pulseLive) pulseLive = pAge[i]; }
      }
      heat += (glow - heat) * (1 - Math.exp(-dt * 10));
      act.glow = heat * 0.75;

      U.uFlow.value = flow;
      U.uAmp.value = (0.2 + 0.8 * grow) * (1 + 0.3 * sv);
      U.uSpike.value = fieldV;
      U.uMag.value = Math.max(0, mag);
      U.uW.value = we;
      U.uEnv.value.set(-camX * 0.5 - tiltY * 0.4, -camY * 0.5 + tiltX * 0.4);

      // corona: behind the sculpture, facing the camera
      aura.quaternion.copy(camera.quaternion);
      aura.position.copy(camera.position).normalize().multiplyScalar(-0.7); aura.position.y += body.position.y;
      aura.scale.setScalar(baseScale * AURA_K * 1.04);
      auraU.uTime.value = time; auraU.uHeat.value = heat + 0.35 * sv;

      // halo
      pts.rotation.set(incl + tiltX * 0.5 + Math.sin(time * 0.11) * 0.05, 0, roll + tiltY * 0.25 + Math.sin(time * 0.09) * 0.04);
      ptsU.uTime.value = time; ptsU.uOrbit.value = orbit;
      ptsU.uBand.value = (0.66 + 0.34 * grow) * (0.9 + 0.1 * we) * (1 + 0.07 * sv) * bandFit;
      ptsU.uFocus.value = dist; ptsU.uC.value.copy(centre);
      ready = true;
    }

    // click: a shockwave from the clicked point of the surface (or from the nearest one)
    function click(s) {
      if (!ready) return;
      aimAt(s.mouse.tx, s.mouse.ty);
      qInv.copy(body.quaternion).invert();
      aim.applyQuaternion(qInv);
      var i = pulseNext; pulseNext = (pulseNext + 1) % PULSES;
      pulseU[i].set(aim.x, aim.y, aim.z, 0); pAge[i] = 0;
      strV -= 1.1; magV += 2.5;                                       // the form flinches
    }

    function hudFn(s) {
      var f = Math.round(Math.min(fieldV, 1.5) * 100), p = pulseLive < 0 ? -1 : Math.round(pulseLive * 100);
      if (f !== hudField) { hudField = f; hud[2] = "FIELD " + (f / 100).toFixed(2); }
      if (p !== hudPulse) { hudPulse = p; hud[3] = p < 0 ? "PULSE READY" : "PULSE " + (p / 100).toFixed(2); }
      return hud;
    }

    var act = {
      scene: scene, camera: camera, glow: 0,
      resize: resize, update: update, hud: hudFn, click: click,
      dispose: function () {
        bodyGeo.dispose(); auraGeo.dispose(); ptsGeo.dispose(); ringGeo.dispose();
        bodyMat.dispose(); auraMat.dispose(); ptsMat.dispose(); ringMat.dispose();
      }
    };
    return act;
  }

  /* ------------------------------------------------- Three acts (v8.0) --- */
  // «What I do» as a sticky, scroll-driven section: Web Design · Motion & Video · Interactive 3D.
  // The whole right-hand stage is ONE WebGL canvas (Three.js r160, no post-processing passes): a soft ember
  // light that follows the cursor sits behind everything, and each act is its own small scene drawn on top
  // of it. Acts cross-fade by weight (scale / opacity / energy), never by a cut. Everything stops when the
  // section leaves the viewport, and nothing is created until it is about to be seen.
  //
  // An act is built by a function (THREE, env) -> {
  //   scene, camera            what the host renders (after the ambient light, with the depth cleared)
  //   resize(W, H)             stage size in CSS px changed (also called once right after building)
  //   update(s)                every frame while the act is on screen
  //   hud(s)                   -> [topLeft, topRight, bottomLeft, bottomRight] small technical read-outs
  //   click(s)                 optional: the stage was clicked / tapped while this act leads
  //   glow                     optional number 0..1 the act may set: extra ambient light this frame
  //   dispose()                free geometries, materials and textures
  // }
  // s (one object, reused): t 0..1 progress through this act · w 0..1 presence of this act (fade / energy)
  //   · p 0..1 progress through the whole section · time, dt (s) · sv 0..1 scroll speed (smoothed), svs signed
  //   · mouse {x, y (-1..1 inside the stage, y up, eased), tx, ty (raw), inside 0..1} · W, H, aspect, compact, dpr
  function initActs() {
    var root = $("[data-acts]"); if (!root) return;
    var stage = $("[data-acts-stage]", root), canvas = $("[data-acts-gl]", root);
    var titles = $$("[data-act-title]", root), notes = $$("[data-act-note]", root), segs = $$("[data-acts-seg]", root), roll = $("[data-acts-num]", root);
    var huds = $$("[data-acts-hud]", root);
    var THREE = window.THREE;
    var N = 3, EDGE = 0.06;                                    // EDGE: how much of the scroll two acts share while they cross-fade
    var GLOW = [0.5, 0.72, 1.0];                               // ambient light per act
    var BUILD = [actWeb, actMotion, act3D];

    function span(a, b, v) { return clamp((v - a) / (b - a), 0, 1); }
    function ease(t) { return t * t * (3 - 2 * t); }

    /* --------------------------------------------------- left column */
    // Titles, notes and the counter change by state (not scrubbed): each change is one smooth CSS move behind a
    // mask, so a fast scroll can never leave a title half cut.
    var cur = -1, shown = false;
    function setAct(i, on) {
      if (i === cur && on === shown) return;
      cur = i; shown = on;
      for (var k = 0; k < N; k++) {
        var st = !on ? (k < i ? "past" : "next") : k === i ? "on" : k < i ? "past" : "next";
        if (titles[k]) { titles[k].classList.toggle("is-on", st === "on"); titles[k].classList.toggle("is-past", st === "past"); }
        if (notes[k]) { notes[k].classList.toggle("is-on", st === "on"); notes[k].classList.toggle("is-past", st === "past"); }
        if (segs[k]) segs[k].classList.toggle("is-on", on && k === i);
      }
      if (roll) roll.style.transform = "translateY(" + (-i * 1.3).toFixed(2) + "em)";
    }

    /* ----------------------------------------------------- WebGL stage */
    var renderer = null, bg = null, acts = [null, null, null], tried = [false, false, false], dead = false;
    var W = 0, H = 0, compact = false, dpr = 1;
    var s = { t: 0, w: 0, p: 0, time: 0, dt: 0.016, sv: 0, svs: 0, mouse: { x: 0, y: 0, tx: 0, ty: 0, inside: 0 }, W: 1, H: 1, aspect: 1, compact: false, dpr: 1 };
    var env = {
      compact: false, dpr: 1,
      ember: [1.0, 0.333, 0.0], amber: [1.0, 0.58, 0.302], bone: [0.945, 0.933, 0.914],      // #FF5500 · #FF944D · #F1EEE9
      // 3D simplex noise (Ashima / Ian McEwan), shared by the acts: float snoise(vec3)
      noise: [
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
        "  vec4 j = p - 49.0 * floor(p * ns.z * ns.z); vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);",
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
      ].join("\n")
    };

    function fail() { dead = true; root.classList.add("is-nogl"); }
    function makeStage() {
      if (renderer || dead) return;
      if (!THREE || !canvas) { fail(); return; }
      try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); }
      catch (e) { renderer = null; fail(); return; }
      if (!renderer.getContext()) { renderer = null; fail(); return; }
      renderer.autoClear = false;
      renderer.setClearColor(0x000000, 0);
      // ambient light: a dark ember / amber glow that drifts after the cursor and breathes with the act in view
      var u = { uC: { value: new THREE.Vector2(0.5, 0.5) }, uI: { value: 0 }, uAspect: { value: 1 }, uTime: { value: 0 } };
      var mat = new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: [
          "uniform vec2 uC; uniform float uI; uniform float uAspect; uniform float uTime; varying vec2 vUv;",
          "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
          "void main(){",
          "  vec2 p = (vUv - uC) * vec2(uAspect, 1.0);",
          "  float d = dot(p, p);",
          "  float breath = 0.92 + 0.08 * sin(uTime * 0.7);",
          "  float core = exp(-d * 9.0) * 0.46 * breath, haze = exp(-d * 3.4) * 0.26;",
          "  vec3 col = mix(vec3(0.36, 0.10, 0.015), vec3(0.78, 0.36, 0.09), exp(-d * 10.0));",   // dark ember at the rim, amber at the heart
          "  float edge = 1.0 - smoothstep(0.5, 0.98, length((vUv - 0.5) * 2.0));",             // round, and gone before the canvas ends: no box to see
          "  float a = (core + haze) * uI * edge;",
          "  a += (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0 * 1.5;",                         // dither: no banding in the dark
          "  gl_FragColor = vec4(col, max(a, 0.0));",
          "}"
        ].join("\n")
      });
      var geo = new THREE.PlaneGeometry(2, 2), mesh = new THREE.Mesh(geo, mat), scene = new THREE.Scene();
      mesh.frustumCulled = false; scene.add(mesh);
      bg = { scene: scene, camera: new THREE.Camera(), u: u, geo: geo, mat: mat, x: 0, y: 0, i: 0 };
      canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); dead = true; });
      measure();
    }
    function build(i) {
      if (tried[i] || !renderer || dead) return;
      tried[i] = true;
      if (typeof BUILD[i] !== "function") return;
      try {
        var a = BUILD[i](THREE, env);
        if (a && a.scene && a.camera) { acts[i] = a; if (a.resize) a.resize(W, H); if (renderer.compile) renderer.compile(a.scene, a.camera); }
      } catch (e) { acts[i] = null; if (window.console) console.warn("[acts] act " + (i + 1) + " failed to build", e); }
    }
    function measure() {
      if (!canvas) return;
      var r = canvas.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      W = r.width; H = r.height; compact = W < 560;
      dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.75 : 2);      // never above 2
      s.W = W; s.H = H; s.aspect = W / H; s.compact = env.compact = compact; s.dpr = env.dpr = dpr;
      if (!renderer) return;
      renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
      bg.u.uAspect.value = W / H;
      for (var i = 0; i < N; i++) if (acts[i] && acts[i].resize) acts[i].resize(W, H);
    }
    function dispose() {
      cancelAnimationFrame(raf); raf = 0; visible = false;
      for (var i = 0; i < N; i++) if (acts[i]) { try { acts[i].dispose(); } catch (e) {} acts[i] = null; }
      if (bg) { bg.geo.dispose(); bg.mat.dispose(); bg = null; }
      if (renderer) { renderer.dispose(); renderer = null; }
    }

    /* ----------------------------------------------- pointer and scroll */
    var ptr = null, ptrT = -10, lastY = window.scrollY, time = 0;
    window.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") { ptr = { x: e.clientX, y: e.clientY }; ptrT = time; } }, { passive: true });
    document.documentElement.addEventListener("pointerleave", function () { ptr = null; });
    function lead() { var b = 0; for (var i = 1; i < N; i++) if (wgt[i] > wgt[b]) b = i; return b; }
    if (stage) stage.addEventListener("click", function (e) {
      if (!renderer || dead) return;
      var r = canvas.getBoundingClientRect(), a = acts[lead()];
      s.mouse.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); s.mouse.ty = clamp(-(((e.clientY - r.top) / r.height) * 2 - 1), -1, 1);
      if (e.pointerType && e.pointerType !== "mouse") { s.mouse.x = s.mouse.tx; s.mouse.y = s.mouse.ty; }
      if (a && a.click) { s.t = prog[lead()]; s.w = wgt[lead()]; try { a.click(s); } catch (err) {} }
    });

    /* ------------------------------------------------------------ loop */
    var raf = 0, last = 0, visible = false, ps = -1, pres = 0, wgt = [0, 0, 0], prog = [0, 0, 0], hudTxt = ["", "", "", ""], hudAct = -1;
    var dbg = window.__acts = { s: s, wgt: wgt, sv: null, get acts() { return acts; } };       // sv: set a number to force the scroll speed (tests)
    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
      var vhh = window.innerHeight, r = root.getBoundingClientRect();
      var p = clamp(-r.top / Math.max(1, r.height - vhh), 0, 1), pre = clamp(1 - r.top / (vhh * 0.8), 0, 1);
      var k = 1 - Math.exp(-dt * 9);
      if (ps < 0) { ps = p; pres = pre; } else { ps += (p - ps) * k; pres += (pre - pres) * k; }

      // which act the left column names (with a little hysteresis so it never flickers on a boundary)
      var want = Math.min(N - 1, Math.floor(ps * N + 1e-4));
      if (cur >= 0 && want !== cur && Math.abs(ps * N - Math.round(ps * N)) < 0.03) want = cur;
      setAct(want, pres > 0.28);
      var i;
      for (i = 0; i < N; i++) {
        var en = i === 0 ? span(0.12, 0.85, pres) : span(i / N - EDGE / 2, i / N + EDGE / 2, ps);
        var ex = i === N - 1 ? 0 : span((i + 1) / N - EDGE / 2, (i + 1) / N + EDGE / 2, ps);
        wgt[i] = ease(en) * (1 - ease(ex));
        prog[i] = clamp(ps * N - i, 0, 1);
        if (segs[i]) segs[i].style.setProperty("--f", prog[i].toFixed(4));
      }

      // scroll speed: quick to rise, slow to settle
      var y = window.scrollY, vy = (y - lastY) / Math.max(dt, 1e-3); lastY = y;
      var tv = dbg.sv !== null ? dbg.sv : clamp(Math.abs(vy) / 2600, 0, 1);
      s.sv += (tv - s.sv) * (1 - Math.exp(-dt * (tv > s.sv ? 9 : 2.2)));
      s.svs += ((dbg.sv !== null ? dbg.sv : clamp(vy / 2600, -1, 1)) - s.svs) * (1 - Math.exp(-dt * 5));

      if (dead) return;
      if (!renderer) { makeStage(); if (!renderer) return; }
      if (!W || !H) { measure(); if (!W || !H) return; }
      for (i = 0; i < N; i++) if (!tried[i] && (i === 0 || ps > i / N - 0.14)) build(i);

      // the pointer, in stage space (-1..1, y up), eased; "inside" fades when it leaves or goes quiet on touch screens
      var m = s.mouse, cr = canvas.getBoundingClientRect(), on = 0;
      if (ptr) {
        m.tx = clamp(((ptr.x - cr.left) / cr.width) * 2 - 1, -1.15, 1.15); m.ty = clamp(-(((ptr.y - cr.top) / cr.height) * 2 - 1), -1.15, 1.15);
        on = Math.abs(m.tx) <= 1.05 && Math.abs(m.ty) <= 1.05 ? 1 : 0;
      }
      var km = 1 - Math.exp(-dt * 6);
      m.x += (m.tx - m.x) * km; m.y += (m.ty - m.y) * km; m.inside += (on - m.inside) * (1 - Math.exp(-dt * 4));
      s.p = ps; s.time = time; s.dt = dt;

      renderer.clear();
      var gi = 0, extra = 0;
      for (i = 0; i < N; i++) {
        gi += wgt[i] * GLOW[i];
        var a = acts[i];
        if (!a || wgt[i] < 0.003) continue;
        s.t = prog[i]; s.w = wgt[i];
        try { a.update(s); } catch (e) { acts[i] = null; if (window.console) console.warn("[acts] act " + (i + 1) + " stopped", e); continue; }
        if (a.glow) extra += a.glow * wgt[i];
      }
      // ambient light first, then the acts on top of it
      bg.x += ((0.5 + m.x * 0.16 * (0.35 + 0.65 * m.inside)) - bg.x) * (1 - Math.exp(-dt * 2.4));
      bg.y += ((0.5 + m.y * 0.14 * (0.35 + 0.65 * m.inside)) - bg.y) * (1 - Math.exp(-dt * 2.4));
      bg.i += ((gi * (1 + 0.3 * s.sv) + extra) - bg.i) * (1 - Math.exp(-dt * 5));
      bg.u.uC.value.set(bg.x, bg.y); bg.u.uI.value = bg.i; bg.u.uTime.value = time;
      renderer.render(bg.scene, bg.camera);
      for (i = 0; i < N; i++) {
        if (!acts[i] || wgt[i] < 0.003) continue;
        renderer.clearDepth();
        try { renderer.render(acts[i].scene, acts[i].camera); } catch (e2) { acts[i] = null; }
      }

      // corner read-outs: the leading act writes them; they dip out while two acts trade places
      var li = lead(), la = acts[li];
      if (huds.length && la && la.hud) {
        s.t = prog[li]; s.w = wgt[li];
        var h = la.hud(s) || [];
        for (i = 0; i < huds.length; i++) { var tx = h[i] || ""; if (tx !== hudTxt[i]) { hudTxt[i] = tx; huds[i].textContent = tx; } }
      }
      if (stage) stage.style.setProperty("--hud", (la ? ease(span(0.55, 0.95, wgt[li])) : 0).toFixed(3));
    }
    function kick() { if (!raf && visible) { last = performance.now(); lastY = window.scrollY; raf = requestAnimationFrame(frame); } }

    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(measure, 120); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: "-2px 0px" }).observe(root);   // off screen: the loop stops completely
    } else { visible = true; kick(); }
    document.addEventListener("visibilitychange", function () { if (!document.hidden && visible) kick(); });
    window.addEventListener("pagehide", function (e) { if (!e.persisted) dispose(); });
  }

  /* ---------------------------------------------- Statement word light --- */
  function initStatement() {
    var el = $("[data-words]");
    if (!el || el.getAttribute("data-split")) return;
    el.setAttribute("data-split", "1");
    var byChar = el.getAttribute("data-words") === "chars";   // short titles light up letter by letter
    function wrap(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            (byChar ? part.split("") : [part]).forEach(function (bit) {
              var s = document.createElement("span"); s.className = "w"; s.textContent = bit;
              if (byChar) s.setAttribute("aria-hidden", "true");
              frag.appendChild(s);
            });
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) wrap(n);
      });
    }
    wrap(el);
    var words = $$(".w", el);
    var section = el.closest("section") || el;
    tickers.push(function () {
      var r = section.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var p = clamp((vh * 0.8 - r.top) / (r.height * 0.75), 0, 1);
      var lit = Math.round(p * words.length);
      for (var i = 0; i < words.length; i++) words[i].classList.toggle("is-lit", i < lit);
    });
  }


  /* -------------------------- «AP Universe.» drawn in characters ----- */
  function initStatementAscii() {
    var el = $(".statement__text--big");
    if (!el || window.innerWidth < 760) return;  // phones keep the plain title: too small to read in characters
    var cv = document.createElement("canvas");
    cv.className = "statement__ascii"; cv.setAttribute("aria-hidden", "true");
    el.appendChild(cv); el.classList.add("is-ascii");
    var ctx = cv.getContext("2d"), W = 0, H = 0, cells = [], step = 8, rowH = 10.5, ready = false;
    var section = el.closest("section") || el;
    var RAMP = " .:-=+*#%@", GLY = "!<>/\\_|[]{}=+*#%@01$&?";
    var GM = "1";   // his pick: RGB bursts (2 corrupted signal, 3 break apart kept)
    function hash(a, b) { var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); }
    function build() {
      var r = el.getBoundingClientRect(); W = Math.round(r.width); H = Math.round(r.height);
      if (!W || !H) return;
      var DPR = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + "px"; cv.style.height = H + "px";
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      var cs = getComputedStyle(el);
      step = clamp(parseFloat(cs.fontSize) / 16, 3.2, 8); rowH = step * 1.32;
      var off = document.createElement("canvas"); off.width = W; off.height = H;
      var o = off.getContext("2d");
      o.font = "700 " + cs.fontSize + ' "Space Grotesk", sans-serif';
      o.textAlign = "center"; o.textBaseline = "middle"; o.fillStyle = "#fff";
      var fs = parseFloat(cs.fontSize);
      var fit = Math.min(1, (W * 0.98) / o.measureText("AP Universe.").width);
      if (fit < 1) { fs *= fit; o.font = "700 " + fs + 'px "Space Grotesk", sans-serif'; }
      o.fillText("AP Universe.", W / 2, H / 2 + fs * 0.04);
      var d = o.getImageData(0, 0, W, H).data;
      cells = [];
      for (var y = 0; y < H; y += rowH) for (var x = 0; x < W; x += step)
        if (d[((y | 0) * W + (x | 0)) * 4 + 3] > 80) cells.push({ x: x, y: y });
      ready = true;
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(build, 150); });
    tickers.push(function (now) {
      if (!ready) return;
      var r = section.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var p = clamp((vh * 0.8 - r.top) / (r.height * 0.75), 0, 1);
      var t = reduced ? 0 : now / 1000;
      ctx.clearRect(0, 0, W, H);
      ctx.font = "500 " + (step * 1.35) + 'px "JetBrains Mono", monospace';
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      // glitch state: which rows are shifted, how far, and how strong the colour split is right now
      var tg = now / 1000, gl = 0, seed = Math.floor(tg * 14), ph;   // glitch runs even with reduced motion (his PC has it on and he wants to see it)
      {
        if (GM === "1") { ph = tg % 3.4; gl = ph < 0.42 ? 1 - ph / 0.42 * 0.4 : 0; }                         // RGB bursts every few seconds
        else if (GM === "2") { gl = 0.22 + (hash(seed, 7) > 0.86 ? 0.78 : 0); }                         // corrupted signal: always a little, spikes now and then
        else { ph = tg % 4.2; gl = ph < 0.9 ? Math.sin(ph / 0.9 * Math.PI) : 0; }                           // breaks apart and snaps back
      }
      var split = gl * step * (GM === "3" ? 0.6 : 1.1);
      for (var pass = 0; pass < 3; pass++) {
        if (pass < 2 && split < 0.4) continue;                                                             // colour ghosts only while glitching
        ctx.globalCompositeOperation = pass < 2 ? "lighter" : "source-over";
        for (var i = 0; i < cells.length; i++) {
          var c = cells[i], k = c.x / W, row = Math.round(c.y / rowH);
          var lit = clamp((p * 1.2 - k) * 6, 0, 1);  // lights up left to right as you scroll
          var v = clamp(0.45 + 0.55 * (Math.sin(c.x * 0.02 + c.y * 0.03 - t * 1.4) * 0.5 + 0.5), 0, 0.999);
          var ch = RAMP[1 + ((v * (RAMP.length - 1)) | 0)], dx = 0, dy = 0;
          if (gl > 0) {
            var band = Math.floor(row / (GM === "2" ? 1 : 3)), hb = hash(band, seed);
            if (GM === "3") { var hc = hash(i, seed >> 2); dx = (hc - 0.5) * gl * step * 9; dy = (hash(i, 99) - 0.5) * gl * step * 3; if (hc > 0.8) ch = GLY[(hc * 97 | 0) % GLY.length]; }
            else if (hb > (GM === "2" ? 0.9 : 0.62)) { dx = (hash(band, seed + 3) - 0.5) * gl * W * (GM === "2" ? 0.05 : 0.09); if (hash(i, seed) > 0.55) ch = GLY[(hash(i, seed + 1) * 97 | 0) % GLY.length]; }
            if (GM === "2" && hash(row, seed + 9) > 0.97) continue;                                       // a dropped line
          }
          var a = (0.1 + lit * (0.3 + v * 0.6));
          var kc = smooth(0.3, 1, k);                                                            // bone white → ember orange, the site palette
          if (pass === 0) ctx.fillStyle = "rgba(255,96,32," + (a * 0.6 * gl).toFixed(3) + ")";
          else if (pass === 1) ctx.fillStyle = "rgba(170,164,154," + (a * 0.5 * gl).toFixed(3) + ")";
          else ctx.fillStyle = "rgba(" + Math.round(241 + (255 - 241) * kc) + "," + Math.round(238 + (112 - 238) * kc) + "," + Math.round(233 + (48 - 233) * kc) + "," + a.toFixed(3) + ")";
          ctx.fillText(ch, c.x + dx + (pass === 0 ? -split : pass === 1 ? split : 0), c.y + dy);
        }
      }
      ctx.globalCompositeOperation = "source-over";
      if (GM === "2") {                                                                      // faint scanlines
        ctx.fillStyle = "rgba(8,8,10,.35)";
        for (var sy = (tg * 40) % 4; sy < H; sy += 4) ctx.fillRect(0, sy, W, 1);
      }
    });
  }


  /* ------------------------------------- Contact panel animated bg ----- */
  function initPanelBg() {
    var cv = $("[data-cpanel-bg]");
    if (!cv) return;
    var panel = cv.parentElement, ctx = cv.getContext("2d");
    var mode = "1";   // his pick: living dot grid (2 aurora, 3 ASCII kept)
    var W = 0, H = 0, pts = [], mx = -1e4, my = -1e4, RAMP = " .:-=+*#%@";
    panel.classList.add("has-bg");
    function build() {
      W = panel.clientWidth; H = panel.clientHeight; if (!W || !H) return;
      var DPR = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      pts = []; var g = mode === "3" ? 12 : 14, gy = mode === "3" ? 16 : 14;
      for (var y = gy / 2; y < H; y += gy) for (var x = g / 2; x < W; x += g) pts.push({ x: x, y: y, r: Math.random() });
    }
    build();
    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(build, 150); });
    if (window.ResizeObserver) new ResizeObserver(function () { build(); }).observe(panel);
    panel.addEventListener("pointermove", function (e) { var r = panel.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    panel.addEventListener("pointerleave", function () { mx = my = -1e4; });
    var blobs = [[0.25, 0.9, 255, 106, 43, 0.0], [0.75, 0.2, 79, 125, 255, 2.1], [0.6, 0.85, 255, 140, 70, 4.2]];
    tickers.push(function (now) {
      if (!W) return;
      var r = panel.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var t = reduced ? 2 : now / 1000, i, p, a, d, hv;
      ctx.clearRect(0, 0, W, H);
      if (mode === "1") {            // living dot grid: slow ripples from the bottom centre + warm light under the cursor
        var cx = W / 2, cy = H * 1.05;
        for (i = 0; i < pts.length; i++) {
          p = pts[i]; d = Math.hypot(p.x - cx, p.y - cy);
          var wave = Math.pow(Math.sin(d * 0.018 - t * 1.3) * 0.5 + 0.5, 8);
          hv = Math.max(0, 1 - Math.hypot(p.x - mx, p.y - my) / 170);
          var warm = Math.min(1, wave * 0.9 + hv);
          a = 0.07 + wave * 0.28 + hv * 0.5;
          ctx.fillStyle = "rgba(" + Math.round(241 + 14 * warm) + "," + Math.round(238 - 120 * warm) + "," + Math.round(233 - 180 * warm) + "," + a.toFixed(3) + ")";
          var s = 1.1 + wave * 0.9 + hv * 1.2;
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
      } else if (mode === "2") {     // warm aurora: big soft lights drifting behind a faint dot grid
        for (i = 0; i < blobs.length; i++) {
          var b = blobs[i], bx = W * (b[0] + Math.sin(t * 0.21 + b[5]) * 0.18), by = H * (b[1] + Math.cos(t * 0.17 + b[5]) * 0.16), br = Math.max(W, H) * 0.55;
          var gr = ctx.createRadialGradient(bx, by, 0, bx, by, br);
          gr.addColorStop(0, "rgba(" + b[2] + "," + b[3] + "," + b[4] + ",0.22)"); gr.addColorStop(1, "rgba(" + b[2] + "," + b[3] + "," + b[4] + ",0)");
          ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
        }
        for (i = 0; i < pts.length; i++) {
          p = pts[i]; hv = Math.max(0, 1 - Math.hypot(p.x - mx, p.y - my) / 150);
          ctx.fillStyle = "rgba(241,238,233," + (0.08 + hv * 0.4).toFixed(3) + ")"; ctx.fillRect(p.x - 0.6, p.y - 0.6, 1.2 + hv, 1.2 + hv);
        }
      } else {                       // ASCII field: faint characters flowing like slow wind, orange → blue
        ctx.font = "500 11px 'JetBrains Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        for (i = 0; i < pts.length; i++) {
          p = pts[i];
          var n = Math.sin(p.x * 0.011 + t * 0.6) * Math.cos(p.y * 0.017 - t * 0.45) * 0.5 + Math.sin((p.x + p.y) * 0.006 - t * 0.8) * 0.5;
          var v = Math.max(0, Math.min(0.999, n * 0.5 + 0.5));
          v = Math.pow(v, 2.2);
          hv = Math.max(0, 1 - Math.hypot(p.x - mx, p.y - my) / 150);
          v = Math.min(0.999, v + hv * 0.5);
          if (v < 0.08) continue;
          var k = p.x / W;
          ctx.fillStyle = "rgba(" + Math.round(255 + (79 - 255) * k) + "," + Math.round(106 + (125 - 106) * k) + "," + Math.round(43 + (255 - 43) * k) + "," + (0.05 + v * 0.32).toFixed(3) + ")";
          ctx.fillText(RAMP[1 + ((v * (RAMP.length - 1)) | 0)], p.x, p.y);
        }
      }
      // keep the bottom warm glow the panel already had
      var gl = ctx.createRadialGradient(W / 2, H, 0, W / 2, H, Math.max(W, H) * 0.6);
      gl.addColorStop(0, "rgba(255,106,43,.12)"); gl.addColorStop(1, "rgba(255,106,43,0)");
      ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
    });
  }

  /* ---------------------------------------------------- 3D work wall ----- */
  function initWall() {
    var pin = $("[data-wall]");
    var plane = $("[data-wall-plane]");
    if (!pin || !plane) return;
    tickers.push(function () {
      if (window.innerWidth <= 760) return;
      var r = pin.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      var p = clamp((vh - r.top) / r.height, 0, 1);
      var f = smooth(0.18, 0.62, p);
      setVar(plane, "--rx", (38 * (1 - f)).toFixed(2) + "deg");
      setVar(plane, "--rz", (-14 * (1 - f)).toFixed(2) + "deg");
      setVar(plane, "--sc", (0.8 + 0.12 * f).toFixed(3));
      setVar(plane, "--cy", ((0.5 - p) * 220).toFixed(1) + "px");
    });
  }

  /* ------------------------------------------------- Works gallery ----- */
  // Shared bits: the "Light up" filters, the frame tilt, and the viewing room
  // (each work's big view lives in a <template data-work>).
  var openWork = function () {};
  var holdOpen = false;                              // true right after a drag, so it doesn't open a work
  var pad2 = function (n) { return (n < 10 ? "0" : "") + n; };

  function bindFilters(root, items, onPick) {
    $$("[data-filter]", root).forEach(function (b) {
      b.addEventListener("click", function () {
        var f = b.getAttribute("data-filter"), first = -1;
        $$("[data-filter]", root).forEach(function (o) { var on = o === b; o.classList.toggle("is-on", on); o.setAttribute("aria-pressed", String(on)); });
        items.forEach(function (it, i) {
          var hit = f === "all" || it.getAttribute("data-kind") === f;
          it.classList.toggle("is-off", !hit);
          if (hit && first < 0) first = i;
        });
        if (onPick) onPick(f, first);
      });
    });
  }

  function bindTilt(frames) {
    if (!canHover || reduced) return;
    frames.forEach(function (f) {
      f.addEventListener("pointermove", function (e) {
        var r = f.getBoundingClientRect();
        f.style.setProperty("--fx", (((e.clientX - r.left) / r.width - 0.5) * 7).toFixed(2) + "deg");
        f.style.setProperty("--fy", (((e.clientY - r.top) / r.height - 0.5) * -6).toFixed(2) + "deg");
      });
      f.addEventListener("pointerleave", function () { f.style.setProperty("--fx", "0deg"); f.style.setProperty("--fy", "0deg"); });
    });
  }

  function initRoom() {
    var room = $("[data-vroom]");
    var tpls = $$("template[data-work]");
    if (!room || !tpls.length) return;
    var stage = $("[data-vroom-stage]", room), info = $("[data-vroom-info]", room), count = $("[data-vroom-count]", room);
    var closeBtn = $("[data-vroom-close]", room);
    var ids = tpls.map(function (t) { return t.getAttribute("data-work"); });
    var cur = 0, last = null, closeT = 0;

    function stopMedia() { $$("video", room).forEach(function (v) { v.pause(); }); }
    function fill(i) {
      cur = (i + ids.length) % ids.length;
      stopMedia();
      var frag = tpls[cur].content.cloneNode(true);
      stage.innerHTML = ""; info.innerHTML = "";
      var media = frag.querySelector(".vroom__media"), text = frag.querySelector(".vroom__text");
      if (media) stage.appendChild(media);
      if (text) info.appendChild(text);
      count.textContent = pad2(cur + 1) + " / " + pad2(ids.length);
      $$("video", stage).forEach(function (v) {
        if (v.getAttribute("data-src") && !v.getAttribute("src")) v.src = v.getAttribute("data-src");
        v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () {});
      });
    }
    function open(id) {
      var i = ids.indexOf(id);
      if (i < 0) return;
      clearTimeout(closeT);
      last = document.activeElement;
      fill(i);
      room.hidden = false;
      doc.classList.add("is-room");
      if (lenis) lenis.stop();
      requestAnimationFrame(function () { requestAnimationFrame(function () { room.classList.add("is-open"); }); });
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
    function close(then) {
      if (room.hidden) return;
      room.classList.remove("is-open");
      doc.classList.remove("is-room");
      if (lenis) lenis.start();
      stopMedia();
      if (then) then(); else if (last && last.focus) last.focus({ preventScroll: true });
      closeT = setTimeout(function () { room.hidden = true; stage.innerHTML = ""; info.innerHTML = ""; }, 520);
    }
    function jumpTo(y) { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); }
    openWork = open;

    room.addEventListener("click", function (e) {
      var t = e.target.closest("[data-vroom-close],[data-vroom-prev],[data-vroom-next],[data-vroom-go],[data-vroom-film],[data-vroom-sound],[data-tab]");
      if (!t) return;
      if (t.hasAttribute("data-vroom-close")) close();
      else if (t.hasAttribute("data-vroom-prev")) fill(cur - 1);
      else if (t.hasAttribute("data-vroom-next")) fill(cur + 1);
      else if (t.hasAttribute("data-vroom-go")) {
        e.preventDefault();
        var el = $(t.getAttribute("href"));
        close(function () { if (el) jumpTo(el.getBoundingClientRect().top + window.scrollY - (el.id === "home" ? 0 : 70)); });
      } else if (t.hasAttribute("data-vroom-film")) {
        // straight to the manifesto player, from the top, with sound and subtitles
        var fr = $("[data-mp-frame]"), w = $("[data-mp-watch]");
        close(function () {
          if (fr) { var r = fr.getBoundingClientRect(); jumpTo(r.top + window.scrollY - Math.max(70, (vh - r.height) / 2)); }
          if (w) w.click();
        });
      } else if (t.hasAttribute("data-vroom-sound")) {
        // play this film right here, from the top, with sound (HD on big screens)
        var v = $("video", stage);
        if (!v) return;
        var hd = v.getAttribute("data-src-hd");
        var big = window.matchMedia("(min-width: 900px) and (hover: hover)").matches && !(navigator.connection && navigator.connection.saveData);
        if (hd && big && v.getAttribute("src") !== hd) v.src = hd;
        v.loop = false; v.controls = true; v.muted = false;
        try { v.currentTime = 0; } catch (err) {}
        var pl = v.play(); if (pl && pl.catch) pl.catch(function () {});
        t.style.display = "none";
        v.addEventListener("ended", function () {
          v.controls = false; v.muted = true; v.loop = true; t.style.display = "";
          var q = v.play(); if (q && q.catch) q.catch(function () {});
        }, { once: true });
      } else if (t.hasAttribute("data-tab")) {
        var k = t.getAttribute("data-tab");
        $$("[data-tab]", room).forEach(function (b) { b.setAttribute("aria-pressed", String(b === t)); });
        $$("[data-tab-pane]", room).forEach(function (p) { p.classList.toggle("is-on", p.getAttribute("data-tab-pane") === k); });
      }
    });
    document.addEventListener("keydown", function (e) {
      if (room.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") fill(cur + 1);
      else if (e.key === "ArrowLeft") fill(cur - 1);
      else if (e.key === "Tab") {                    // keep focus inside the room
        var f = $$("button, a[href]", room).filter(function (el) { return el.offsetParent !== null; });
        if (!f.length) return;
        var a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    });
    document.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-open]") : null;
      if (!t || holdOpen) return;
      e.preventDefault();
      open(t.getAttribute("data-open"));
    });
  }

  /* B · Salon wall: works hung at different sizes; drag the wall to look around. */
  function initSalon() {
    var view = $("[data-salon]"), wall = $("[data-salon-wall]");
    if (!view || !wall) return;
    var pieces = $$("[data-piece]", view);
    var WALL_W = 2400, WALL_H = 1400;              // keep in sync with --wall-w / --wall-h in styles.css
    var k = 1, rx = 0, ry = 0, ox = 0, oy = 0, cx = 0, cy = 0, px = 0, py = 0, drag = null;
    function desk() { return window.innerWidth > 760; }
    function layout() {
      if (!desk()) { wall.style.transform = ""; return; }
      k = clamp(view.clientHeight * 1.06 / 1160, 0.55, 1.1);
      rx = Math.max(0, (WALL_W * k - view.clientWidth) / 2 + 60);
      ry = Math.max(0, (WALL_H * k - view.clientHeight) / 2 + 40);
      ox = clamp(ox, -rx, rx); oy = clamp(oy, -ry, ry);
    }
    layout();
    ox = cx = rx; oy = cy = ry * 0.5;               // open on the left: wall text + N.º 01, the lower row in view
    window.addEventListener("resize", layout);

    view.addEventListener("pointerdown", function (e) {
      if (!desk() || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, ox: ox, oy: oy, moved: false };
    });
    window.addEventListener("pointermove", function (e) {
      if (!desk()) return;
      var r = view.getBoundingClientRect();
      px = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
      py = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 6) { drag.moved = true; view.classList.add("is-dragging"); }
      if (drag.moved) { ox = clamp(drag.ox + dx, -rx, rx); oy = clamp(drag.oy + dy, -ry, ry); }
    }, { passive: true });
    window.addEventListener("pointerup", function () {
      if (!drag) return;
      if (drag.moved) { holdOpen = true; setTimeout(function () { holdOpen = false; }, 0); }
      drag = null; view.classList.remove("is-dragging");
    });
    view.addEventListener("dragstart", function (e) { e.preventDefault(); });

    pieces.forEach(function (p) {
      p.addEventListener("mouseenter", function () { if (p.classList.contains("is-off")) return; view.classList.add("is-focus"); p.classList.add("is-hot"); });
      p.addEventListener("mouseleave", function () { view.classList.remove("is-focus"); p.classList.remove("is-hot"); });
    });
    bindFilters(view.parentNode, pieces);
    bindTilt($$(".frame", view));

    tickers.push(function () {
      if (!desk()) return;
      var r = view.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var hover = drag ? 0 : 1;
      var tx = ox - px * 70 * hover, ty = oy - py * 40 * hover;   // a little parallax with the mouse
      cx += (tx - cx) * 0.09; cy += (ty - cy) * 0.09;
      setStyle(wall, "transform", "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0) scale(" + k.toFixed(3) + ")");
    });
  }

  /* --------------------------------------------- Glass spotlight cards --- */
  function initGlass() {
    if (!canHover) return;
    $$(".glass").forEach(function (g) {
      g.addEventListener("pointermove", function (e) {
        var r = g.getBoundingClientRect();
        g.style.setProperty("--mx", (e.clientX - r.left) + "px");
        g.style.setProperty("--my", (e.clientY - r.top) + "px");
      });
    });
  }

  /* -------------------------------------------------------- Timeline ----- */
  function initTimeline() {
    var tl = $("[data-timeline]");
    if (!tl) return;
    tickers.push(function () {
      var r = tl.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      setVar(tl, "--tl", clamp((vh * 0.6 - r.top) / r.height, 0, 1).toFixed(3));
    });
  }

  /* --------------------------------------------------------- Reveals ----- */
  function initReveals() {
    var els = $$(".reveal");
    if (!("IntersectionObserver" in window)) { els.forEach(function (el) { el.classList.add("is-in"); }); return; }
    var alive = false;
    var io = new IntersectionObserver(function (entries) {
      alive = true;
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.01, rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { io.observe(el); });
    setTimeout(function () { if (!alive) doc.classList.add("reveal-fallback"); }, 4000);
  }

  /* -------------------------------------------------------- Magnetic ----- */
  function initMagnetic() {
    if (!canHover) return;
    $$(".magnetic").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        el.style.transform = "translate(" + (x * 0.18).toFixed(1) + "px," + (y * 0.25).toFixed(1) + "px)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  /* ---------------------------------------------- QR pattern helpers ----- */
  function rng(seed) {
    return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }
  function qrMatrix(size) {
    var r = rng(20261122), m = [], x, y;
    for (y = 0; y < size; y++) { m[y] = []; for (x = 0; x < size; x++) m[y][x] = r() > 0.52 ? 1 : 0; }
    function finder(ox, oy) {
      for (var j = -1; j < 8; j++) for (var i = -1; i < 8; i++) {
        var X = ox + i, Y = oy + j;
        if (X < 0 || Y < 0 || X >= size || Y >= size) continue;
        var edge = i === 0 || i === 6 || j === 0 || j === 6;
        var core = i >= 2 && i <= 4 && j >= 2 && j <= 4;
        m[Y][X] = (i >= 0 && i <= 6 && j >= 0 && j <= 6 && (edge || core)) ? 1 : 0;
      }
    }
    finder(0, 0); finder(size - 7, 0); finder(0, size - 7);
    for (x = 8; x < size - 8; x++) { m[6][x] = x % 2 === 0 ? 1 : 0; m[x][6] = x % 2 === 0 ? 1 : 0; }
    return m;
  }
  function mountQR() {
    var m = qrMatrix(21), html = "";
    for (var y = 0; y < 21; y++) for (var x = 0; x < 21; x++) html += m[y][x] ? '<i class="on"></i>' : "<i></i>";
    $$("[data-qr3d]").forEach(function (el) { if (!el.children.length) el.innerHTML = html; });
  }

  /* ----------------------------------------------------- Links & form ---- */
  function initLinks() {
    var links = data.links || {};
    $$("[data-link]").forEach(function (a) {
      var url = links[a.getAttribute("data-link")];
      if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; a.removeAttribute("data-placeholder-link"); }
    });
    $$("[data-placeholder-link]").forEach(function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); });
      a.title = "Link coming soon";
    });
    $$("[data-year]").forEach(function (y) { y.textContent = String(new Date().getFullYear()); });
  }

  function initForm() {
    var form = $("[data-form]");
    if (!form) return;
    var note = $("[data-form-note]");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = true;
      $$("[required]", form).forEach(function (f) {
        var bad = !f.value.trim();
        f.classList.toggle("is-invalid", bad);
        if (bad) ok = false;
      });
      if (!ok) { if (note) note.textContent = "Please fill in your name and message."; return; }
      var v = function (n) { return (form.elements[n] && form.elements[n].value || "").trim(); };
      var subject = "New project: " + v("tipo") + (v("empresa") ? " — " + v("empresa") : "");
      var body = "Hi,\n\n" + v("mensaje") + "\n\n— " + v("nombre") + (v("empresa") ? "\n" + v("empresa") : "");
      window.location.href = "mailto:" + (data.email || "adriperezwurth@gmail.com") + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
      if (note) note.textContent = "Done. Your email app opened with the message ready.";
    });
  }

  /* ================================================= 3D particle stage === */
  function initStage() {
    var canvas = $("[data-stage]");
    if (!canvas || !window.THREE) return;
    var THREE = window.THREE;

    var mobile = window.innerWidth < 760;
    var N = mobile ? 3600 : 7200;
    var maxPR = 1.5;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
    } catch (e) { canvas.style.display = "none"; return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 7);

    var R = rng(7);
    function arr() { return new Float32Array(N * 3); }
    function put(a, i, x, y, z) { a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z; }

    function sphere(rad) {
      var a = arr(), g = Math.PI * (3 - Math.sqrt(5));
      for (var i = 0; i < N; i++) {
        var y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = g * i, rr = rad + (R() - 0.5) * 0.05;
        put(a, i, Math.cos(t) * r * rr, y * rr, Math.sin(t) * r * rr);
      }
      return a;
    }

    function orbit() {
      var a = arr(), g = Math.PI * (3 - Math.sqrt(5)), M = Math.floor(N * 0.62);
      for (var i = 0; i < N; i++) {
        if (i < M) {
          var y = 1 - (i / (M - 1)) * 2, r = Math.sqrt(1 - y * y), t = g * i, rr = 1.3;
          if (R() < 0.35) { y = Math.round(y * 6) / 6; r = Math.sqrt(1 - y * y); }
          put(a, i, Math.cos(t) * r * rr, y * rr, Math.sin(t) * r * rr);
        } else {
          var k = R() < 0.5 ? 0 : 1, tt = R() * Math.PI * 2, rad = (k ? 2.25 : 1.85) + (R() - 0.5) * 0.03;
          var tilt = k ? 0.42 : -0.25, ox = Math.cos(tt) * rad, oz = Math.sin(tt) * rad;
          put(a, i, ox, oz * Math.sin(tilt), oz * Math.cos(tilt));
        }
      }
      return a;
    }

    function lattice() {
      var a = arr(), s = 1.05, c = [-1.5, -0.5, 0.5, 1.5], lines = [];
      c.forEach(function (u) { c.forEach(function (v) { lines.push([0, u, v], [1, u, v], [2, u, v]); }); });
      for (var i = 0; i < N; i++) {
        var L = lines[(R() * lines.length) | 0], t = (R() * 3 - 1.5);
        var j = function () { return (R() - 0.5) * 0.03; };
        var p = L[0] === 0 ? [t, L[1], L[2]] : L[0] === 1 ? [L[1], t, L[2]] : [L[1], L[2], t];
        if (R() < 0.18) p = [c[(R() * 4) | 0], c[(R() * 4) | 0], c[(R() * 4) | 0]];
        put(a, i, p[0] * s + j(), p[1] * s + j(), p[2] * s + j());
      }
      return a;
    }

    function qr() {
      var a = arr(), size = 25, m = qrMatrix(size), cells = [], hr = rng(99);
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) if (m[y][x]) cells.push([x, y, 1 + ((hr() * 3) | 0)]);
      var span = 3.5, cell = span / size, depth = 0.16;
      for (var i = 0; i < N; i++) {
        var c = cells[(R() * cells.length) | 0];
        var cx = (c[0] - size / 2 + 0.5) * cell, cy = -(c[1] - size / 2 + 0.5) * cell, h = c[2] * depth, px, py, pz;
        if (R() < 0.55) { px = (R() - 0.5) * cell * 0.86; py = (R() - 0.5) * cell * 0.86; pz = h; }
        else { px = (R() - 0.5) * cell * 0.86; py = (R() < 0.5 ? -1 : 1) * cell * 0.43; pz = R() * h; if (R() < 0.5) { var tt = px; px = py; py = tt; } }
        put(a, i, cx + px, cy + py, pz - 0.2);
      }
      return a;
    }

    function knot() {
      var a = arr(), p = 2, q = 3;
      for (var i = 0; i < N; i++) {
        var t = R() * Math.PI * 2, r = 1.15 + 0.45 * Math.cos(q * t);
        var cx = r * Math.cos(p * t), cy = r * Math.sin(p * t), cz = 0.45 * Math.sin(q * t);
        var th = R() * Math.PI * 2, tube = 0.2 + (R() - 0.5) * 0.04;
        put(a, i, cx + Math.cos(th) * tube * Math.cos(p * t), cy + Math.cos(th) * tube * Math.sin(p * t), cz + Math.sin(th) * tube);
      }
      return a;
    }

    function play() {
      var a = arr(), w = 1.7, h = 3.3, rr = 0.32;
      function rounded() {
        var sw = w - 2 * rr, sh = h - 2 * rr, arc = Math.PI * rr / 2, per = 2 * sw + 2 * sh + 4 * arc, d = R() * per, hw = w / 2, hh = h / 2, t;
        if ((d -= sw) < 0) return [-hw + rr + (d + sw), hh];
        if ((d -= arc) < 0) { t = (d + arc) / rr; return [hw - rr + Math.sin(t) * rr, hh - rr + Math.cos(t) * rr]; }
        if ((d -= sh) < 0) return [hw, hh - rr - (d + sh)];
        if ((d -= arc) < 0) { t = (d + arc) / rr; return [hw - rr + Math.cos(t) * rr, -hh + rr - Math.sin(t) * rr]; }
        if ((d -= sw) < 0) return [hw - rr - (d + sw), -hh];
        if ((d -= arc) < 0) { t = (d + arc) / rr; return [-hw + rr - Math.sin(t) * rr, -hh + rr - Math.cos(t) * rr]; }
        if ((d -= sh) < 0) return [-hw, -hh + rr + (d + sh)];
        d += arc; t = d / rr; return [-hw + rr - Math.cos(t) * rr, hh - rr + Math.sin(t) * rr];
      }
      for (var i = 0; i < N; i++) {
        var k = R();
        if (k < 0.5) { var o = rounded(); put(a, i, o[0], o[1], (R() - 0.5) * 0.16); }
        else if (k < 0.9) {
          var u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
          var A = [-0.32, 0.42], B = [-0.32, -0.42], C = [0.42, 0];
          put(a, i, A[0] + u * (B[0] - A[0]) + v * (C[0] - A[0]), A[1] + u * (B[1] - A[1]) + v * (C[1] - A[1]) + 0.15, 0.12 + (R() - 0.5) * 0.06);
        } else {
          if (R() < 0.7) put(a, i, -0.6 + R() * 1.2, -1.0 + (R() - 0.5) * 0.03, 0.05);
          else put(a, i, (R() - 0.5) * 0.4, 1.45 + (R() - 0.5) * 0.03, 0.05);
        }
      }
      return a;
    }

    function voxel() {
      var a = arr(), vox = [], s = 0.3, G = 9;
      for (var x = 0; x < G; x++) for (var z = 0; z < G; z++) {
        var dx = x - (G - 1) / 2, dz = z - (G - 1) / 2, dist = Math.sqrt(dx * dx + dz * dz);
        if (dist > 4.6) continue;
        var hgt = Math.max(1, Math.round(3.2 - dist * 0.55 + Math.sin(x * 1.3) * 0.8 + Math.cos(z * 1.1) * 0.8));
        for (var y = 0; y < hgt; y++) vox.push([dx, y, dz]);
      }
      vox.push([0, 4, 0], [0, 5, 0], [0, 6, 0], [1, 6, 0], [-1, 6, 0], [0, 6, 1], [0, 6, -1], [0, 7, 0]);
      for (var i = 0; i < N; i++) {
        var v = vox[(R() * vox.length) | 0], f = (R() * 6) | 0, u = R() - 0.5, w = R() - 0.5, p;
        if (f === 0) p = [u, 0.5, w]; else if (f === 1) p = [u, -0.5, w]; else if (f === 2) p = [0.5, u, w];
        else if (f === 3) p = [-0.5, u, w]; else if (f === 4) p = [u, w, 0.5]; else p = [u, w, -0.5];
        if (R() < 0.6) { var ax = (R() * 3) | 0; p[ax] = p[ax] > 0 ? 0.5 : -0.5; }
        put(a, i, (v[0] + p[0]) * s, (v[1] + p[1]) * s - 0.9, (v[2] + p[2]) * s);
      }
      return a;
    }

    function globe() {
      var a = arr(), rad = 1.7;
      for (var i = 0; i < N; i++) {
        var k = R(), lat, lon;
        if (k < 0.32) { lon = (((R() * 12) | 0) / 12) * Math.PI * 2; lat = (R() - 0.5) * Math.PI; }
        else if (k < 0.62) { lat = ((((R() * 7) | 0) - 3) / 4) * (Math.PI / 2); lon = R() * Math.PI * 2; }
        else if (k < 0.82) { var y = R() * 2 - 1; lat = Math.asin(y); lon = R() * Math.PI * 2; }
        else {
          var t = R() * Math.PI * 2, r2 = 2.35 + (R() - 0.5) * 0.04, ox = Math.cos(t) * r2, oz = Math.sin(t) * r2, tilt = 0.45;
          put(a, i, ox, oz * Math.sin(tilt), oz * Math.cos(tilt));
          continue;
        }
        put(a, i, rad * Math.cos(lat) * Math.cos(lon), rad * Math.sin(lat), rad * Math.cos(lat) * Math.sin(lon));
      }
      return a;
    }

    var shapes = {
      sphere: { pos: sphere(1.75), mode: "spin", tilt: 0.25 },
      orbit: { pos: orbit(), mode: "spin", tilt: 0.18 },
      lattice: { pos: lattice(), mode: "spin", tilt: 0.55, scale: 0.82 },
      knot: { pos: knot(), mode: "spin", tilt: 0.3 },
      play: { pos: play(), mode: "sway", tilt: 0.1 },
      voxel: { pos: voxel(), mode: "spin", tilt: 0.42 },
      globe: { pos: globe(), mode: "spin", tilt: 0.2 },
      ap: { pos: null, mode: "sway", tilt: 0.05, scale: 1.05 }
    };

    var geo = new THREE.BufferGeometry();
    var from = new Float32Array(shapes.sphere.pos);
    var to = new Float32Array(shapes.sphere.pos);
    var rand = new Float32Array(N);
    for (var i = 0; i < N; i++) rand[i] = R();
    geo.setAttribute("position", new THREE.BufferAttribute(from, 3));
    geo.setAttribute("aTo", new THREE.BufferAttribute(to, 3));
    geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 1));

    var css = getComputedStyle(doc);
    var cWarm = (css.getPropertyValue("--accent") || "").trim() || "#ff6a2b";
    var cCool = (css.getPropertyValue("--accent-2") || "").trim() || "#4f7dff";

    var uniforms = {
      uP: { value: 1 }, uTime: { value: 0 },
      uSize: { value: mobile ? 2.6 : 3.0 }, uPR: { value: renderer.getPixelRatio() },
      uAlpha: { value: 0 },
      uC1: { value: new THREE.Color("#f1eee9") },
      uC2: { value: new THREE.Color(cWarm) },
      uC3: { value: new THREE.Color(cCool) },
      uSplit: { value: 1 },
      uBurst: { value: 0 },
      uKeep: { value: 1 },
      uIntro: { value: 0 }
    };

    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: [
        "attribute vec3 aTo; attribute float aRand;",
        "uniform float uP, uTime, uSize, uPR, uSplit, uBurst, uKeep, uIntro;",
        "varying float vRand; varying float vDepth; varying float vX; varying float vIn;",
        "void main(){",
        "  float t = clamp(uP * 1.35 - aRand * 0.35, 0.0, 1.0);",
        "  t = t < 0.5 ? 4.0*t*t*t : 1.0 - pow(-2.0*t + 2.0, 3.0) / 2.0;",
        "  vec3 p = mix(position, aTo, t);",
        "  p += normalize(p + 0.0001) * sin(t * 3.14159) * (0.25 + aRand * 0.5);",
        "  p += vec3(sin(uTime*0.9 + aRand*40.0), cos(uTime*0.7 + aRand*30.0), sin(uTime*0.8 + aRand*20.0)) * 0.012;",
        "  vec3 jit = vec3(fract(aRand * 7.31) - 0.5, fract(aRand * 13.7) - 0.5, fract(aRand * 3.97) - 0.5);",
        // entrance: each particle flies in from a wide cloud and settles, top first with some randomness
        "  float ord = clamp(0.5 - p.y * 0.28, 0.0, 1.0);",
        "  float ki = clamp(uIntro * 1.7 - (aRand * 0.6 + ord * 0.4) * 0.7, 0.0, 1.0);",
        "  float far = pow(1.0 - ki, 3.0);",
        "  vec3 off = normalize(p + jit * 0.6 + 0.0001) * far * (2.0 + aRand * 2.4) + jit * far * 1.4;",
        "  off.z *= 0.35;",
        "  p += off;",
        "  float ang = far * (1.4 + aRand * 1.2);",
        "  p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;",
        "  vIn = smoothstep(0.0, 0.55, ki);",
        "  p += normalize(p + jit * 0.8 + 0.0001) * uBurst * (1.4 + aRand * 3.2) + jit * uBurst * 1.6;",
        "  vec4 mv = modelViewMatrix * vec4(p, 1.0);",
        "  gl_Position = projectionMatrix * mv;",
        "  gl_PointSize = uSize * uPR * (0.6 + aRand * 0.8) * (6.0 / max(-mv.z, 3.0)) * (1.0 + 0.45 * uSplit);",
        "  if (fract(aRand * 91.7) > uKeep) gl_PointSize = 0.0;",
        "  vRand = aRand; vDepth = clamp((-mv.z - 4.5) / 5.0, 0.0, 1.0); vX = gl_Position.x / gl_Position.w;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 uC1, uC2, uC3; uniform float uAlpha, uSplit;",
        "varying float vRand; varying float vDepth; varying float vX; varying float vIn;",
        "void main(){",
        "  float d = length(gl_PointCoord - 0.5);",
        "  if (d > 0.5) discard;",
        "  float a = smoothstep(0.5, 0.0, d);",
        "  vec3 col = vRand > 0.9 ? uC2 : (vRand > 0.8 ? uC3 : uC1);",
        "  float k = vRand > 0.8 ? 1.0 : 0.6;",
        "  vec3 tint = mix(vec3(1.0, 0.62, 0.42), vec3(0.62, 0.74, 1.0), smoothstep(-0.6, 0.6, vX));",
        "  vec3 split = vRand > 0.82 ? mix(uC2, uC3, smoothstep(-0.6, 0.6, vX)) : tint;",
        "  col = mix(col, split, uSplit); k = mix(k, 1.0, uSplit);",
        "  gl_FragColor = vec4(col, a * uAlpha * mix(1.0, 0.35, vDepth) * k * vIn);",
        "}"
      ].join("\n")
    });

    var points = new THREE.Points(geo, mat);
    var group = new THREE.Group();
    var inner = new THREE.Group();
    inner.add(points); group.add(inner); scene.add(group);

    /* ---- Orbit labels (HTML projected from 3D) ---- */
    var labelBox = $("[data-orbit-labels]");
    var labelData = [
      ["Service", "Custom websites"], ["Film", "Video editing"], ["Service", "SaaS tools"], ["For business", "Content & media"],
      ["3D", "Three.js"], ["Core", "HTML · CSS · JS"], ["Google", "Technical SEO"],
      ["Mobile", "Responsive"], ["Content", "YouTube"], ["Social", "Instagram · X"],
      ["Coming soon", "Roblox"], ["Launch", "Hosting & domain"], ["Design", "UI / UX"]
    ];
    var labels = [];
    if (labelBox && !labelBox.children.length) {
      var gA = Math.PI * (3 - Math.sqrt(5));
      labelData.forEach(function (d, k) {
        var y = 0.85 - (k / (labelData.length - 1)) * 1.7, r = Math.sqrt(1 - y * y), t = gA * k * 1.7;
        var el = document.createElement("div");
        el.className = "ol";
        el.innerHTML = "<small>" + d[0] + "</small><b>" + d[1] + "</b>";
        labelBox.appendChild(el);
        labels.push({ el: el, v: new THREE.Vector3(Math.cos(t) * r * 2.05, y * 1.6, Math.sin(t) * r * 2.05) });
      });
    }
    var tmp = new THREE.Vector3();

    /* ---- Morph control ---- */
    var current = "sphere", morphStart = -1, MORPH = 1.6;
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function textShape(txt) {
      var c = document.createElement("canvas"), W = 640, H = 320;
      c.width = W; c.height = H;
      var g = c.getContext("2d");
      g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "700 270px 'Space Grotesk', Arial, sans-serif";
      var tw = g.measureText(txt).width || 400;
      g.fillText(txt, W / 2, H / 2 + 12);
      var d = g.getImageData(0, 0, W, H).data, fill = [], edge = [];
      var on = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 128; };
      for (var y = 0; y < H; y += 2) for (var x = 0; x < W; x += 2) {
        if (!on(x, y)) continue;
        fill.push([x, y]);
        if (!on(x + 3, y) || !on(x - 3, y) || !on(x, y + 3) || !on(x, y - 3)) edge.push([x, y]);
      }
      if (!fill.length) return sphere(1.6);
      var a = arr(), sc = 3.5 / tw, depth = 0.24;
      for (var i = 0; i < N; i++) {
        var k = R(), pt, z;
        if (k < 0.4 && edge.length) { pt = edge[(R() * edge.length) | 0]; z = (R() - 0.5) * 2 * depth; }
        else { pt = fill[(R() * fill.length) | 0]; z = (R() < 0.5 ? -1 : 1) * depth * (0.85 + R() * 0.15); }
        put(a, i, (pt[0] - W / 2) * sc + (R() - 0.5) * 0.01, -(pt[1] - H / 2) * sc + (R() - 0.5) * 0.01, z);
      }
      return a;
    }

    function morphTo(name) {
      if (!shapes[name] || name === current) return;
      if (!shapes[name].pos && name === "ap") shapes.ap.pos = textShape("AP");
      var p = uniforms.uP.value;
      for (var i = 0; i < N; i++) {
        var t = ease(Math.min(1, Math.max(0, p * 1.35 - rand[i] * 0.35))), k = i * 3;
        from[k] += (to[k] - from[k]) * t; from[k + 1] += (to[k + 1] - from[k + 1]) * t; from[k + 2] += (to[k + 2] - from[k + 2]) * t;
      }
      to.set(shapes[name].pos);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aTo.needsUpdate = true;
      uniforms.uP.value = 0;
      morphStart = performance.now();
      current = name;
    }

    /* ---- Placement: hero sequence, then per section ---- */
    var target = { x: 0, y: 0, s: 1, a: 0 }, place = { x: 0, y: 0, s: 1, a: 0 };
    var io = { scene: "sphere", side: "center", alpha: 0.85 };
    function shapeScale() { return (shapes[current] && shapes[current].scale) || 1; }
    function heroScene() { return "sphere"; }  // the hero animation is now the ASCII canvas (initAscii); particles wait for the next section
    function place3D() {
      var h = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z, w = h * camera.aspect;
      mobile = window.innerWidth < 760;
      if (hero.active) {
        var p = hero.p, hx = 0;
        if (!mobile) hx = (p < 0.3 ? 0.12 : (p < 0.66 ? -0.3 : 0.3)) * w;
        target.x = hx;
        target.y = mobile ? h * 0.2 : h * (p < 0.3 ? 0.1 : 0);
        target.s = (mobile ? Math.min(1.05, w / 2.1) : 1.2) * shapeScale();
        target.a = 0;  // hidden behind the ASCII hero
        return;
      }
      var off = io.side === "right" ? 1 : io.side === "left" ? -1 : 0;
      if (mobile) {
        target.x = 0; target.y = off === 0 ? 0 : -h * 0.22;
        target.s = Math.min(1, w / 2.4) * 0.95 * shapeScale(); target.a = off === 0 ? 0.5 : 0.36;
      } else {
        target.x = off * w * 0.5; target.y = 0;
        target.s = (off === 0 ? 1.05 : 1) * shapeScale(); target.a = off === 0 ? 0.4 : 0.95;
      }
      if (io.alpha != null) target.a = (mobile && off !== 0) ? Math.min(io.alpha, 0.5) : (mobile ? Math.min(io.alpha, 0.6) : io.alpha);
    }

    // Which section sits in the middle of the screen decides the 3D scene.
    // Checked every frame (not with an observer) so fast scrolls or jumps can't leave a stale scene behind.
    var sceneEls = $$("[data-scene]");
    function pickScene() {
      var mid = vh / 2, best = null;
      for (var i = 0; i < sceneEls.length; i++) {
        var r = sceneEls[i].getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) { best = sceneEls[i]; break; }
      }
      if (!best) {                     // past the last section (footer): keep the last one
        var last = sceneEls[sceneEls.length - 1];
        if (last && last.getBoundingClientRect().bottom <= mid) best = last;
      }
      if (!best) return;
      io.side = best.getAttribute("data-side") || "right";
      var al = best.getAttribute("data-alpha");
      io.alpha = al == null ? null : parseFloat(al);
      io.scene = best.getAttribute("data-scene");
    }

    function resize() {
      var w = window.innerWidth, h = window.innerHeight;
      camera.aspect = w / h; camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
      renderer.setSize(w, h, false);
      uniforms.uPR.value = renderer.getPixelRatio();
    }
    window.addEventListener("resize", resize);

    var visible = true;
    document.addEventListener("visibilitychange", function () { visible = !document.hidden; });

    var spin = 0, lastScroll = window.scrollY, vel = 0, start = performance.now(), speed = reduced ? 0.3 : 1;
    var burstAt = -1, wasDrawn = true;
    stageBurst = function () { burstAt = performance.now(); };
    stageLite = function () {
      maxPR = 1; resize();
      uniforms.uKeep.value = 0.6;
    };

    tickers.push(function (now) {
      if (!visible) return;
      var t = (now - start) / 1000, sy = window.scrollY;
      uniforms.uTime.value = t;
      // the sphere forms little by little after Enter (about 3.5 s)
      uniforms.uIntro.value = enteredAt < 0 ? 0 : clamp((now - enteredAt - 150) / 3400, 0, 1);
      if (morphStart >= 0) {
        uniforms.uP.value = Math.min(1, (now - morphStart) / 1000 / MORPH);
        if (uniforms.uP.value >= 1) morphStart = -1;
      }
      vel += ((sy - lastScroll) - vel) * 0.1; lastScroll = sy;
      pickScene();
      morphTo(hero.active ? heroScene(hero.p) : io.scene);
      place3D();
      uniforms.uSplit.value += ((hero.active ? 1 : 0) - uniforms.uSplit.value) * 0.05;
      if (burstAt >= 0) {
        var bt = (now - burstAt) / 1000, env;
        if (bt < 0.35) env = easeOut(bt / 0.35);
        else if (bt < 0.6) env = 1;
        else if (bt < 2.2) { var r = (bt - 0.6) / 1.6; env = 1 - (r < 0.5 ? 4 * r * r * r : 1 - Math.pow(-2 * r + 2, 3) / 2); }
        else { env = 0; burstAt = -1; }
        uniforms.uBurst.value = env;
        spin += env * 0.03;
      }
      var sh = shapes[current];
      spin += (0.0028 + Math.min(Math.abs(vel), 60) * 0.00035) * speed;
      if (sh.mode === "spin") inner.rotation.y = spin;
      else inner.rotation.y += ((Math.sin(t * 0.5) * 0.55) - inner.rotation.y) * 0.04;
      inner.rotation.x += (sh.tilt - inner.rotation.x) * 0.04;

      mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
      group.rotation.y = mouse.x * 0.25; group.rotation.x = mouse.y * 0.18;

      place.x += (target.x - place.x) * 0.05; place.y += (target.y - place.y) * 0.05;
      place.s += (target.s - place.s) * 0.05; place.a += (target.a - place.a) * 0.04;
      group.position.set(place.x, place.y, 0);
      group.scale.setScalar(place.s);
      uniforms.uAlpha.value = place.a;

      // nothing to show (every section now asks for alpha 0): draw one last empty frame and then rest,
      // so this full-screen canvas costs nothing while the museum and the liquid form are running
      var drawn = place.a > 0.004 || target.a > 0.004;
      if (drawn || wasDrawn) renderer.render(scene, camera);
      wasDrawn = drawn;

      if (labelBox && labels.length) {
        var on = current === "orbit" && io.scene === "orbit" && uniforms.uP.value > 0.6;
        labelBox.classList.toggle("is-on", on);
        if (on) {
          var W = window.innerWidth, H = window.innerHeight;
          group.updateMatrixWorld();
          for (var k = 0; k < labels.length; k++) {
            var L = labels[k];
            tmp.copy(L.v).applyMatrix4(inner.matrixWorld);
            var z = tmp.z;
            tmp.project(camera);
            var x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H;
            var depth = clamp((z + 2.2) / 4.4, 0, 1);
            L.el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,-50%) scale(" + (0.75 + depth * 0.35).toFixed(3) + ")";
            L.el.style.opacity = (0.15 + depth * 0.85).toFixed(3);
            L.el.style.zIndex = String(Math.round(depth * 10));
          }
        }
      }
    });
  }

  /* ----------------------------------------------------------- Toast ----- */
  var toastEl = null, toastT = 0;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove("is-on"); }, 2400);
  }

  /* ------------------------------------------------------ Copy e-mail ----- */
  function initCopy() {
    $$("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var txt = btn.getAttribute("data-copy");
        var ok = function () {
          btn.classList.add("is-done");
          toast("Email copied ✓");
          setTimeout(function () { btn.classList.remove("is-done"); }, 1800);
        };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(txt).then(ok, function () { fallback(); });
        } else fallback();
        function fallback() {
          var ta = document.createElement("textarea");
          ta.value = txt; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); ok(); } catch (_) { toast(txt); }
          document.body.removeChild(ta);
        }
      });
    });
  }

  /* ------------------------------------------ Work card moving preview --- */
  // Preview videos play on their own while they're on screen (desktop and
  // mobile), and pause when scrolled away so they cost nothing off-screen.
  function initPreviews() {
    $$("[data-preview]").forEach(function (v) {
      var piece = v.closest(".piece"), win = v.parentNode, tm = 0;
      var src = v.getAttribute("poster");
      if (src && win && !$(".frame__poster", win)) {      // a clean still on top of the video
        var img = document.createElement("img");
        img.className = "frame__poster"; img.src = src; img.alt = ""; img.decoding = "async"; img.loading = "lazy";
        win.appendChild(img);
      }
      var play = function () {
        clearTimeout(tm);
        if (v.preload !== "auto") v.preload = "auto";
        var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
      };
      var stop = function () {
        if (piece) piece.classList.toggle("is-playing", false);
        clearTimeout(tm);
        tm = setTimeout(function () { v.pause(); try { v.currentTime = 0; } catch (e) {} }, 360);   // after the poster fades back in
      };
      v.addEventListener("playing", function () { if (piece) piece.classList.add("is-playing"); });
      if (canHover && piece) {
        piece.addEventListener("mouseenter", play);
        piece.addEventListener("mouseleave", stop);
        piece.addEventListener("focusin", play);
        piece.addEventListener("focusout", function (e) { if (!piece.contains(e.relatedTarget)) stop(); });
        return;
      }
      if (!("IntersectionObserver" in window)) { play(); return; }
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) play(); else stop(); });
      }, { threshold: 0.6 }).observe(v);
    });
  }

  /* ------------------------------------------ Planet + orbiting slogan --- */
  // A dotted Earth that spins, with "Create to achieve" glowing on a tilted
  // ring around it. Plain 2D canvas, drawn only while it's on screen.
  var LAND = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf8Af/AAAAAAAAAAAAAAAAAAAAAAAA//////+AAAAACAABAAAAAAAAAAAAAM/+////wAA/AAAAAB8AAAAAAAAAAAwAr4f///wAAYAAAEAAPwAAAAAAAAAAPivwAf//wAAAAADgAf/4AHAAAAAAAH8338AP//gAAAAAMBD///+DAAAADwACfw3/gH//gAAA4AMD///////wAgf////59jwH//AAAP/gB//////////8P//////h+H/gAAAf/7///////////Mf//////n8D8A+AA+/f///////////AP/////4A8B4AAAH9/////////////Af/////gHgA4AAAP5///////////PwAHgH///gH2AAAAAH4//////////CMAADAD///8D+AAAAGCx/////////8A8AAAAA////v/gAAAPDj/////////wA4AAAAAf///v/wAAAbv///////////AwAAAAAP/////wAAAD////////////AAAAAAAH////8YAAAD///////////9AAAAAAAD////8AAAAB///////////5AAAAAAAD////+AAAAB//5f///////4AAAAAAAD////gAAAAPxvwP///////jAAAAAAAD////AAAAAfib////////+CAAAAAAAD///+AAAAAfADf//////+MCAAAAAAAB///8AAAAAOeRP///////mOAAAAAAAB///8AAAAAH/AA///////G8AAAAAAAAf//wAAAAAP/gB///////hAAAAAAAAAP//wAAAAAf/7////////gAAAAAAAAAH/gwAAAAA/////f/////gAAAAAAAAAF+AQAAAAB///+/v/////AAAAAAAAAAC+AAAAAAD/////03////AAAAAAAAAAAeAQAAAAD////f/D///8gAAAAAAAAAAfGEAAAAH////v/B/z/QAAAAAAAAAAAPMBgAAAD////v+A/h+gAAAAAAAAAAAD8AAAAAD////34A+B/AgAAAAAAAAAAAfAAAAAH////3wAcAfggAAAAAAAAAAADAAAAAD////+AAcAfgQAAAAAAAAAAABDwAAAD////9wAMATAYAAAAAAAAAAAA//AAAB/////gAKAQAIAAAAAAAAAAAAH/gAAA/////gACAIAIAAAAAAAAAAAAH/8AAAfH///AAAAsGAAAAAAAAAAAAAH/+AAAAB//+AAAA8OAAAAAAAAAAAAAP/+AAAAB//8AAAAc+AAAAAAAAAAAAAP//gAAAD//4AAAAMeggAAAAAAAAAAAP//8AAAB//wAAAAGdg+AAAAAAAAAAAf///AAAA//wAAAACAAPkAAAAAAAAAAP///gAAA//wAAAAB4AHwAAAAAAAAAAH///AAAA//wAAAAAAIDYAAAAAAAAAAH///AAAAf/wAAAAAAAAAAAAAAAAAAAD//+AAAA//wgAAAAABxAAAAAAAAAAAD//+AAAA//xgAAAAAPxgAAAAAAAAAAA//+AAAA//zgAAAAAf/gAAAAAAAAAAAf/8AAAA//DgAAAAAf/wAAAAAAAAAAAf/8AAAAf/DAAAAAD//4AAAAAAAAAAAf/4AAAAf/DAAAAAH//8AAAAAAAAAAAf/AAAAAf+DAAAAAH//8AAAAAAAAAAA//AAAAAf+AAAAAAH//+AAAAAAAAAAA/+AAAAAP8AAAAAAH//+AAAAAAAAAAA/+AAAAAH4AAAAAAD//+AAAAAAAAAAA/8AAAAAHwAAAAAAD4f8AAAAAAAAAAA/4AAAAAAAAAAAAACAH4AAAAAAAAAAB/wAAAAAAAAAAAAAAAD4AEAAAAAAAAB/AAAAAAAAAAAAAAAAAAAGAAAAAAAAB+AAAAAAAAAAAAAAAAAQAMAAAAAAAAB8AAAAAAAAAAAAAAAAAQAYAAAAAAAAB4AAAAAAAAAAAAAAAAAABwAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAA+AA/////AAAAAAAAAAAAuAAAAAAACP/+P//////gAAAAAAAAAA+AAAAM/////+////////AAAAAAAH+L/AAAD///////////////gAAAP/////+AAAH//////////////8AABn//////AAAf///////////////8AAEf/////8ABw////////////////8AAAf//////wDH////////////////4AAD///////+///////////////////g//////////////////////////////////////////////////////////////////////////////////////////";
  function initPlanet() {
    var cv = $("[data-planet]");
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext("2d");
    var W = 180, H = 90;
    var bytes = atob(LAND);
    function isLand(lat, lon) {
      var r = Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / 180 * H)));
      var c = Math.min(W - 1, Math.max(0, Math.floor((lon + 180) / 360 * W)));
      var i = r * W + c;
      return (bytes.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
    }

    // Points on the sphere (Fibonacci), split into land and a sparse ocean grid.
    var small = window.innerWidth < 760;
    var N = small ? 7000 : 11000, ga = Math.PI * (3 - Math.sqrt(5));
    var land = [], sea = [];
    for (var i = 0; i < N; i++) {
      var y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = ga * i;
      var x = Math.cos(t) * r, z = Math.sin(t) * r;
      var lat = Math.asin(y) * 180 / Math.PI, lon = Math.atan2(z, x) * 180 / Math.PI;
      if (isLand(lat, lon)) land.push(x, y, z);
      else if (i % 5 === 0) sea.push(x, y, z);
    }

    var PHRASE = "CREATE TO ACHIEVE ✦ CREATE TO ACHIEVE ✦ ";
    var chars = PHRASE.split("");
    var size = 0, dpr = 1, cx = 0, cy = 0, R = 0;
    function resize() {
      var rect = cv.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = rect.width;
      cv.width = Math.round(size * dpr); cv.height = Math.round(size * 0.66 * dpr);
      cx = size / 2; cy = size * 0.66 / 2; R = size * 0.24;
    }
    resize();
    window.addEventListener("resize", resize);

    var tilt = 23.4 * Math.PI / 180, ct = Math.cos(tilt), st = Math.sin(tilt);
    var ringTilt = 0.38, rc = Math.cos(ringTilt), rs = Math.sin(ringTilt);
    var ringRoll = -0.14, qc = Math.cos(ringRoll), qs = Math.sin(ringRoll);
    var lite = function () { return doc.classList.contains("is-lite"); };

    function drawDots(arr, rot, isLandSet) {
      var cr = Math.cos(rot), sr = Math.sin(rot);
      for (var k = 0; k < arr.length; k += 3) {
        var x = arr[k], y = arr[k + 1], z = arr[k + 2];
        var x1 = x * cr + z * sr, z1 = -x * sr + z * cr;     // spin
        var y2 = y * ct - x1 * st, x2 = y * st + x1 * ct;    // axial tilt
        if (z1 < 0.02) continue;                              // back side
        var px = cx + x2 * R, py = cy - y2 * R;
        var lit = 0.35 + 0.65 * z1;
        if (isLandSet) {
          var u = (x2 + 1) / 2;                               // warm left, cool right
          var cr2 = Math.round(255 * (1 - u) + 120 * u), cg = Math.round(130 * (1 - u) + 150 * u), cb = Math.round(70 * (1 - u) + 255 * u);
          ctx.fillStyle = "rgba(" + cr2 + "," + cg + "," + cb + "," + (0.25 + 0.75 * lit).toFixed(3) + ")";
          var s = (small ? 1.5 : 1.7) * (0.55 + 0.45 * z1);
          ctx.fillRect(px - s / 2, py - s / 2, s, s);
        } else {
          ctx.fillStyle = "rgba(160,170,210," + (0.05 + 0.13 * lit).toFixed(3) + ")";
          ctx.fillRect(px - 0.5, py - 0.5, 1, 1);
        }
      }
    }

    function ringPos(a) {
      // circle in the ring plane, tilted towards the viewer, then rolled
      var Ro = R * (small ? 1.78 : 1.95);
      var x = Math.cos(a) * Ro, z = Math.sin(a) * Ro, y = 0;
      var y1 = y * rc - z * rs, z1 = y * rs + z * rc;
      var x2 = x * qc - y1 * qs, y2 = x * qs + y1 * qc;
      return { x: cx + x2, y: cy + y2, z: z1 / Ro };
    }

    function drawRing(spin, front) {
      var n = chars.length, glow = !lite();
      ctx.font = "600 " + Math.round(R * (small ? 0.18 : 0.15)) + "px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (var k = 0; k < n; k++) {
        var a = spin + (k / n) * Math.PI * 2;
        var p = ringPos(a);
        if ((p.z < 0) !== front) continue;
        var q = ringPos(a + 0.01);
        var ang = Math.atan2(q.y - p.y, q.x - p.x);
        var depth = (1 - p.z) / 2;
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(ang);
        var sc = 0.8 + depth * 0.35; ctx.scale(sc, sc * 0.82);
        var al = front ? 0.95 : 0.22;
        if (glow && front) { ctx.shadowColor = "rgba(255,150,90,.9)"; ctx.shadowBlur = R * 0.09; }
        ctx.fillStyle = chars[k] === "✦" ? "rgba(255,120,60," + al + ")" : "rgba(255,246,236," + al + ")";
        ctx.fillText(chars[k], 0, 0);
        ctx.restore();
      }
    }

    var visible = false, t0 = performance.now();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { rootMargin: "100px 0px" }).observe(cv);
    } else visible = true;

    var speed = reduced ? 0.35 : 1;
    tickers.push(function (now) {
      if (!visible || document.hidden) return;
      var t = (now - t0) / 1000 * speed;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      var spin = -t * 0.32;
      drawRing(spin, false);
      // atmosphere + body
      var g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.3);
      g.addColorStop(0, "rgba(120,150,255,.22)"); g.addColorStop(0.35, "rgba(255,120,60,.07)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.3, 0, Math.PI * 2); ctx.fill();
      var b = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      b.addColorStop(0, "#1a1d2e"); b.addColorStop(1, "#07070b");
      ctx.fillStyle = b; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      var rot = t * 0.18;
      drawDots(sea, rot, false);
      drawDots(land, rot, true);
      // rim light
      ctx.strokeStyle = "rgba(160,180,255,.25)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      drawRing(spin, true);
    });
  }

  /* ------------------------------------------------- Easter egg: "AP" ----- */
  var stageBurst = null;
  var stageLite = null;
  function initSecret() {
    var last = "", lastT = 0;
    window.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      var k = (e.key || "").toLowerCase(), now = performance.now();
      if (k === "p" && last === "a" && now - lastT < 900) {
        if (stageBurst) stageBurst();
        toast("✦ You found the AP Studio secret");
        last = "";
        return;
      }
      last = k; lastT = now;
    });
  }

  /* ---------------------------------------------------- Smooth scroll ----- */
  var lenis = null;
  function initSmooth() {
    if (reduced || !canHover || typeof window.Lenis !== "function") return;
    lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.9, autoRaf: false });
    if (!doc.classList.contains("is-entered")) lenis.stop();
    onEnter(function () { lenis.start(); });
    tickers.unshift(function (now) { lenis.raf(now); });
    // In-page links glide to their section instead of jumping.
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      var id = a ? a.getAttribute("href").slice(1) : "";
      var el = id && document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      lenis.scrollTo(el, { duration: 1.6 });
    });
  }

  /* ------------------------------------------- Headlines, letter by letter */
  function splitChars(el) {
    var i = 0;
    var label = (el.innerText || el.textContent).replace(/\s+/g, " ").trim();
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span");
            w.className = "w"; w.setAttribute("aria-hidden", "true");
            Array.from(part).forEach(function (c) {
              var ch = document.createElement("span");
              ch.className = "ch"; ch.textContent = c;
              ch.style.setProperty("--i", i++);
              w.appendChild(ch);
            });
            frag.appendChild(w);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
    })(el);
    el.setAttribute("aria-label", label);
    el.style.setProperty("--n", i);
  }

  // Gradient words (background-clip: text) are painted per letter once split.
  var gradEls = [];
  function layoutGrad(g) {
    var gx = g.offsetLeft;
    g.style.setProperty("--gw", Math.max(1, g.offsetWidth) + "px");
    $$(".ch", g).forEach(function (ch) { ch.style.setProperty("--gx", (gx - ch.offsetLeft) + "px"); });
  }

  function initSplit() {
    // AP STUDIO behind the hero: painted letter by letter right after Enter
    var big = $(".cine__bigname");
    if (big) {
      var bs = getComputedStyle(big);
      if (bs.backgroundImage && bs.backgroundImage !== "none") big.style.setProperty("--g", bs.backgroundImage);
      splitChars(big);
      big.classList.add("is-split");
      gradEls.push(big);
      onEnter(function () { setTimeout(function () { big.classList.add("is-in"); }, 40); });
    }
    var els = $$(reduced ? ".cine__title" : ".cine__title, .section__title, .contact__title, .orbit-section__top, .orbit-section__bottom");
    els.forEach(function (el) {
      $$("*", el).forEach(function (g) {
        var cs = getComputedStyle(g);
        var clip = cs.webkitBackgroundClip || cs.backgroundClip;
        if (clip === "text" && cs.backgroundImage !== "none") {
          g.style.setProperty("--g", cs.backgroundImage);
          g.classList.add("split-grad");
          gradEls.push(g);
        }
      });
      splitChars(el);
      el.classList.add("split");
      if (!el.classList.contains("cine__title")) el.classList.add("reveal");
    });
    gradEls.forEach(layoutGrad);
    var relayout = function () { gradEls.forEach(layoutGrad); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
    var t;
    window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(relayout, 150); });

    var h1 = $(".cine__title.split");
    if (h1) onEnter(function () { setTimeout(function () { h1.classList.add("is-in"); }, 1300); });
  }

  /* ---------------------------------------------------------- Cursor ----- */
  function initCursor() {
    if (!canHover) return;
    var c = document.createElement("div");
    c.className = "cursor";
    c.setAttribute("aria-hidden", "true");
    c.innerHTML = '<span class="cursor__ring"><span class="cursor__circle"><b class="cursor__label"></b></span></span><span class="cursor__dot"></span>';
    document.body.appendChild(c);
    var ring = c.firstChild, dot = c.lastChild, label = $(".cursor__label", c);
    var x = -100, y = -100, rx = -100, ry = -100, on = false;

    window.addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      x = e.clientX; y = e.clientY;
      if (!on) { on = true; rx = x; ry = y; doc.classList.add("has-cursor"); }
      c.classList.add("is-on");
    }, { passive: true });
    doc.addEventListener("mouseleave", function () { c.classList.remove("is-on"); });
    window.addEventListener("pointerdown", function () { c.classList.add("is-down"); });
    window.addEventListener("pointerup", function () { c.classList.remove("is-down"); });
    document.addEventListener("pointerover", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-cursor], a, button") : null;
      var txt = t ? t.getAttribute("data-cursor") : null;
      // the big labelled disc is only for pictures and film; over anything with words (links, buttons)
      // the cursor shrinks to a small ring so it never covers the text, and the element does the hover itself
      if (txt && (t.textContent || "").trim()) txt = null;
      c.classList.toggle("is-label", !!txt);
      c.classList.toggle("is-link", !!t && !txt);
      if (txt) label.textContent = txt;
    });

    tickers.push(function () {
      var k = reduced ? 1 : 0.2;
      rx += (x - rx) * k; ry += (y - ry) * k;
      dot.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      ring.style.transform = "translate3d(" + rx.toFixed(1) + "px," + ry.toFixed(1) + "px,0)";
    });
  }

  /* ------------------------------------------- Lighter mode if needed --- */
  // Measures real frame times for a few seconds after entering. Only on
  // devices that can't keep up, it lowers particle count and resolution and
  // drops the live glass blur, so the page stays smooth there.
  function initPerf() {
    onEnter(function () {
      var d = [], last = 0, skip = 30;
      tickers.push(function watch(now) {
        if (document.hidden) { last = 0; return; }
        if (last && skip-- <= 0) d.push(now - last);
        last = now;
        if (d.length < 150) return;
        tickers.splice(tickers.indexOf(watch), 1);
        d.sort(function (a, b) { return a - b; });
        var med = d[d.length >> 1];
        if (med > 22) {
          doc.classList.add("is-lite");
          if (stageLite) stageLite();
        }
      });
    });
  }

  /* ------------------------------------------- Closing frame (v8.9) ----- */
  // The framed blimp still: a contained zoom inside the frame (1.06 -> 1) with a touch of parallax in Y, tied to scroll.
  // It runs in the shared loop after Lenis, so it follows the smooth scroll; off screen it does nothing.
  // The zoom ends when the frame is centred in the viewport; the Y shift never exceeds the scale margin, so no edge shows.
  function initClosing() {
    var frame = $("[data-closing-frame]"), img = frame && $("[data-closing-img]", frame);
    if (!frame || !img) return;
    tickers.push(function () {
      var r = frame.getBoundingClientRect();
      if (r.bottom < -40 || r.top > vh + 40) return;
      var p = clamp((vh - r.top) / ((vh + r.height) / 2), 0, 1), e = 1 - (1 - p) * (1 - p);
      var k = 1.06 - 0.06 * e, y = -(1 - e) * r.height * 0.02;
      setStyle(img, "transform", "translate3d(0," + y.toFixed(1) + "px,0) scale(" + k.toFixed(4) + ")");
    });
  }

  /* -------------------------------------------------------- The loop ----- */
  function initLoop() {
    window.addEventListener("resize", function () { vh = window.innerHeight; });
    window.addEventListener("pointermove", function (e) {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
    function frame(now) {
      for (var i = 0; i < tickers.length; i++) {
        try { tickers[i](now); } catch (e) { console.warn("[ticker] removed:", e); tickers.splice(i, 1); i--; }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function boot() {
    safe(mountQR, "mountQR");
    safe(initGate, "initGate");
    safe(initManifesto, "initManifesto");
    safe(initClosing, "initClosing");
    safe(initSmooth, "initSmooth");
    safe(initChrome, "initChrome");
    safe(initTopnav, "initTopnav");
    safe(initProgress, "initProgress");
    safe(initCine, "initCine");
    safe(initAscii, "initAscii");
    safe(initActs, "initActs");
    safe(initStatement, "initStatement");
    safe(initStatementAscii, "initStatementAscii");
    safe(initPanelBg, "initPanelBg");
    safe(initWall, "initWall");
    safe(initRoom, "initRoom");
    safe(initSalon, "initSalon");
    safe(initGlass, "initGlass");
    safe(initTimeline, "initTimeline");
    safe(initSplit, "initSplit");
    safe(initReveals, "initReveals");
    safe(initCursor, "initCursor");
    safe(initMagnetic, "initMagnetic");
    safe(initLinks, "initLinks");
    safe(initCopy, "initCopy");
    safe(initPreviews, "initPreviews");
    safe(initSecret, "initSecret");
    safe(initPlanet, "initPlanet");
    safe(initForm, "initForm");
    safe(initStage, "initStage");
    safe(initPerf, "initPerf");
    safe(initLoop, "initLoop");
    doc.classList.add("is-ready");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
