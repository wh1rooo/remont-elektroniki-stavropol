(() => {
  'use strict';

  const doc = document.documentElement;
  doc.classList.add('js');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const money = (n) => `${n} ₽`;
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const SERVICES = [
    {
      id: 'phone', name: 'Смартфоны и планшеты', cat: 'Экран · аккумулятор · разъёмы', priceLabel: 'от 1 500 ₽', shape: 'phone',
      desc: 'Замена экранов, аккумуляторов и разъёмов, чистка после влаги, пайка плат. Скажу, что имеет смысл ремонтировать, а что — нет.',
      diag: '0 ₽ при ремонте', term: '1–2 дня', price: 'от 1 500 ₽'
    },
    {
      id: 'laptop', name: 'Ноутбуки и ПК', cat: 'Питание · перегрев · клавиатура', priceLabel: 'от 2 000 ₽', shape: 'laptop',
      desc: 'Не включается, перегревается, шумит, не держит заряд — найду причину и починю. Чистка от пыли и замена термопасты — отдельная услуга.',
      diag: '0 ₽ при ремонте', term: '1–3 дня', price: 'от 2 000 ₽'
    },
    {
      id: 'tv', name: 'Телевизоры и мониторы', cat: 'Подсветка · платы · питание', priceLabel: 'от 2 500 ₽', shape: 'monitor',
      desc: 'Нет изображения, полосы на экране, не работает подсветка. Ремонтирую блоки питания и платы, подбираю совместимые детали.',
      diag: '0 ₽ при ремонте', term: '2–4 дня', price: 'от 2 500 ₽'
    },
    {
      id: 'diag', name: 'Диагностика и пайка', cat: 'Платы · микросхемы · разъёмы', priceLabel: '0 ₽ при ремонте', shape: 'chip',
      desc: 'Разберу, проверю питание и плату, назову причину и точную стоимость. Пайка микросхем и разъёмов, замена компонентов.',
      diag: '0 ₽ при ремонте', term: 'в день обращения', price: '0 ₽ при ремонте'
    }
  ];

  const $ = (id) => document.getElementById(id);
  const header = $('header');
  const burger = $('burger');
  const mobileMenu = $('mobileMenu');
  const navLinks = Array.from(document.querySelectorAll('.nav a[data-nav]'));
  const scrollBar = $('scrollBar');
  const scrollHint = document.querySelector('.scroll-hint');
  const heroWord = $('heroWord');
  const catalogEl = $('services');
  const featuresEl = $('features');
  const howEl = $('how');
  const dockAnchor = document.querySelector('[data-dock]');
  const toastEl = $('toast');

  let lenis = null;
  let menuOpen = false;
  let drawerOpen = false;
  let modalOpen = false;
  let lastFocus = null;

  /* ---------- scroll lock ---------- */

  function syncLock() {
    const locked = menuOpen || drawerOpen || modalOpen;
    document.body.classList.toggle('is-locked', locked);
    if (lenis) {
      if (locked) lenis.stop();
      else lenis.start();
    }
  }

  /* ---------- toast ---------- */

  let toastTimer = 0;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-visible'), 2400);
  }

  /* ---------- mobile menu ---------- */

  function setMenu(open) {
    if (!burger || !mobileMenu) return;
    menuOpen = open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    mobileMenu.classList.toggle('is-open', open);
    mobileMenu.setAttribute('aria-hidden', String(!open));
    syncLock();
  }

  function closeMenu() {
    if (menuOpen) setMenu(false);
  }

  if (burger && mobileMenu) {
    burger.addEventListener('click', () => setMenu(!menuOpen));
    mobileMenu.addEventListener('click', (event) => {
      if (event.target.closest('a')) closeMenu();
    });
  }

  /* ---------- lead modal ---------- */

  const modal = $('leadModal');
  const modalBody = $('modalBody');
  let leadOpenedAt = 0;

  function currentService() {
    return SERVICES[typeof activeModel === 'number' ? activeModel : 0] || SERVICES[0];
  }

  function leadText(data) {
    return 'Заявка на ремонт\nИмя: ' + data.name + '\nТелефон: ' + data.phone + '\nУслуга: ' + data.service + '\nПроблема: ' + data.problem;
  }

  function setFieldError(input, errorId, invalid) {
    if (input) input.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    const err = $(errorId);
    if (err) err.classList.toggle('is-visible', !!invalid);
  }

  function renderLeadForm() {
    const service = currentService();
    if (!modalBody) return;
    modalBody.innerHTML =
      '<p class="micro"><i>[ ЗАЯВКА ]</i> — РЕМОНТ</p>' +
      '<h3 id="modalTitle">Опишите проблему</h3>' +
      '<p class="modal-lead">Перезвоню в рабочее время (Пн–Сб, 09:00–19:00) и подскажу, что делать дальше.</p>' +
      '<div class="lead-service"><span>' + service.name + '</span><b>' + service.priceLabel + '</b></div>' +
      '<form id="leadForm" novalidate>' +
        '<label class="field"><span>Как вас зовут</span><input type="text" id="leadName" name="name" autocomplete="name" placeholder="Иван" required aria-describedby="leadNameError"><em class="field-error" id="leadNameError">Укажите имя — хотя бы две буквы.</em></label>' +
        '<label class="field"><span>Телефон для связи</span><input type="tel" id="leadPhone" name="phone" autocomplete="tel" inputmode="tel" placeholder="+7 (962) 000-00-00" required aria-describedby="leadPhoneError"><em class="field-error" id="leadPhoneError">Проверьте номер: нужно 10–11 цифр.</em></label>' +
        '<label class="field"><span>Что случилось с техникой</span><textarea id="leadProblem" name="problem" rows="3" placeholder="Например: ноутбук не включается после заливки. Модель: ..." required aria-describedby="leadProblemError"></textarea><em class="field-error" id="leadProblemError">Опишите проблему в двух словах — например, «не включается».</em></label>' +
        '<div class="hp" aria-hidden="true"><label for="leadCompany">Компания</label><input type="text" id="leadCompany" name="company" tabindex="-1" autocomplete="off"></div>' +
        '<label class="consent"><input type="checkbox" id="leadConsent" name="consent" required aria-describedby="leadConsentError"><span>Согласен на обработку персональных данных. Без спама — только ответ по заявке.</span></label>' +
        '<em class="field-error" id="leadConsentError">Без согласия не смогу принять заявку.</em>' +
        '<button class="btn btn-light btn-block" type="submit" id="leadSubmit">Отправить заявку <span class="arrow" aria-hidden="true">→</span></button>' +
        '<p class="cart-note">Или напишите: <a href="https://wa.me/79620000000" target="_blank" rel="noopener noreferrer">WhatsApp</a> · <a href="https://t.me/schema26" target="_blank" rel="noopener noreferrer">Telegram</a> · <a href="tel:+79620000000">позвоните</a></p>' +
      '</form>';

    const form = $('leadForm');
    const nameInput = $('leadName');
    const phoneInput = $('leadPhone');
    const problemInput = $('leadProblem');
    const consentInput = $('leadConsent');
    const honey = $('leadCompany');
    if (!form || !nameInput || !phoneInput || !problemInput || !consentInput) return;

    const validateName = () => nameInput.value.trim().length >= 2;
    const validatePhone = () => {
      const digits = phoneInput.value.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 11;
    };
    const validateProblem = () => problemInput.value.trim().length >= 5;

    nameInput.addEventListener('input', () => { if (nameInput.getAttribute('aria-invalid') === 'true' && validateName()) setFieldError(nameInput, 'leadNameError', false); });
    phoneInput.addEventListener('input', () => { if (phoneInput.getAttribute('aria-invalid') === 'true' && validatePhone()) setFieldError(phoneInput, 'leadPhoneError', false); });
    problemInput.addEventListener('input', () => { if (problemInput.getAttribute('aria-invalid') === 'true' && validateProblem()) setFieldError(problemInput, 'leadProblemError', false); });
    consentInput.addEventListener('change', () => { if (consentInput.checked) setFieldError(consentInput, 'leadConsentError', false); });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const okName = validateName();
      const okPhone = validatePhone();
      const okProblem = validateProblem();
      const okConsent = consentInput.checked;

      setFieldError(nameInput, 'leadNameError', !okName);
      setFieldError(phoneInput, 'leadPhoneError', !okPhone);
      setFieldError(problemInput, 'leadProblemError', !okProblem);
      setFieldError(consentInput, 'leadConsentError', !okConsent);

      let firstInvalid = null;
      if (!okName) firstInvalid = nameInput;
      else if (!okPhone) firstInvalid = phoneInput;
      else if (!okProblem) firstInvalid = problemInput;
      else if (!okConsent) firstInvalid = consentInput;
      if (firstInvalid) { firstInvalid.focus(); return; }

      const data = {
        name: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        problem: problemInput.value.trim(),
        service: service.name,
        company: honey ? honey.value : '',
        consent: 'да',
        elapsed: Date.now() - leadOpenedAt,
        page: window.location.href
      };

      if (data.company !== '') {
        renderLeadSuccess(data);
        return;
      }

      const finish = (ok) => { if (ok) renderLeadSuccess(data); else renderLeadFallback(data); };

      if (window.location.protocol === 'file:' || !window.fetch) {
        finish(false);
        return;
      }

      const submit = $('leadSubmit');
      if (submit) { submit.disabled = true; submit.textContent = 'Отправляю…'; }

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 10000) : 0;

      fetch('send.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          phone: data.phone,
          problem: 'Услуга: ' + data.service + '. ' + data.problem,
          company: data.company,
          consent: data.consent,
          elapsed: data.elapsed,
          page: data.page
        }),
        signal: controller ? controller.signal : undefined
      }).then((response) => {
        if (timer) window.clearTimeout(timer);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      }).then((json) => finish(!!(json && json.ok))).catch(() => {
        if (timer) window.clearTimeout(timer);
        finish(false);
      });
    });
  }

  function renderLeadSuccess(data) {
    if (!modalBody) return;
    modalBody.innerHTML =
      '<div class="modal-success">' +
        '<span class="check-ok" aria-hidden="true">✓</span>' +
        '<p class="micro"><i>[ ЗАЯВКА ]</i> — ПРИНЯТО</p>' +
        '<h3>Заявка отправлена</h3>' +
        '<p>Спасибо, ' + escapeHtml(data.name) + '! Перезвоню в рабочее время: Пн–Сб с 09:00 до 19:00. Если вопрос срочный — звоните, так быстрее.</p>' +
        '<a class="btn btn-light btn-block" href="tel:+79620000000">Позвонить сейчас</a>' +
        '<button class="btn btn-ghost btn-block" type="button" data-close-modal>Понятно</button>' +
      '</div>';
    toast('Заявка отправлена');
  }

  function renderLeadFallback(data) {
    if (!modalBody) return;
    const text = leadText(data);
    const wa = 'https://wa.me/79620000000?text=' + encodeURIComponent(text);
    const tg = 'https://t.me/schema26';
    const mail = 'mailto:master@schema26.ru?subject=' + encodeURIComponent('Заявка на ремонт') + '&body=' + encodeURIComponent(text);

    modalBody.innerHTML =
      '<div class="modal-success">' +
        '<p class="micro"><i>[ ЗАЯВКА ]</i> — ПОЧТИ ГОТОВО</p>' +
        '<h3>Отправьте в один тап</h3>' +
        '<p>Автоматическая отправка сейчас недоступна. Текст заявки уже готов — выберите удобный способ:</p>' +
        '<div class="fallback-actions">' +
          '<a class="btn btn-light btn-block" href="' + wa + '" target="_blank" rel="noopener noreferrer">Отправить в WhatsApp</a>' +
          '<a class="btn btn-ghost btn-block" href="' + tg + '" target="_blank" rel="noopener noreferrer">Открыть Telegram</a>' +
          '<button class="btn btn-ghost btn-block" type="button" id="copyLead">Скопировать текст заявки</button>' +
        '</div>' +
        '<p class="modal-lead">Или позвоните: <a href="tel:+79620000000">+7 (962) 000-00-00</a></p>' +
        '<button class="btn btn-light btn-block" type="button" data-close-modal>Закрыть</button>' +
      '</div>';

    const copyBtn = $('copyLead');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => {
            copyBtn.textContent = 'Текст скопирован';
            toast('Текст заявки скопирован');
          }).catch(() => { copyBtn.textContent = 'Выделите текст вручную'; });
        } else {
          copyBtn.textContent = 'Выделите текст вручную';
        }
      });
    }
  }

  function openLeadModal() {
    if (!modal || !modalBody) return;
    lastFocus = document.activeElement;
    leadOpenedAt = Date.now();
    closeMenu();
    modalOpen = true;
    renderLeadForm();
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    syncLock();
    const first = $('leadName');
    if (first) first.focus();
  }

  function closeLeadModal() {
    if (!modalOpen) return;
    modalOpen = false;
    if (modal) {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
    }
    syncLock();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  if (modal) {
    modal.addEventListener('click', (event) => {
      if (event.target.closest('[data-close-modal]')) closeLeadModal();
    });
    const modalClose = $('modalClose');
    if (modalClose) modalClose.addEventListener('click', closeLeadModal);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (modalOpen) closeLeadModal();
    else if (menuOpen) { closeMenu(); if (burger) burger.focus(); }
  });

  document.querySelectorAll('[data-open-lead]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (menuOpen) closeMenu();
      openLeadModal();
    });
  });

  /* ---------- smooth scroll (Lenis) + anchors ---------- */

  if (window.Lenis && !reduced) {
    try {
      lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true });
      const raf = (time) => {
        lenis.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    } catch (err) {
      lenis = null;
    }
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const hash = link.getAttribute('href');
    if (!hash) return;
    const target = hash === '#top' ? document.body : document.querySelector(hash);
    if (!target) return;

    event.preventDefault();
    closeMenu();

    if (lenis) {
      if (hash === '#top') lenis.scrollTo(0, { duration: 1.5 });
      else lenis.scrollTo(target, { offset: -(header ? header.offsetHeight : 64) - 4, duration: 1.45 });
    } else {
      const top = hash === '#top' ? 0 : target.getBoundingClientRect().top + (window.scrollY || 0) - (header ? header.offsetHeight : 64) - 4;
      window.scrollTo({ top: Math.max(top, 0), behavior: reduced ? 'auto' : 'smooth' });
    }
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', hash === '#top' ? window.location.pathname + window.location.search : hash);
    }
  });

  /* ---------- custom cursor ---------- */

  if (finePointer && !reduced) {
    const cursor = $('cursor');
    if (cursor) {
      doc.classList.add('has-cursor');
      let mx = window.innerWidth / 2;
      let my = window.innerHeight / 2;
      let cx = mx;
      let cy = my;
      let shown = false;

      window.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return;
        mx = event.clientX;
        my = event.clientY;
        if (!shown) {
          shown = true;
          cx = mx;
          cy = my;
          cursor.classList.add('is-visible');
        }
        cursor.classList.toggle('is-hover', Boolean(event.target.closest('a, button, input, .model-item')));
      }, { passive: true });

      const cursorLoop = () => {
        cx += (mx - cx) * 0.2;
        cy += (my - cy) * 0.2;
        cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
        requestAnimationFrame(cursorLoop);
      };
      requestAnimationFrame(cursorLoop);
    }
  }

  /* ---------- services UI ---------- */

  const modelButtons = Array.from(document.querySelectorAll('.model-item'));
  const detailEl = $('modelDetail');
  const modelDesc = $('modelDesc');
  const specDiag = $('specDiag');
  const specTerm = $('specTerm');
  const specPrice = $('specPrice');
  const heroModelIdx = $('heroModelIdx');
  const heroModelName = $('heroModelName');
  const heroModelMeta = $('heroModelMeta');
  let activeModel = 0;
  let detailTimer = 0;

  function fillModelUI(index) {
    const s = SERVICES[index];
    if (!s) return;
    if (modelDesc) modelDesc.textContent = s.desc;
    if (specDiag) specDiag.textContent = s.diag;
    if (specTerm) specTerm.textContent = s.term;
    if (specPrice) specPrice.textContent = s.price;
    if (heroModelIdx) heroModelIdx.textContent = String(index + 1).padStart(2, '0');
    if (heroModelName) heroModelName.textContent = s.name;
    if (heroModelMeta) heroModelMeta.textContent = s.cat;
  }

  function selectModel(index, instant) {
    if (index === activeModel && !instant) return;
    const changed = index !== activeModel;
    activeModel = index;
    modelButtons.forEach((btn) => {
      const on = parseInt(btn.dataset.model, 10) === index;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    if (gl) gl.select(index);

    if (!changed) {
      fillModelUI(index);
      return;
    }

    if (reduced || instant || !detailEl) {
      fillModelUI(index);
      return;
    }

    detailEl.classList.add('is-swapping');
    window.clearTimeout(detailTimer);
    detailTimer = window.setTimeout(() => {
      fillModelUI(index);
      detailEl.classList.remove('is-swapping');
    }, 180);
  }

  modelButtons.forEach((btn) => {
    btn.addEventListener('click', () => selectModel(parseInt(btn.dataset.model, 10)));
  });

  /* ---------- reveal on scroll ---------- */

  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if (reduced || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  /* ---------- scroll UI ---------- */

  const navSections = ['services', 'features', 'how'].map((id) => document.getElementById(id)).filter(Boolean);

  function updateScrollUI() {
    const y = window.scrollY || 0;
    const vh = window.innerHeight || 1;
    const max = Math.max(document.documentElement.scrollHeight - vh, 1);
    const headerH = header ? header.offsetHeight : 64;

    if (scrollBar) scrollBar.style.transform = `scaleX(${clamp(y / max, 0, 1).toFixed(4)})`;
    if (header) header.classList.toggle('is-scrolled', y > 16);

    if (howEl) {
      const r = howEl.getBoundingClientRect();
      const probe = headerH * 0.65;
      if (header) header.classList.toggle('is-light', r.top <= probe && r.bottom > probe);
    }

    let current = '';
    const line = y + headerH + 200;
    navSections.forEach((section) => {
      if (section.offsetTop <= line) current = section.id;
    });
    navLinks.forEach((link) => {
      const on = link.dataset.nav === current;
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });

    if (scrollHint) scrollHint.classList.toggle('is-hidden', y > vh * 0.22);

    if (heroWord && !reduced) {
      const hp = clamp(y / vh, 0, 1.7);
      heroWord.style.transform = `translateX(-50%) translate3d(0, ${(hp * 150).toFixed(1)}px, 0) scale(${(1 - hp * 0.05).toFixed(3)})`;
      heroWord.style.opacity = (1 - smoothstep(0.5, 1.05, hp)).toFixed(3);
    }
  }

  window.addEventListener('scroll', () => {
    updateScrollUI();
    if (gl && (document.hidden || reduced)) gl.snap();
  }, { passive: true });
  window.addEventListener('resize', () => {
    updateScrollUI();
    if (gl && (document.hidden || reduced)) gl.snap();
  });

  /* ---------- Three.js scene ---------- */

  let gl = null;

  function initGL() {
    const canvas = $('gl');
    if (!window.THREE || !canvas) {
      doc.classList.add('no-gl');
      return null;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (err) {
      doc.classList.add('no-gl');
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 7.8);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x060607);

    const addPanel = (hex, mult, w, h, x, y, z, rx, ry) => {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(mult), side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx || 0, ry || 0, 0);
      envScene.add(mesh);
    };
    addPanel(0xffffff, 3.6, 10, 3, 0, 6.5, 1, -Math.PI / 2, 0);
    addPanel(0xffffff, 2.0, 2.4, 9, -7, 0.5, 1.5, 0, Math.PI / 2);
    addPanel(0xbfd4ff, 1.8, 1.8, 8, 6.6, 1, 0, 0, -Math.PI / 2);
    addPanel(0xff8a4c, 1.1, 4, 4, 0, 1, -7, 0, 0);
    addPanel(0x3b3d44, 0.45, 16, 10, 0, -5, 0, -Math.PI / 2, 0);

    try {
      scene.environment = pmrem.fromScene(envScene, 0.02).texture;
    } catch (err) {
      /* environment is optional */
    }
    pmrem.dispose();

    const key = new THREE.DirectionalLight(0xffffff, 1.15);
    key.position.set(4, 6, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa9c4ff, 1.0);
    rim.position.set(-6, 2, -4);
    scene.add(rim);
    const warm = new THREE.PointLight(0xff6a2b, 0.9, 20);
    warm.position.set(2.5, -2.5, 4);
    scene.add(warm);
    scene.add(new THREE.AmbientLight(0xffffff, 0.12));

    const M = {
      titan: new THREE.MeshStandardMaterial({ color: 0x9a9da6, roughness: 0.3, metalness: 0.95 }),
      graphite: new THREE.MeshStandardMaterial({ color: 0x30323a, roughness: 0.4, metalness: 0.8 }),
      white: new THREE.MeshStandardMaterial({ color: 0xd4d4da, roughness: 0.32, metalness: 0.65 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x0b0c11, roughness: 0.08, metalness: 0.65 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.35, metalness: 0.7 }),
      amber: new THREE.MeshBasicMaterial({ color: 0xff8a4a }),
      amberSoft: new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.6 }),
      line: new THREE.MeshBasicMaterial({ color: 0xc9c9d2 })
    };

    const roundedShape = (w, h, r) => {
      const shape = new THREE.Shape();
      const x = -w / 2;
      const y = -h / 2;
      shape.moveTo(x + r, y);
      shape.lineTo(x + w - r, y);
      shape.quadraticCurveTo(x + w, y, x + w, y + r);
      shape.lineTo(x + w, y + h - r);
      shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      shape.lineTo(x + r, y + h);
      shape.quadraticCurveTo(x, y + h, x, y + h - r);
      shape.lineTo(x, y + r);
      shape.quadraticCurveTo(x, y, x + r, y);
      return shape;
    };

    const rbox = (w, h, depth, r, bevel) => {
      const geo = new THREE.ExtrudeGeometry(roundedShape(w, h, r), {
        depth: depth,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 3,
        curveSegments: 14
      });
      geo.translate(0, 0, -depth / 2);
      geo.computeVertexNormals();
      return geo;
    };

    const bar = (w, h, mat, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), mat);
      mesh.position.set(x, y, z);
      return mesh;
    };

    const buildPhone = () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(rbox(1.25, 2.5, 0.16, 0.23, 0.018), M.titan));

      const screen = new THREE.Mesh(rbox(1.1, 2.24, 0.02, 0.17, 0.004), M.glass);
      screen.position.z = 0.09;
      g.add(screen);

      const back = new THREE.Group();
      back.rotation.y = Math.PI;
      const backPlate = new THREE.Mesh(rbox(1.1, 2.24, 0.02, 0.17, 0.004), M.graphite);
      backPlate.position.z = 0.09;
      back.add(backPlate);
      const island = new THREE.Mesh(rbox(0.5, 0.54, 0.04, 0.14, 0.01), M.dark);
      island.position.set(-0.24, 0.74, 0.11);
      back.add(island);
      const lensGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.03, 24);
      const ringGeo = new THREE.TorusGeometry(0.082, 0.014, 10, 28);
      [[-0.34, 0.86], [-0.14, 0.86], [-0.24, 0.66]].forEach(([x, y]) => {
        const lens = new THREE.Mesh(lensGeo, M.glass);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(x, y, 0.13);
        back.add(lens);
        const ring = new THREE.Mesh(ringGeo, M.titan);
        ring.position.set(x, y, 0.14);
        back.add(ring);
      });
      g.add(back);

      const boltShape = new THREE.Shape();
      boltShape.moveTo(0.05, 0.2);
      boltShape.lineTo(-0.09, 0.01);
      boltShape.lineTo(-0.01, 0.01);
      boltShape.lineTo(-0.05, -0.2);
      boltShape.lineTo(0.1, 0.03);
      boltShape.lineTo(0.02, 0.03);
      boltShape.closePath();
      const boltGeo = new THREE.ExtrudeGeometry(boltShape, { depth: 0.012, bevelEnabled: false });
      boltGeo.scale(0.62, 0.62, 1);
      const bolt = new THREE.Mesh(boltGeo, M.amber);
      bolt.position.z = 0.112;

      const icon = new THREE.Group();
      icon.add(bar(0.38, 0.028, M.amber, 0, 0.15, 0.118));
      icon.add(bar(0.38, 0.028, M.amber, 0, -0.15, 0.118));
      icon.add(bar(0.028, 0.28, M.amber, -0.19, 0, 0.118));
      icon.add(bar(0.028, 0.28, M.amber, 0.19, 0, 0.118));
      icon.add(bar(0.05, 0.11, M.amber, 0.225, 0, 0.118));
      icon.add(bolt);
      icon.position.set(-0.02, -0.1, 0);
      g.add(icon);

      g.add(bar(0.62, 0.024, M.line, 0, -0.95, 0.105));

      const power = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.07), M.titan);
      power.position.set(0.64, 0.35, 0);
      g.add(power);
      const vol = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.07), M.titan);
      vol.position.set(-0.64, 0.45, 0);
      g.add(vol);
      return g;
    };

    const buildLaptop = () => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(rbox(2.7, 1.9, 0.14, 0.18, 0.018), M.white);
      base.rotation.x = -Math.PI / 2;
      base.position.y = -0.72;
      g.add(base);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.02, 0.98), M.graphite);
      deck.position.set(0, -0.635, -0.2);
      g.add(deck);

      const keyGeo = new THREE.BoxGeometry(0.15, 0.035, 0.12);
      for (let r = 0; r < 5; r += 1) {
        for (let c = 0; c < 12; c += 1) {
          const key = new THREE.Mesh(keyGeo, M.dark);
          key.position.set(-1.02 + c * 0.185, -0.615, -0.585 + r * 0.16);
          g.add(key);
        }
      }

      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.012, 0.44), M.graphite);
      pad.position.set(0, -0.63, 0.58);
      g.add(pad);

      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.3, 18), M.titan);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(0, -0.63, -0.94);
      g.add(hinge);

      const lid = new THREE.Group();
      lid.position.set(0, -0.63, -0.95);
      lid.rotation.x = -0.3;
      const shell = new THREE.Mesh(rbox(2.7, 1.78, 0.08, 0.18, 0.018), M.white);
      shell.position.set(0, 0.89, 0);
      lid.add(shell);
      const screen = new THREE.Mesh(rbox(2.46, 1.54, 0.02, 0.1, 0.004), M.glass);
      screen.position.set(0, 0.89, 0.05);
      lid.add(screen);
      lid.add(bar(1.3, 0.055, M.amber, -0.48, 1.32, 0.07));
      lid.add(bar(1.7, 0.04, M.line, -0.28, 1.2, 0.07));
      lid.add(bar(0.9, 0.04, M.line, -0.68, 1.1, 0.07));
      lid.add(bar(1.5, 0.04, M.line, -0.38, 1.0, 0.07));
      lid.add(bar(0.65, 0.04, M.line, -0.83, 0.9, 0.07));
      const backDot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.012), M.amber);
      backDot.position.set(0, 0.96, -0.055);
      lid.add(backDot);
      lid.add(bar(0.9, 0.035, M.line, 0, 1.24, -0.048));
      lid.add(bar(0.55, 0.03, M.line, 0, 1.16, -0.048));
      g.add(lid);
      return g;
    };

    const buildMonitor = () => {
      const g = new THREE.Group();
      const frame = new THREE.Mesh(rbox(3.1, 1.85, 0.1, 0.14, 0.018), M.graphite);
      frame.position.y = 0.62;
      g.add(frame);
      const screen = new THREE.Mesh(rbox(2.9, 1.65, 0.02, 0.08, 0.004), M.glass);
      screen.position.set(0, 0.62, 0.06);
      g.add(screen);

      g.add(bar(1.5, 0.055, M.line, -0.62, 1.2, 0.08));
      g.add(bar(0.9, 0.04, M.line, -0.92, 1.08, 0.08));

      const wave = [[-1.15, 0.62], [-0.7, 0.62], [-0.52, 0.9], [-0.34, 0.35], [-0.12, 1.02], [0.1, 0.5], [0.26, 0.62], [1.15, 0.62]];
      for (let i = 0; i < wave.length - 1; i += 1) {
        const x1 = wave[i][0];
        const y1 = wave[i][1];
        const x2 = wave[i + 1][0];
        const y2 = wave[i + 1][1];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.05, 0.012), M.amber);
        seg.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0.082);
        seg.rotation.z = Math.atan2(y2 - y1, x2 - x1);
        g.add(seg);
      }
      g.add(bar(1.1, 0.04, M.line, -0.72, 0.05, 0.08));

      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.82, 0.14), M.titan);
      neck.position.set(0, -0.66, -0.06);
      g.add(neck);
      const foot = new THREE.Mesh(rbox(1.7, 0.95, 0.08, 0.2, 0.015), M.titan);
      foot.rotation.x = -Math.PI / 2;
      foot.position.set(0, -1.08, 0.08);
      g.add(foot);
      return g;
    };

    const buildChip = () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(rbox(2.15, 2.15, 0.16, 0.2, 0.018), M.graphite));

      const pinGeo = new THREE.BoxGeometry(0.065, 0.22, 0.055);
      for (let i = 0; i < 11; i += 1) {
        const p = -0.82 + i * 0.164;
        const top = new THREE.Mesh(pinGeo, M.titan);
        top.position.set(p, 1.18, 0);
        g.add(top);
        const bot = new THREE.Mesh(pinGeo, M.titan);
        bot.position.set(p, -1.18, 0);
        g.add(bot);
        const lef = new THREE.Mesh(pinGeo, M.titan);
        lef.rotation.z = Math.PI / 2;
        lef.position.set(-1.18, p, 0);
        g.add(lef);
        const rig = new THREE.Mesh(pinGeo, M.titan);
        rig.rotation.z = Math.PI / 2;
        rig.position.set(1.18, p, 0);
        g.add(rig);
      }

      const die = new THREE.Mesh(rbox(1.22, 1.22, 0.09, 0.1, 0.012), M.dark);
      die.position.z = 0.115;
      g.add(die);

      const trace = (w, h, x, y, z) => { g.add(bar(w, h, M.amber, x, y, z)); };
      trace(0.98, 0.026, 0, 0.44, 0.168);
      trace(0.98, 0.026, 0, -0.44, 0.168);
      trace(0.026, 0.9, 0.49, 0, 0.168);
      trace(0.026, 0.9, -0.49, 0, 0.168);
      trace(0.62, 0.024, 0, 0.28, 0.168);
      trace(0.62, 0.024, 0, -0.28, 0.168);
      trace(0.024, 0.58, 0.31, 0, 0.168);
      trace(0.024, 0.58, -0.31, 0, 0.168);

      const coreMat = new THREE.MeshBasicMaterial({ color: 0xff8a4a });
      const core = new THREE.Mesh(rbox(0.34, 0.34, 0.03, 0.05, 0.004), coreMat);
      core.position.z = 0.175;
      g.add(core);

      g.add(bar(0.026, 0.34, M.amberSoft, 0, 0.68, 0.09));
      g.add(bar(0.026, 0.34, M.amberSoft, 0, -0.68, 0.09));
      g.add(bar(0.34, 0.026, M.amberSoft, 0.66, 0, 0.09));
      g.add(bar(0.34, 0.026, M.amberSoft, -0.66, 0, 0.09));

      const compGeo = new THREE.BoxGeometry(0.16, 0.09, 0.06);
      [[-0.82, 0.82], [0.82, 0.82], [-0.82, -0.82], [0.82, -0.82]].forEach(([x, y]) => {
        const c = new THREE.Mesh(compGeo, M.titan);
        c.position.set(x, y, 0.1);
        g.add(c);
      });

      let t = 0;
      g.userData.tick = (dt) => {
        t += dt;
        const sc = 1 + Math.sin(t * 2.2) * 0.09;
        core.scale.set(sc, sc, 1);
      };
      return g;
    };

    const builders = { phone: buildPhone, laptop: buildLaptop, monitor: buildMonitor, chip: buildChip };
    const world = new THREE.Group();
    scene.add(world);
    const fitGroup = new THREE.Group();
    world.add(fitGroup);
    const modelPivot = new THREE.Group();
    fitGroup.add(modelPivot);
    const shardsGroup = new THREE.Group();
    fitGroup.add(shardsGroup);

    const modelGroups = SERVICES.map((model) => {
      const g = builders[model.shape]();
      g.visible = false;
      const box = new THREE.Box3().setFromObject(g);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      g.position.copy(center).multiplyScalar(-1);
      g.userData.size = size;
      modelPivot.add(g);
      return g;
    });

    const shardMats = [M.titan, M.graphite, M.amber, M.line];
    const shardGeos = [
      new THREE.IcosahedronGeometry(0.075, 0),
      new THREE.OctahedronGeometry(0.09, 0),
      new THREE.TetrahedronGeometry(0.1, 0),
      new THREE.BoxGeometry(0.1, 0.1, 0.1)
    ];
    const shards = [];
    for (let i = 0; i < 7; i += 1) {
      const mesh = new THREE.Mesh(shardGeos[i % shardGeos.length], shardMats[i % shardMats.length]);
      const data = {
        mesh,
        radius: 1.55 + Math.random() * 0.5,
        angle: (i / 7) * Math.PI * 2 + Math.random() * 0.4,
        speed: (0.12 + Math.random() * 0.18) * (i % 2 ? 1 : -1),
        y: (Math.random() - 0.5) * 1.9,
        bob: 0.5 + Math.random() * 0.7,
        phase: Math.random() * 6.28,
        rx: 0.2 + Math.random() * 0.5,
        ry: 0.2 + Math.random() * 0.5,
        s: 0.65 + Math.random() * 0.6
      };
      mesh.scale.setScalar(data.s);
      shardsGroup.add(mesh);
      shards.push(data);
    }

    const state = {
      time: 0,
      shown: 0,
      target: 0,
      swapping: false,
      swap: 0,
      px: 0,
      py: 0,
      tx: 0,
      ty: 0,
      cur: { x: 0, y: 0, fit: 0.8, op: 1 }
    };

    const showModel = (index) => {
      modelGroups.forEach((g, i) => { g.visible = i === index; });
      state.shown = index;
      state.swapping = false;
      state.swap = 0;
    };
    showModel(0);

    const computeTargets = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mobile = vw < 1024;
      const visH = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
      const visW = visH * camera.aspect;
      const cTop = catalogEl ? catalogEl.getBoundingClientRect().top : vh * 2;
      const fTop = featuresEl ? featuresEl.getBoundingClientRect().top : vh * 2;

      const dock = mobile ? 0 : 1 - smoothstep(vh * 0.42, vh * 0.95, cTop);
      const heroX = vw * 0.5;
      const heroY = vh * (mobile ? 0.31 : 0.46);
      let dockX = vw * 0.76;
      let dockW = vw * 0.3;
      let dockY = vh * 0.5;
      if (dockAnchor) {
        const rect = dockAnchor.getBoundingClientRect();
        dockX = rect.left + rect.width / 2;
        dockW = rect.width || dockW;
      }

      const px = lerp(heroX, dockX, dock);
      const py = lerp(heroY, dockY, dock);

      const size = modelGroups[state.target].userData.size;
      const heroFit = Math.min(((mobile ? 0.33 : 0.5) * visH) / size.y, ((mobile ? 0.68 : 0.42) * visW) / size.x);
      const dockFit = Math.min((0.5 * visH) / size.y, ((dockW * 0.78) / vw) * visW / size.x);
      const fit = lerp(heroFit, mobile ? heroFit : dockFit, dock);

      const wx = (px / vw - 0.5) * visW;
      const wy = (0.5 - py / vh) * visH;

      let opacity = smoothstep(vh * 0.45, vh * 0.95, fTop);
      if (mobile) opacity = Math.min(opacity, smoothstep(vh * 0.45, vh * 0.9, cTop));
      opacity = clamp(opacity, 0, 1);

      return { x: wx, y: wy, fit, opacity };
    };

    let last = performance.now();

    const update = (dt, snap) => {
      const y = window.scrollY || 0;
      const target = computeTargets();
      const k = snap ? 1 : 1 - Math.exp(-dt * 7);

      state.px += ((reduced ? 0 : state.tx) - state.px) * k;
      state.py += ((reduced ? 0 : state.ty) - state.py) * k;

      state.cur.x += (target.x - state.cur.x) * k;
      state.cur.y += (target.y - state.cur.y) * k;
      state.cur.fit += (target.fit - state.cur.fit) * k;
      state.cur.op += (target.opacity - state.cur.op) * k;

      if (!reduced) state.time += dt;

      if (state.swapping) {
        if (snap) {
          showModel(state.target);
        } else {
          state.swap += dt * 4.2;
          if (state.swap >= 0.5 && state.shown !== state.target) {
            modelGroups[state.shown].visible = false;
            modelGroups[state.target].visible = true;
            state.shown = state.target;
          }
          if (state.swap >= 1) {
            state.swap = 0;
            state.swapping = false;
          }
        }
      }

      const swapScale = state.swapping ? 1 - 0.42 * Math.sin(Math.PI * clamp(state.swap, 0, 1)) : 1;

      world.position.set(state.cur.x, state.cur.y, 0);
      fitGroup.scale.setScalar(Math.max(state.cur.fit, 0.001));
      modelPivot.scale.setScalar(swapScale);

      const rotTargetY = -0.35 - (reduced ? 0 : (state.time * 0.05 + y * 0.0016)) + state.px * 0.35;
      const rotTargetX = state.py * 0.18 + (reduced ? 0 : Math.sin(state.time * 0.45) * 0.035);
      const rotTargetZ = state.px * -0.04;
      const rk = snap ? 1 : 1 - Math.exp(-dt * 6);
      world.rotation.y += (rotTargetY - world.rotation.y) * rk;
      world.rotation.x += (rotTargetX - world.rotation.x) * rk;
      world.rotation.z += (rotTargetZ - world.rotation.z) * rk;

      for (let i = 0; i < shards.length; i += 1) {
        const s = shards[i];
        const a = s.angle + state.time * s.speed;
        s.mesh.position.set(Math.cos(a) * s.radius, s.y + Math.sin(state.time * s.bob + s.phase) * 0.22, Math.sin(a) * s.radius);
        s.mesh.rotation.x = state.time * s.rx + s.phase;
        s.mesh.rotation.y = state.time * s.ry;
      }

      const active = modelGroups[state.shown];
      if (active && active.visible && active.userData.tick && !reduced) active.userData.tick(dt);

      canvas.style.opacity = state.cur.op.toFixed(3);
      renderer.render(scene, camera);
    };

    const loop = (now) => {
      const dt = clamp((now - last) / 1000, 0.001, 0.05);
      last = now;
      update(dt, false);
      requestAnimationFrame(loop);
    };

    const resizeGL = () => {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      update(0.016, true);
    };

    window.addEventListener('resize', resizeGL);
    window.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      state.tx = (event.clientX / window.innerWidth - 0.5) * 2;
      state.ty = (event.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
    document.addEventListener('pointerleave', () => {
      state.tx = 0;
      state.ty = 0;
    });

    update(0.016, true);
    if (!reduced) requestAnimationFrame(loop);

    return {
      select(index) {
        state.target = index;
        if (reduced || document.hidden) {
          showModel(index);
          update(0.016, true);
        } else {
          state.swapping = true;
          state.swap = 0;
        }
      },
      snap() {
        update(0.016, true);
      }
    };
  }

  /* ---------- boot ---------- */

  gl = initGL();

  if (!gl) {
    doc.classList.add('no-gl');
  }

  fillModelUI(0);
  if (gl) gl.select(0);
  updateScrollUI();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      updateScrollUI();
      if (document.hidden && gl) gl.snap();
    }).catch(() => {});
  }

  if (document.hidden && gl) gl.snap();
})();
