/* =========================================================================
   Interactions du site — toutes progressives et accessibles.
   Le contenu reste entièrement lisible sans JavaScript (les réponses du
   quiz sont alors simplement affichées par défaut, voir la note plus bas).
   ========================================================================= */
(function () {
  "use strict";

  /* ---- Menu de navigation (mobile) ------------------------------------ */
  var toggle = document.querySelector(".nav__toggle");
  var links = document.getElementById("nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      links.hidden = open;
    });
    // Réafficher le menu si on repasse en grand écran
    var mq = window.matchMedia("(min-width: 821px)");
    var sync = function () {
      if (mq.matches) { links.hidden = false; }
      else if (toggle.getAttribute("aria-expanded") !== "true") { links.hidden = true; }
    };
    mq.addEventListener ? mq.addEventListener("change", sync) : mq.addListener(sync);
    sync();
  }

  /* ---- Quiz : révéler / masquer les réponses -------------------------- */
  var toggles = Array.prototype.slice.call(document.querySelectorAll(".quiz-toggle"));

  function setExpanded(btn, expanded) {
    btn.setAttribute("aria-expanded", String(expanded));
    var panel = document.getElementById(btn.getAttribute("aria-controls"));
    if (panel) { panel.hidden = !expanded; }
    var label = btn.querySelector(".qchevron .lbl");
    if (label) { label.textContent = expanded ? "Masquer" : "Afficher la réponse"; }
  }

  toggles.forEach(function (btn) {
    // JS présent : on referme les réponses (qui sont ouvertes par défaut dans le HTML).
    setExpanded(btn, false);
    btn.addEventListener("click", function () {
      setExpanded(btn, btn.getAttribute("aria-expanded") !== "true");
    });
  });

  /* Tout afficher / tout masquer */
  var showAll = document.querySelector("[data-quiz-showall]");
  if (showAll && toggles.length) {
    showAll.addEventListener("click", function () {
      var anyClosed = toggles.some(function (b) { return b.getAttribute("aria-expanded") !== "true"; });
      toggles.forEach(function (b) { setExpanded(b, anyClosed); });
      showAll.textContent = anyClosed ? "Tout masquer" : "Afficher toutes les réponses";
    });
  }

  /* ---- Sommaire : surlignage de la section courante (scrollspy) -------- */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".toc a"));
  if (tocLinks.length && "IntersectionObserver" in window) {
    var byId = {};
    tocLinks.forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      if (id) { byId[id] = a; }
    });
    var current = null;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var a = byId[entry.target.id];
          if (a && a !== current) {
            if (current) { current.classList.remove("active"); current.removeAttribute("aria-current"); }
            a.classList.add("active");
            a.setAttribute("aria-current", "true");
            current = a;
          }
        }
      });
    }, { rootMargin: "-20% 0px -70% 0px", threshold: 0 });

    Object.keys(byId).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { observer.observe(el); }
    });
  }

  /* ---- Quiz à choix multiples ----------------------------------------- */
  function addTag(opt, txt) {
    var s = document.createElement("span");
    s.className = "tag";
    s.textContent = txt;
    opt.appendChild(s);
  }
  Array.prototype.slice.call(document.querySelectorAll(".mcq")).forEach(function (mcq) {
    var check = mcq.querySelector(".mcq__check");
    var fb = mcq.querySelector(".mcq__feedback");
    var correct = mcq.getAttribute("data-answer");
    var why = mcq.getAttribute("data-explain") || "";
    if (!check || !fb) { return; }
    check.addEventListener("click", function () {
      var opts = Array.prototype.slice.call(mcq.querySelectorAll(".mcq__opt"));
      opts.forEach(function (o) {
        o.classList.remove("is-correct", "is-wrong");
        var t = o.querySelector(".tag");
        if (t) { t.remove(); }
      });
      var chosen = mcq.querySelector('input[type="radio"]:checked');
      if (!chosen) {
        fb.className = "mcq__feedback no";
        fb.textContent = "Veuillez d'abord sélectionner une réponse.";
        return;
      }
      var ok = chosen.value === correct;
      opts.forEach(function (o) {
        var inp = o.querySelector('input[type="radio"]');
        if (!inp) { return; }
        if (inp.value === correct) { o.classList.add("is-correct"); addTag(o, "✓ Bonne réponse"); }
        else if (inp === chosen) { o.classList.add("is-wrong"); addTag(o, "✗ Votre choix"); }
      });
      fb.className = "mcq__feedback " + (ok ? "ok" : "no");
      fb.innerHTML = (ok ? "✓ Correct&nbsp;!" : "✗ Pas tout à fait.") +
        (why ? '<span class="why">' + why + "</span>" : "");
    });
  });
})();
