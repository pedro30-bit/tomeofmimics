document.addEventListener('DOMContentLoaded', () => {

  // ------ ICONES LUCIDE COM GRADIENTE ROTATÓRIO ------
  if (window.lucide) {
    lucide.createIcons();

    document.querySelectorAll('.feature-icon svg').forEach(svg => {
      svg.style.stroke = "url(#rotatingGradient)";
      svg.style.fill = "none"; // lucide é todo em stroke
      svg.style.strokeWidth = "2.2";
    });
  }

  // ------ SMOOTH SCROLL -------
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      const el = document.querySelector(id);
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // ------ STARS -------
  const starContainer = document.querySelector('.stars');
  if (starContainer) {
    const STAR_COUNT = 50;
    for (let i = 0; i < STAR_COUNT; i++) {
      const s = document.createElement('div');
      s.className = 'star';

      const size = Math.random() * 1.5 + 0.5;
      s.style.width = `${size}px`;
      s.style.height = `${size}px`;

      s.style.left = `${Math.random() * 100}%`;
      s.style.top = `${Math.random() * 100}%`;

      s.style.animationDuration = `${Math.random() * 1 + 1}s`;
      s.style.animationDelay = `${Math.random() * -2}s`;

      starContainer.appendChild(s);
    }
  }
});
