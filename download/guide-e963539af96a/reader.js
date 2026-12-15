(() => {
  'use strict';
  const find = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const pages = all('.page');
  const thumbs = all('[data-page]');
  const turns = all('[data-step]');
  const counters = all('.current');
  const paper = find('.paper');
  const zoom = find('#zoom');
  const canvas = find('.canvas');
  const big = find('.canvas img');
  const error = find('#page-error');
  const link = find('link[rel="canonical"]').href;
  const fromHash = () => {
    const match = /^#page=([1-6])$/.exec(location.hash);
    return match ? Number(match[1]) - 1 : 0;
  };
  const clamp = (number, min, max) => Math.min(max, Math.max(min, number));
  let page = fromHash();
  let scale = 1;
  let timer;

  function focusPoint() {
    return [(canvas.scrollLeft + canvas.clientWidth / 2) / Math.max(1, canvas.scrollWidth),
            (canvas.scrollTop + canvas.clientHeight / 2) / Math.max(1, canvas.scrollHeight)];
  }
  function sizePage(factor, center = false) {
    if (!zoom.open) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const [x, y] = center ? [.5, .5] : focusPoint();
    scale = clamp(factor, 1, 4);
    const width = Math.floor(Math.min(w, h * 2480 / 1754) * scale);
    big.style.width = width + 'px';
    big.style.height = Math.floor(width * 1754 / 2480) + 'px';
    find('#fit').textContent = Math.round(scale * 100) + '%';
    find('#out').disabled = scale <= 1;
    find('#in').disabled = scale >= 4;
    canvas.classList.toggle('pannable', scale > 1);
    canvas.scrollLeft = canvas.scrollWidth * x - w / 2;
    canvas.scrollTop = canvas.scrollHeight * y - h / 2;
  }
  function showLarge() {
    big.src = pages[page].src;
    big.alt = pages[page].alt;
    sizePage(scale, true);
  }
  function show(next, updateURL = true) {
    page = clamp(next, 0, pages.length - 1);
    pages.forEach((slide, i) => {
      if (Math.abs(i - page) <= 1) slide.loading = 'eager';
      slide.hidden = i !== page;
      if (i === page) thumbs[i].setAttribute('aria-current', 'page');
      else thumbs[i].removeAttribute('aria-current');
    });
    turns.forEach(button => {
      const target = page + Number(button.dataset.step);
      button.disabled = target < 0 || target >= pages.length;
    });
    const title = thumbs[page].getAttribute('aria-label').split('、')[1];
    find('.section-name').textContent = title;
    paper.setAttribute('aria-label', pages[page].alt + ' タップして拡大表示');
    counters.forEach(counter => { counter.textContent = page + 1; });
    error.hidden = !pages[page].complete || pages[page].naturalWidth > 0;
    if (zoom.open) showLarge();
    if (updateURL && location.protocol !== 'file:') {
      history.replaceState(null, '', location.pathname + location.search + (page ? '#page=' + (page + 1) : ''));
    }
  }
  thumbs.forEach((button, i) => button.addEventListener('click', () => show(i)));
  turns.forEach(button => button.addEventListener('click', () => show(page + Number(button.dataset.step))));
  pages.forEach((slide, i) => {
    slide.addEventListener('error', () => { if (i === page) error.hidden = false; });
    slide.addEventListener('load', () => { if (i === page) error.hidden = true; });
  });
  window.addEventListener('hashchange', () => show(fromHash(), false));
  window.addEventListener('beforeprint', () => pages.forEach(p => { p.loading = 'eager'; }));
  function openViewer(large) {
    if (typeof zoom.showModal !== 'function') {
      location.href = find('a[download]').href + '#page=' + (page + 1);
      return;
    }
    zoom.showModal();
    scale = large ? (canvas.clientWidth < 680 ? 2.5 : 1.5) : 1;
    showLarge();
  }
  find('#enlarge').addEventListener('click', () => openViewer(true));
  find('#full').addEventListener('click', () => openViewer(false));
  find('#close').addEventListener('click', () => zoom.close());
  find('#out').addEventListener('click', () => sizePage(scale - .5));
  find('#in').addEventListener('click', () => sizePage(scale + .5));
  find('#fit').addEventListener('click', () => sizePage(1));
  window.addEventListener('resize', () => { if (zoom.open) sizePage(scale, true); });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || find('#copybox').open) return;
    if (zoom.open && e.target === canvas && scale > 1 && e.key.startsWith('Arrow')) return;
    switch (e.key) {
      case 'ArrowLeft': case 'PageUp': show(page - 1); break;
      case 'ArrowRight': case 'PageDown': show(page + 1); break;
      case 'Home': show(0); break;
      case 'End': show(pages.length - 1); break;
      case '+': case '=': if (zoom.open) sizePage(scale + .5); else openViewer(true); break;
      case '-': if (!zoom.open) return; sizePage(scale - .5); break;
      default: return;
    }
    e.preventDefault();
  });

  // A horizontal swipe advances a page. Keep ordinary scrolling and pinch zoom native.
  let swipe, suppressClick = 0;
  paper.addEventListener('touchstart', e => {
    swipe = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  paper.addEventListener('touchcancel', () => { swipe = null; });
  paper.addEventListener('touchend', e => {
    if (!swipe || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - swipe.clientX;
    const dy = e.changedTouches[0].clientY - swipe.clientY;
    swipe = null;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    suppressClick = performance.now() + 400;
    show(page + (dx < 0 ? 1 : -1));
  }, {passive:true});
  paper.addEventListener('click', () => { if (performance.now() >= suppressClick) openViewer(true); });
  let drag;
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || scale === 1 || e.target !== big) return;
    drag = [e.clientX + canvas.scrollLeft, e.clientY + canvas.scrollTop];
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('panning');
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerType !== 'mouse') return;
    canvas.scrollLeft = drag[0] - e.clientX;
    canvas.scrollTop = drag[1] - e.clientY;
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    canvas.classList.remove('panning');
  });
  find('#copy').addEventListener('click', async () => {
    const url = link + (page ? '#page=' + (page + 1) : '');
    try {
      await navigator.clipboard.writeText(url);
      const toast = find('.notice');
      toast.querySelector('span').textContent = url;
      toast.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => { toast.hidden = true; }, 3800);
    } catch {
      const dialog = find('#copybox');
      const input = dialog.querySelector('input');
      input.value = url;
      if (typeof dialog.showModal !== 'function') {
        window.prompt('資料のURLをコピーしてください', url);
        return;
      }
      dialog.showModal();
      input.focus();
      input.select();
    }
  });
  show(page, false);
})();
