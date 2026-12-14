(function () {
  'use strict';

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var header = document.getElementById('header');
  var menuBtn = document.getElementById('menu-btn');
  var mobileNav = document.getElementById('mobile-nav');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a[data-nav]'));

  /* ---------- AOS ---------- */
  if (window.AOS) {
    window.AOS.init({
      duration: 800,
      easing: 'ease-out-cubic',
      once: true,
      offset: 60,
      disable: reducedMotion
    });
  } else {
    document.documentElement.classList.add('no-aos');
  }
  window.__aosReady = true;

  /* ---------- mobile menu ---------- */
  function setMenu(open) {
    if (!menuBtn || !mobileNav) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    mobileNav.classList.toggle('is-open', open);
    if (header) header.classList.toggle('menu-open', open);
  }

  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
    });

    mobileNav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setMenu(false);
    });

    document.addEventListener('click', function (event) {
      if (header && !header.contains(event.target)) setMenu(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menuBtn.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024) setMenu(false);
    });
  }

  /* ---------- scroll offset + header state + scrollspy ---------- */
  var servicesSection = document.getElementById('services');
  var ticking = false;

  function syncScrollPadding() {
    if (!header) return;
    document.documentElement.style.scrollPaddingTop = (header.offsetHeight + 14) + 'px';
  }

  function updateOnScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;

    if (header) header.classList.toggle('is-scrolled', y > 16);

    if (servicesSection && navLinks.length) {
      var line = y + (header ? header.offsetHeight : 0) + 140;
      var current = line >= servicesSection.offsetTop ? 'services' : 'top';
      navLinks.forEach(function (link) {
        link.classList.toggle('is-active', link.getAttribute('data-nav') === current);
      });
    }
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateOnScroll);
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', syncScrollPadding);
  syncScrollPadding();
  updateOnScroll();

  /* ---------- ambient parallax ---------- */
  var ambient = document.querySelector('.ambient');
  if (ambient && !reducedMotion && window.matchMedia('(pointer: fine)').matches) {
    var frame = 0;
    var targetX = 0;
    var targetY = 0;

    window.addEventListener('pointermove', function (event) {
      targetX = (event.clientX / window.innerWidth - 0.5) * -2;
      targetY = (event.clientY / window.innerHeight - 0.5) * -2;

      if (!frame) {
        frame = window.requestAnimationFrame(function () {
          frame = 0;
          ambient.style.setProperty('--mx', targetX.toFixed(3));
          ambient.style.setProperty('--my', targetY.toFixed(3));
        });
      }
    }, { passive: true });
  }
})();
