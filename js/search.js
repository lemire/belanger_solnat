/* =========================================================================
   Moteur de recherche côté client (sans dépendance, sans serveur).
   Charge search-index.json, classe les résultats et met en évidence les
   termes trouvés. Insensible à la casse et aux accents.
   ========================================================================= */
(function () {
  "use strict";

  var input = document.getElementById("searchbox");
  var status = document.getElementById("search-status");
  var list = document.getElementById("search-results");
  var tips = document.getElementById("search-tips");
  if (!input || !status || !list) { return; }

  /* Normalisation : minuscules + suppression des accents, avec une table de
     correspondance vers les positions du texte original (pour la mise en
     évidence exacte). */
  function norm(s) {
    var out = "", map = [];
    for (var i = 0; i < s.length; i++) {
      var c = s[i].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      for (var k = 0; k < c.length; k++) { out += c[k]; map.push(i); }
    }
    return { t: out, map: map };
  }
  function plain(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function count(needle, hay) {
    if (!needle) { return 0; }
    var n = 0, i = 0;
    while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; }
    return n;
  }

  var data = [];
  var ready = false;

  function debounce(fn, ms) {
    var t;
    return function () { clearTimeout(t); t = setTimeout(fn, ms); };
  }

  function highlight(container, text, terms) {
    var n = norm(text), ranges = [];
    terms.forEach(function (term) {
      var i = 0, pos;
      while ((pos = n.t.indexOf(term, i)) !== -1) {
        var a = n.map[pos];
        var b = (pos + term.length < n.map.length) ? n.map[pos + term.length] : text.length;
        ranges.push([a, b]);
        i = pos + term.length;
      }
    });
    ranges.sort(function (x, y) { return x[0] - y[0]; });
    var merged = [];
    ranges.forEach(function (r) {
      var last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) { last[1] = Math.max(last[1], r[1]); }
      else { merged.push(r.slice()); }
    });
    var cur = 0;
    merged.forEach(function (r) {
      if (r[0] > cur) { container.appendChild(document.createTextNode(text.slice(cur, r[0]))); }
      var mk = document.createElement("mark");
      mk.textContent = text.slice(r[0], r[1]);
      container.appendChild(mk);
      cur = r[1];
    });
    if (cur < text.length) { container.appendChild(document.createTextNode(text.slice(cur))); }
  }

  function snippet(li, text, terms) {
    var n = norm(text), first = -1;
    for (var t = 0; t < terms.length; t++) {
      var p = n.t.indexOf(terms[t]);
      if (p !== -1 && (first === -1 || p < first)) { first = p; }
    }
    var oStart = first === -1 ? 0 : n.map[first];
    var start = Math.max(0, oStart - 90);
    if (start > 0) {
      var sp = text.indexOf(" ", start);
      if (sp !== -1 && sp < start + 25) { start = sp + 1; }
    }
    var slice = text.slice(start, start + 240);
    var p2 = document.createElement("p");
    p2.className = "snippet";
    if (start > 0) { p2.appendChild(document.createTextNode("… ")); }
    highlight(p2, slice, terms);
    if (start + 240 < text.length) { p2.appendChild(document.createTextNode(" …")); }
    li.appendChild(p2);
  }

  function search(q) {
    list.innerHTML = "";
    var terms = plain(q).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 2; });
    if (!terms.length) {
      status.textContent = "";
      if (tips) { tips.hidden = false; }
      return;
    }
    if (tips) { tips.hidden = true; }
    if (!ready) { status.textContent = "Chargement de l'index…"; return; }

    var hits = [];
    data.forEach(function (e) {
      var score = 0, allPresent = true;
      terms.forEach(function (term) {
        var c = count(term, e._h) * 5 + count(term, e._t) * 3 + count(term, e._x) +
                (e._c.indexOf(term) !== -1 ? 2 : 0);
        if (c === 0) { allPresent = false; }
        score += c;
      });
      if (allPresent && score > 0) { hits.push({ e: e, s: score }); }
    });
    hits.sort(function (a, b) { return b.s - a.s; });

    var n = hits.length;
    status.textContent = n === 0
      ? "Aucun résultat pour « " + q + " »."
      : n + (n > 1 ? " résultats" : " résultat") + " pour « " + q + " ».";

    hits.slice(0, 40).forEach(function (hit) {
      var e = hit.e;
      var li = document.createElement("li");
      var crumb = document.createElement("span");
      crumb.className = "crumb";
      crumb.textContent = e.c || "Page";
      li.appendChild(crumb);
      var a = document.createElement("a");
      a.href = e.u;
      a.textContent = e.h || e.t;
      li.appendChild(a);
      if (e.x) { snippet(li, e.x, terms); }
      list.appendChild(li);
    });
  }

  var run = debounce(function () {
    var q = input.value.trim();
    search(q);
    try {
      var url = q ? ("?q=" + encodeURIComponent(q)) : location.pathname;
      history.replaceState(null, "", url);
    } catch (e) { /* ignore */ }
  }, 120);

  input.addEventListener("input", run);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); run(); } });
  var go = document.getElementById("searchgo");
  if (go) { go.addEventListener("click", function () { input.focus(); run(); }); }

  fetch("search-index.json")
    .then(function (r) {
      if (!r.ok) { throw new Error("HTTP " + r.status); }
      return r.json();
    })
    .then(function (json) {
      data = json.map(function (e) {
        e._h = plain(e.h || "");
        e._t = plain(e.t || "");
        e._x = plain(e.x || "");
        e._c = plain(e.c || "");
        return e;
      });
      ready = true;
      var q0 = new URLSearchParams(location.search).get("q");
      if (q0) { input.value = q0; }
      if (input.value.trim()) { search(input.value.trim()); }
    })
    .catch(function () {
      status.textContent = "La recherche n'a pas pu charger son index. " +
        "Assurez-vous que le site est servi par un serveur web (et non ouvert directement depuis le disque).";
    });

  /* pré-remplissage immédiat depuis ?q= (avant le chargement de l'index) */
  var q0 = new URLSearchParams(location.search).get("q");
  if (q0 && !input.value) { input.value = q0; }
  input.focus();
})();
