/* Echo's cover video plays silently on a loop while it's on screen and pauses when it isn't.
   People who ask for reduced motion see the still picture instead. */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('video[data-auto]').forEach((video) => {
    video.muted = true;
    if (reduce) { video.removeAttribute('autoplay'); video.pause(); return; }
    const play = () => { if (video.dataset.hold === '1') return; const p = video.play(); if (p) p.catch(() => {}); };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? play() : video.pause())), { threshold: 0.1 }).observe(video);
    } else play();
  });
})();

/* Belt and braces: if a browser ever stops a cover at its end instead of looping, start it again. */
document.querySelectorAll('video[data-auto]').forEach((v) => v.addEventListener('ended', () => { v.currentTime = 0; const p = v.play(); if (p) p.catch(() => {}); }));
