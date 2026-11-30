/* Mobile menu: same behavior as the live site and the other project pages. */
(function () {
  const hamburger = document.getElementById('hamburger');
  const menu = document.getElementById('mobileMenu');
  const overlay = document.getElementById('menuOverlay');
  if (!hamburger) return;

  function setMenu(open) {
    hamburger.classList.toggle('active', open);
    menu.classList.toggle('active', open);
    overlay.classList.toggle('active', open);
    hamburger.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  hamburger.addEventListener('click', () => setMenu(!menu.classList.contains('active')));
  overlay.addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
})();

/* Section rail. The line for the section you're reading turns long and yellow.
   On narrower screens the rail is hidden behind the "Sections" button, which opens it as a list. */
(function () {
  const toc = document.getElementById('toc');
  const toggle = document.getElementById('tocToggle');
  if (!toc) return;

  const links = Array.from(toc.querySelectorAll('a'));
  const targets = links.map((a) => document.querySelector(a.getAttribute('href')));

  // The highlighted line is the section you're reading: the last one whose top has passed a line a third of the way
  // down the screen. In the last screenful of the page that line slides down to the bottom, so the last sections
  // (which can't scroll up that far) still get highlighted. After you click a link (in the rail or the jump links
  // at the top), that section stays highlighted until you scroll yourself.
  let queued = false;
  let clicked = -1;
  function update() {
    queued = false;
    let current = 0;
    if (clicked >= 0) {
      current = clicked;
    } else {
      const h = window.innerHeight;
      const fromBottom = document.documentElement.scrollHeight - (window.scrollY + h);
      const near = Math.max(0, Math.min(1, 1 - fromBottom / h)); // 0 until the last screenful, 1 at the very end
      const line = h / 3 + near * (h * 2 / 3 - 8);
      targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top <= line) current = i; });
    }
    links.forEach((a, i) => {
      if (i === current) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  function queue() {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  // Any link on the page that jumps to one of the rail's sections.
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    const i = links.findIndex((l) => l.getAttribute('href') === a.getAttribute('href'));
    if (i >= 0) a.addEventListener('click', () => { clicked = i; update(); });
  });
  // Scrolling yourself hands the highlight back to the scroll position.
  const release = () => { if (clicked >= 0) { clicked = -1; queue(); } };
  ['wheel', 'touchstart'].forEach((e) => window.addEventListener(e, release, { passive: true }));
  window.addEventListener('keydown', (e) => { if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) release(); });
  update();

  function setOpen(open) {
    toc.classList.toggle('open', open);
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? 'Close' : 'Sections';
    }
  }
  if (toggle) toggle.addEventListener('click', () => setOpen(!toc.classList.contains('open')));
  links.forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
})();

/* Videos marked data-loop play by themselves, but only while they're on screen,
   so a page with several clips stays light. Their controls are hidden while they loop.
   People who ask for reduced motion, and older browsers, get a still frame and
   normal video controls instead. Videos without data-loop are left alone. */
(function () {
  const videos = Array.from(document.querySelectorAll('video[data-loop]'));
  if (!videos.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  videos.forEach((video) => video.removeAttribute('controls'));

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const playing = entry.target.play();
        if (playing) playing.catch(() => {});
      } else {
        entry.target.pause();
      }
    });
  }, { threshold: 0.05 });

  videos.forEach((video) => observer.observe(video));
})();

/* ============================================================
   QUICK VIEW: pictures inside <figure class="zoom"> open large when clicked.
   It grows smoothly out of where it sits on the page, and shrinks back when it's closed.
   The ‹ › buttons or the ← → keys move between pictures (no swiping). Esc, the ×, or a click anywhere closes it.
   The final recording at the top is left alone, and so is any video with its own play controls.
   ============================================================ */
(function () {
  const items = Array.from(document.querySelectorAll('main figure.zoom img'))
    .filter((el) => !el.closest('.hero-fig') && !(el.tagName === 'VIDEO' && el.hasAttribute('controls')));
  if (!items.length) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPEED = reduce ? 0 : 450;

  // The viewer, built once and reused.
  const view = document.createElement('div');
  view.className = 'qv';
  view.hidden = true;
  view.setAttribute('role', 'dialog');
  view.setAttribute('aria-modal', 'true');
  view.setAttribute('aria-label', 'Picture viewer');
  view.innerHTML =
    '<div class="qv-bg"></div><div class="qv-stage"></div>' +
    '<p class="qv-count"></p><p class="qv-cap"></p>' +
    '<button class="qv-btn qv-close" type="button" aria-label="Close">×</button>' +
    '<button class="qv-btn qv-prev" type="button" aria-label="Previous picture">‹</button>' +
    '<button class="qv-btn qv-next" type="button" aria-label="Next picture">›</button>';
  document.body.appendChild(view);
  const stage = view.querySelector('.qv-stage');
  const cap = view.querySelector('.qv-cap');
  const count = view.querySelector('.qv-count');

  let index = -1, current = null, busy = false;

  function captionFor(el) {
    const fig = el.closest('figure');
    const fc = fig && fig.querySelector('figcaption');
    if (fc) {
      const words = fc.cloneNode(true);
      words.querySelectorAll('a').forEach((a) => a.remove()); // links like "Open full size" aren't part of the caption
      return words.textContent.trim();
    }
    const card = el.closest('.card');
    const h = (card && card.querySelector('h3')) || (fig && fig.querySelector('h3, h4'));
    if (!h) return '';
    const t = h.cloneNode(true);
    t.querySelectorAll('.n').forEach((n) => n.remove());
    return t.textContent.trim();
  }

  function naturalSize(el) {
    const w = el.naturalWidth || el.videoWidth || +el.getAttribute('width') || 16;
    const h = el.naturalHeight || el.videoHeight || +el.getAttribute('height') || 9;
    return [w, h];
  }

  // Where the picture ends up: as large as the screen allows, leaving room for the caption.
  function targetRect(el) {
    const [w, h] = naturalSize(el);
    const s = Math.min((innerWidth * 0.9) / w, (innerHeight - 140) / h);
    const tw = w * s, th = h * s;
    return { left: (innerWidth - tw) / 2, top: (innerHeight - th) / 2 - 10, width: tw, height: th };
  }

  function place(node, r) {
    node.style.left = r.left + 'px'; node.style.top = r.top + 'px';
    node.style.width = r.width + 'px'; node.style.height = r.height + 'px';
  }

  function copyOf(el) {
    let c;
    if (el.tagName === 'VIDEO') {
      c = document.createElement('video');
      c.src = el.currentSrc || el.src;
      c.muted = true; c.loop = true; c.playsInline = true; c.autoplay = true;
    } else {
      c = document.createElement('img');
      c.src = el.currentSrc || el.src;
      c.alt = el.alt || '';
    }
    c.className = 'qv-media';
    c.style.objectPosition = getComputedStyle(el).objectPosition;
    c.style.borderRadius = getComputedStyle(el).borderTopLeftRadius; // same corners as on the page
    return c;
  }

  // Rounded pictures keep their rounded corners when open, growing a little with the picture.
  function corners(node, el) {
    const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    node.style.borderRadius = r ? Math.min(28, Math.max(r, r * targetRect(el).width / (el.getBoundingClientRect().width || 1))) + 'px' : '0';
  }

  // Dense boards: a second click zooms in so the small text can be read; scroll to move around.
  function canZoom(el) { return naturalSize(el)[0] > targetRect(el).width * 1.35; }
  function unzoom() {
    if (!view.classList.contains('is-zoomed')) return false;
    view.classList.remove('is-zoomed');
    stage.scrollTo(0, 0);
    place(current, targetRect(items[index]));
    return true;
  }
  function zoom(e) {
    const el = items[index], from = current.getBoundingClientRect();
    const [w, h] = naturalSize(el);
    const zw = Math.min(w, Math.max(innerWidth * 1.5, from.width * 2.6)), zh = zw * h / w;
    const fx = (e.clientX - from.left) / from.width, fy = (e.clientY - from.top) / from.height;
    view.classList.add('is-zoomed');
    place(current, { left: Math.max(0, (innerWidth - zw) / 2), top: Math.max(0, (innerHeight - zh) / 2), width: zw, height: zh });
    stage.scrollTo(Math.max(0, (innerWidth - zw) / 2) + fx * zw - e.clientX, Math.max(0, (innerHeight - zh) / 2) + fy * zh - e.clientY);
  }

  function label(i) {
    cap.textContent = captionFor(items[i]);
    count.textContent = (i + 1) + ' / ' + items.length;
  }

  function open(i) {
    if (busy || index >= 0) return;
    index = i;
    const el = items[i];
    current = copyOf(el);
    current.classList.toggle('qv-can-zoom', canZoom(el));
    place(current, el.getBoundingClientRect());
    stage.replaceChildren(current);
    label(i);
    view.hidden = false;
    document.documentElement.classList.add('qv-lock');
    el.style.visibility = 'hidden';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      view.classList.add('is-open');
      place(current, targetRect(el));
      corners(current, el);
    }));
    view.querySelector('.qv-close').focus({ preventScroll: true });
  }

  function close() {
    if (busy || index < 0) return;
    busy = true;
    unzoom();
    const el = items[index];
    current.style.borderRadius = getComputedStyle(el).borderTopLeftRadius;
    const r = el.getBoundingClientRect();
    const onScreen = r.bottom > 0 && r.top < innerHeight;
    view.classList.remove('is-open');
    if (onScreen) place(current, r); else current.classList.add('qv-swap');
    setTimeout(() => {
      view.hidden = true;
      stage.replaceChildren();
      el.style.visibility = '';
      document.documentElement.classList.remove('qv-lock');
      el.focus({ preventScroll: true });
      index = -1; busy = false;
    }, SPEED);
  }

  function go(step) {
    if (busy || index < 0) return;
    unzoom();
    items[index].style.visibility = '';
    index = (index + step + items.length) % items.length;
    const el = items[index];
    const next = copyOf(el);
    next.classList.add('qv-swap');
    place(next, targetRect(el));
    corners(next, el);
    next.classList.toggle('qv-can-zoom', canZoom(el));
    stage.replaceChildren(next);
    current = next;
    label(index);
    el.style.visibility = 'hidden';
    requestAnimationFrame(() => requestAnimationFrame(() => next.classList.remove('qv-swap')));
  }

  items.forEach((el, i) => {
    el.classList.add('qv-item');
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'Open full screen: ' + (el.alt || el.getAttribute('aria-label') || captionFor(el) || 'picture'));
    el.addEventListener('click', (e) => { e.preventDefault(); open(i); });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); }
    });
  });

  view.querySelector('.qv-bg').addEventListener('click', close);
  stage.addEventListener('click', (e) => {
    if (index < 0 || busy) return;
    if (e.target !== current) { close(); return; }
    if (unzoom()) return;
    if (canZoom(items[index])) zoom(e); else close();
  });
  view.querySelector('.qv-close').addEventListener('click', close);
  view.querySelector('.qv-prev').addEventListener('click', () => go(-1));
  view.querySelector('.qv-next').addEventListener('click', () => go(1));
  document.addEventListener('keydown', (e) => {
    if (index < 0) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
  });
  window.addEventListener('resize', () => { if (index >= 0 && current) { view.classList.remove('is-zoomed'); place(current, targetRect(items[index])); } });
})();

/* ============================================================
   PLAY / PAUSE CURSOR: for videos marked data-pp.
   They play by themselves, silently, while they're on screen. Hovering shows a round pause button
   as the cursor. A click pauses the video and the cursor turns into a play button. Enter or Space
   does the same from the keyboard. A video stays paused until the viewer plays it again.
   These videos don't open full screen, because a click pauses them instead.
   These videos never play sound. For a video with sound, leave data-pp off and keep controls.
   People who ask for reduced motion keep normal video controls instead.
   ============================================================ */
document.addEventListener('DOMContentLoaded', function () {
  const videos = Array.from(document.querySelectorAll('video[data-pp]'));
  if (!videos.length) return;

  // No sound, ever: every one of these videos starts muted, and if anything turns
  // the sound on (even the volume control in a browser's own player), it goes straight back off.
  videos.forEach((video) => {
    video.defaultMuted = true;
    video.muted = true;
    video.addEventListener('volumechange', () => { if (!video.muted) video.muted = true; });
  });

  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const pausedByViewer = new Set();

  function play(video) {
    const playing = video.play();
    if (playing) playing.catch(() => {});
  }

  function toggle(video) {
    if (video.paused) {
      pausedByViewer.delete(video);
      video.classList.remove('is-paused');
      play(video);
    } else {
      pausedByViewer.add(video);
      video.classList.add('is-paused');
      video.pause();
    }
  }

  videos.forEach((video) => {
    video.removeAttribute('controls');
    video.muted = true;
    video.tabIndex = 0;
    video.setAttribute('role', 'button');
    video.setAttribute('aria-label', (video.getAttribute('aria-label') || 'Video') + ' Click or press Enter to pause or play.');
    video.addEventListener('click', () => toggle(video));
    video.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle(video);
      }
    });
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && !pausedByViewer.has(entry.target)) play(entry.target);
      else entry.target.pause();
    });
  }, { threshold: 0.05 });

  videos.forEach((video) => observer.observe(video));
});


/* ============================================================
   HEADER VIDEO: the marketing video plays by itself, muted, on a loop (browsers only allow autoplay without sound).
   Hovering, or tabbing to it, shows small controls: pause or play, sound on or off, and volume. A click on the video
   pauses or plays it. It pauses while it's off screen and carries on when it's back, unless the viewer paused it.
   People who ask for reduced motion see the still picture and a play button instead.
   ============================================================ */
(function () {
  const box = document.querySelector('.hero-video');
  if (!box) return;
  const video = box.querySelector('video');
  const playBtn = box.querySelector('.hv-play'), soundBtn = box.querySelector('.hv-sound'), vol = box.querySelector('.hv-vol');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pausedByViewer = reduce;
  let level = 0.8; // the volume used when the sound is turned on

  function sync() {
    box.classList.toggle('is-paused', video.paused);
    playBtn.setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
    const silent = video.muted || video.volume === 0;
    box.classList.toggle('is-muted', silent);
    soundBtn.setAttribute('aria-label', silent ? 'Turn sound on' : 'Turn sound off');
    vol.value = silent ? 0 : video.volume;
  }
  function play() { const p = video.play(); if (p) p.catch(sync); }
  function toggle() {
    if (video.paused) { pausedByViewer = false; play(); } else { pausedByViewer = true; video.pause(); }
  }

  video.muted = true;
  video.defaultMuted = true;
  if (reduce) { video.removeAttribute('autoplay'); video.pause(); }
  video.addEventListener('click', toggle);
  playBtn.addEventListener('click', toggle);
  soundBtn.addEventListener('click', () => {
    if (video.muted || video.volume === 0) { video.volume = level; video.muted = false; }
    else video.muted = true;
  });
  vol.addEventListener('input', () => {
    const v = +vol.value;
    if (v > 0) { level = v; video.volume = v; video.muted = false; } else video.muted = true;
  });
  ['play', 'pause', 'volumechange'].forEach((e) => video.addEventListener(e, sync));

  // The video is taller than what's left of a laptop screen, so keep the controls at the bottom of the part you can see.
  const bar = box.querySelector('.hv-controls');
  let queued = false;
  function place() {
    queued = false;
    const r = box.getBoundingClientRect();
    const hidden = Math.max(0, r.bottom - window.innerHeight);
    bar.style.bottom = (Math.min(hidden, Math.max(0, r.height - 76)) + (window.innerWidth <= 700 ? 10 : 16)) + 'px';
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  place();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { if (!pausedByViewer) play(); }
      else if (!video.paused) video.pause();
    }), { threshold: 0.2 }).observe(video);
  } else if (!reduce) play();
  sync();
})();
