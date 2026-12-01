import { initHero3D } from './scene3d.js';

(function () {
  'use strict';

  const doc = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Dynamic footer year
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Toast & Clipboard ---------- */
  const toast = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy') ? resolve() : reject();
      } catch (err) {
        reject(err);
      }
      document.body.removeChild(ta);
    });
  }

  function copyEmailAddress(email = 'faheemhaider521@gmail.com') {
    copyText(email).then(
      () => showToast('Email copied: ' + email),
      () => showToast('Email: ' + email)
    );
  }

  document.querySelectorAll('a[href^="mailto:"], [data-copy-email]').forEach((el) => {
    el.addEventListener('click', () => {
      const href = el.getAttribute('href') || '';
      const email = href.startsWith('mailto:')
        ? href.replace('mailto:', '').split('?')[0]
        : el.getAttribute('data-copy-email') || 'faheemhaider521@gmail.com';
      copyEmailAddress(email);
    });
  });

  /* ---------- Theme Toggle (Dark-First + Light Mode) ---------- */
  function setTheme(next) {
    doc.setAttribute('data-theme', next);
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.setAttribute('content', next === 'light' ? '#F8FAFC' : '#06070A');
    });
    try {
      localStorage.setItem('theme', next);
    } catch (_) {}
  }

  function toggleTheme() {
    const cur = doc.getAttribute('data-theme') || 'dark';
    const next = cur === 'dark' ? 'light' : 'dark';
    setTheme(next);
    showToast(next === 'light' ? 'Switched to Light Mode' : 'Switched to Obsidian Dark Mode');
  }

  document.getElementById('themeToggle')?.addEventListener('click', toggleTheme);

  /* ---------- 3D Spatial Hero & Stage Tabs ---------- */
  let selectNodeFn = null;
  const heroCanvas = document.getElementById('hero-3d-canvas');
  const stageStatus = document.getElementById('stage-status');

  const setActivePill = (nodeId) => {
    document.querySelectorAll('.node-pill').forEach((p) => p.classList.toggle('active', p.getAttribute('data-node') === nodeId));
  };

  initHero3D({
    canvas: heroCanvas,
    statusEl: stageStatus,
    onNodeSelect: (cb) => { selectNodeFn = cb; },
    // Clicking a node inside the 3D scene keeps the legend pills in sync
    onFocusChange: setActivePill,
  });

  document.querySelectorAll('.stage-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-stage-tab');
      document.querySelectorAll('.stage-tab').forEach((t) => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.stage-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === 'stage-' + target);
      });
    });
  });

  document.querySelectorAll('.node-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      const nodeId = pill.getAttribute('data-node') || 'core';
      setActivePill(nodeId);
      if (selectNodeFn) selectNodeFn(nodeId);
    });
  });

  /* ---------- Cursor Spotlight Cards ---------- */
  if (!reduceMotion && window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.spotlight-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
        card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
      });
    });
  }

  /* ---------- Active Nav Pill & Scroll-Spy ---------- */
  const links = Array.from(document.querySelectorAll('#navLinks a'));
  const navPill = document.getElementById('navPill');
  let activeLink = null;

  function movePill(a) {
    if (!navPill) return;
    if (!a) {
      navPill.style.opacity = '0';
      return;
    }
    navPill.style.width = a.offsetWidth + 'px';
    navPill.style.transform = `translateX(${a.offsetLeft}px)`;
    navPill.style.opacity = '1';
  }

  function setActive(a) {
    if (a === activeLink) return;
    activeLink = a;
    links.forEach((l) => {
      l.classList.toggle('active', l === a);
      if (l === a) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
    });
    movePill(a);
  }
  window.addEventListener('resize', () => { if (activeLink) movePill(activeLink); });

  /* ---------- Scroll Progress, Sticky Nav, Timeline Fill, Back-to-top ---------- */
  const nav = document.getElementById('nav');
  const toTop = document.getElementById('toTop');
  const scrollProgress = document.getElementById('scrollProgress');
  const timeline = document.getElementById('timeline');
  let ticking = false;

  function onScroll() {
    const y = window.scrollY;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (scrollProgress) scrollProgress.style.transform = `scaleX(${Math.min(1, y / max)})`;
    if (nav) nav.classList.toggle('scrolled', y > 10);
    if (toTop) toTop.classList.toggle('show', y > window.innerHeight * 0.9);
    if (y >= max - 6 && links.length) setActive(links[links.length - 1]);

    if (timeline) {
      const rect = timeline.getBoundingClientRect();
      const vh = window.innerHeight;
      const prog = Math.max(0.12, Math.min(1, (vh * 0.7 - rect.top) / Math.max(1, rect.height)));
      timeline.style.setProperty('--tl-progress', prog.toFixed(3));
    }
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(onScroll);
      ticking = true;
    }
  }, { passive: true });
  onScroll();

  /* ---------- Mobile Menu ---------- */
  const menu = document.getElementById('mobileMenu');
  const menuBtn = document.getElementById('menuBtn');
  const menuIcon = menuBtn?.querySelector('use');

  function setMenu(open) {
    if (!menu || !menuBtn) return;
    menu.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (menuIcon) menuIcon.setAttribute('href', open ? '#i-x' : '#i-menu');
    document.body.style.overflow = open ? 'hidden' : '';
  }

  menuBtn?.addEventListener('click', () => setMenu(!menu?.classList.contains('open')));
  menu?.querySelectorAll('a, button').forEach((el) => {
    el.addEventListener('click', () => setMenu(false));
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1020 && menu?.classList.contains('open')) setMenu(false);
  });

  /* ---------- Résumé Availability Check ---------- */
  const resumeLinks = document.querySelectorAll('[data-resume]');
  function hideResume() { resumeLinks.forEach((el) => { el.style.display = 'none'; }); }
  if (location.protocol.indexOf('http') === 0 && window.fetch) {
    fetch('resume.pdf', { method: 'HEAD' })
      .then((r) => {
        const type = r.headers.get('content-type') || '';
        if (!r.ok || (type && type.indexOf('pdf') === -1)) hideResume();
      })
      .catch(() => {});
  }

  /* ---------- Hero Kinetic Word Rotator ---------- */
  const words = document.querySelectorAll('#rotator .word');
  if (words.length > 1 && !reduceMotion) {
    let wi = 0;
    setInterval(() => {
      const cur = words[wi];
      wi = (wi + 1) % words.length;
      const next = words[wi];
      cur.classList.remove('is-active');
      cur.classList.add('is-leaving');
      next.classList.remove('is-leaving');
      next.classList.add('is-active');
      setTimeout(() => cur.classList.remove('is-leaving'), 650);
    }, 2600);
  }

  /* ---------- Filter Bars (Case Studies + More Projects) ---------- */
  function setupFilter(barId, itemSelector, countId) {
    const bar = document.getElementById(barId);
    if (!bar) return;
    const items = Array.from(document.querySelectorAll(itemSelector));
    const countEl = countId ? document.getElementById(countId) : null;

    bar.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.getAttribute('data-filter') || 'all';
        bar.querySelectorAll('.filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
        let visible = 0;
        items.forEach((item) => {
          const cats = (item.getAttribute('data-category') || '').split(/\s+/);
          const show = filter === 'all' || cats.includes(filter);
          item.classList.toggle('is-hidden', !show);
          if (show) {
            item.classList.add('in');
            visible++;
          }
        });
        if (countEl) countEl.textContent = `${visible} shown`;
        fillLastRow();
      });
    });
  }

  /* Widen the last visible project card when the final grid row would otherwise have one empty slot. */
  const projectGrid = document.querySelector('.projects');
  function fillLastRow() {
    if (!projectGrid) return;
    const cards = Array.from(projectGrid.querySelectorAll('.project'));
    cards.forEach((c) => c.classList.remove('is-wide'));
    const visible = cards.filter((c) => !c.classList.contains('is-hidden'));
    const cols = getComputedStyle(projectGrid).gridTemplateColumns.split(' ').filter(Boolean).length;
    const rem = visible.length % cols;
    if (cols > 1 && rem > 0 && cols - rem === 1) visible[visible.length - 1].classList.add('is-wide');
  }

  setupFilter('case-filters', '.case', 'case-count');
  setupFilter('project-filters', '.project', 'project-count');
  fillLastRow();
  let fillTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(fillTimer); fillTimer = setTimeout(fillLastRow, 150); });

  /* ---------- Skill Search Highlight ---------- */
  const skillInput = document.getElementById('skill-search');
  if (skillInput) {
    const skillItems = Array.from(document.querySelectorAll('.skill-list li'));
    skillInput.addEventListener('input', () => {
      const q = skillInput.value.trim().toLowerCase();
      skillItems.forEach((li) => {
        if (!q) {
          li.classList.remove('dimmed', 'matched');
          return;
        }
        const match = li.textContent.toLowerCase().includes(q);
        li.classList.toggle('matched', match);
        li.classList.toggle('dimmed', !match);
      });
    });
  }

  /* ---------- Screenshot Lightbox Modal ---------- */
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lb-img');
  const lbTitle = document.getElementById('lb-title');
  const lbCaption = document.getElementById('lb-caption');
  const lbPrev = document.getElementById('lb-prev');
  const lbNext = document.getElementById('lb-next');
  const lbClose = document.getElementById('lb-close');
  let lbGroup = [];
  let lbIndex = 0;

  function renderLightbox() {
    const item = lbGroup[lbIndex];
    if (!item || !lbImg) return;
    lbImg.src = item.src;
    lbImg.alt = item.alt;
    if (lbTitle) lbTitle.textContent = `${item.title} (${lbIndex + 1} / ${lbGroup.length})`;
    if (lbCaption) lbCaption.textContent = item.alt || '';
    if (lbPrev) lbPrev.disabled = lbGroup.length <= 1;
    if (lbNext) lbNext.disabled = lbGroup.length <= 1;
  }

  function openLightbox(group, index) {
    if (!lightbox) return;
    lbGroup = group;
    lbIndex = index;
    renderLightbox();
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    lbClose?.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('.case').forEach((caseEl) => {
    const shots = Array.from(caseEl.querySelectorAll('.window.shot'));
    const group = shots.map((el) => {
      const img = el.querySelector('img');
      const barTitle = el.querySelector('.window-bar span')?.textContent || 'Screenshot';
      return {
        src: el.getAttribute('href') || img?.getAttribute('src') || '',
        alt: img?.getAttribute('alt') || '',
        title: barTitle,
      };
    });

    shots.forEach((shot, idx) => {
      shot.addEventListener('click', (e) => {
        e.preventDefault();
        openLightbox(group, idx);
      });
    });
  });

  lbPrev?.addEventListener('click', () => {
    if (!lbGroup.length) return;
    lbIndex = (lbIndex - 1 + lbGroup.length) % lbGroup.length;
    renderLightbox();
  });
  lbNext?.addEventListener('click', () => {
    if (!lbGroup.length) return;
    lbIndex = (lbIndex + 1) % lbGroup.length;
    renderLightbox();
  });
  lbClose?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  /* ---------- Quick CV Slide-Over Drawer ---------- */
  const cvDrawer = document.getElementById('cv-drawer');
  const cvClose = document.getElementById('cv-close');

  function openCvDrawer() {
    if (!cvDrawer) return;
    cvDrawer.classList.add('open');
    cvDrawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    cvClose?.focus();
  }

  function closeCvDrawer() {
    if (!cvDrawer) return;
    cvDrawer.classList.remove('open');
    cvDrawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-open-cv]').forEach((btn) => {
    btn.addEventListener('click', openCvDrawer);
  });
  cvClose?.addEventListener('click', closeCvDrawer);
  cvDrawer?.addEventListener('click', (e) => {
    if (e.target === cvDrawer) closeCvDrawer();
  });

  /* ---------- Command Palette (Ctrl/Cmd + K) ---------- */
  const cmdk = document.getElementById('cmdk');
  const cmdkInput = document.getElementById('cmdk-input');
  const cmdkList = document.getElementById('cmdk-list');

  const COMMANDS = [
    { label: 'Go to About', hint: 'Section', run: () => location.hash = '#about' },
    { label: 'Go to Case Studies', hint: '5 Projects', run: () => location.hash = '#work' },
    { label: '01 · Ordexa — Multi-tenant COD SaaS', hint: 'Case Study', run: () => document.getElementById('cs-ordexa')?.scrollIntoView() },
    { label: '02 · Fundlify — Shopify Crowdfunding App', hint: 'Case Study', run: () => document.getElementById('cs-fundlify')?.scrollIntoView() },
    { label: '03 · Sourcequip — Multi-vendor Marketplace', hint: 'Case Study', run: () => document.getElementById('cs-sourcequip')?.scrollIntoView() },
    { label: '04 · SD Fleet — Multi-store Commerce', hint: 'Case Study', run: () => document.getElementById('cs-sdfleet')?.scrollIntoView() },
    { label: '05 · Mexicano — Restaurant Ordering API', hint: 'Case Study', run: () => document.getElementById('cs-mexicano')?.scrollIntoView() },
    { label: 'Go to Experience & Education', hint: 'Timeline', run: () => location.hash = '#experience' },
    { label: 'Go to Technical Skills', hint: 'Stack', run: () => location.hash = '#skills' },
    { label: 'How I Build with AI', hint: 'AI Workflow', run: () => location.hash = '#ai' },
    { label: 'Go to Services', hint: 'Capabilities', run: () => location.hash = '#services' },
    { label: 'Go to Contact', hint: 'Hire / Connect', run: () => location.hash = '#contact' },
    { label: 'Open Quick CV (Recruiter Fast-Scan)', hint: 'Drawer', run: () => openCvDrawer() },
    { label: 'Toggle Dark / Light Theme', hint: 'Appearance', run: () => toggleTheme() },
    { label: 'Copy Email (faheemhaider521@gmail.com)', hint: 'Clipboard', run: () => copyEmailAddress() },
    { label: 'Download Résumé PDF', hint: 'resume.pdf', run: () => { const a = document.createElement('a'); a.href = 'resume.pdf'; a.download = 'Faheem-Haider-Resume.pdf'; a.click(); } },
    { label: 'Open GitHub Profile', hint: 'github.com/faheem284', run: () => window.open('https://github.com/faheem284', '_blank', 'noopener') },
    { label: 'Open LinkedIn Profile', hint: 'linkedin.com/in/faheemhaider07', run: () => window.open('https://www.linkedin.com/in/faheemhaider07', '_blank', 'noopener') },
  ];

  let filteredCmds = COMMANDS;
  let cmdIdx = 0;

  function renderCmdk() {
    if (!cmdkList) return;
    cmdkList.innerHTML = '';
    if (!filteredCmds.length) {
      cmdkList.innerHTML = '<div class="cmdk-item"><span>No matching actions</span></div>';
      return;
    }
    filteredCmds.forEach((cmd, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cmdk-item' + (i === cmdIdx ? ' active' : '');
      btn.innerHTML = `<span>${cmd.label}</span><small>${cmd.hint}</small>`;
      btn.addEventListener('click', () => {
        closeCmdk();
        cmd.run();
      });
      cmdkList.appendChild(btn);
    });
  }

  function openCmdk() {
    if (!cmdk) return;
    filteredCmds = COMMANDS;
    cmdIdx = 0;
    if (cmdkInput) cmdkInput.value = '';
    renderCmdk();
    cmdk.classList.add('open');
    cmdk.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => cmdkInput?.focus(), 20);
  }

  function closeCmdk() {
    if (!cmdk) return;
    cmdk.classList.remove('open');
    cmdk.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.getElementById('cmdkTrigger')?.addEventListener('click', openCmdk);
  cmdk?.addEventListener('click', (e) => { if (e.target === cmdk) closeCmdk(); });
  cmdkInput?.addEventListener('input', () => {
    const q = cmdkInput.value.trim().toLowerCase();
    filteredCmds = COMMANDS.filter((c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q));
    cmdIdx = 0;
    renderCmdk();
  });

  /* ---------- Global Keyboard Shortcuts ---------- */
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      cmdk?.classList.contains('open') ? closeCmdk() : openCmdk();
      return;
    }

    if (cmdk?.classList.contains('open')) {
      if (e.key === 'Escape') { closeCmdk(); return; }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        cmdIdx = (cmdIdx + 1) % Math.max(1, filteredCmds.length);
        renderCmdk();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        cmdIdx = (cmdIdx - 1 + Math.max(1, filteredCmds.length)) % Math.max(1, filteredCmds.length);
        renderCmdk();
      } else if (e.key === 'Enter' && filteredCmds[cmdIdx]) {
        e.preventDefault();
        const chosen = filteredCmds[cmdIdx];
        closeCmdk();
        chosen.run();
      }
      return;
    }

    if (lightbox?.classList.contains('open')) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') lbPrev?.click();
      else if (e.key === 'ArrowRight') lbNext?.click();
      return;
    }

    if (e.key === 'Escape') {
      if (cvDrawer?.classList.contains('open')) closeCvDrawer();
      if (menu?.classList.contains('open')) { setMenu(false); menuBtn?.focus(); }
    }
  });

  /* ---------- Count-up & Intersection Observers ---------- */
  function countUp(el) {
    const target = parseInt(el.getAttribute('data-count') || '', 10);
    if (reduceMotion || isNaN(target)) return;
    let start = null;
    const dur = 1300;
    function step(ts) {
      if (!start) start = ts;
      const p = Math.min((ts - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-US');
      if (p < 1) requestAnimationFrame(step);
    }
    el.textContent = '0';
    requestAnimationFrame(step);
  }

  if ('IntersectionObserver' in window) {
    const revealIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          revealIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    document.querySelectorAll('.reveal').forEach((el) => revealIO.observe(el));

    const countIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          countUp(entry.target);
          countIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('[data-count]').forEach((el) => countIO.observe(el));

    const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    const navIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const match = links.find((a) => a.getAttribute('href') === '#' + entry.target.id);
        if (match) setActive(match);
      });
    }, { rootMargin: '-42% 0px -50% 0px' });
    sections.forEach((s) => navIO.observe(s));

    const heroEl = document.querySelector('.hero');
    if (heroEl) {
      const heroIO = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) setActive(null);
      }, { rootMargin: '-42% 0px -50% 0px' });
      heroIO.observe(heroEl);
    }
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
  }
})();

