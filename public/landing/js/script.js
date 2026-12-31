/* NAIJA FREIGHT: vanilla, dependency-free. One photograph, two framings. */
(() => {
  'use strict';
  const root = document.documentElement;
  const scene = document.querySelector('.scene');
  const viewport = document.querySelector('.scene-viewport');
  const photo = document.querySelector('.ocean-photo');
  const hero = document.querySelector('.hero');
  const product = document.querySelector('.product');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
  const lerp = (a, b, t) => a + (b - a) * t;
  const outCubic = t => 1 - (1 - t) ** 3;
  const outQuart = t => 1 - (1 - t) ** 4;
  const inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  const track = (p, a, b, ease = t => t) => ease(clamp((p - a) / (b - a)));
  const set = (key, value) => root.style.setProperty(key, value);
  let geometry = { travel: 1, top: 0, x0: 0, x1: 0, y0: 0, y1: 0 };
  let current = 0, target = 0, frame = 0, lastTime = 0, focusProduct = false;
  let productVisible = false, heroHidden = false;
  const chapters = [...document.querySelectorAll('.chapter')];
  const cue = document.querySelector('.scroll-cue');
  const cueText = document.getElementById('scroll-cue-text');
  const depth = document.getElementById('depth-value');
  let lastDepth = -1, lastChapter = -1;

  function measure() {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    const imageWidth = photo.offsetWidth, imageHeight = photo.offsetHeight;
    const mobile = w <= 900;
    geometry = {
      travel: Math.max(1, scene.offsetHeight - h), top: scene.offsetTop,
      x0: (w - imageWidth) * (mobile ? .57 : .16),
      x1: (w - imageWidth) * (mobile ? .71 : .58),
      y0: (h - imageHeight) * .025, y1: h - imageHeight
    };
    target = progress();
  }
  function progress() { return clamp((window.scrollY - geometry.top) / geometry.travel); }
  function finishIntro() { root.classList.add('is-open'); }

  function paint(p) {
    if (p > .05) finishIntro();
    const q = clamp(p / .86);
    const cameraProgress = inOut(q);
    set('--cam-x', `${lerp(geometry.x0, geometry.x1, cameraProgress).toFixed(3)}px`);
    set('--cam-y', `${lerp(geometry.y0, geometry.y1, cameraProgress).toFixed(3)}px`);
    set('--cam-z', reducedMotion.matches ? '1' : (1 + .11 * Math.sin(Math.PI * q)).toFixed(5));
    set('--glow-o', 1 - track(p, .55, .95, inOut));
    set('--deep-o', track(p, .3, .9, inOut) * .85);
    const exit = track(p, .297, .508);
    const opacity = (1 - clamp((exit - .38) / .62)) ** 1.25;
    set('--hero-rise', `${(exit ** 1.75 * 163).toFixed(2)}px`);
    set('--hero-o', opacity.toFixed(4));
    set('--hero-filter', exit > 0 && exit < 1 && !reducedMotion.matches ? `blur(${(exit ** .9 * 18).toFixed(2)}px)` : 'none');
    set('--hero-vis', exit >= 1 ? 'hidden' : 'visible');
    set('--product-o', track(p, .557, .665, outCubic).toFixed(4));
    set('--product-vis', p > .54 ? 'visible' : 'hidden');
    set('--copy-y', `${((1 - track(p, .563, .967, outQuart)) * 360).toFixed(2)}px`);
    set('--panel-y', `${((1 - track(p, .557, .984, outCubic)) * 520).toFixed(2)}px`);
    set('--depth-p', p.toFixed(5));
    root.classList.toggle('is-moving', p > .001 && p < .999);
    if (productVisible !== (p > .54)) {
      productVisible = p > .54;
      product.inert = !productVisible;
      product.setAttribute('aria-hidden', String(!productVisible));
      setMatchVisible(productVisible);
    }
    if (heroHidden !== (exit >= 1)) {
      heroHidden = exit >= 1;
      hero.inert = heroHidden;
      hero.setAttribute('aria-hidden', String(heroHidden));
    }
    const depthValue = Math.round(p * 900);
    if (lastDepth !== depthValue) { depth.textContent = String(depthValue).padStart(3, '0'); lastDepth = depthValue; }
    const chapter = p >= .6 ? 1 : 0;
    if (lastChapter !== chapter) {
      chapters.forEach((button, i) => {
        button.classList.toggle('active', i === chapter);
        if (i === chapter) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
      });
      cue.dataset.progress = chapter === 1 ? '0' : '1';
      cue.href = chapter === 1 ? '#surface' : '#observatory';
      cue.classList.toggle('is-return', chapter === 1);
      cueText.textContent = chapter === 1 ? 'BACK TO THE TOP' : 'SCROLL TO SEE THE MATCH';
      lastChapter = chapter;
    }
    if (focusProduct && p > .98) {
      document.getElementById('product-title').focus({ preventScroll: true });
      focusProduct = false;
    }
  }
  function tick(time) {
    const dt = Math.min(.05, Math.max(.001, (time - lastTime) / 1000));
    lastTime = time;
    if (reducedMotion.matches) current = target;
    else {
      const step = (target - current) * (1 - Math.exp(-9 * dt));
      current += clamp(step, -.40 * dt, .40 * dt);
      if (Math.abs(target - current) < .0004) current = target;
    }
    paint(current);
    if (current !== target) frame = requestAnimationFrame(tick); else frame = 0;
  }
  function requestTick() {
    if (!frame) { lastTime = performance.now(); frame = requestAnimationFrame(tick); }
  }
  function goTo(p, shouldFocus = false) {
    focusProduct = shouldFocus;
    // Jump the scroll position; the rate-capped camera supplies the smooth journey.
    window.scrollTo({ top: geometry.top + p * geometry.travel, behavior: 'instant' });
    target = progress();
    requestTick();
  }
  window.addEventListener('scroll', () => { target = progress(); requestTick(); }, { passive: true });
  window.addEventListener('resize', () => { measure(); paint(current); requestTick(); if (innerWidth > 768) closeMenu(); }, { passive: true });
  window.addEventListener('pageshow', () => { measure(); target = progress(); requestTick(); });
  reducedMotion.addEventListener('change', () => { finishIntro(); measure(); requestTick(); });
  photo.addEventListener('load', () => { measure(); paint(current); });
  photo.addEventListener('error', () => { showToast('The hero image could not load. Please check your connection.'); });

  // Mobile navigation: explicit focus restoration and complete close behavior.
  const menuToggle = document.querySelector('.menu-toggle');
  const menu = document.getElementById('mobile-menu');
  function closeMenu(restoreFocus = false) {
    menu.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open menu');
    if (restoreFocus) menuToggle.focus();
  }
  menuToggle.addEventListener('click', () => {
    if (!menu.hidden) return closeMenu(true);
    menu.hidden = false;
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', 'Close menu');
    menu.querySelector('button, a').focus();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) closeMenu(true); });
  document.addEventListener('click', event => {
    const progressLink = event.target.closest('[data-progress]');
    if (progressLink) {
      event.preventDefault();
      goTo(Number(progressLink.dataset.progress), progressLink.hasAttribute('data-focus-product'));
      closeMenu();
    }
    if (!menu.hidden && !menu.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
  });

  // Meaningful supporting content, kept inside this single-page experience.
  const dialog = document.getElementById('info-dialog');
  const dialogContent = {
    mission: {
      eyebrow: 'WHY WE BUILT THIS', title: 'To find a truck for your harvest,<br>To find a load for your truck.',
      html: '<p>Farmers often struggle to find a truck at a fair price while trucks leave with empty space. Naija Freight is a concept for putting the two together.</p><p>A farmer posts a load. A truck owner posts a trip. The app checks the fit, shares the price fairly between everyone on the truck, holds the payment until delivery is confirmed, and shows each stage of the trip.</p><p class="fine-print">Naija Freight is an independent portfolio project. The routes, loads and figures in the match room are illustrative. Payments run in test mode and no real money moves.</p>'
    },
    notes: {
      eyebrow: 'HOW IT WORKS', title: 'Three steps,<br>one delivery.',
      html: '<h3>01 / Post</h3><p>Farmers post a load with its type, weight, route and deadline. Truck owners post a trip with the space they have.</p><h3>02 / Match</h3><p>The app checks load type, space, route, deadline and mixing rules, then shows each farmer their share of the price.</p><h3>03 / Deliver and get paid</h3><p>The farmer pays, the money is held, and it is released when delivery is confirmed. Each stage of the trip is tracked.</p><p class="fine-print">The match room uses example data. Try the full demo or create an account to use the real app.</p>'
    }
  };
  let dialogTrigger = null;
  document.querySelectorAll('[data-dialog]').forEach(button => button.addEventListener('click', () => {
    dialogTrigger = button.closest('.mobile-menu') ? menuToggle : button;
    const content = dialogContent[button.dataset.dialog];
    document.getElementById('dialog-eyebrow').textContent = content.eyebrow;
    document.getElementById('dialog-title').innerHTML = content.title;
    document.getElementById('dialog-content').innerHTML = content.html;
    closeMenu();
    suspendMatch(true);
    dialog.showModal();
    document.body.style.overflow = 'hidden';
  }));
  function closeDialog() { dialog.close(); }
  document.querySelector('.dialog-close').addEventListener('click', closeDialog);
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) closeDialog();
  });
  dialog.addEventListener('close', () => { document.body.style.overflow = ''; suspendMatch(false); if (dialogTrigger) dialogTrigger.focus({ preventScroll: true }); });
  document.getElementById('dialog-action').addEventListener('click', () => { closeDialog(); goTo(1, true); });

  // Match Room demo: three sample loads, one plain step at a time, looping.
  const loads = {
    tomatoes: {
      name: 'Tomatoes',
      type: 'Fresh Produce',
      origin: 'Kano',
      destination: 'Lagos',
      weight: 1200,
      deadline: 'in 6 days',
      need: 'Keep cool — covered truck',
      offers: [
        { driver: 'Adebayo Ogunlesi', origin: 'Kano', destination: 'Lagos', price: 18000, fit: 'Good fit · direct route' },
        { driver: 'Nnamdi Okafor', origin: 'Kano', destination: 'Lagos', price: 24000, fit: 'Good fit · leaves on time' },
        { driver: 'Peter Eze', origin: 'Kano', destination: 'Lagos', price: 21000, fit: 'Partial fit · leaves late' }
      ],
      selected: 0
    },
    cattle: {
      name: 'Cattle',
      type: 'Livestock',
      origin: 'Kaduna',
      destination: 'Lagos',
      weight: 3000,
      deadline: 'in 6 days',
      need: 'Livestock truck — no food loads',
      offers: [
        { driver: 'Bala Yusuf', origin: 'Kaduna', destination: 'Lagos', price: 55000, fit: 'Good fit · 3,000 kg free' },
        { driver: 'Ibrahim Sani', origin: 'Kaduna', destination: 'Lagos', price: 45000, fit: 'Good fit · livestock truck' },
        { driver: 'Peter Eze', origin: 'Kaduna', destination: 'Lagos', price: 37500, fit: 'Partial fit · leaves late' }
      ],
      selected: 1
    },
    maize: {
      name: 'Maize',
      type: 'Dry Grains',
      origin: 'Kano',
      destination: 'Ibadan',
      weight: 1500,
      deadline: 'in 6 days',
      need: 'Keep dry — covered truck',
      offers: [
        { driver: 'Emeka Nwosu', origin: 'Kano', destination: 'Ibadan', price: 20000, fit: 'Good fit · 6,000 kg free' },
        { driver: 'Segun Adeyemi', origin: 'Kano', destination: 'Ibadan', price: 22500, fit: 'Partial fit · leaves late' },
        { driver: 'Nnamdi Okafor', origin: 'Kano', destination: 'Ibadan', price: 27500, fit: 'Good fit · direct route' }
      ],
      selected: 2
    }
  };
  const MATCH_TOTAL = 14600;
  const POST_END = 3000;
  const OFFERS_END = 8200;
  const ACCEPT_END = 11000;
  const OFFER_AT = [200, 1700, 3200];
  const TAP_START = 2050;
  const TAP_END = 2500;
  const CAPTIONS = { 1: 'Post your load', 2: 'Drivers send offers', 3: 'Accept one', 4: 'Booked' };
  const tabs = [...document.querySelectorAll('[data-species]')];
  const matchStageEl = document.getElementById('signal-panel');
  const matchCaptionEl = document.getElementById('match-caption');
  const matchCountEl = document.getElementById('match-count');
  const matchPauseEl = document.getElementById('match-pause');
  const matchAcceptEl = document.getElementById('match-accept');
  const matchOfferEls = [...document.querySelectorAll('[data-offer]')];
  const matchBookedDriverEl = document.getElementById('match-booked-driver');
  const matchBookedMetaEl = document.getElementById('match-booked-meta');
  const numberFormat = new Intl.NumberFormat('en-NG');
  const moneyFormat = new Intl.NumberFormat('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatKg = value => numberFormat.format(value);
  const formatNaira = value => `₦${moneyFormat.format(value)}`;
  let selected = 'tomatoes';
  let matchElapsed = 0;
  let matchLast = 0;
  let matchFrame = 0;
  let matchRunning = false;
  let matchPaused = false;
  let matchVisible = false;
  let matchSuspended = false;
  let lastMatchStep = 0;

  function matchStepAt(time) {
    if (time < POST_END) return 1;
    if (time < OFFERS_END) return 2;
    if (time < ACCEPT_END) return 3;
    return 4;
  }

  function fillMatchLoad() {
    const data = loads[selected];
    document.querySelectorAll('[data-load]').forEach(element => {
      const key = element.dataset.load;
      element.textContent = key === 'weight' ? `${formatKg(data.weight)} kg` : data[key];
    });
    matchOfferEls.forEach((element, index) => {
      const offer = data.offers[index];
      element.querySelectorAll('[data-offer-field]').forEach(field => {
        const key = field.dataset.offerField;
        field.textContent = key === 'price' ? formatNaira(offer.price) : offer[key];
      });
    });
    const chosen = data.offers[data.selected];
    matchBookedDriverEl.textContent = chosen.driver;
    matchBookedMetaEl.textContent = `${chosen.origin} to ${chosen.destination} · ${formatNaira(chosen.price)}`;
  }

  function renderMatch() {
    const data = loads[selected];
    const step = matchStepAt(matchElapsed);
    if (step !== lastMatchStep) {
      lastMatchStep = step;
      matchStageEl.dataset.step = String(step);
      matchCaptionEl.textContent = CAPTIONS[step];
      matchCountEl.textContent = `${step} / 4`;
    }
    let visibleOffers = 0;
    if (step === 2) {
      const time = matchElapsed - POST_END;
      visibleOffers = OFFER_AT.filter(delay => time >= delay).length;
    } else if (step >= 3) {
      visibleOffers = data.offers.length;
    }
    matchOfferEls.forEach((element, index) => {
      element.classList.toggle('is-visible', index < visibleOffers);
      element.classList.toggle('is-selected', step === 3 && index === data.selected);
    });
    const acceptTime = matchElapsed - OFFERS_END;
    matchAcceptEl.classList.toggle('is-pressed', step === 3 && acceptTime >= TAP_START && acceptTime < TAP_END);
  }

  function updatePauseButton() {
    if (!matchPauseEl) return;
    matchPauseEl.hidden = reducedMotion.matches;
    matchPauseEl.setAttribute('aria-pressed', String(matchPaused));
    matchPauseEl.setAttribute('aria-label', matchPaused ? 'Resume demo' : 'Pause demo');
    const label = matchPauseEl.querySelector('span');
    const icon = matchPauseEl.querySelector('use');
    if (label) label.textContent = matchPaused ? 'Resume' : 'Pause';
    if (icon) icon.setAttribute('href', matchPaused ? '#i-play' : '#i-pause');
  }

  function canPlayMatch() {
    return !reducedMotion.matches && !matchPaused && matchVisible && !matchSuspended && !document.hidden;
  }

  function syncMatchRun() {
    const shouldRun = canPlayMatch();
    if (shouldRun && !matchRunning) {
      matchRunning = true;
      matchLast = performance.now();
      matchFrame = requestAnimationFrame(matchTick);
    } else if (!shouldRun && matchRunning) {
      matchRunning = false;
      if (matchFrame) cancelAnimationFrame(matchFrame);
      matchFrame = 0;
    }
    updatePauseButton();
  }

  function matchTick(now) {
    if (!matchRunning) return;
    const dt = Math.min(100, Math.max(0, now - matchLast));
    matchLast = now;
    matchElapsed += dt;
    if (matchElapsed >= MATCH_TOTAL) matchElapsed %= MATCH_TOTAL;
    renderMatch();
    matchFrame = requestAnimationFrame(matchTick);
  }

  function setMatchVisible(visible) {
    matchVisible = visible;
    syncMatchRun();
  }

  function suspendMatch(suspended) {
    matchSuspended = suspended;
    syncMatchRun();
  }

  function chooseLoad(key) {
    if (!loads[key]) return;
    selected = key;
    tabs.forEach(tab => {
      const active = tab.dataset.species === key;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    matchStageEl.setAttribute('aria-labelledby', `tab-${key}`);
    fillMatchLoad();
    matchElapsed = reducedMotion.matches ? MATCH_TOTAL - 1 : 0;
    lastMatchStep = 0;
    matchStageEl.dataset.step = '';
    renderMatch();
    syncMatchRun();
  }

  function handleMatchMotionChange() {
    matchElapsed = reducedMotion.matches ? MATCH_TOTAL - 1 : 0;
    lastMatchStep = 0;
    matchStageEl.dataset.step = '';
    renderMatch();
    syncMatchRun();
  }

  function initMatchRoom() {
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => chooseLoad(tab.dataset.species));
      tab.addEventListener('keydown', event => {
        let next = index;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        tabs[next].focus();
        chooseLoad(tabs[next].dataset.species);
      });
    });
    matchPauseEl.addEventListener('click', () => {
      matchPaused = !matchPaused;
      syncMatchRun();
    });
    reducedMotion.addEventListener('change', handleMatchMotionChange);
    document.addEventListener('visibilitychange', syncMatchRun);
    window.addEventListener('pagehide', () => suspendMatch(true));
    selected = 'tomatoes';
    fillMatchLoad();
    matchElapsed = reducedMotion.matches ? MATCH_TOTAL - 1 : 0;
    lastMatchStep = 0;
    renderMatch();
    syncMatchRun();
  }

  document.getElementById('download-data').addEventListener('click', () => {
    const data = loads[selected];
    const chosen = data.offers[data.selected];
    const rows = [
      '# Naija Freight demo sample data — not a real shipment',
      'load_type,origin,destination,weight_kg,deadline,description,accepted_driver,driver_route,offered_price_ngn,load_status,match_status',
      `${data.type},${data.origin},${data.destination},${data.weight},${data.deadline},"${data.need}",${chosen.driver},${chosen.origin} to ${chosen.destination},${chosen.price},Matched,accepted`
    ];
    const url = URL.createObjectURL(new Blob([rows.join('\n') + '\n'], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = `naija-freight-${selected}-sample-load.csv`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Sample load data downloaded.');
  });
  let toastTimer;
  function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message; toast.classList.add('is-visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 4000);
  }
  document.getElementById('headphone-hint').addEventListener('click', () => { window.location.href = '/demo'; });

  fetch('/api/landing-session', { credentials: 'same-origin' })
    .then(res => res.ok ? res.json() : null)
    .then(session => {
      if (!session || !session.loggedIn || !session.dashboardPath) return;
      const desktopNav = document.querySelector('.desktop-nav');
      if (desktopNav) {
        desktopNav.querySelectorAll('a[href="/login"], a[href="/signup"]').forEach(el => el.remove());
        const dashLink = document.createElement('a');
        dashLink.className = 'nav-link';
        dashLink.href = session.dashboardPath;
        dashLink.textContent = 'Go to my dashboard';
        const cta = desktopNav.querySelector('.header-cta');
        desktopNav.insertBefore(dashLink, cta || null);
      }
      if (menu) {
        menu.querySelectorAll('a[href="/login"], a[href="/signup"]').forEach(el => el.remove());
        const mobileDash = document.createElement('a');
        mobileDash.href = session.dashboardPath;
        mobileDash.textContent = 'Go to my dashboard';
        const demoLink = menu.querySelector('a[href="/demo"]');
        menu.insertBefore(mobileDash, demoLink || null);
      }
    })
    .catch(() => {});

  initMatchRoom();
  measure(); current = target = progress(); paint(current);
  const fontReady = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([fontReady, new Promise(resolve => setTimeout(resolve, 1200))]).then(() => {
    if (reducedMotion.matches || progress() > .02) finishIntro();
    else { root.classList.add('is-ready'); setTimeout(finishIntro, 1800); }
  });
  const introTarget = document.querySelector('.hero-bottom') || document.querySelector('.hero-title');
  if (introTarget) introTarget.addEventListener('animationend', finishIntro, { once: true });
})();
