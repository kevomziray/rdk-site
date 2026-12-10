/* ============================================================
   RDK Emergency Care — "Find Your Training" quiz
   5-question wizard with weighted scoring over RDK.courses,
   a corporate/group branch and a work-abroad branch.
   ============================================================ */
(function () {
  "use strict";

  /* questions, time budgets and the role→flagship map live in data.js
     (window.RDK) so the CMS can edit them; wording is in i18n.js */
  var QUESTIONS = window.RDK.questions;
  var TIME_BUDGET = window.RDK.quizTimeBudget;
  /* the flagship course for each role — gets a small boost so the top
     recommendation is the most complete fit, not just the cheapest tie */
  var ROLE_FLAGSHIP = window.RDK.quizRoleFlagship;

  var step = 0;
  var answers = {};
  var lead = { company: "", name: "", location: "", phone: "", email: "", product: "" };
  var el = function (id) { return document.getElementById(id); };

  function emailOk(v) { return /^\S+@\S+\.\S+$/.test(String(v).trim()); }
  function phoneDigits(v) { return String(v).replace(/\D/g, ""); }

  /* "pkg:sme" / "course:cpr-aed-bls" -> the catalogue entry */
  function productItem(key) {
    if (!key) return null;
    var p = String(key).split(":");
    var isPkg = p[0] === "pkg";
    var list = isPkg ? window.RDK.packages : window.RDK.courses;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === p[1]) return { item: list[i], isPkg: isPkg };
    }
    return null;
  }

  function productLabel(key) {
    var o = productItem(key);
    return o ? bi(o.item.name) : "";
  }

  /* name + amount (and unit), used in the quotation message */
  function productSummary(key) {
    var o = productItem(key);
    if (!o) return "";
    var sw = lang() === "sw";
    var name = bi(o.item.name);
    if (!name) return "";
    var amount = window.RDK.price(o.item.price) + (o.item.priceNote ? "+" : "");
    if (o.isPkg) {
      var unit = o.item.group
        ? (sw ? "hadi watu " + o.item.group : "up to " + o.item.group + " people")
        : bi(o.item.audience);
      return name + " — " + amount + (unit ? " (" + unit + ")" : "");
    }
    return name + " — " + amount + " " + t("misc.perPerson");
  }

  function validateLead() {
    var errs = {};
    if (lead.name.trim().length < 2) errs.name = t("quiz.lead.errName");
    if (lead.location.trim().length < 2) errs.location = t("quiz.lead.errLocation");
    var d = phoneDigits(lead.phone);
    if (lead.phone.trim() && (d.length < 9 || d.length > 15)) errs.phone = t("quiz.lead.errPhone");
    if (lead.email.trim() && !emailOk(lead.email)) errs.email = t("quiz.lead.errEmail");
    if (!d.length && !emailOk(lead.email)) errs.contact = t("quiz.lead.errContact");
    return errs;
  }
  function leadValid() { return Object.keys(validateLead()).length === 0; }

  /* details appended to the booking buttons on the result cards */
  function leadSuffix() {
    if (!leadValid()) return "";
    var sw = lang() === "sw";
    var out = [""];
    out.push((sw ? "Nukuu: " : "Quote: ") + productSummary(lead.product));
    if (lead.company.trim()) out.push((sw ? "Kampuni: " : "Company: ") + lead.company.trim());
    out.push((sw ? "Jina: " : "Name: ") + lead.name.trim());
    out.push((sw ? "Mahali: " : "Location: ") + lead.location.trim());
    if (lead.phone.trim()) out.push((sw ? "Simu: " : "Phone: ") + lead.phone.trim());
    if (lead.email.trim()) out.push((sw ? "Barua pepe: " : "Email: ") + lead.email.trim());
    return "\n" + out.join("\n");
  }

  function updateLeadLinks() {
    var links = document.querySelectorAll("a.lead-aware");
    for (var i = 0; i < links.length; i++) {
      var base = links[i].getAttribute("data-base") || "";
      links[i].href = window.rdkWhatsApp(base + leadSuffix());
    }
  }

  /* the quotation request itself */
  function quoteMessage() {
    var sw = lang() === "sw";
    var out = [sw ? "Habari RDK! Naomba nukuu ya bei." : "Hello RDK! I would like a quotation.", ""];
    out.push((sw ? "Kozi/Pakeji: " : "Course/Package: ") + (productSummary(lead.product) || "-"));
    if (lead.company.trim()) out.push((sw ? "Kampuni: " : "Company: ") + lead.company.trim());
    out.push((sw ? "Jina kamili: " : "Full name: ") + lead.name.trim());
    out.push((sw ? "Mahali pa mafunzo: " : "Training location: ") + lead.location.trim());
    if (lead.phone.trim()) out.push((sw ? "Simu: " : "Phone: ") + lead.phone.trim());
    if (lead.email.trim()) out.push((sw ? "Barua pepe: " : "Email: ") + lead.email.trim());
    out.push("");
    out.push(sw ? "(Kutoka kipimo: Mafunzo yapi yanakufaa?)" : "(From the Find Your Training quiz)");
    return out.join("\n");
  }

  function fieldHTML(id, key, value, type, autocomplete, full) {
    return '<div class="lead-field' + (full ? " is-full" : "") + '">' +
      '<label for="' + id + '">' + esc(t(key)) + "</label>" +
      '<input type="' + type + '" id="' + id + '" autocomplete="' + autocomplete +
      '" value="' + esc(value || "") + '">' +
      "</div>";
  }

  function leadBoxHTML() {
    var opts =
      '<optgroup label="' + esc(t("quiz.lead.packages")) + '">' +
      window.RDK.packages.map(function (p) {
        var k = "pkg:" + p.id;
        return '<option value="' + esc(k) + '"' + (lead.product === k ? " selected" : "") + ">" +
          esc(bi(p.name)) + " — " + window.RDK.price(p.price) + "</option>";
      }).join("") + "</optgroup>" +
      '<optgroup label="' + esc(t("quiz.lead.courses")) + '">' +
      window.RDK.courses.filter(function (c) { return !c.hidden; }).map(function (c) {
        var k = "course:" + c.id;
        return '<option value="' + esc(k) + '"' + (lead.product === k ? " selected" : "") + ">" +
          esc(bi(c.name)) + " — " + window.RDK.price(c.price) + "</option>";
      }).join("") + "</optgroup>";

    return (
      '<div class="card lead-box" id="lead-form">' +
      "<h4>" + esc(t("quiz.lead.title")) + "</h4>" +
      '<p class="muted" style="font-size:.88rem;">' + esc(t("quiz.lead.note")) + "</p>" +
      '<div class="lead-grid">' +
      fieldHTML("lead-company", "quiz.lead.company", lead.company, "text", "organization") +
      fieldHTML("lead-name", "quiz.lead.name", lead.name, "text", "name") +
      fieldHTML("lead-location", "quiz.lead.location", lead.location, "text", "street-address", true) +
      fieldHTML("lead-phone", "quiz.lead.phone", lead.phone, "tel", "tel") +
      fieldHTML("lead-email", "quiz.lead.email", lead.email, "email", "email") +
      '<div class="lead-field is-full"><label for="lead-product">' + esc(t("quiz.lead.product")) +
      '</label><select id="lead-product">' + opts + "</select></div>" +
      "</div>" +
      '<div class="lead-errors" id="lead-errors" role="alert"></div>' +
      '<div class="lead-actions">' +
      '<button type="button" class="btn btn-accent" id="lead-send-wa">' + esc(t("quiz.lead.sendWa")) + "</button>" +
      '<button type="button" class="btn btn-outline" id="lead-send-email">' + esc(t("quiz.lead.sendEmail")) + "</button>" +
      "</div>" +
      '<p class="lead-status" id="lead-status" role="status"></p>' +
      '<div id="lead-email-fallback"></div>' +
      "</div>"
    );
  }

  function setStatus(msg, cls) {
    var s = el("lead-status");
    if (!s) return;
    s.textContent = msg || "";
    s.className = "lead-status" + (cls ? " " + cls : "");
  }

  function showErrors(errs) {
    var ids = { name: "lead-name", location: "lead-location", phone: "lead-phone", email: "lead-email" };
    ["lead-name", "lead-location", "lead-phone", "lead-email"].forEach(function (id) {
      var i = el(id); if (i) i.classList.remove("is-bad");
    });
    var box = el("lead-errors");
    var msgs = [];
    Object.keys(errs).forEach(function (k) {
      if (ids[k]) { var i = el(ids[k]); if (i) i.classList.add("is-bad"); }
      if (k === "contact") {
        if (el("lead-phone")) el("lead-phone").classList.add("is-bad");
        if (el("lead-email")) el("lead-email").classList.add("is-bad");
      }
      msgs.push(errs[k]);
    });
    if (box) box.innerHTML = msgs.length
      ? "<ul>" + msgs.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul>"
      : "";
  }

  /* mailto: only works when the device has a mail app registered, so the
     link is opened through a real anchor AND a browser-email fallback is
     always offered underneath. */
  function openMailto(url) {
    var a = document.createElement("a");
    a.href = url;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
  }

  function gmailComposeURL(to, subject, body) {
    return "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(to) +
      "&su=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { legacyCopy(text, done); });
        return;
      } catch (e) { /* fall through */ }
    }
    legacyCopy(text, done);
  }
  function legacyCopy(text, done) {
    var ta = el("lead-fallback-text");
    if (!ta) { done(false); return; }
    try {
      ta.removeAttribute("readonly");
      ta.select();
      var ok = document.execCommand("copy");
      ta.setAttribute("readonly", "readonly");
      done(!!ok);
    } catch (e) { done(false); }
  }

  function showEmailFallback(msg, subject) {
    var box = el("lead-email-fallback");
    if (!box) return;
    var to = window.RDK_CONFIG.email;
    var full = "To: " + to + "\nSubject: " + subject + "\n\n" + msg;
    box.innerHTML =
      '<div class="lead-fallback">' +
      "<p><strong>" + esc(t("quiz.lead.mailFailTitle")) + "</strong> " +
      esc(t("quiz.lead.mailFailNote")) + "</p>" +
      '<textarea id="lead-fallback-text" readonly rows="7">' + esc(full) + "</textarea>" +
      '<div class="lead-actions">' +
      '<a class="btn btn-primary" target="_blank" rel="noopener" href="' +
      esc(gmailComposeURL(to, subject, msg)) + '">' + esc(t("quiz.lead.openGmail")) + "</a>" +
      '<button type="button" class="btn btn-outline" id="lead-copy">' + esc(t("quiz.lead.copy")) + "</button>" +
      "</div>" +
      '<p class="lead-status" id="lead-copy-status" role="status"></p>' +
      "</div>";

    el("lead-copy").addEventListener("click", function () {
      copyText(full, function (ok) {
        var st = el("lead-copy-status");
        st.textContent = ok ? t("quiz.lead.copied") : t("quiz.lead.copyFail");
        st.className = "lead-status " + (ok ? "is-ok" : "is-bad");
      });
    });
  }

  function submitQuote(channel) {
    var errs = validateLead();
    showErrors(errs);
    var fb = el("lead-email-fallback");
    if (fb) fb.innerHTML = "";
    if (Object.keys(errs).length) { setStatus(t("quiz.lead.bad"), "is-bad"); return; }
    var msg = quoteMessage();
    if (channel === "wa") {
      window.open(window.rdkWhatsApp(msg), "_blank", "noopener");
      setStatus(t("quiz.lead.ok"), "is-ok");
    } else {
      var subject = t("quiz.lead.subject");
      var url = "mailto:" + window.RDK_CONFIG.email +
        "?subject=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(msg);
      openMailto(url);
      setStatus(t("quiz.lead.okEmail"), "is-ok");
      showEmailFallback(msg, subject);
    }
  }

  function wireLeadBox() {
    var map = {
      "lead-company": "company", "lead-name": "name", "lead-location": "location",
      "lead-phone": "phone", "lead-email": "email"
    };
    Object.keys(map).forEach(function (id) {
      var input = el(id);
      if (!input) return;
      input.addEventListener("input", function () {
        lead[map[id]] = input.value;
        input.classList.remove("is-bad");
        var fb = el("lead-email-fallback");
        if (fb) fb.innerHTML = "";
        updateLeadLinks();
      });
    });
    var prod = el("lead-product");
    if (prod) prod.addEventListener("change", function () { lead.product = prod.value; updateLeadLinks(); });
    el("lead-send-wa").addEventListener("click", function () { submitQuote("wa"); });
    el("lead-send-email").addEventListener("click", function () { submitQuote("email"); });
  }

  function t(k) { return window.t ? window.t(k) : k; }
  function lang() { return window.RDK_I18N ? window.RDK_I18N.getLang() : "en"; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function bi(o) { return (o && (o[lang()] || o.en)) || ""; }

  /* ---------- scoring ---------- */
  function scoreCourses() {
    var role = answers.role;
    var env = answers.environment;
    var exp = answers.experience;
    var budget = TIME_BUDGET[answers.time] || 99;

    return window.RDK.courses.filter(function (c) { return !c.hidden; }).map(function (c) {
      var s = 0, why = [];
      if (c.roles && c.roles.indexOf(role) !== -1) { s += 4; why.push("role"); }
      if (c.roles && c.roles.indexOf("general") !== -1 && role === "student") { s += 2; }
      if (c.env && c.env.indexOf(env) !== -1) { s += 2; why.push("env"); }

      if (exp === "some" && c.refresher) { s += 4; why.push("refresher"); }
      if (exp === "some" && c.id === "occupational-refresher") { s += 3; }
      if (exp === "advanced" && c.hours >= 16) { s += 2; why.push("advanced"); }
      if (exp === "none" && c.hours <= 8) { s += 1; }

      if (answers.time === "flexible") { s += 2; why.push("time"); }
      else if (c.hours <= budget) { s += 3; why.push("time"); }
      else if (c.hours <= budget * 2) { s += 1; }

      if (role === "abroad" && c.abroad) { s += 5; why.push("abroad"); }
      if (ROLE_FLAGSHIP[role] && c.id === ROLE_FLAGSHIP[role]) { s += 2; }

      why.push("price");
      return { course: c, score: s, why: why };
    }).sort(function (a, b) { return b.score - a.score || a.course.price - b.course.price; });
  }

  function bestPackage() {
    var a = answers.audience;
    var find = function (id) {
      return window.RDK.packages.filter(function (p) { return p.id === id; })[0];
    };
    if (a === "school") return find("school");
    if (a === "team") return find("sme");
    if (a === "company") {
      return answers.role === "industrial" ? find("industrial-package") : find("corporate");
    }
    return null;
  }

  /* ---------- rendering ---------- */
  function questionHeading(q) {
    /* Swahili question texts already carry their own numbering
       ("Swali la N kati ya 5 — …"); compose the same for English */
    if (lang() === "sw") return t(q.key);
    return t("quiz.step") + " " + (step + 1) + " " + t("quiz.stepOf") + " — " + t(q.key);
  }

  function renderQuestion() {
    var q = QUESTIONS[step];
    var heading = questionHeading(q);
    var html =
      '<div class="quiz-progress">' +
      '<div class="meta"><span></span><span>' + Math.round((step / QUESTIONS.length) * 100) + "%</span></div>" +
      '<div class="progress-track"><div class="progress-fill" style="width:' + (step / QUESTIONS.length * 100) + '%"></div></div></div>' +
      '<h2 class="quiz-q">' + esc(heading) + "</h2>" +
      '<select class="quiz-select" id="quiz-select" aria-label="' + esc(heading) + '">' +
      '<option value="" disabled' + (answers[q.id] ? "" : " selected") + " hidden>" + esc(t("quiz.choose")) + "</option>";

    q.options.forEach(function (o) {
      html += '<option value="' + o.value + '"' +
        (answers[q.id] === o.value ? " selected" : "") + ">" + esc(t(o.label)) + "</option>";
    });
    html += "</select>";

    html += '<div class="quiz-nav">' +
      (step > 0
        ? '<button type="button" class="btn btn-ghost" id="quiz-back">' + esc(t("quiz.back")) + "</button>"
        : "<span></span>") +
      '<button type="button" class="btn btn-primary" id="quiz-next" disabled>' +
      (step === QUESTIONS.length - 1 ? esc(t("quiz.seeResults")) : esc(t("quiz.next"))) +
      "</button></div>";

    el("quiz-body").innerHTML = html;

    var nextBtn = el("quiz-next");
    var select = el("quiz-select");
    select.addEventListener("change", function () {
      answers[q.id] = select.value;
      nextBtn.disabled = !select.value;
    });
    if (answers[q.id]) nextBtn.disabled = false;

    el("quiz-back") && el("quiz-back").addEventListener("click", function () {
      step--; renderQuestion();
    });
    nextBtn.addEventListener("click", function () {
      if (step < QUESTIONS.length - 1) { step++; renderQuestion(); }
      else renderResults();
    });
  }

  function courseResultCard(r, best) {
    var c = r.course;
    var msg = (lang() === "sw"
      ? "Habari RDK! Kutoka jaribio: napenda kozi "
      : "Hello RDK! From the quiz: I'd like the course ") + bi(c.name) + " (" + window.RDK.price(c.price) + ").";
    return (
      '<div class="' + (best ? "result-best" : "card") + '">' +
      (best ? '<span class="best-tag">' + esc(t("quiz.results.best")) + "</span>" : "") +
      "<h3>" + esc(bi(c.name)) + "</h3>" +
      '<div class="course-meta"><span class="pill outline">' + esc(bi(c.duration)) + '</span>' +
      '<span class="pill price">' + window.RDK.price(c.price) + " · " + esc(t("misc.perPerson")) + "</span></div>" +
      (best ? '<ul class="why-list">' + r.why.slice(0, 4).map(function (w) {
        return "<li>" + esc(t("quiz.why." + w)) + "</li>";
      }).join("") + "</ul>" : '<p class="muted" style="font-size:.9rem;margin-top:.5rem;">' + esc(bi(c.audience)) + "</p>") +
      '<div class="quiz-result-actions">' +
      (best
        ? '<a class="btn btn-accent" href="#lead-form">' + esc(t("packages.cta")) + "</a>"
        : '<a class="btn btn-primary lead-aware" target="_blank" rel="noopener" data-base="' + esc(msg) + '" href="' +
          window.rdkWhatsApp(msg + leadSuffix()) + '">' + esc(t("cta.book")) + "</a>") +
      (best ? '<a class="btn btn-outline" href="training.html">' + esc(t("quiz.results.allCourses")) + "</a>" : "") +
      "</div></div>"
    );
  }

  function renderResults() {
    var ranked = scoreCourses();
    var pkg = answers.audience !== "personal" ? bestPackage() : null;
    /* pre-select the recommended package/course in the quotation form */
    if (!lead.product) lead.product = pkg ? "pkg:" + pkg.id : "course:" + ranked[0].course.id;
    var html = '<h2 class="quiz-q">' + esc(t("quiz.results.title")) + "</h2>" +
      '<p class="muted" style="margin-top:-.6rem;">' + esc(t("quiz.results.sub")) + "</p>";

    if (pkg) {
      var perHead = answers.role === "industrial" ? null : Math.round(pkg.price / (pkg.group || 1));
      html += "<h3 style=\"margin-top:1.2rem;\">" + esc(t("quiz.results.groupTitle")) + "</h3>" +
        "<p class=\"muted\" style=\"font-size:.92rem;\">" + esc(t("quiz.results.groupSub")) + "</p>" +
        '<div class="result-best"><span class="best-tag">' + esc(t("quiz.results.best")) + "</span>" +
        "<h3>" + esc(bi(pkg.name)) + "</h3>" +
        '<div class="course-meta"><span class="pill price">' + window.RDK.price(pkg.price) +
        (pkg.priceNote ? "+" : "") + '</span><span class="pill outline">' +
        (pkg.group ? pkg.group + " " + (lang() === "sw" ? "watu" : "people") : esc(bi(pkg.audience))) + "</span></div>" +
        '<ul class="why-list"><li>' + esc(t("quiz.why.role")) + "</li>" +
        (pkg.group ? "<li>≈ " + window.RDK.price(perHead) + " / " + esc(t("misc.perPerson")) + "</li>" : "") +
        "</ul>" +
        '<div class="quiz-result-actions">' +
        '<a class="btn btn-accent" href="#lead-form">' + esc(t("packages.cta")) + "</a></div></div>";

      html += '<h3 style="margin-top:1.4rem;">' + esc(t("quiz.results.alternatives")) + "</h3>";
      html += '<div class="card-grid">' + ranked.slice(0, 2).map(function (r) {
        return courseResultCard(r, false);
      }).join("") + "</div>";
      html += '<p class="muted" style="font-size:.86rem;margin-top:.8rem;">' +
        esc(t("quiz.results.perPerson")) + " " + window.RDK.price(ranked[0].course.price) + " " + esc(t("misc.perPerson")) + "</p>";
    } else {
      html += courseResultCard(ranked[0], true);
      html += '<h3 style="margin-top:1.6rem;">' + esc(t("quiz.results.alternatives")) + "</h3>";
      html += '<div class="card-grid">' + ranked.slice(1, 3).map(function (r) {
        return courseResultCard(r, false);
      }).join("") + "</div>";
    }

    if (answers.role === "abroad") {
      html += '<div class="abroad-note"><h4>' + esc(t("quiz.results.abroadTitle")) + "</h4>" +
        "<p>" + esc(t("quiz.results.abroadBody")) + "</p>" +
        '<a class="btn btn-outline" href="work-abroad.html">' + esc(t("quiz.results.abroadCta")) + "</a></div>";
    }

    html += leadBoxHTML();

    html += '<div class="quiz-result-actions">' +
      '<button type="button" class="btn btn-ghost" id="quiz-restart">' + esc(t("quiz.results.restart")) + "</button></div>";

    el("quiz-body").innerHTML = html;
    wireLeadBox();
    el("quiz-restart").addEventListener("click", function () {
      step = 0; answers = {};
      lead = { company: "", name: "", location: "", phone: "", email: "", product: "" };
      renderQuestion();
    });
    document.dispatchEvent(new CustomEvent("rdk:quiz-result", { detail: { top: ranked[0].course.id } }));
  }

  /* ---------- boot & language ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    if (!el("quiz-body")) return;
    renderQuestion();
    document.addEventListener("rdk:lang", function () {
      /* re-render the current screen in the new language, keeping progress */
      if (el("quiz-restart")) renderResults();
      else renderQuestion();
    });
  });
})();
