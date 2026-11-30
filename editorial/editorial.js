/* Mobile menu: same behavior as the live site and the Together, Together page. */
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

/* The two live pieces run only while they're on screen, so the page stays light.
   Each is a separate page inside a frame, so the page asks it by message. */
(function () {
  if (!('IntersectionObserver' in window)) return;

  document.querySelectorAll('iframe[data-live]').forEach((frame) => {
    let onScreen = false;
    function tell() {
      if (frame.contentWindow) frame.contentWindow.postMessage(onScreen ? 'live:play' : 'live:pause', '*');
    }

    frame.addEventListener('load', tell);
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      tell();
    }, { threshold: 0.05 }).observe(frame);
  });
})();
