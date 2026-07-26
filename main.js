/* ============================================================
   SWAMP COOLER. Unit SC-01 control firmware.
   Vanilla JS. GSAP + ScrollTrigger via CDN for choreography.
   Everything degrades: no JS, no GSAP, reduced motion all fine.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ----------------------------------------------------------
     NAV. Densify on scroll.
  ---------------------------------------------------------- */
  function initNav() {
    var nav = $('#nav');
    if (!nav) return;
    var update = function () {
      nav.classList.toggle('scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ----------------------------------------------------------
     TEMPERATURE RIG. 104 F at the top, 71 F at the footer.
     This is the scroll progress bar wearing a hard hat.
  ---------------------------------------------------------- */
  function initTempRig() {
    var rig = $('#tempRig');
    var val = $('#tempVal');
    if (!rig || !val) return;
    var HI = 104, LO = 71;
    var HOT = [255, 106, 26], COLD = [59, 214, 208];
    var ticking = false;

    function update() {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      val.textContent = Math.round(HI - (HI - LO) * p);
      var c = [
        Math.round(HOT[0] + (COLD[0] - HOT[0]) * p),
        Math.round(HOT[1] + (COLD[1] - HOT[1]) * p),
        Math.round(HOT[2] + (COLD[2] - HOT[2]) * p)
      ];
      rig.style.setProperty('--heat-color', 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')');
      rig.style.setProperty('--heat', (0.1 + 0.9 * (1 - p)).toFixed(4));
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ----------------------------------------------------------
     HEAT SHIMMER. Canvas displacement over the hero.
     The haze dies as you scroll the first viewport. Heat off.
  ---------------------------------------------------------- */
  function initShimmer() {
    var canvas = $('#shimmer');
    if (!canvas || reduced) { if (canvas) canvas.remove(); return; }
    var hero = $('.hero');
    var video = $('.hero-media video');
    var ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }

    var poster = new Image();
    poster.src = 'assets/hero-product.webp';
    var off = document.createElement('canvas');
    var octx = off.getContext('2d');

    var W = 0, H = 0, heroH = 1, raf = null, t = 0, running = false;

    function size() {
      var r = hero.getBoundingClientRect();
      var scale = r.width > 900 ? 0.5 : 0.7;
      W = Math.max(2, Math.round(r.width * scale));
      H = Math.max(2, Math.round(r.height * scale));
      canvas.width = W; canvas.height = H;
      off.width = W; off.height = H;
      heroH = r.height || 1;
    }

    function source() {
      if (video && video.readyState >= 2 && !video.paused) return video;
      if (poster.complete && poster.naturalWidth) return poster;
      return null;
    }

    function drawCover(s) {
      var sw = s.videoWidth || s.naturalWidth;
      var sh = s.videoHeight || s.naturalHeight;
      if (!sw || !sh) return false;
      var sc = Math.max(W / sw, H / sh);
      var dw = sw * sc, dh = sh * sc;
      octx.drawImage(s, (W - dw) / 2, (H - dh) / 2, dw, dh);
      return true;
    }

    function frame() {
      raf = window.requestAnimationFrame(frame);
      if (document.hidden) return;
      var p = Math.min(1, window.scrollY / (heroH * 0.85));
      var calm = (1 - p) * (1 - p);
      var amp = calm * 3.4;
      if (amp < 0.18) { canvas.style.opacity = 0; return; }
      var s = source();
      if (!s || !drawCover(s)) { canvas.style.opacity = 0; return; }
      canvas.style.opacity = 1;
      t += 0.055;
      var slice = 3;
      for (var y = 0; y < H; y += slice) {
        var k = y / H;
        var dx = Math.sin(t * 1.9 + y * 0.045) * amp * (0.3 + 0.7 * k) +
                 Math.sin(t * 0.8 + y * 0.013) * amp * 0.45 * k;
        ctx.drawImage(off, 0, y, W, slice, dx, y, W, slice);
      }
    }

    function start() { if (!running) { running = true; raf = window.requestAnimationFrame(frame); } }
    function stop() { if (running) { running = false; window.cancelAnimationFrame(raf); canvas.style.opacity = 0; } }

    size();
    window.addEventListener('resize', function () { size(); });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { e.isIntersecting ? start() : stop(); });
      }, { threshold: 0.02 }).observe(hero);
    } else {
      start();
    }
  }

  /* ----------------------------------------------------------
     VIDEOS. Play in view, pause out of view. Battery is fuel.
  ---------------------------------------------------------- */
  function initVideos() {
    var vids = $$('video[data-io]');
    if (!vids.length) return;
    if (reduced) {
      vids.forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); });
      return;
    }
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) {
          var pr = v.play();
          if (pr && pr.catch) pr.catch(function () {});
        } else {
          v.pause();
        }
      });
    }, { threshold: 0.25 });
    vids.forEach(function (v) { io.observe(v); });
  }

  /* ----------------------------------------------------------
     SPEC-PLATE COUNTERS. Numbers tick when the plate is seen.
  ---------------------------------------------------------- */
  function animateCount(el) {
    var from = parseFloat(el.dataset.from || '0');
    var to = parseFloat(el.dataset.to || '0');
    var dec = parseInt(el.dataset.dec || '0', 10);
    var dur = 1400;
    var t0 = null;
    function step(now) {
      if (t0 === null) t0 = now;
      var k = Math.min(1, (now - t0) / dur);
      k = 1 - Math.pow(1 - k, 3);
      el.textContent = (from + (to - from) * k).toFixed(dec);
      if (k < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  function initCounters() {
    var els = $$('.count');
    if (!els.length || reduced || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { animateCount(e.target); io.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    els.forEach(function (el) {
      var dec = parseInt(el.dataset.dec || '0', 10);
      el.textContent = parseFloat(el.dataset.from || '0').toFixed(dec);
      io.observe(el);
    });
  }

  /* ----------------------------------------------------------
     SVG DIAL GAUGES. Moisture to 0. Friction to 0. Cool to MAX.
     Markup ships with needles at final rest, so no JS still
     reads true. JS winds them back, then lets them sweep.
  ---------------------------------------------------------- */
  function initGauges() {
    var gauges = $$('.gauge');
    if (!gauges.length || reduced || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var g = e.target;
        io.unobserve(g);
        window.requestAnimationFrame(function () {
          g.classList.add('live');
          g.style.setProperty('--deg', g.dataset.final);
        });
      });
    }, { threshold: 0.5 });
    gauges.forEach(function (g) {
      g.dataset.final = g.style.getPropertyValue('--deg').trim() || '0deg';
      g.style.setProperty('--deg', g.dataset.start || '0deg');
      io.observe(g);
    });
  }

  /* ----------------------------------------------------------
     SCIENCE DIAGRAM. Phases light up in sequence, loops run.
  ---------------------------------------------------------- */
  function initDiagram() {
    var dia = $('#flowDiagram');
    if (!dia) return;
    var phases = $$('.phase', dia);
    if (reduced) {
      phases.forEach(function (p) { p.classList.add('on'); });
      return;
    }
    if (!('IntersectionObserver' in window)) {
      dia.classList.add('live');
      phases.forEach(function (p) { p.classList.add('on'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.disconnect();
        dia.classList.add('live');
        phases.forEach(function (ph, i) {
          window.setTimeout(function () { ph.classList.add('on'); }, 300 + i * 650);
        });
      });
    }, { threshold: 0.35 });
    io.observe(dia);
  }

  /* ----------------------------------------------------------
     MODE SELECTOR. CSS :has does the heavy lifting. JS mirrors
     the state onto <body> for older engines and adds the
     readout flicker, because a machine should acknowledge you.
  ---------------------------------------------------------- */
  function initModes() {
    var radios = $$('input[name="mode"]');
    var readout = $('#readout');
    if (!radios.length) return;
    radios.forEach(function (r) {
      r.addEventListener('change', function () {
        document.body.setAttribute('data-variant', r.value);
        if (readout && !reduced) {
          readout.classList.remove('flick');
          void readout.offsetWidth;
          readout.classList.add('flick');
        }
      });
    });
  }

  /* ----------------------------------------------------------
     LEAD GENERATOR. No backend, no nonsense. Validate, then
     unlock the field manual and log the crate request.
  ---------------------------------------------------------- */
  function initManual() {
    var form = $('#manualForm');
    if (!form) return;
    var email = $('#email');
    var err = $('#formErr');
    var wrap = $('#formWrap');
    var success = $('#formSuccess');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var value = (email.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        err.hidden = false;
        email.setAttribute('aria-invalid', 'true');
        email.focus();
        return;
      }
      err.hidden = true;
      email.removeAttribute('aria-invalid');
      wrap.hidden = true;
      success.hidden = false;
      var link = success.querySelector('a');
      if (link) link.focus();
    });
  }

  /* ----------------------------------------------------------
     SCROLL CHOREOGRAPHY. GSAP + ScrollTrigger when available.
     Everything is a .from() so a missing CDN hides nothing.
  ---------------------------------------------------------- */
  function initChoreo() {
    if (reduced || !window.gsap || !window.ScrollTrigger) return;
    if (window.location.search.indexOf('static') !== -1) return;
    var gsap = window.gsap;
    gsap.registerPlugin(window.ScrollTrigger);

    /* Hero entrance. Skipped if the page boots in a background tab,
       so nothing ever waits around invisible. */
    if (!document.hidden) {
      gsap.timeline({ defaults: { ease: 'power3.out' } })
        .from('.hero .eyebrow', { y: 26, autoAlpha: 0, duration: 0.7 }, 0.15)
        .from('.hero-h1 .line', { y: 64, autoAlpha: 0, duration: 0.9, stagger: 0.12 }, '-=0.4')
        .from('.hero-sub', { y: 26, autoAlpha: 0, duration: 0.7 }, '-=0.5')
        .from('.hero-cta-row', { y: 20, autoAlpha: 0, duration: 0.6 }, '-=0.45')
        .from('.hero-plate', { y: 16, autoAlpha: 0, duration: 0.6 }, '-=0.4')
        .from('.scroll-cue', { autoAlpha: 0, duration: 0.8 }, '-=0.2');
    }

    /* Generic reveals */
    gsap.utils.toArray('[data-reveal]').forEach(function (el) {
      gsap.from(el, {
        y: 36, autoAlpha: 0, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 86%' }
      });
    });

    /* Grouped staggers */
    gsap.utils.toArray('[data-reveal-group]').forEach(function (group) {
      gsap.from(group.children, {
        y: 40, autoAlpha: 0, duration: 0.85, stagger: 0.13, ease: 'power3.out',
        scrollTrigger: { trigger: group, start: 'top 85%' }
      });
    });

    /* Stakes panels slide in from their corners */
    gsap.from('.panel-swamp', {
      x: -48, autoAlpha: 0, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: '.stakes-split', start: 'top 82%' }
    });
    gsap.from('.panel-dry', {
      x: 48, autoAlpha: 0, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: '.stakes-split', start: 'top 82%' }
    });

    /* Jobsite scene settles as you pass it */
    gsap.fromTo('.scene-img', { scale: 1.1 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.scene-frame', start: 'top bottom', end: 'bottom top', scrub: true }
    });

    /* Kit case drifts, slightly. It is heavy. */
    gsap.to('.kit-img', {
      yPercent: -7, ease: 'none',
      scrollTrigger: { trigger: '#kit', start: 'top bottom', end: 'bottom top', scrub: true }
    });

    /* Close slams in */
    gsap.from('.close h2', {
      scale: 0.9, autoAlpha: 0, duration: 0.9, ease: 'power2.out',
      scrollTrigger: { trigger: '.close', start: 'top 78%' }
    });
  }

  /* ----------------------------------------------------------
     IGNITION
  ---------------------------------------------------------- */
  function boot() {
    initNav();
    initTempRig();
    initShimmer();
    initVideos();
    initCounters();
    initGauges();
    initDiagram();
    initModes();
    initManual();
    initChoreo();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
