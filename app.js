/* Sorteo IG — lógica pura (testeable en Node) + interfaz */
(function (root) {
  'use strict';

  var USER_RE = /^[A-Za-z0-9._]{1,30}$/;

  /* ---------- Utilidades ---------- */

  // Entero aleatorio uniforme en [0, max) usando crypto con rechazo (sin sesgo de módulo).
  function randInt(max, cryptoObj) {
    var c = cryptoObj || (typeof crypto !== 'undefined' ? crypto : require('crypto').webcrypto);
    if (max <= 0) return 0;
    var limit = Math.floor(0x100000000 / max) * max;
    var buf = new Uint32Array(1);
    do { c.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
  }

  function shuffle(arr, cryptoObj) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(i + 1, cryptoObj);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // Extrae el shortcode de un link de Instagram (post, reel o tv). Devuelve null si no es válido.
  function parseShortcode(url) {
    if (!url) return null;
    var m = String(url).trim().match(
      /^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i
    );
    return m ? m[1] : null;
  }

  function countMentions(text) {
    var m = String(text || '').match(/@[A-Za-z0-9._]{1,30}/g);
    return m ? new Set(m.map(function (s) { return s.toLowerCase(); })).size : 0;
  }

  // Convierte texto pegado a [{username, text}]. Una línea por comentario.
  function parsePasted(raw) {
    var out = [];
    var trimmed = String(raw || '').trim();
    if (trimmed.charAt(0) === '[') {
      try {
        var arr = JSON.parse(trimmed);
        if (Array.isArray(arr)) {
          return arr.filter(function (x) { return x && typeof x.username === 'string'; })
            .map(function (x) { return { username: x.username, text: String(x.text || ''), pic: String(x.pic || '') }; });
        }
      } catch (e) { /* no era JSON: seguir con texto */ }
    }
    String(raw || '').split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var m = line.match(/^@?([A-Za-z0-9._]{1,30})\s*(?::|-|–|—|\s)?\s*(.*)$/);
      if (!m) return;
      out.push({ username: m[1], text: m[2] || '' });
    });
    return out;
  }

  // Aplica las reglas y deja un participante por usuario (distingue mayúsculas sin importar).
  function buildEntries(comments, opts) {
    opts = opts || {};
    var exclude = new Set((opts.exclude || []).map(function (u) { return u.toLowerCase().replace(/^@/, ''); }));
    var minM = opts.minMentions || 0;
    var kw = (opts.keyword || '').trim().toLowerCase();
    var seen = Object.create(null);
    var list = [];
    comments.forEach(function (c) {
      var u = String(c.username || '').trim();
      if (!USER_RE.test(u)) return;
      var key = u.toLowerCase();
      if (exclude.has(key)) return;
      var text = c.text || '';
      if (minM > 0 && countMentions(text) < minM) return;
      if (kw && text.toLowerCase().indexOf(kw) === -1) return;
      if (seen[key]) return;
      seen[key] = true;
      list.push({ username: u, text: text, pic: c.pic || '' });
    });
    return list;
  }

  // Devuelve {winners, backups} sin repetir participantes.
  function pickWinners(entries, nWinners, nBackups, cryptoObj) {
    var s = shuffle(entries, cryptoObj);
    var w = Math.max(0, Math.min(nWinners, s.length));
    var b = Math.max(0, Math.min(nBackups, s.length - w));
    return { winners: s.slice(0, w), backups: s.slice(w, w + b) };
  }

  /* ---------- API de Instagram ---------- */

  function apiBase(userId) {
    var v = 'v21.0';
    return userId
      ? { root: 'https://graph.facebook.com/' + v, me: userId }
      : { root: 'https://graph.instagram.com/' + v, me: 'me' };
  }

  function getJson(url) {
    return fetch(url).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || j.error) {
          var e = new Error((j.error && j.error.message) || ('HTTP ' + r.status));
          e.code = j.error && j.error.code;
          throw e;
        }
        return j;
      });
    });
  }

  function fetchAll(firstUrl, onPage, shouldStop) {
    var all = [];
    function next(url) {
      return getJson(url).then(function (j) {
        var data = j.data || [];
        all = all.concat(data);
        if (onPage) onPage(all.length);
        if (shouldStop && shouldStop(data)) return all;
        var nxt = j.paging && j.paging.next;
        return nxt ? next(nxt) : all;
      });
    }
    return next(firstUrl);
  }

  function findMediaId(base, token, shortcode, onPage) {
    var url = base.root + '/' + base.me + '/media?fields=id,shortcode,permalink&limit=100&access_token=' +
      encodeURIComponent(token);
    var found = null;
    return fetchAll(url, onPage, function (data) {
      for (var i = 0; i < data.length; i++) {
        var d = data[i];
        if (d.shortcode === shortcode || (d.permalink && d.permalink.indexOf('/' + shortcode) !== -1)) {
          found = d.id; return true;
        }
      }
      return false;
    }).then(function () { return found; });
  }

  function fetchComments(base, token, mediaId, onPage) {
    var url = base.root + '/' + mediaId + '/comments?fields=username,text,timestamp&limit=100&access_token=' +
      encodeURIComponent(token);
    return fetchAll(url, onPage).then(function (rows) {
      return rows.map(function (r) { return { username: r.username, text: r.text || '' }; });
    });
  }

  // Lee comentarios de cualquier publicación pública con un actor de Apify (token del usuario).
  function fetchApify(token, actor, postUrl, limit) {
    var url = 'https://api.apify.com/v2/acts/' + encodeURIComponent(actor.replace('/', '~')) +
      '/run-sync-get-dataset-items?token=' + encodeURIComponent(token);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ directUrls: [postUrl], resultsLimit: limit, includeNestedComments: false })
    }).then(function (r) {
      return r.text().then(function (t) {
        var j; try { j = JSON.parse(t); } catch (e) { j = null; }
        if (r.status === 408) throw new Error('Apify tardó demasiado (publicación con muchos comentarios). Bajá el máximo de comentarios.');
        if (r.status === 401 || r.status === 403) throw new Error('Token de Apify inválido o sin permisos.');
        if (!r.ok) throw new Error((j && j.error && j.error.message) || ('Apify respondió HTTP ' + r.status));
        if (!Array.isArray(j)) throw new Error('Respuesta inesperada de Apify.');
        return j.filter(function (x) { return x && x.ownerUsername; }).map(function (x) {
          return { username: x.ownerUsername, text: x.text || '', pic: x.ownerProfilePicUrl || '' };
        });
      });
    });
  }

  function fetchWorker(workerUrl, postUrl, limit) {
    return fetch(workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: postUrl, limit: limit })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || ('Error del servidor (HTTP ' + r.status + ')'));
        return j.comments || [];
      });
    });
  }

  var api = {
    fetchWorker: fetchWorker, fetchApify: fetchApify, randInt: randInt, shuffle: shuffle, parseShortcode: parseShortcode, countMentions: countMentions,
    parsePasted: parsePasted, buildEntries: buildEntries, pickWinners: pickWinners,
    findMediaId: findMediaId, fetchComments: fetchComments, apiBase: apiBase
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Sorteo = api;

  /* ---------- Interfaz ---------- */
  if (typeof document === 'undefined') return;

  var $ = function (id) { return document.getElementById(id); };
  var cfg = (typeof window !== 'undefined' && window.SORTEO_CONFIG) || {};
  var hasWorker = !!cfg.workerUrl;
  var mode = hasWorker ? 'worker' : 'apify';
  var busy = false;
  var picMap = {};

  function setStatus(msg, bad) {
    var el = $('status');
    el.textContent = msg || '';
    el.className = 'status' + (bad ? ' bad' : '');
  }

  function initials(u) { return u.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?'; }

  function hue(u) {
    var h = 0; for (var i = 0; i < u.length; i++) h = (h * 31 + u.charCodeAt(i)) % 360;
    return h;
  }

  // Avatar con foto de perfil (unavatar.io) y fallback con iniciales.
  function avatarEl(username, extraClass, pic) {
    var d = document.createElement('div');
    d.className = 'avatar ' + (extraClass || '');
    d.style.background = 'hsl(' + hue(username) + ',55%,45%)';
    d.textContent = initials(username);
    var img = new Image();
    img.alt = 'Foto de perfil de @' + username;
    img.referrerPolicy = 'no-referrer';
    var fallback = 'https://unavatar.io/instagram/' + encodeURIComponent(username) + '?fallback=false';
    var triedFallback = !pic;
    img.onload = function () { d.textContent = ''; d.appendChild(img); };
    img.onerror = function () { if (!triedFallback) { triedFallback = true; img.src = fallback; } };
    img.src = pic || fallback;
    return d;
  }

  function winnerCard(entry, kind, index) {
    var card = document.createElement('article');
    var main = kind === 'main';
    card.className = 'winner ' + (main ? 'main' : 'backup');
    var info = document.createElement('div');

    var badge = document.createElement('div');
    badge.className = 'badge';
    badge.textContent = main ? ('🏆 Ganador' + (index != null ? ' #' + (index + 1) : '')) : ('Suplente #' + (index + 1));

    var h = document.createElement('h3');
    var a = document.createElement('a');
    a.href = 'https://www.instagram.com/' + encodeURIComponent(entry.username) + '/';
    a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = '@' + entry.username;
    h.appendChild(a);

    if (main) {
      card.appendChild(badge);
      card.appendChild(avatarEl(entry.username, 'big', entry.pic));
      card.appendChild(h);
      if (entry.text) {
        var p = document.createElement('p'); p.className = 'txt'; p.textContent = '“' + entry.text + '”';
        card.appendChild(p);
      }
    } else {
      card.appendChild(avatarEl(entry.username, '', entry.pic));
      info.appendChild(badge); info.appendChild(h);
      card.appendChild(info);
    }
    return card;
  }

  function loadComments(shortcode) {
    if (mode === 'paste') {
      return Promise.resolve(parsePasted($('pasted').value).map(function (c) {
        if (!c.pic && picMap[c.username.toLowerCase()]) c.pic = picMap[c.username.toLowerCase()];
        return c;
      }));
    }
    if (mode === 'worker') {
      setStatus('Leyendo comentarios… puede tardar hasta un par de minutos.');
      return fetchWorker(cfg.workerUrl, $('url').value.trim(), 1000);
    }
    if (mode === 'apify') {
      var at = $('apifyToken').value.trim();
      if (!at) return Promise.reject(new Error('Falta el token de Apify.'));
      setStatus('Leyendo comentarios… puede tardar hasta un par de minutos.');
      return fetchApify(at, $('apifyActor').value.trim() || 'apify/instagram-comment-scraper',
        $('url').value.trim(), Math.max(10, parseInt($('apifyLimit').value, 10) || 1000));
    }
    var token = $('token').value.trim();
    if (!token) return Promise.reject(new Error('Falta el token de acceso.'));
    var base = apiBase($('userId').value.trim());
    setStatus('Buscando la publicación…');
    return findMediaId(base, token, shortcode, function (n) { setStatus('Buscando la publicación… (' + n + ' revisadas)'); })
      .then(function (mediaId) {
        if (!mediaId) throw new Error('No encontré esa publicación en tu cuenta. ¿Es tuya y de una cuenta profesional?');
        setStatus('Descargando comentarios…');
        return fetchComments(base, token, mediaId, function (n) { setStatus('Descargando comentarios… (' + n + ')'); });
      });
  }

  function runRoulette(names, done) {
    var box = $('roulette'), nm = $('rName'), av = $('rAvatar');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || names.length < 2) { done(); return; }
    box.hidden = false;
    var t0 = Date.now(), dur = 2400, delay = 60;
    (function tick() {
      var u = names[randInt(names.length)];
      nm.textContent = '@' + u;
      av.textContent = initials(u);
      av.style.background = 'hsl(' + hue(u) + ',55%,45%)';
      if (Date.now() - t0 < dur) { delay *= 1.06; setTimeout(tick, delay); }
      else { box.hidden = true; done(); }
    })();
  }

  function raffle() {
    if (busy) return;
    var shortcode = parseShortcode($('url').value);
    if (!shortcode) { setStatus('El link no parece ser de una publicación de Instagram.', true); return; }

    var opts = {
      exclude: $('exclude').value.split(/[,\s]+/).filter(Boolean),
      minMentions: Math.max(0, parseInt($('minMentions').value, 10) || 0),
      keyword: $('keyword').value
    };
    var nW = Math.max(1, parseInt($('nWinners').value, 10) || 1);
    var nB = Math.max(0, parseInt($('nBackups').value, 10) || 0);

    busy = true; $('go').disabled = true; setStatus('');
    $('stage').hidden = true; $('results').innerHTML = ''; $('again').hidden = true;

    if (mode === 'apify') {
      try {
        if ($('rememberApify').checked) localStorage.setItem('sorteoig.apify', $('apifyToken').value.trim());
        else localStorage.removeItem('sorteoig.apify');
      } catch (e) { /* ignorar */ }
    }
    if (mode === 'api') {
      try {
        if ($('remember').checked) localStorage.setItem('sorteoig.token', $('token').value.trim());
        else localStorage.removeItem('sorteoig.token');
        localStorage.setItem('sorteoig.userId', $('userId').value.trim());
      } catch (e) { /* almacenamiento no disponible */ }
    }

    loadComments(shortcode).then(function (comments) {
      var entries = buildEntries(comments, opts);
      if (!entries.length) throw new Error('No hay participantes válidos con esas reglas (' + comments.length + ' comentarios leídos).');
      if (entries.length < nW) setStatus('Hay menos participantes que ganadores pedidos; se sortean todos.');
      else setStatus('');
      var res = pickWinners(entries, nW, nB);

      $('stage').hidden = false;
      $('summary').textContent = '';
      runRoulette(entries.map(function (e) { return e.username; }), function () {
        var box = $('results');
        res.winners.forEach(function (w, i) { box.appendChild(winnerCard(w, 'main', res.winners.length > 1 ? i : null)); });
        res.backups.forEach(function (w, i) { box.appendChild(winnerCard(w, 'backup', i)); });
        $('summary').textContent = comments.length + ' comentarios leídos · ' + entries.length + ' participantes únicos · ' +
          new Date().toLocaleString('es-PY');
        $('again').hidden = false;
        busy = false; $('go').disabled = false;
      });
    }).catch(function (err) {
      var msg = err && err.message ? err.message : 'Error desconocido';
      if (/Failed to fetch|NetworkError/i.test(msg)) msg = 'No se pudo conectar con Instagram (red o permisos del navegador). Probá el modo “Pegar comentarios”.';
      setStatus(msg, true);
      busy = false; $('go').disabled = false;
    });
  }

  function validateUrl() {
    var v = $('url').value.trim(), h = $('urlHint');
    if (!v) { h.textContent = ''; h.className = 'hint'; return; }
    var sc = parseShortcode(v);
    h.textContent = sc ? 'Publicación detectada: ' + sc : 'Link no válido. Debe ser de una publicación o reel.';
    h.className = 'hint ' + (sc ? 'ok' : 'bad');
  }

  function setMode(m) {
    mode = m;
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.dataset.mode === m); });
    $('paneApi').hidden = m !== 'api';
    $('paneApify').hidden = m !== 'apify';
    $('tabs').hidden = m === 'worker';
    $('panePaste').hidden = m !== 'paste';
  }

  document.querySelectorAll('.tab').forEach(function (t) { t.addEventListener('click', function () { setMode(t.dataset.mode); }); });
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!window.opener || e.source !== window.opener || !d || d.type !== 'sorteo-data' || !Array.isArray(d.comments)) return;
    var rows = d.comments.slice(0, 5000).filter(function (c) { return c && USER_RE.test(String(c.username)); });
    picMap = {};
    rows.forEach(function (c) { if (typeof c.pic === 'string' && /^https:\/\//.test(c.pic)) picMap[c.username.toLowerCase()] = c.pic; });
    $('url').value = typeof d.url === 'string' ? d.url.split('?')[0] : '';
    validateUrl();
    setMode('paste');
    $('pasted').value = rows.map(function (c) { return c.username + ': ' + String(c.text || '').replace(/\s+/g, ' '); }).join('\n');
    setStatus(rows.length + ' comentarios cargados desde Instagram. Elegí las reglas y tocá Sortear.');
  });
  if (window.opener) { try { window.opener.postMessage({ type: 'sorteo-ready' }, '*'); } catch (e) { /* ignorar */ } }

  $('advToggle').hidden = !hasWorker;
  $('advToggle').addEventListener('click', function () { setMode(mode === 'worker' ? 'apify' : 'worker'); });
  setMode(mode);
  $('url').addEventListener('input', validateUrl);
  $('go').addEventListener('click', raffle);
  $('again').addEventListener('click', raffle);

  try {
    var tk = localStorage.getItem('sorteoig.token');
    if (tk) { $('token').value = tk; $('remember').checked = true; }
    $('userId').value = localStorage.getItem('sorteoig.userId') || '';
    var ak = localStorage.getItem('sorteoig.apify');
    if (ak) { $('apifyToken').value = ak; $('rememberApify').checked = true; }
  } catch (e) { /* ignorar */ }
})(typeof window !== 'undefined' ? window : globalThis);
