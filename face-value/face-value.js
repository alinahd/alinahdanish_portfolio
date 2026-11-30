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

  // The same as the Echo and Still Warm pages: the highlighted line is the section you're reading, the last one whose top has
  // passed a line a third of the way down the screen. In the last screenful of the page that line slides down to the
  // bottom, so the last sections (which can't scroll up that far) still get highlighted. After you click a link
  // (in the rail or the jump links at the top), that section stays highlighted until you scroll yourself.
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
   QUICK VIEW: click any picture or clip on the page to open it full screen.
   It grows smoothly out of where it sits on the page, and shrinks back when it's closed.
   The ‹ › buttons or the ← → keys move between pictures. Esc, the ×, or a click anywhere closes it.
   The final recording at the top is left alone, and so is any video with its own play controls.
   Paste this whole block at the end of face-value.js. It works with the block at the end of face-value.css.
   ============================================================ */
(function () {
  const items = Array.from(document.querySelectorAll('main figure img, main figure video'))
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
    if (fc) return fc.textContent.trim();
    const card = el.closest('.card');
    const h = card && card.querySelector('h3');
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
    return c;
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
    place(current, el.getBoundingClientRect());
    stage.replaceChildren(current);
    label(i);
    view.hidden = false;
    document.documentElement.classList.add('qv-lock');
    el.style.visibility = 'hidden';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      view.classList.add('is-open');
      place(current, targetRect(el));
    }));
    view.querySelector('.qv-close').focus({ preventScroll: true });
  }

  function close() {
    if (busy || index < 0) return;
    busy = true;
    const el = items[index];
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
    items[index].style.visibility = '';
    index = (index + step + items.length) % items.length;
    const el = items[index];
    const next = copyOf(el);
    next.classList.add('qv-swap');
    place(next, targetRect(el));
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
  stage.addEventListener('click', close);
  view.querySelector('.qv-close').addEventListener('click', close);
  view.querySelector('.qv-prev').addEventListener('click', () => go(-1));
  view.querySelector('.qv-next').addEventListener('click', () => go(1));
  document.addEventListener('keydown', (e) => {
    if (index < 0) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
  });
  // On a phone, swipe left or right to move between pictures.
  let touchX = null;
  view.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  view.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 50) { e.preventDefault(); go(dx < 0 ? 1 : -1); }
  });
  window.addEventListener('resize', () => { if (index >= 0 && current) place(current, targetRect(items[index])); });
})();

/* ============================================================
   PLAY / PAUSE CURSOR: for videos marked data-pp (the testing clips and the five transitions).
   They play by themselves, silently, while they're on screen. Hovering shows a round pause button
   as the cursor. A click pauses the video and the cursor turns into a play button. Enter or Space
   does the same from the keyboard. A video stays paused until the viewer plays it again.
   These videos don't open full screen, because a click pauses them instead.
   None of these videos ever plays sound.
   People who ask for reduced motion keep normal video controls instead.
   Paste this whole block at the end of face-value.js.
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
