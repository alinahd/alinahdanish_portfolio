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

  // v10, the same as the Echo page: the highlighted line is the section you're reading, the last one whose top has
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
