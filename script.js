/**
 * ============================================================================
 * THE MINUTE CORPORATION — MULTI-PAGE WEBSITE INTERACTIONS
 * ============================================================================
 * Modular, dependency-free vanilla JavaScript shared across all pages.
 *
 * Security note:
 * Configure `CONFIG.enquiryEndpoint` with an approved, CORS-enabled public
 * HTTPS endpoint when ready for live form submissions. Never place secret API
 * keys or credentials in client-side JavaScript.
 */

(() => {
  'use strict';

  const CONFIG = Object.freeze({
    enquiryEndpoint: '', // e.g. 'https://api.the-minute.com/enquiries'
    corporateEmail: '',  // Optional approved general corporate address
    doctorsUrl: ''       // Optional external destination for The Minute for Doctors CTAs
  });

  const qs = (selector, scope = document) => scope.querySelector(selector);
  const qsa = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  const desktopQuery = window.matchMedia('(min-width: 1031px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* --------------------------------------------------------------------------
   * 1. Sticky Header Scroll State
   * -------------------------------------------------------------------------- */
  function initHeaderScroll() {
    const header = qs('.site-header');
    if (!header) return;

    let ticking = false;

    const updateHeader = () => {
      header.classList.toggle('scrolled', window.scrollY > 12);
      ticking = false;
    };

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(updateHeader);
        }
      },
      { passive: true }
    );

    updateHeader();
  }

  /* --------------------------------------------------------------------------
   * 2. Desktop & Keyboard Dropdown Menus + Mobile Navigation Drawer
   * -------------------------------------------------------------------------- */
  function initNavigation() {
    const header = qs('.site-header');
    const nav = qs('.primary-nav');
    const menuButton = qs('.menu-toggle');
    const main = qs('#main');
    const footer = qs('.site-footer');
    const dropdownGroups = qsa('.nav-group');

    if (!header || !nav || !menuButton) return;

    const hoverTimers = new Map();
    const pinned = new WeakSet();
    let menuOpen = false;

    function setDropdown(group, open) {
      const trigger = qs('.dropdown-toggle', group);
      const panel = qs('.dropdown', group);
      if (!trigger || !panel) return;

      trigger.setAttribute('aria-expanded', String(open));
      if (!open) pinned.delete(group);
      panel.hidden = !open;
      group.classList.toggle('open', open);
    }

    function closeDropdowns(except = null) {
      dropdownGroups.forEach((group) => {
        if (group !== except) {
          clearTimeout(hoverTimers.get(group));
          setDropdown(group, false);
        }
      });
    }

    function openDropdown(group) {
      closeDropdowns(group);
      setDropdown(group, true);
    }

    dropdownGroups.forEach((group) => {
      const trigger = qs('.dropdown-toggle', group);
      if (!trigger) return;

      trigger.addEventListener('click', () => {
        clearTimeout(hoverTimers.get(group));
        const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
        if (isExpanded && pinned.has(group)) {
          setDropdown(group, false);
        } else {
          openDropdown(group);
          pinned.add(group);
        }
      });

      group.addEventListener('pointerenter', (event) => {
        if (!desktopQuery.matches || event.pointerType !== 'mouse') return;
        clearTimeout(hoverTimers.get(group));
        if (!group.classList.contains('open')) {
          hoverTimers.set(group, setTimeout(() => openDropdown(group), 100));
        }
      });

      group.addEventListener('pointerleave', (event) => {
        if (!desktopQuery.matches || event.pointerType !== 'mouse') return;
        clearTimeout(hoverTimers.get(group));
        hoverTimers.set(
          group,
          setTimeout(() => {
            if (!group.contains(document.activeElement)) {
              setDropdown(group, false);
            }
          }, 160)
        );
      });

      group.addEventListener('focusout', (event) => {
        if (
          desktopQuery.matches &&
          event.relatedTarget &&
          !group.contains(event.relatedTarget)
        ) {
          setDropdown(group, false);
        }
      });

      group.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') {
          event.preventDefault();
          event.stopPropagation();
          clearTimeout(hoverTimers.get(group));
          setDropdown(group, false);
          trigger.focus();
        }

        const links = qsa('.dropdown a', group);
        if (['ArrowDown', 'ArrowUp'].includes(event.key) && (event.target === trigger || links.includes(event.target))) {
          event.preventDefault();
          clearTimeout(hoverTimers.get(group));
          openDropdown(group);
          pinned.add(group);
          const delta = event.key === 'ArrowDown' ? 1 : -1;
          const start = event.target === trigger && delta < 0 ? 0 : links.indexOf(event.target);
          links[(start + delta + links.length) % links.length]?.focus();
        }
      });
    });

    function setMenu(open, returnFocus = false) {
      menuOpen = open && !desktopQuery.matches;
      nav.classList.toggle('open', menuOpen);
      document.documentElement.classList.toggle('menu-open', menuOpen);
      document.body.classList.toggle('menu-open', menuOpen);

      if (main) main.inert = menuOpen;
      if (footer) footer.inert = menuOpen;

      menuButton.setAttribute('aria-expanded', String(menuOpen));
      menuButton.setAttribute('aria-label', menuOpen ? 'Close navigation' : 'Open navigation');

      if (menuOpen) {
        nav.scrollTop = 0;
        window.requestAnimationFrame(() => {
          qs('.nav-link', nav)?.focus({ preventScroll: true });
        });
      } else {
        closeDropdowns();
        if (returnFocus && !desktopQuery.matches) {
          menuButton.focus({ preventScroll: true });
        }
      }
    }

    menuButton.addEventListener('click', (event) => {
      event.stopPropagation();
      setMenu(!menuOpen, menuOpen);
    });

    desktopQuery.addEventListener('change', () => setMenu(false));
    window.addEventListener('hashchange', () => setMenu(false));
    window.addEventListener('pageshow', () => setMenu(false));

    // Close mobile menu when selecting any navigation link
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a[href]')) {
        setMenu(false);
      }
    });

    // Close open dropdowns when clicking outside the header
    document.addEventListener('pointerdown', (event) => {
      closeDropdowns(event.target.closest('.nav-group'));
    });

    // Global Escape and mobile drawer focus trap
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        hoverTimers.forEach(id => clearTimeout(id));
        if (menuOpen) {
          event.preventDefault();
          setMenu(false, true);
          return;
        }

        const expanded = dropdownGroups.find((group) => group.classList.contains('open'));
        if (expanded) {
          const toggle = qs('.dropdown-toggle', expanded);
          closeDropdowns();
          toggle?.focus();
        }
      }

      if (event.key === 'Tab' && menuOpen) {
        const focusable = [menuButton, ...qsa('a[href], button:not([disabled])', nav)].filter(
          (el) => el.getClientRects().length && !el.closest('[hidden]')
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        } else if (!focusable.includes(document.activeElement)) {
          event.preventDefault();
          first?.focus();
        }
      }
    });
  }

  /* --------------------------------------------------------------------------
   * 3. Scroll Reveal Animations (Respects prefers-reduced-motion)
   * -------------------------------------------------------------------------- */
  function initRevealAnimations() {
    const targets = qsa('.reveal');
    if (!targets.length) return;

    let observer = null;

    const setup = () => {
      observer?.disconnect();

      if (reducedMotion.matches || !('IntersectionObserver' in window)) {
        targets.forEach((el) => el.classList.add('is-visible'));
        document.body.classList.remove('motion-ready');
        return;
      }

      document.body.classList.add('motion-ready');
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.06, rootMargin: '0px 0px 35px 0px' }
      );

      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
          el.classList.add('is-visible');
        } else if (!el.classList.contains('is-visible')) {
          observer.observe(el);
        }
      });
    };

    setup();
    reducedMotion.addEventListener('change', setup);
  }

  /* --------------------------------------------------------------------------
   * 4. Accessible Ecosystem Tabs (Home Page)
   * -------------------------------------------------------------------------- */
  function initEcosystemTabs() {
    qsa('[role="tablist"]').forEach((tablist) => {
      const tabs = qsa('[role="tab"]', tablist);
      if (!tabs.length) return;

      function selectTab(activeTab, moveFocus = false) {
        tabs.forEach((tab) => {
          const isSelected = tab === activeTab;
          tab.setAttribute('aria-selected', String(isSelected));
          tab.tabIndex = isSelected ? 0 : -1;

          const panel = document.getElementById(tab.getAttribute('aria-controls'));
          if (panel) panel.hidden = !isSelected;
        });

        if (moveFocus) activeTab.focus();
      }

      tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => selectTab(tab));

        tab.addEventListener('keydown', (event) => {
          let nextIndex = index;

          if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
          else if (event.key === 'ArrowLeft') nextIndex = (index + tabs.length - 1) % tabs.length;
          else if (event.key === 'Home') nextIndex = 0;
          else if (event.key === 'End') nextIndex = tabs.length - 1;
          else return;

          event.preventDefault();
          selectTab(tabs[nextIndex], true);
        });
      });
    });
  }

  /* --------------------------------------------------------------------------
   * 5. Interactive Business Preview Explorer (Home Page)
   * -------------------------------------------------------------------------- */
  function initBusinessExplorer() {
    qsa('.business-explorer').forEach((explorer) => {
      const links = qsa('.business-service[data-preview]', explorer);
      const images = qsa('.business-preview-img', explorer);
      if (!links.length || !images.length) return;

      const showPreview = (activeLink) => {
        const index = Number(activeLink.dataset.preview);
        images.forEach((img, i) => {
          img.hidden = i !== index;
        });
        links.forEach((link) => {
          link.classList.toggle('active', link === activeLink);
        });
      };

      links.forEach((link) => {
        link.addEventListener('pointerenter', (event) => {
          if (event.pointerType === 'mouse') showPreview(link);
        });
        link.addEventListener('focus', () => showPreview(link));
      });

      showPreview(links[0]);
    });
  }

  /* --------------------------------------------------------------------------
   * 6. Contact Form Validation & Honest Submission Handling (Contact Page)
   * -------------------------------------------------------------------------- */
  function initContactForm() {
    const form = qs('#contact-form');
    if (!form) return;

    const status = qs('.form-status', form);
    const submitButton = qs('button[type="submit"]', form);
    const fields = qsa('.field input, .field select, .field textarea', form);
    const interestSelect = qs('#interest', form);

    // Pre-select enquiry category if linked via ?interest=...
    if (interestSelect) {
      const params = new URLSearchParams(window.location.search);
      const interest = params.get('interest');
      if (interest && qsa('option', interestSelect).some((opt) => opt.value === interest)) {
        interestSelect.value = interest;
      }
    }

    if (status) {
      if (CONFIG.enquiryEndpoint) {
        status.textContent = 'Your enquiry will be sent to the approved corporate contact service.';
      } else if (CONFIG.corporateEmail) {
        status.textContent = 'Online submission is not configured. Use the approved corporate email to contact us.';
      }
    }

    function setStatus(message, state = '') {
      if (!status) return;
      status.textContent = message;
      status.className = 'form-status' + (state ? ` ${state}` : '');
    }

    function showError(field, message) {
      const errorEl = document.getElementById(`${field.id}-error`);
      if (errorEl) {
        errorEl.textContent = message;
        if (message) field.setAttribute('aria-describedby', errorEl.id);
        else field.removeAttribute('aria-describedby');
      }

      if (message) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    }

    function validateField(field) {
      let message = '';

      if (field.required && (field.type === 'checkbox' ? !field.checked : !field.value.trim())) {
        if (field.type === 'checkbox') message = 'Please confirm your consent.';
        else if (field.tagName === 'SELECT') message = 'Please choose an enquiry type.';
        else message = 'This field is required.';
      } else if (field.type === 'email' && field.value && !field.validity.valid) {
        message = 'Enter a valid email address.';
      } else if (field.type === 'tel' && field.value && !/^[+\d() .-]{7,24}$/.test(field.value.trim())) {
        message = 'Enter a valid phone number or leave it blank.';
      }

      showError(field, message);
      return !message;
    }

    fields.forEach((field) => {
      field.addEventListener('blur', () => {
        if (field.value || field.getAttribute('aria-invalid')) validateField(field);
      });
      field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') === 'true') validateField(field);
      });
      field.addEventListener('change', () => {
        if (field.getAttribute('aria-invalid') === 'true') validateField(field);
      });
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      const invalidFields = fields.filter((field) => !validateField(field));
      if (invalidFields.length) {
        setStatus('Please check the highlighted fields.', 'error');
        invalidFields[0].focus();
        return;
      }

      // Honeypot check
      const honeypot = qs('#company-website', form);
      if (honeypot && honeypot.value) {
        setStatus('This submission could not be processed.', 'error');
        return;
      }

      // Never falsely confirm delivery when no backend endpoint is configured
      if (!CONFIG.enquiryEndpoint) {
        setStatus(
          'Your details passed validation, but were not sent. Corporate enquiry delivery has not been configured. Please use the official retail contact details for consumer support.',
          'error'
        );
        return;
      }

      let endpoint;
      try {
        endpoint = new URL(CONFIG.enquiryEndpoint);
        if (endpoint.protocol !== 'https:') throw new Error('Insecure protocol');
      } catch {
        setStatus('The approved enquiry endpoint is unavailable. Your details were not sent.', 'error');
        return;
      }

      if (submitButton) submitButton.disabled = true;
      form.setAttribute('aria-busy', 'true');
      setStatus('Sending your enquiry…');

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      try {
        const payload = Object.fromEntries(new FormData(form));
        const response = await fetch(endpoint.href, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
          credentials: 'omit'
        });

        if (!response.ok) throw new Error('Server rejected enquiry');
        const result = await response.json();
        if (result.success !== true) throw new Error('Unconfirmed response');

        form.reset();
        fields.forEach((field) => showError(field, ''));
        setStatus('Your enquiry was received. Thank you for getting in touch.', 'success');
      } catch {
        setStatus(
          'We could not confirm delivery. Your enquiry may not have been sent. Please try again later.',
          'error'
        );
      } finally {
        clearTimeout(timeoutId);
        form.removeAttribute('aria-busy');
        if (submitButton) submitButton.disabled = false;
      }
    });
  }

  /* --------------------------------------------------------------------------
   * 7. Footer Utilities (Dynamic Year & Back to Top)
   * -------------------------------------------------------------------------- */
  function initFooter() {
    const yearEl = qs('#year');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    qsa('.back-top').forEach((button) => {
      button.addEventListener('click', () => {
        window.scrollTo({
          top: 0,
          behavior: reducedMotion.matches ? 'instant' : 'smooth'
        });
      });
    });
  }

  /* --------------------------------------------------------------------------
   * 8. Configurable Service Destinations (The Minute for Doctors)
   * -------------------------------------------------------------------------- */
  function initConfigurableLinks() {
    const doctorsLinks = qsa('[data-doctors-link]');
    if (!doctorsLinks.length) return;

    const configuredUrl = (CONFIG.doctorsUrl || '').trim();
    if (!configuredUrl) return;

    let resolvedUrl;
    try {
      resolvedUrl = new URL(configuredUrl, window.location.href);
    } catch {
      return;
    }

    const isExternal = resolvedUrl.origin !== window.location.origin;

    doctorsLinks.forEach((link) => {
      link.setAttribute('href', configuredUrl);
      if (isExternal) {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      } else {
        link.removeAttribute('target');
        link.removeAttribute('rel');
      }
    });
  }

  /* --------------------------------------------------------------------------
   * Initialize All Modules
   * -------------------------------------------------------------------------- */
  initHeaderScroll();
  initNavigation();
  initRevealAnimations();
  initEcosystemTabs();
  initBusinessExplorer();
  initContactForm();
  initFooter();
  initConfigurableLinks();
})();
