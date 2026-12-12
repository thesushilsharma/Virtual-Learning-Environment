/* ==========================================================================
   Tron VLE — Shared UI Utilities (OKLCH Converter, ARIA Validation, Dialogs, SFX)
   ========================================================================== */

(() => {
  'use strict';

  // --- 1. OKLCH -> Oklab -> Linear sRGB -> Gamma sRGB (#hex) ---
  function oklchToHex(oklchStr) {
    if (!oklchStr) return '#00d2e6';
    const match = oklchStr.trim().match(/oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?(?:\s*\/\s*[\d.]+%?)?\s*\)/i);
    if (!match) return '#00d2e6';

    let L = parseFloat(match[1]);
    if (match[1].endsWith('%')) L /= 100;
    const C = parseFloat(match[2]);
    const hRad = (parseFloat(match[3]) * Math.PI) / 180;

    const a = C * Math.cos(hRad);
    const b = C * Math.sin(hRad);

    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;

    const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

    const toSrgb = (c) => {
      const clamped = Math.max(0, Math.min(1, c));
      const gamma = clamped <= 0.0031308
        ? 12.92 * clamped
        : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
      return Math.round(gamma * 255).toString(16).padStart(2, '0');
    };

    return `#${toSrgb(rLin)}${toSrgb(gLin)}${toSrgb(bLin)}`;
  }

  function readTokenHex(tokenName, fallbackHex = '#10151c') {
    const val = getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
    if (!val) return fallbackHex;
    if (val.startsWith('oklch(')) return oklchToHex(val);
    return fallbackHex;
  }

  // --- 2. Lightweight Web Audio SFX with Persistent Mute ---
  const SFX_KEY = 'tron_sfx_muted';
  let audioCtx = null;

  function isMuted() {
    return localStorage.getItem(SFX_KEY) === 'true';
  }

  function setMuted(muted) {
    localStorage.setItem(SFX_KEY, muted ? 'true' : 'false');
    document.querySelectorAll('[data-sfx-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
      const switchEl = btn.querySelector('[data-sfx-switch]');
      const labelEl = btn.querySelector('[data-sfx-label]');
      if (switchEl) {
        switchEl.setAttribute('aria-checked', muted ? 'false' : 'true');
        if (labelEl) labelEl.textContent = 'Audio';
      } else if (labelEl) {
        labelEl.textContent = muted ? 'Audio Off' : 'Audio On';
      }
    });
  }

  function playTone(kind = 'click') {
    if (isMuted()) return;
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    try {
      if (!audioCtx) audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (kind === 'success') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.11);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      } else if (kind === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.linearRampToValueAtTime(150, now + 0.14);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        gain.gain.setValueAtTime(0.03, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.06);
      }
    } catch (_) {
      // Ignore audio autoplay blocks gracefully
    }
  }

  // --- 3. Accessible Form Validation Sync (:user-invalid + aria-invalid) ---
  function initFormValidationSync() {
    const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
    const flagged = new WeakSet();
    const announced = new WeakSet();
    const dirtyState = new WeakMap();

    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.className = 'visually-hidden';
    document.body.append(announcer);

    let announceTimer = null;
    let announcedField = null;

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    };

    const spokenText = (node) => {
      const copy = node.cloneNode(true);
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      return copy.textContent.replace(/\s+/g, ' ').trim();
    };

    const announceError = (el) => {
      const error = document.getElementById(el.dataset.error);
      if (!error) return;
      const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
      clearTimeout(announceTimer);
      announcer.textContent = '';
      announcedField = el;
      announceTimer = setTimeout(() => {
        announcer.textContent = label + spokenText(error);
      }, 400);
    };

    const syncField = (el, shouldAnnounce = false, forceFallbackCheck = false) => {
      if (!el.matches?.('input, select, textarea')) return;
      let isInvalid = false;
      if (supportsUserInvalid) {
        isInvalid = el.matches(':user-invalid');
      } else if (forceFallbackCheck) {
        isInvalid = !el.validity.valid;
        el.classList.toggle('user-invalid-fallback', isInvalid);
        el.classList.toggle('user-valid-fallback', !isInvalid);
      }

      if (isInvalid) {
        if (shouldAnnounce && !announced.has(el)) {
          announceError(el);
          announced.add(el);
        }
        el.setAttribute('aria-invalid', 'true');
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
        el.setAttribute('aria-invalid', 'false');
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedField === el) {
          clearTimeout(announceTimer);
          announcer.textContent = '';
        }
      }
    };

    document.querySelectorAll('input, select, textarea').forEach((el) => {
      if (!el.hasAttribute('aria-invalid')) el.setAttribute('aria-invalid', 'false');
    });

    document.addEventListener('blur', (e) => {
      const target = e.target;
      if (!target.matches?.('input, select, textarea')) return;
      const state = dirtyState.get(target) || { touched: false, blurred: false };
      state.blurred = true;
      dirtyState.set(target, state);
      syncField(target, true, !supportsUserInvalid && state.touched);
    }, true);

    document.addEventListener('input', (e) => {
      const target = e.target;
      if (!target.matches?.('input, select, textarea')) return;
      const state = dirtyState.get(target) || { touched: false, blurred: false };
      state.touched = true;
      dirtyState.set(target, state);
      if (target.hasAttribute('aria-invalid')) {
        syncField(target, false, !supportsUserInvalid && state.blurred);
      }
    });

    document.addEventListener('change', (e) => {
      const target = e.target;
      if (!target.matches?.('input, select, textarea')) return;
      const state = dirtyState.get(target) || { touched: false, blurred: false };
      state.touched = true;
      state.blurred = true;
      dirtyState.set(target, state);
      syncField(target, true, !supportsUserInvalid);
    }, true);

    document.addEventListener('invalid', (e) => {
      const target = e.target;
      announced.add(target);
      syncField(target, false, true);
    }, true);

    document.addEventListener('reset', (e) => {
      setTimeout(() => {
        if (!e.target.elements) return;
        for (const el of e.target.elements) {
          dirtyState.delete(el);
          el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
          syncField(el, false, false);
        }
      });
    }, true);
  }

  // --- 4. Native <dialog> Modals, Drawers & Copy Helpers ---
  function initDialogs() {
    document.querySelectorAll('[data-open-dialog]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const dialogId = trigger.getAttribute('data-open-dialog');
        const dialog = document.getElementById(dialogId);
        if (dialog && typeof dialog.showModal === 'function') {
          dialog.showModal();
          playTone('click');
        }
      });
    });

    document.querySelectorAll('dialog[data-close-on-backdrop]').forEach((dialog) => {
      if ('closedBy' in HTMLDialogElement.prototype) {
        dialog.setAttribute('closedby', 'any');
      } else {
        const outside = (e) => {
          const r = dialog.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e); });
        dialog.addEventListener('pointerup', (e) => {
          if (pressedOutside && outside(e)) dialog.close();
        });
      }
    });

    document.querySelectorAll('dialog[data-auto-open-dialog="true"]').forEach((dialog) => {
      if (typeof dialog.showModal === 'function' && !dialog.open) {
        dialog.showModal();
      }
    });

    document.querySelectorAll('[data-copy-text]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const text = btn.getAttribute('data-copy-text') || '';
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
          const original = btn.textContent;
          btn.textContent = 'Copied';
          playTone('click');
          showToast({
            title: 'Copied to clipboard',
            description: text.length > 60 ? `${text.slice(0, 60)}…` : text,
            variant: 'success',
            duration: 2600,
          });
          setTimeout(() => {
            btn.textContent = original;
          }, 1400);
        } catch (_) {
          // Clipboard permission unavailable
        }
      });
    });
  }

  // --- 5. Password Visibility Toggle ---
  function initPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inputId = btn.getAttribute('data-toggle-password');
        const input = document.getElementById(inputId);
        if (!input) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.setAttribute('aria-pressed', showing ? 'false' : 'true');
        btn.textContent = showing ? 'Show' : 'Hide';
      });
    });
  }

  // --- 6. TronBot Inline Knowledge Engine (Quest-Aware) ---
  function getActiveQuestNum() {
    const ws = document.getElementById('quest-workspace');
    if (!ws) return null;
    const n = parseInt(ws.dataset.questNum || '', 10);
    return Number.isNaN(n) ? null : n;
  }

  function getTronBotReply(rawInput) {
    const q = rawInput.trim().toLowerCase();
    if (!q) return 'Enter a question about ethical hacking, quests, timer rules, or navigation.';
    if (q === 'hi' || q === 'hello') return 'Hello, recruit. Ask about any quest objective, tools (GHDB, httrack, theHarvester, ping, nmap, John the Ripper, Medusa), or the mission timer.';

    const activeQuest = getActiveQuestNum();
    if (activeQuest && (q.includes('this quest') || q.includes('this task') || q.includes('how do i'))) {
      return getTronBotReply(`task ${activeQuest}`);
    }

    if (q.includes('timer') || q.includes('score') || q.includes('points')) {
      return 'Each quest runs a 3-minute timer. Completing a task on time awards +10 points; completing after expiry awards +5 points.';
    }
    if (q.includes('task 1') || q.includes('quest 1') || q.includes('dork') || q.includes('ghdb')) {
      return 'Quest 1 covers passive Google Dorking (GHDB): intitle:"Index of" paired with site:<domain> locates exposed directory listings without actively probing the server.';
    }
    if (q.includes('task 2') || q.includes('quest 2') || q.includes('httrack') || q.includes('mirror')) {
      return 'Quest 2 focuses on site mirroring using httrack inside the interactive terminal workspace.';
    }
    if (q.includes('task 3') || q.includes('quest 3') || q.includes('harvester') || q.includes('email')) {
      return 'Quest 3 uses theHarvester to enumerate email addresses from www.amazon.ae.';
    }
    if (q.includes('task 4') || q.includes('quest 4') || q.includes('ping')) {
      return 'Quest 4 performs a ping sweep against 190.2.131.205 and 19.2.11.5 to verify host reachability.';
    }
    if (q.includes('task 5') || q.includes('quest 5') || q.includes('port') || q.includes('nmap')) {
      return 'Quest 5 uses port scanning (e.g. nmap) on the active host to identify open services.';
    }
    if (q.includes('task 6') || q.includes('quest 6') || q.includes('john') || q.includes('hash')) {
      return 'Quest 6 cracks the captured SHA-512 password hash using John the Ripper to recover the plaintext credential.';
    }
    if (q.includes('task 7') || q.includes('quest 7') || q.includes('task 8') || q.includes('quest 8') || q.includes('medusa')) {
      return 'Quests 7 and 8 use Medusa for credential testing and post-access password reset analysis.';
    }
    if (q.includes('penetration') || q.includes('cybersecurity') || q.includes('ethical hacking')) {
      return 'Penetration testing is an authorized simulated cyberattack used to evaluate system defenses and discover remediable weaknesses.';
    }
    if (q.includes('book') || q.includes('manual') || q.includes('outline')) {
      return 'Open the Field Manual from the sidebar (/manual) to search reconnaissance, scanning, and password auditing chapters.';
    }
    if (q.includes('hint')) {
      return 'Click Open Task Hint Drawer in your quest panel or open Hints from the sidebar.';
    }
    if (q.includes('story') || q.includes('plot') || q.includes('trainer') || q.includes('recruiter')) {
      return 'Set on Terra-01, you train under the Recruiter and Trainer to master reconnaissance, network scanning, and credential auditing.';
    }
    return 'I can help with quests 1–8, tools (GHDB, httrack, theHarvester, nmap, John, Medusa), timer scoring, or the Field Manual.';
  }

  function initTronBotPanel() {
    const form = document.getElementById('tronbot-form');
    const input = document.getElementById('tronbot-input');
    const feed = document.getElementById('tronbot-feed');
    const speakCheck = document.getElementById('tronbot-voice');
    if (!form || !input || !feed) return;

    const submitQuestion = (rawText) => {
      const text = rawText.trim();
      if (!text) return;
      const appendMsg = (role, msg) => {
        const item = document.createElement('div');
        item.className = `chat-msg ${role === 'user' ? 'chat-msg--user' : 'chat-msg--bot'}`;
        const prefix = document.createElement('strong');
        prefix.textContent = role === 'user' ? 'You: ' : 'TronBot: ';
        const body = document.createElement('span');
        body.textContent = msg;
        item.append(prefix, body);
        feed.appendChild(item);
        feed.scrollTop = feed.scrollHeight;
      };

      appendMsg('user', text);
      const reply = getTronBotReply(text);
      appendMsg('bot', reply);
      if (speakCheck?.checked && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(reply));
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value;
      input.value = '';
      submitQuestion(text);
    });

    document.querySelectorAll('[data-tronbot-prompt]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const prompt = chip.getAttribute('data-tronbot-prompt') || '';
        playTone('click');
        submitQuestion(prompt);
      });
    });
  }

  function initSfxToggles() {
    setMuted(isMuted());
    document.querySelectorAll('[data-sfx-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = !isMuted();
        setMuted(next);
        if (!next) playTone('click');
        showToast({
          title: next ? 'Audio feedback muted' : 'Audio feedback enabled',
          variant: 'info',
          duration: 2400,
        });
      });
    });
  }

  // --- 7. Shadcn-aligned Collapsible Desktop Sidebar & Mobile Drawer ---
  function initSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const inset = document.getElementById('app-inset');
    if (!sidebar || !inset) return;

    const SIDEBAR_KEY = 'tron_sidebar_state';
    const scroller = sidebar.querySelector('.sidebar-scroller');
    const sheet = sidebar.querySelector('.sidebar__panel');
    const trigger = document.getElementById('sidebar-trigger');
    const closeBtn = document.getElementById('sidebar-close-btn');
    const toggles = document.querySelectorAll('[data-sidebar-toggle]');
    const mqMobile = window.matchMedia('(max-width: 959px)');
    const supportsPopover = typeof sidebar.showPopover === 'function';
    let drawerState = 'closed';

    const getDesktopState = () =>
      localStorage.getItem(SIDEBAR_KEY) === 'collapsed' ? 'collapsed' : 'expanded';

    const applyDesktopState = (state) => {
      document.documentElement.dataset.sidebarState = state;
      try {
        localStorage.setItem(SIDEBAR_KEY, state);
      } catch (_) {}
      if (!mqMobile.matches && trigger) {
        trigger.setAttribute('aria-expanded', state === 'expanded' ? 'true' : 'false');
      }
    };

    const finalizeMobileClose = (restoreFocus = true) => {
      if (drawerState === 'closed' && !sidebar.hasAttribute('aria-modal')) return;
      drawerState = 'closed';
      if (supportsPopover && sidebar.matches(':popover-open')) {
        try {
          sidebar.hidePopover();
        } catch (_) {}
      }
      sidebar.classList.remove('is-drawer-open');
      inset.inert = false;
      sidebar.removeAttribute('aria-modal');
      if (trigger) {
        trigger.setAttribute('aria-expanded', 'false');
        if (restoreFocus && mqMobile.matches) {
          trigger.focus();
        }
      }
    };

    const openMobileDrawer = async () => {
      if (!mqMobile.matches) return;
      drawerState = 'opening';
      if (supportsPopover) {
        if (!sidebar.matches(':popover-open')) {
          sidebar.showPopover();
        }
      } else {
        sidebar.classList.add('is-drawer-open');
      }
      inset.inert = true;
      sidebar.setAttribute('aria-modal', 'true');
      trigger?.setAttribute('aria-expanded', 'true');

      if (scroller) {
        if (!CSS.supports('scroll-initial-target', 'nearest')) {
          scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        }
        scroller.scrollTo({ left: 0, behavior: 'auto' });
        setTimeout(() => {
          if (drawerState === 'opening') drawerState = 'open';
        }, 350);
      } else {
        drawerState = 'open';
      }
      closeBtn?.focus({ preventScroll: true });
    };

    const closeMobileDrawer = () => {
      if (drawerState === 'closed' && !sidebar.hasAttribute('aria-modal')) return;
      drawerState = 'closing';
      if (scroller && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
        setTimeout(() => {
          if (drawerState === 'closing') finalizeMobileClose(true);
        }, 380);
      } else {
        finalizeMobileClose(true);
      }
    };

    const syncViewportMode = () => {
      if (mqMobile.matches) {
        if (supportsPopover) sidebar.setAttribute('popover', 'manual');
        sidebar.setAttribute('role', 'dialog');
        if (drawerState === 'closed') {
          trigger?.setAttribute('aria-expanded', 'false');
        }
      } else {
        finalizeMobileClose(false);
        sidebar.removeAttribute('popover');
        sidebar.removeAttribute('role');
        applyDesktopState(getDesktopState());
      }
    };

    syncViewportMode();
    if (typeof mqMobile.addEventListener === 'function') {
      mqMobile.addEventListener('change', syncViewportMode);
    }

    if (scroller && sheet) {
      if (!CSS.supports('animation-timeline: scroll()')) {
        scroller.addEventListener(
          'scroll',
          () => {
            const w = sheet.offsetWidth || 1;
            const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / w));
            sidebar.style.setProperty('--drawer-backdrop', ratio.toFixed(3));
          },
          { passive: true },
        );
      }

      const visibleThreshold = Math.min(0.05, 1 / Math.max(window.innerWidth, 320));
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries.at(-1);
          if (!entry || !mqMobile.matches) return;
          if (entry.intersectionRatio >= 0.99 && (drawerState === 'opening' || drawerState === 'open')) {
            drawerState = 'open';
            trigger?.setAttribute('aria-expanded', 'true');
          } else if (
            entry.intersectionRatio <= visibleThreshold &&
            (drawerState === 'open' || drawerState === 'closing')
          ) {
            finalizeMobileClose(true);
          }
        },
        { root: sidebar, threshold: [visibleThreshold, 1] },
      );
      observer.observe(sheet);
    }

    const handleToggle = () => {
      playTone('click');
      if (mqMobile.matches) {
        if (sidebar.hasAttribute('aria-modal')) closeMobileDrawer();
        else void openMobileDrawer();
        return;
      }
      const next = getDesktopState() === 'expanded' ? 'collapsed' : 'expanded';
      applyDesktopState(next);
    };

    toggles.forEach((btn) => btn.addEventListener('click', handleToggle));
    closeBtn?.addEventListener('click', closeMobileDrawer);

    sidebar.addEventListener('click', (event) => {
      if (!mqMobile.matches) return;
      if (sheet && !sheet.contains(event.target)) {
        closeMobileDrawer();
        return;
      }
      if (event.target.closest('button[data-open-dialog]')) {
        finalizeMobileClose(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && mqMobile.matches && sidebar.hasAttribute('aria-modal')) {
        closeMobileDrawer();
        return;
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === 'b'
      ) {
        const target = event.target;
        if (target?.closest?.('input, textarea, select, [contenteditable="true"], .xterm')) {
          return;
        }
        event.preventDefault();
        handleToggle();
      }
    });
  }

  // --- 8. ScrollFade Fallback (for browsers without scroll-driven animations) ---
  function initScrollFades() {
    if (CSS.supports('animation-timeline: scroll()')) return;
    document.querySelectorAll('.scroll-fade').forEach((scroller) => {
      const start = document.createElement('div');
      const end = document.createElement('div');
      for (const sentinel of [start, end]) {
        sentinel.setAttribute('aria-hidden', 'true');
        sentinel.style.cssText = 'min-inline-size: 1px; min-block-size: 1px; pointer-events: none; flex-shrink: 0;';
      }
      start.style.marginBlockEnd = '-1px';
      end.style.marginBlockStart = '-1px';
      scroller.prepend(start);
      scroller.append(end);

      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.target === start) {
              scroller.classList.toggle('more-start', !entry.isIntersecting);
            } else if (entry.target === end) {
              scroller.classList.toggle('more-end', !entry.isIntersecting);
            }
          }
        },
        { root: scroller, threshold: 0.99 },
      );
      observer.observe(start);
      observer.observe(end);
    });
  }

  // --- 9. Shadcn Sonner-style Non-blocking Toast Region ---
  let toasterEl = null;
  let toastLiveEl = null;
  const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover');

  function ensureToaster() {
    if (!toasterEl) {
      toasterEl = document.createElement('div');
      toasterEl.id = 'tron-toaster';
      toasterEl.className = 'toaster';
      toasterEl.setAttribute('role', 'region');
      toasterEl.setAttribute('aria-label', 'Notifications');
      if (supportsPopover) {
        toasterEl.setAttribute('popover', 'manual');
      }
      document.body.append(toasterEl);
    }
    if (!toastLiveEl) {
      const label = document.createElement('p');
      label.className = 'visually-hidden';
      label.textContent = 'Screen reader notifications';
      toastLiveEl = document.createElement('div');
      toastLiveEl.id = 'tron-toast-live';
      toastLiveEl.className = 'visually-hidden';
      toastLiveEl.setAttribute('aria-live', 'polite');
      document.body.append(label, toastLiveEl);
    }
  }

  function syncToasterVisibility() {
    if (!toasterEl) return;
    const hasToasts = toasterEl.childElementCount > 0;
    if (supportsPopover) {
      const isOpen = toasterEl.matches(':popover-open');
      if (hasToasts && !isOpen) {
        try {
          toasterEl.showPopover();
        } catch (_) {}
      } else if (!hasToasts && isOpen) {
        try {
          toasterEl.hidePopover();
        } catch (_) {}
      }
    } else {
      toasterEl.classList.toggle('is-toaster-open', hasToasts);
    }
  }

  function announceToast(spoken) {
    if (!spoken) return;
    if (typeof document.ariaNotify === 'function') {
      try {
        document.ariaNotify(spoken);
        return;
      } catch (_) {}
    }
    if (toastLiveEl) {
      toastLiveEl.textContent = '';
      requestAnimationFrame(() => {
        if (toastLiveEl) toastLiveEl.textContent = spoken;
      });
    }
  }

  function showToast(arg, opts = {}) {
    // Suppress background toasts while a modal dialog is open
    if (document.querySelector('dialog[open]')) return null;

    const config = typeof arg === 'string' ? { title: arg, ...opts } : { ...(arg || {}), ...opts };
    const title = String(config.title || '').trim();
    const description = config.description ? String(config.description).trim() : '';
    const variant = config.variant || 'info';
    const duration = typeof config.duration === 'number' ? config.duration : 4200;
    if (!title) return null;

    ensureToaster();
    const triggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    while (toasterEl.childElementCount >= 4) {
      toasterEl.firstElementChild?.remove();
    }

    const toast = document.createElement('div');
    toast.className = `toast toast--${variant}`;

    const body = document.createElement('div');
    body.className = 'toast__body';
    const titleEl = document.createElement('span');
    titleEl.className = 'toast__title';
    titleEl.textContent = title;
    body.append(titleEl);

    if (description) {
      const descEl = document.createElement('span');
      descEl.className = 'toast__desc';
      descEl.textContent = description;
      body.append(descEl);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast__close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';

    toast.append(body, closeBtn);
    toasterEl.append(toast);
    syncToasterVisibility();

    announceToast(description ? `${title}. ${description}` : title);

    let timer = null;
    let remaining = duration;
    let startedAt = Date.now();
    let dismissed = false;

    const removeToast = (manualFocusReturn) => {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timer);
      const wasFocused = toast.contains(document.activeElement);
      const nextSibling = toast.nextElementSibling || toast.previousElementSibling;
      toast.classList.add('is-leaving');
      const finalize = () => {
        toast.remove();
        syncToasterVisibility();
        if (manualFocusReturn && wasFocused) {
          const nextBtn = nextSibling?.querySelector?.('.toast__close');
          if (nextBtn instanceof HTMLElement) nextBtn.focus();
          else if (triggerEl && document.contains(triggerEl)) triggerEl.focus();
        }
      };
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        finalize();
      } else {
        setTimeout(finalize, 160);
      }
    };

    const scheduleAutoClose = () => {
      if (remaining <= 0) return;
      clearTimeout(timer);
      startedAt = Date.now();
      timer = setTimeout(() => {
        if (toast.matches(':hover') || toast.contains(document.activeElement)) {
          remaining = 1200;
          scheduleAutoClose();
          return;
        }
        removeToast(false);
      }, remaining);
    };

    const pauseAutoClose = () => {
      clearTimeout(timer);
      remaining = Math.max(800, remaining - (Date.now() - startedAt));
    };

    toast.addEventListener('pointerenter', pauseAutoClose);
    toast.addEventListener('pointerleave', scheduleAutoClose);
    toast.addEventListener('focusin', pauseAutoClose);
    toast.addEventListener('focusout', scheduleAutoClose);
    closeBtn.addEventListener('click', () => removeToast(true));

    scheduleAutoClose();
    return { dismiss: () => removeToast(false) };
  }

  // --- 10. Hint Book View & Display Mode Tabs ---
  function initHintBook() {
    const tablist = document.querySelector('[data-hints-tablist]');
    const bookPanel = document.getElementById('hints-panel-book');
    const listPanel = document.getElementById('hints-panel-list');
    const bookRoot = document.querySelector('[data-hint-book]');
    if (!tablist || !bookPanel || !listPanel || !bookRoot) return;

    const VIEW_KEY = 'tron_hints_view';
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));

    const setView = (mode, moveFocus = false) => {
      const isBook = mode !== 'list';
      bookPanel.hidden = !isBook;
      listPanel.hidden = isBook;
      tabs.forEach((tab) => {
        const active = (tab.getAttribute('data-hints-view-tab') === 'book') === isBook;
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        tab.setAttribute('tabindex', active ? '0' : '-1');
        if (active && moveFocus) tab.focus();
      });
      try {
        localStorage.setItem(VIEW_KEY, isBook ? 'book' : 'list');
      } catch (_) {}
    };

    const hasExplicitTask = new URLSearchParams(window.location.search).has('task')
      || /\/Hints\/assets\/T\d+\.html/i.test(window.location.pathname);
    try {
      if (!hasExplicitTask && localStorage.getItem(VIEW_KEY) === 'list') {
        setView('list', false);
      }
    } catch (_) {}

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => {
        playTone('click');
        setView(tab.getAttribute('data-hints-view-tab') || 'book', false);
      });
      tab.addEventListener('keydown', (event) => {
        let nextIdx = -1;
        if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') nextIdx = 0;
        else if (event.key === 'End') nextIdx = tabs.length - 1;
        if (nextIdx >= 0) {
          event.preventDefault();
          const nextTab = tabs[nextIdx];
          setView(nextTab.getAttribute('data-hints-view-tab') || 'book', true);
        }
      });
    });

    const spreads = Array.from(bookRoot.querySelectorAll('[data-book-spread]'));
    const chapterBtns = Array.from(bookRoot.querySelectorAll('[data-book-goto]'));
    const prevBtn = bookRoot.querySelector('[data-book-prev]');
    const nextBtn = bookRoot.querySelector('[data-book-next]');
    if (!spreads.length) return;

    const total = spreads.length;
    const maxUnlockedRaw = parseInt(bookRoot.getAttribute('data-max-unlocked') || String(total), 10);
    const maxUnlocked = Math.max(1, Math.min(total, Number.isNaN(maxUnlockedRaw) ? total : maxUnlockedRaw));
    let current = parseInt(bookRoot.getAttribute('data-initial-task') || '1', 10) || 1;
    current = Math.max(1, Math.min(maxUnlocked, current));

    const showPage = (targetNum, direction = 0) => {
      const clamped = Math.max(1, Math.min(maxUnlocked, targetNum));
      if (clamped === current && direction !== 0) return;
      current = clamped;

      spreads.forEach((spread) => {
        const num = parseInt(spread.getAttribute('data-book-spread') || '0', 10);
        const isCurrent = num === current;
        spread.hidden = !isCurrent;
        spread.classList.remove('is-turning-next', 'is-turning-prev');
        if (isCurrent && direction !== 0) {
          spread.classList.add(direction > 0 ? 'is-turning-next' : 'is-turning-prev');
        }
      });

      chapterBtns.forEach((btn) => {
        const num = parseInt(btn.getAttribute('data-book-goto') || '0', 10);
        if (num === current) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });

      if (prevBtn) prevBtn.disabled = current <= 1;
      if (nextBtn) nextBtn.disabled = current >= maxUnlocked;
    };

    showPage(current, 0);

    prevBtn?.addEventListener('click', () => {
      if (current > 1) {
        playTone('click');
        showPage(current - 1, -1);
      }
    });

    nextBtn?.addEventListener('click', () => {
      if (current < maxUnlocked) {
        playTone('click');
        showPage(current + 1, 1);
      }
    });

    chapterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const num = parseInt(btn.getAttribute('data-book-goto') || '1', 10);
        if (num > maxUnlocked || num === current) return;
        playTone('click');
        showPage(num, num > current ? 1 : -1);
      });
    });

    document.addEventListener('keydown', (event) => {
      if (bookPanel.hidden || document.querySelector('dialog[open]')) return;
      const target = event.target;
      if (target?.closest?.('input, textarea, select, [role="tablist"], [contenteditable="true"]')) {
        return;
      }
      if (event.key === 'ArrowLeft' && current > 1) {
        event.preventDefault();
        playTone('click');
        showPage(current - 1, -1);
      } else if (event.key === 'ArrowRight' && current < maxUnlocked) {
        event.preventDefault();
        playTone('click');
        showPage(current + 1, 1);
      }
    });
  }

  // --- 11. DiceBear Avatar Hydration & Fallback ---
  function initAvatars() {
    let saved = '';
    let useCustom = true;
    try {
      saved = localStorage.getItem('tron_avatar_dataurl') || '';
      useCustom = localStorage.getItem('tron_avatar_mode') !== 'dicebear';
    } catch (_) {}

    document.querySelectorAll('img[data-fallback-src]').forEach((img) => {
      img.addEventListener('error', () => {
        const fallback = img.getAttribute('data-fallback-src');
        if (fallback && img.src !== new URL(fallback, window.location.origin).href) {
          img.removeAttribute('data-fallback-src');
          img.src = fallback;
        }
      });
    });

    if (saved && useCustom) {
      document.querySelectorAll('img[data-cadet-avatar]').forEach((img) => {
        img.src = saved;
      });
    }
  }

  window.tronUI = {
    oklchToHex,
    readTokenHex,
    playTone,
    getTronBotReply,
    toast: showToast,
  };

  document.addEventListener('DOMContentLoaded', () => {
    initFormValidationSync();
    initDialogs();
    initPasswordToggles();
    initTronBotPanel();
    initSfxToggles();
    initSidebar();
    initScrollFades();
    initHintBook();
    initAvatars();
  });
})();
