/* BACK TO TOP: a small white button (bottom left) that appears when you're near the bottom of a long page,
   and takes you back to the top. Used on the home page and every project page. */
(function () {
  var css = '' +
    '.to-top{position:fixed;left:16px;bottom:16px;z-index:900;display:inline-flex;align-items:center;gap:8px;' +
    'padding:11px 18px;border:0;border-radius:99px;background:#fff;color:#000;cursor:pointer;' +
    'font:500 14px/1 "Public Sans",-apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:-0.005em;' +
    'box-shadow:0 4px 18px rgba(0,0,0,.45);opacity:0;transform:translateY(8px);pointer-events:none;' +
    'transition:opacity .25s ease,transform .25s ease}' +
    '.to-top.show{opacity:1;transform:none;pointer-events:auto}' +
    '.to-top:hover{background:#e9e9e9}' +
    '.to-top:focus-visible{outline:2px solid #fff;outline-offset:3px}' +
    '@media (prefers-reduced-motion:reduce){.to-top{transition:none}}' +
    '@media print{.to-top{display:none}}';
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.setAttribute('aria-label', 'Back to the top of the page');
  btn.innerHTML = 'Back to top <span aria-hidden="true">&uarr;</span>';
  document.body.appendChild(btn);

  var queued = false;
  function update() {
    queued = false;
    var h = window.innerHeight;
    var total = document.documentElement.scrollHeight;
    var fromBottom = total - (window.scrollY + h);
    // Only on pages longer than two screens, and only in the last stretch of the page.
    var show = total > h * 2 && fromBottom < h * 1.2;
    btn.classList.toggle('show', show);
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  window.addEventListener('load', queue);
  update();

  btn.addEventListener('click', function () {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    var first = document.querySelector('h1, main, body');
    if (first && first.focus) { first.setAttribute('tabindex', '-1'); first.focus({ preventScroll: true }); }
  });
})();
