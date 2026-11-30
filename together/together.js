/* Mobile menu: same behavior as the live site and the Echo page. */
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

/* Videos play only while on screen, so a page with several loops stays light.
   Clicking a video, or pressing Enter or Space on it, pauses or resumes that video,
   and it stays paused until the viewer resumes it. There's no button on screen:
   the is-paused class switches the hover cursor between pause and play.
   People who ask for reduced motion, and browsers without this feature, keep
   still frames and normal video controls instead of autoplay. */
(function () {
  const videos = Array.from(document.querySelectorAll('video[data-loop]'));
  if (!videos.length || !('IntersectionObserver' in window)) return;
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
    video.tabIndex = 0;
    video.setAttribute('role', 'button');
    video.setAttribute('aria-label', video.getAttribute('aria-label') + ' Click or press Enter to pause or play.');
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
})();
