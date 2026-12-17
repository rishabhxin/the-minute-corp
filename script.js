/* THE MINUTE CORPORATION — V2 portable website behavior.
   Configure an approved HTTPS form endpoint below when available.
   Never place secret API keys or credentials in client-side JavaScript.
   Approved receiver must implement server-side validation, sanitization,
   consent handling, CORS, rate limiting, and anti-spam protections. */
(() => {
  'use strict';

  const CONFIG = Object.freeze({
    enquiryEndpoint: '', // e.g. an approved, CORS-enabled public HTTPS endpoint.
    corporateEmail: ''  // optional approved general corporate address.
  });
  const q = (selector, scope = document) => scope.querySelector(selector);
  const qa = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const views = qa('.view');
  const routeMap = new Map(views.map(view => [view.dataset.view, view]));
  const header = q('.site-header');
  const nav = q('.primary-nav');
  const menuButton = q('.menu-toggle');
  const desktopQuery = matchMedia('(min-width: 1031px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let activeView = null;
  let activePath = '';
  let menuOpen = false;
  let revealObserver = null;
  let initial = true;
  const hoverTimers = new Map();
  const dropdownGroups = qa('.nav-group');

  // Header state and disclosure navigation.
  function dropdown(group, open) {
    const trigger = q('.dropdown-toggle', group);
    const panel = q('.dropdown', group);
    if (!trigger || !panel) return;
    trigger.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    group.classList.toggle('open', open);
  }
  function closeDropdowns(except = null) {
    dropdownGroups.forEach(group => {
      if (group !== except) {
        clearTimeout(hoverTimers.get(group));
        dropdown(group, false);
      }
    });
  }
  function openDropdown(group) {
    closeDropdowns(group);
    dropdown(group, true);
  }
  dropdownGroups.forEach(group => {
    const trigger = q('.dropdown-toggle', group);
    trigger.addEventListener('click', () => {
      clearTimeout(hoverTimers.get(group));
      const expanded = trigger.getAttribute('aria-expanded') === 'true';
      if (expanded) dropdown(group, false);
      else openDropdown(group);
    });
    group.addEventListener('pointerenter', ev => {
      if (!desktopQuery.matches || ev.pointerType !== 'mouse') return;
      clearTimeout(hoverTimers.get(group));
      hoverTimers.set(group, setTimeout(() => openDropdown(group), 120));
    });
    group.addEventListener('pointerleave', ev => {
      if (!desktopQuery.matches || ev.pointerType !== 'mouse') return;
      clearTimeout(hoverTimers.get(group));
      hoverTimers.set(group, setTimeout(() => {
        if (!group.contains(document.activeElement)) dropdown(group, false);
      }, 180));
    });
    group.addEventListener('focusout', ev => {
      if (desktopQuery.matches && ev.relatedTarget && !group.contains(ev.relatedTarget) && !group.matches(':hover')) {
        dropdown(group, false);
      }
    });
    group.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') {
        ev.preventDefault();
        ev.stopPropagation();
        dropdown(group, false);
        trigger.focus();
      }
      if (ev.key === 'ArrowDown' && ev.target === trigger) {
        ev.preventDefault();
        openDropdown(group);
        q('.dropdown a', group)?.focus();
      }
    });
  });

  function setMenu(open, returnFocus = false) {
    menuOpen = open && !desktopQuery.matches;
    nav.classList.toggle('open', menuOpen);
    document.body.classList.toggle('menu-open', menuOpen);
    // The drawer is the sole interaction surface on narrow displays.
    q('#main').inert = menuOpen;
    q('.site-footer').inert = menuOpen;
    menuButton.setAttribute('aria-expanded', String(menuOpen));
    menuButton.setAttribute('aria-label', menuOpen ? 'Close navigation' : 'Open navigation');
    if (menuOpen) {
      q('.nav-link', nav)?.focus();
    } else {
      closeDropdowns();
      if (returnFocus && !desktopQuery.matches) menuButton.focus();
    }
  }
  menuButton.addEventListener('click', () => setMenu(!menuOpen, menuOpen));
  desktopQuery.addEventListener('change', () => setMenu(false));
  document.addEventListener('pointerdown', ev => {
    if (!header.contains(ev.target)) closeDropdowns();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (menuOpen) { setMenu(false, true); ev.preventDefault(); }
      else {
        const expanded = dropdownGroups.find(group => group.classList.contains('open'));
        if (expanded) {
          const toggle = q('.dropdown-toggle', expanded);
          closeDropdowns();
          toggle.focus();
        }
      }
    }
    if (ev.key === 'Tab' && menuOpen) {
      const focusable = [menuButton, ...qa('a[href], button:not([disabled])', nav)]
        .filter(el => el.getClientRects().length && !el.closest('[hidden]'));
      const first = focusable[0], last = focusable.at(-1);
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
      else if (!focusable.includes(document.activeElement)) { ev.preventDefault(); first.focus(); }
    }
  });

  // Route every page experience within the same portable HTML file.
  function getRoute(hash = location.hash) {
    if (!hash || hash === '#') return { path: '/', params: new URLSearchParams() };
    if (!hash.startsWith('#/')) return { path: '/', params: new URLSearchParams() };
    const raw = hash.slice(1);
    const pos = raw.indexOf('?');
    let path = pos === -1 ? raw : raw.slice(0, pos);
    if (path !== '/') path = path.replace(/\/+$/, '');
    return { path, params: new URLSearchParams(pos === -1 ? '' : raw.slice(pos + 1)) };
  }

  function initReveal(view) {
    revealObserver?.disconnect();
    const all = qa('.reveal', view);
    if (reducedMotion.matches || !('IntersectionObserver' in window)) {
      all.forEach(el => el.classList.add('is-visible'));
      document.body.classList.remove('motion-ready');
      return;
    }
    document.body.classList.add('motion-ready');
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px 35px 0px' });
    all.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) el.classList.add('is-visible');
      else if (!el.classList.contains('is-visible')) revealObserver.observe(el);
    });
  }

  function route() {
    const { path, params } = getRoute();
    const next = routeMap.get(path) || routeMap.get('/404');
    const changed = activeView !== next;
    views.forEach(view => { view.hidden = view !== next; });
    activeView = next;
    activePath = path;
    document.title = path === '/' ? 'The Minute Corporation — Making every minute matter' : next.dataset.title + ' | The Minute Corporation';
    const crumb = q('[data-crumb]', next);
    if (crumb) crumb.textContent = next.dataset.title;
    qa('a[href^="#/"]', header).forEach(link => {
      const target = getRoute(link.getAttribute('href')).path;
      const exact = target === path;
      const parent = target !== '/' && path.startsWith(target + '/');
      link.classList.toggle('active', exact || parent);
      if (exact) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    setMenu(false);
    if (path === '/contact-us') {
      const interest = params.get('interest');
      const select = q('#interest');
      if (interest && qa('option', select).some(opt => opt.value === interest)) select.value = interest;
      else if (changed) select.value = '';
    }

    // Hash-based section navigation preserves the current view and is portable.
    const sectionID = params.get('section');
    const target = sectionID && qa('[id]', next).find(el => el.id === sectionID);
    if (target) {
      requestAnimationFrame(() => {
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' });
      });
    } else if (changed || !initial) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
    if (changed && !initial && !target) q('h1', next)?.focus({ preventScroll: true });
    requestAnimationFrame(() => initReveal(next));
    initial = false;
  }
  window.addEventListener('hashchange', route);
  reducedMotion.addEventListener('change', () => initReveal(activeView));
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href');
    if (href === '#main') {
      ev.preventDefault();
      q('#main').focus({ preventScroll: true });
      activeView?.scrollIntoView({ behavior: 'instant', block: 'start' });
      return;
    }
    if (href?.startsWith('#/') && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && !ev.altKey) {
      if (href === location.hash) {
        ev.preventDefault();
        route();
        if (!getRoute(href).params.has('section')) q('h1', activeView)?.focus({ preventScroll: true });
      }
      setMenu(false);
    }
  });
  qa('.back-top').forEach(button => button.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' })));

  // Accessible ecosystem tabs (automatic activation with the arrow keys).
  qa('[role="tablist"]').forEach(tablist => {
    const tabs = qa('[role="tab"]', tablist);
    function selectTab(tab, focus = false) {
      tabs.forEach(other => {
        const selected = tab === other;
        other.setAttribute('aria-selected', String(selected));
        other.tabIndex = selected ? 0 : -1;
        const panel = document.getElementById(other.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
      if (focus) tab.focus();
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(tab));
      tab.addEventListener('keydown', event => {
        let next = index;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        selectTab(tabs[next], true);
      });
    });
  });

  // Business explorer: the links remain normal navigable destinations.
  // The supplementary photograph follows mouse hover or keyboard focus.
  qa('.business-explorer').forEach(explorer => {
    const links = qa('.business-service[data-preview]', explorer);
    const images = qa('.business-preview-img', explorer);
    const preview = link => {
      const index = Number(link.dataset.preview);
      images.forEach((img, i) => { img.hidden = i !== index; });
      links.forEach(item => item.classList.toggle('active', item === link));
    };
    links.forEach(link => {
      link.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') preview(link); });
      link.addEventListener('focus', () => preview(link));
    });
    if (links[0]) preview(links[0]);
  });

  // Optional approved contact endpoint; never falsely report a send.
  const form = q('#contact-form');
  const status = q('.form-status', form);
  const submit = q('button[type="submit"]', form);
  if (CONFIG.enquiryEndpoint) status.textContent = 'Your enquiry will be sent to the approved corporate contact service.';
  else if (CONFIG.corporateEmail) status.textContent = 'Online submission is not configured. Use the approved corporate email to contact us.';
  const fields = qa('.field input, .field select, .field textarea', form);
  function setStatus(message, state = '') {
    status.textContent = message;
    status.className = 'form-status' + (state ? ' ' + state : '');
  }
  function showError(field, message) {
    const err = document.getElementById(field.id + '-error');
    if (err) {
      err.textContent = message;
      if (message) field.setAttribute('aria-describedby', err.id);
      else field.removeAttribute('aria-describedby');
    }
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }
  function validate(field) {
    let message = '';
    if (field.required && (field.type === 'checkbox' ? !field.checked : !field.value.trim())) {
      message = field.type === 'checkbox' ? 'Please confirm your consent.' : field.tagName === 'SELECT' ? 'Please choose an enquiry type.' : 'This field is required.';
    } else if (field.type === 'email' && field.value && !field.validity.valid) {
      message = 'Enter a valid email address.';
    } else if (field.type === 'tel' && field.value && !/^[+\d() .-]{7,24}$/.test(field.value.trim())) {
      message = 'Enter a valid phone number or leave it blank.';
    }
    showError(field, message);
    return !message;
  }
  fields.forEach(field => {
    field.addEventListener('blur', () => { if (field.value || field.getAttribute('aria-invalid')) validate(field); });
    field.addEventListener('input', () => { if (field.getAttribute('aria-invalid') === 'true') validate(field); });
    field.addEventListener('change', () => { if (field.getAttribute('aria-invalid') === 'true') validate(field); });
  });
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const invalid = fields.filter(field => !validate(field));
    if (invalid.length) {
      setStatus('Please check the highlighted fields.', 'error');
      invalid[0].focus();
      return;
    }
    if (q('#company-website', form).value) {
      setStatus('This submission could not be processed.', 'error');
      return;
    }
    if (!CONFIG.enquiryEndpoint) {
      setStatus('Your details passed validation, but were not sent. Corporate enquiry delivery has not been configured. Please use the official retail contact details for consumer support.', 'error');
      return;
    }
    let endpoint;
    try { endpoint = new URL(CONFIG.enquiryEndpoint); if (endpoint.protocol !== 'https:') throw Error(); }
    catch { setStatus('The approved enquiry endpoint is unavailable. Your details were not sent.', 'error'); return; }
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    setStatus('Sending your enquiry…');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const payload = Object.fromEntries(new FormData(form));
      const response = await fetch(endpoint.href, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
        credentials: 'omit'
      });
      if (!response.ok) throw Error('Server rejected enquiry');
      const result = await response.json();
      if (result.success !== true) throw Error('Unconfirmed response');
      form.reset();
      fields.forEach(field => showError(field, ''));
      setStatus('Your enquiry was received. Thank you for getting in touch.', 'success');
    } catch {
      setStatus('We could not confirm delivery. Your enquiry may not have been sent. Please try again later.', 'error');
    } finally {
      clearTimeout(timeout);
      form.removeAttribute('aria-busy');
      submit.disabled = false;
    }
  });

  // Lightweight, non-blocking header scroll state.
  let ticking = false;
  const updateHeader = () => { header.classList.toggle('scrolled', scrollY > 12); ticking = false; };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(updateHeader); }
  }, { passive: true });
  q('#year').textContent = new Date().getFullYear();
  updateHeader();
  route();
})();
