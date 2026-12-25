/* Decoration only: a dot grid that lights up near the cursor, and scroll reveals.
   The checker works the same if this file is missing. */
(function () {
  'use strict';
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.getElementById('grid');
  const ctx = canvas.getContext('2d');
  const GAP = 34, REACH = 170;
  let w, h, x = -999, y = -999, queued = false;

  // Draws only when something changes, so there is no idle animation loop.
  function draw() {
    queued = false;
    ctx.clearRect(0, 0, w, h);
    for (let gx = GAP / 2; gx < w; gx += GAP) {
      for (let gy = GAP / 2; gy < h; gy += GAP) {
        const near = Math.max(0, 1 - Math.hypot(gx - x, gy - y) / REACH);
        ctx.fillStyle = `rgba(${near ? '72,229,255' : '140,160,220'},${0.13 + near * 0.6})`;
        ctx.beginPath();
        ctx.arc(gx, gy, 1 + near * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * ratio; canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    queue();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => {
    if (calm.matches || e.pointerType === 'touch') return;
    x = e.clientX; y = e.clientY; queue();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { x = y = -999; queue(); });
  resize();

  if (calm.matches || !('IntersectionObserver' in window)) return;
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in-view');
      e.target.classList.remove('to-reveal');
      // Hand the transition back to the hover styles afterwards.
      setTimeout(() => e.target.classList.remove('in-view'), 600);
      seen.unobserve(e.target);
    }
  });
  for (const el of document.querySelectorAll('.specimen, .notes h2, .note-grid > div')) {
    el.classList.add('to-reveal');
    seen.observe(el);
  }
})();
