// ===== Меню =====
(function () {
  var btn = document.getElementById('menu-btn');
  var nav = document.getElementById('mobile-nav');
  if (!btn || !nav) return;

  btn.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    btn.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      nav.classList.remove('open');
      btn.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
    });
  });
})();

// ===== Шапка при прокрутке =====
(function () {
  var header = document.getElementById('header');
  if (!header) return;
  var onScroll = function () {
    header.classList.toggle('is-scrolled', window.scrollY > 10);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

// ===== AOS (анимации при появлении) =====
(function () {
  if (window.AOS) {
    window.AOS.init({ once: true, offset: 60, duration: 800 });
    window.__aosReady = true;
  }
})();

// ===== Вращение компьютера при прокрутке =====
(function () {
  var rotor = document.getElementById('pcRotor');
  if (!rotor) return;

  var current = 0;
  var target = 0;

  function tick() {
    current += (target - current) * 0.12;
    rotor.style.transform = 'rotateY(' + current.toFixed(2) + 'deg)';
    requestAnimationFrame(tick);
  }
  tick();

  window.addEventListener('scroll', function () {
    target = Math.min(window.scrollY / 8, 180);
  }, { passive: true });
})();
