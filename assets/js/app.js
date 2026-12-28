/* The New York Meridian — reader interactions (no dependencies) */
(function () {
  'use strict';

  var root = document.body.getAttribute('data-root') || '';
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var esc = function (value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  var normalize = function (value) {
    return String(value || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  };

  /* ------------------------------ Search overlay ----------------------------- */
  var overlay = $('#search-overlay');
  var lastFocus = null;
  function openSearch() {
    if (!overlay) return;
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    var input = $('[data-search-input]', overlay);
    if (input) setTimeout(function () { input.focus(); }, 30);
  }
  function closeSearch() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.documentElement.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }
  $$('[data-search-open]').forEach(function (btn) { btn.addEventListener('click', openSearch); });
  if (overlay) {
    $$('[data-search-close]', overlay).forEach(function (btn) { btn.addEventListener('click', closeSearch); });
    overlay.addEventListener('mousedown', function (event) { if (event.target === overlay) closeSearch(); });
  }
  document.addEventListener('keydown', function (event) {
    var tag = (event.target && event.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || (event.target && event.target.isContentEditable);
    if (event.key === 'Escape') closeSearch();
    if (event.key === '/' && !typing && overlay && overlay.hidden) {
      event.preventDefault();
      openSearch();
    }
  });

  /* ----------------------------- Reading progress ---------------------------- */
  var progress = $('#read-progress');
  if (progress) {
    var ticking = false;
    var updateProgress = function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      progress.style.width = pct.toFixed(2) + '%';
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(updateProgress); }
    }, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  /* --------------------------- Back to top shortcuts ------------------------- */
  $$('[data-back-top]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  /* -------------------------- Article reading tools -------------------------- */
  var articleMain = $('.article-main');
  if (articleMain) {
    var FONT_KEY = 'meridian-font-size';
    var MIN_FONT = 16, MAX_FONT = 23, DEFAULT_FONT = 19;
    var stored = parseInt(safeGet(FONT_KEY), 10);
    var fontSize = stored >= MIN_FONT && stored <= MAX_FONT ? stored : DEFAULT_FONT;
    var applyFont = function () {
      articleMain.style.setProperty('--article-size', fontSize + 'px');
      var dec = $('[data-font-dec]');
      var inc = $('[data-font-inc]');
      if (dec) dec.disabled = fontSize <= MIN_FONT;
      if (inc) inc.disabled = fontSize >= MAX_FONT;
    };
    applyFont();
    var decBtn = $('[data-font-dec]');
    var incBtn = $('[data-font-inc]');
    if (decBtn) decBtn.addEventListener('click', function () {
      fontSize = Math.max(MIN_FONT, fontSize - 1); safeSet(FONT_KEY, String(fontSize)); applyFont();
    });
    if (incBtn) incBtn.addEventListener('click', function () {
      fontSize = Math.min(MAX_FONT, fontSize + 1); safeSet(FONT_KEY, String(fontSize)); applyFont();
    });

    var copyBtn = $('[data-copy-link]');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var done = function () {
        var original = copyBtn.textContent;
        copyBtn.textContent = 'Link copied';
        setTimeout(function () { copyBtn.textContent = original; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(window.location.href).then(done).catch(function () { fallbackCopy(window.location.href, done); });
      } else {
        fallbackCopy(window.location.href, done);
      }
    });

    var slug = articleMain.getAttribute('data-article-slug') || '';
    var saveBtn = $('[data-bookmark]');
    if (saveBtn && slug) {
      var renderSave = function (on) {
        saveBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        saveBtn.textContent = on ? 'Saved' : 'Save';
      };
      var isSaved = function () {
        try { return JSON.parse(localStorage.getItem('meridian-saved') || '[]').indexOf(slug) !== -1; } catch (e) { return false; }
      };
      renderSave(isSaved());
      saveBtn.addEventListener('click', function () {
        var list = [];
        try { list = JSON.parse(localStorage.getItem('meridian-saved') || '[]'); } catch (e) { list = []; }
        if (!Array.isArray(list)) list = [];
        var idx = list.indexOf(slug);
        if (idx === -1) list.push(slug); else list.splice(idx, 1);
        safeSet('meridian-saved', JSON.stringify(list));
        renderSave(idx === -1);
      });
    }

    var printBtn = $('[data-print]');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { window.prompt('Copy this link:', text); }
    document.body.removeChild(ta);
  }
  function safeGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function safeSet(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } }

  /* ------------------------------- Search page ------------------------------- */
  var resultsEl = $('#search-results');
  if (resultsEl) {
    var form = $('#search-page-form');
    var input = $('#search-q');
    var status = $('#search-status');
    var index = null;
    var loading = null;
    var params = new URLSearchParams(window.location.search);
    var initialQuery = (params.get('q') || '').trim();
    if (input) input.value = initialQuery;

    var loadIndex = function () {
      if (index) return Promise.resolve(index);
      if (!loading) {
        loading = fetch(root + 'search-index.json')
          .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
          .then(function (data) { index = Array.isArray(data) ? data : []; return index; });
      }
      return loading;
    };

    var initials = {
      world: 'W', us: 'US', politics: 'P', 'new-york': 'NY', business: 'B', technology: 'T',
      science: 'S', health: 'H', climate: 'C', sports: 'SP', arts: 'A', culture: 'C', food: 'F', travel: 'TR', opinion: 'O'
    };

    var mediaHtml = function (item) {
      if (item.image) {
        return '<a class="result-media" href="' + root + esc(item.url) + '" tabindex="-1" aria-hidden="true"><img src="' + root + esc(item.image) + '" alt="" loading="lazy"></a>';
      }
      return '<a class="result-media" href="' + root + esc(item.url) + '" tabindex="-1" aria-hidden="true"><span class="no-art" data-section="' + esc(item.section) + '"><span class="no-art-frame"></span><span class="no-art-initial">' + esc(initials[item.section] || 'M') + '</span></span></a>';
    };

    var render = function (query) {
      var q = normalize(query).trim();
      if (!q) {
        resultsEl.innerHTML = '';
        status.textContent = 'Type a word or phrase to search ' + (index ? index.length : 'the') + ' stories.';
        return;
      }
      var tokens = q.split(/\s+/).filter(function (t) { return t.length > 1 || /^[0-9]$/.test(t); });
      if (!tokens.length) tokens = [q];
      var scored = [];
      index.forEach(function (item) {
        var title = normalize(item.title);
        var dek = normalize(item.dek + ' ' + item.summary);
        var tags = normalize((item.tags || []).join(' '));
        var desk = normalize(item.sectionLabel + ' ' + item.section);
        var body = normalize(item.text || '');
        var all = title + ' ' + dek + ' ' + tags + ' ' + desk + ' ' + body;
        var score = 0;
        var matched = true;
        tokens.forEach(function (tok) {
          if (all.indexOf(tok) === -1) { matched = false; return; }
          if (title.indexOf(tok) !== -1) score += 6;
          if (tags.indexOf(tok) !== -1) score += 3;
          if (dek.indexOf(tok) !== -1) score += 2;
          if (desk.indexOf(tok) !== -1) score += 2;
          score += 1;
        });
        if (!matched) return;
        if (title.indexOf(q) !== -1) score += 8;
        if (dek.indexOf(q) !== -1) score += 3;
        scored.push({ item: item, score: score });
      });
      scored.sort(function (a, b) { return b.score - a.score || (new Date(b.item.publishedAt) - new Date(a.item.publishedAt)); });
      if (!scored.length) {
        resultsEl.innerHTML = '<div class="result-empty"><strong>No stories found for “' + esc(query) + '”.</strong><br>Try a shorter phrase, a different spelling, or browse by desk from the menu above.</div>';
        status.textContent = '0 results';
        return;
      }
      status.textContent = scored.length + (scored.length === 1 ? ' result' : ' results') + ' for “' + query + '”';
      resultsEl.innerHTML = scored.map(function (entry) {
        var item = entry.item;
        var badge = item.isBrief ? '<span class="flag">Brief</span>' : item.isOpinion ? '<span class="flag flag--opinion">Editorial</span>' : '';
        return '<article class="result-card">' + mediaHtml(item) +
          '<div class="result-body">' +
            '<div class="result-kicker-wrap"><span class="kicker">' + esc(item.sectionLabel) + '</span>' + badge + '</div>' +
            '<a class="result-title" href="' + root + esc(item.url) + '">' + esc(item.title) + '</a>' +
            '<p class="result-dek">' + esc(item.dek || item.summary || '') + '</p>' +
            '<p class="result-meta">' + esc(item.date || '') + ' · ' + esc(item.byline || 'The Meridian Newsroom') + '</p>' +
          '</div></article>';
      }).join('');
    };

    var run = function (query) {
      if (status) status.textContent = 'Searching…';
      loadIndex().then(function () { render(query); }).catch(function () {
        resultsEl.innerHTML = '<div class="result-empty"><strong>Search is unavailable.</strong><br>The index could not be loaded. Please try again, or browse by desk from the menu.</div>';
        if (status) status.textContent = 'Search index unavailable';
      });
    };

    if (form) form.addEventListener('submit', function (event) {
      event.preventDefault();
      var q = input ? input.value.trim() : '';
      var url = window.location.pathname + (q ? '?q=' + encodeURIComponent(q) : '');
      window.history.replaceState(null, '', url);
      run(q);
    });
    run(initialQuery);
  }
})();
