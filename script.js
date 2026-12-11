var PASSWORD = "CogSci42!";
var root = document.documentElement, body = document.body;
function each(sel, fn) { document.querySelectorAll(sel).forEach(fn); }

// ---- Scroll lock (blocks wheel, swipe and keys, not just the scrollbar) ----
function lock() { root.classList.add("locked"); }
function unlock() { root.classList.remove("locked"); }
function stop(e) { if (root.classList.contains("locked")) e.preventDefault(); }
addEventListener("wheel", stop, { passive: false });
addEventListener("touchmove", stop, { passive: false });
addEventListener("keydown", function (e) {
  if (e.target.closest && e.target.closest("button,a,input")) return;
  if (root.classList.contains("locked") && [32, 33, 34, 35, 36, 38, 40].indexOf(e.keyCode) > -1) e.preventDefault();
});

// ---- Pictures with a © that shows the full credit on hover/tap ----
function cred(t) {
  var s = document.createElement("span");
  s.className = "cr"; s.tabIndex = 0;
  s.innerHTML = "©<span class='full'>" + t + "</span>";
  return s;
}
each("figure[data-src]", function (f) {
  var img = new Image();
  img.src = "images/" + f.dataset.src;
  img.alt = f.dataset.alt || f.dataset.src.replace(/\.\w+$/, "").replace(/_/g, " ");
  img.onerror = function () { f.classList.add("missing"); };
  var t = f.innerHTML; f.innerHTML = ""; f.append(img, cred(t));
});
each("[data-credit]", function (e) { e.append(cred(e.dataset.credit)); });

// Turns licence names such as "CC BY-SA 4.0" into links to the licence text.
function withLicences(text) {
  var frag = document.createDocumentFragment(), last = 0, m;
  var re = /CC BY(-SA)? (\d\.\d)|CC0|Public domain|OFL/g;
  while ((m = re.exec(text))) {
    var url = m[0] === "CC0" ? "https://creativecommons.org/publicdomain/zero/1.0/"
            : m[0] === "Public domain" ? "https://creativecommons.org/publicdomain/mark/1.0/"
            : m[0] === "OFL" ? "https://openfontlicense.org/"
            : "https://creativecommons.org/licenses/by" + (m[1] ? "-sa" : "") + "/" + m[2] + "/";
    frag.append(text.slice(last, m.index));
    var a = document.createElement("a");
    a.href = url; a.target = "_blank"; a.rel = "noopener"; a.textContent = m[0];
    frag.append(a);
    last = m.index + m[0].length;
  }
  frag.append(text.slice(last));
  return frag;
}
// ---- Picture and media credit list, built from the credits written under each picture ----
// To make a file name a link, add data-link="https://..." to its <figure> (or to the credit <p>).
var cl = document.getElementById("credits");
each("figure[data-src], [data-credit]", function (el) {
  var full = el.querySelector(".full");
  if (!full) return;
  var name = el.dataset.src || el.dataset.name || ("Music: " + el.dataset.audio);
  if (cl.querySelector('[data-n="' + name + '"]')) return;          // every file is listed once
  var li = document.createElement("li"); li.dataset.n = name;
  var label = document.createElement(el.dataset.link ? "a" : "span");
  label.textContent = name;
  if (el.dataset.link) { label.href = el.dataset.link; label.target = "_blank"; label.rel = "noopener"; }
  li.append(label, ": © ");
  li.append(withLicences(full.textContent));
  cl.append(li);
});

// ---- Sound: prepared on the first key press / click, played later ----
var SND = {}, audioReady = false;
function load(f) {
  if (SND[f]) return SND[f];
  var a = SND[f] = new Audio("media/" + f);
  a.preload = "auto"; a.muted = true;
  var p = a.play();
  if (p) p.then(function () { a.pause(); a.currentTime = 0; a.muted = false; }).catch(function () { a.muted = false; });
  return a;
}
function prepareAudio() {
  if (audioReady) return; audioReady = true;
  each("[data-audio],[data-sound]", function (c) { c._as = (c.dataset.audio || c.dataset.sound).split(" ").map(load); });
}
// Plays every clip of a cue for data-secs seconds each, fading out at the end of each clip.
function playCue(c) {
  var as = c._as || [], secs = +c.dataset.secs, fade = Math.min(2, secs / 2), locks = c.hasAttribute("data-lock");
  if (locks) lock();
  function finish() { if (locks) unlock(); if (c.dataset.done) body.classList.add(c.dataset.done); }
  function step(i) {
    if (i >= as.length) return finish();
    var a = as[i], t0 = Date.now(), iv;
    a.currentTime = 0; a.volume = 1;
    var p = a.play();
    if (p) p.catch(function () { clearInterval(iv); finish(); });   // cannot play: never trap the visitor
    iv = setInterval(function () {
      var e = (Date.now() - t0) / 1000;
      if (e >= secs) { a.pause(); clearInterval(iv); step(i + 1); }
      else if (e > secs - fade) a.volume = Math.max(0, (secs - e) / fade);
    }, 100);
  }
  step(0);
}
each("[data-audio]", function (c) {
  var target = c.dataset.watch ? document.querySelector(c.dataset.watch) : c;
  new IntersectionObserver(function (es, o) {
    if (!es[0].isIntersecting) return; o.disconnect();
    setTimeout(function () { playCue(c); }, (+c.dataset.delay || 0) * 1000);
  }, { threshold: c.dataset.watch ? 0.2 : 0.6 }).observe(target);
});

// ---- Words that play a sound while hovered (or tapped): pop, rock ----
var hov = { a: null, iv: null };
function stopHover() { clearInterval(hov.iv); if (hov.a) { hov.a.pause(); hov.a = null; } }
function startHover(f, secs) {
  var a = SND[f]; if (!a) return;
  stopHover(); hov.a = a; a.currentTime = 0; a.volume = 1; a.play().catch(function () {});
  var t0 = Date.now();
  hov.iv = setInterval(function () {
    var e = (Date.now() - t0) / 1000;
    if (e >= secs) stopHover(); else if (e > secs - 2) a.volume = Math.max(0, (secs - e) / 2);
  }, 100);
}
each(".play", function (el) {
  var f = el.dataset.sound, s = +el.dataset.secs || 5;
  ["mouseenter", "focus", "click"].forEach(function (ev) { el.addEventListener(ev, function () { startHover(f, s); }); });
  ["mouseleave", "blur"].forEach(function (ev) { el.addEventListener(ev, stopHover); });
});

// ---- Start page: scrolling opens only with the right password ----
var box = document.getElementById("pw"), msg = document.getElementById("pwmsg");
function check() {
  if (box.value !== PASSWORD) return;
  body.classList.add("in"); msg.textContent = ""; box.blur();
  document.getElementById("b1").scrollIntoView({ behavior: "smooth" });
}
["keydown", "click", "touchend"].forEach(function (ev) { box.addEventListener(ev, prepareAudio); });
box.addEventListener("input", check);
box.addEventListener("keydown", function (e) {
  if (e.key === "Enter" && box.value !== PASSWORD) msg.textContent = "That is not the right password. Please try again.";
});

// ---- "Start exploring": nothing further is shown until it is pressed ----
document.getElementById("explore").onclick = function () {
  body.classList.add("explored");
  document.getElementById("b2").scrollIntoView({ behavior: "smooth" });
};

// ---- Fade blocks in; pictures with text appear one by one, 2 seconds apart ----
// ---- Typewriter: key questions type themselves out when they appear ----
each(".type", function (el) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var t = el.textContent; el.setAttribute("aria-label", t);
  el.innerHTML = '<span aria-hidden="true">' + [].map.call(t, function (ch) { return '<span class="c">' + ch + "</span>"; }).join("") + "</span>";
});
function typeIt(el) {
  var cs = el.querySelectorAll(".c"), n = 0;
  var iv = setInterval(function () { if (n >= cs.length) clearInterval(iv); else cs[n++].classList.add("on"); }, 55);
}

var io = new IntersectionObserver(function (es) {
  es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); if (e.target.classList.contains("type")) typeIt(e.target); } });
}, { threshold: 0.25 });
each(".reveal", function (el, i) { el.style.transitionDelay = (i % 4) * 0.12 + "s"; io.observe(el); });
each(".seq", function (g) {
  new IntersectionObserver(function (es, o) {
    if (!es[0].isIntersecting) return; o.disconnect();
    g.querySelectorAll(".item").forEach(function (it, i) { setTimeout(function () { it.classList.add("in"); }, i * 2000); });
  }, { threshold: 0.1 }).observe(g);
});

// ---- Video that blocks scrolling until it has finished ----
each("video.gate", function (v) {
  function done() { v.controls = true; unlock(); }
  v.onended = done; v.onerror = done;
  var srcs = v.querySelectorAll("source"); srcs[srcs.length - 1].addEventListener("error", done);
  new IntersectionObserver(function (es, o) {
    if (!es[0].isIntersecting) return; o.disconnect();
    v.parentNode.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(function () {
      v.play().catch(function () { v.muted = true; return v.play(); }).catch(done);
      setTimeout(function () { if (v.readyState === 0) done(); }, 6000);
    }, 600);
  }, { threshold: 0.6 }).observe(v);
});

// ---- AI picture game: scrolling is locked until one picture is clicked ----
var game = document.getElementById("game");
new IntersectionObserver(function (es, o) {
  if (!es[0].isIntersecting) return; o.disconnect();
  game.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(lock, 600);
}, { threshold: 0.6 }).observe(game);
each(".pick", function (b) {
  b.onclick = function () {
    body.classList.add("guessed"); unlock();
    setTimeout(function () { document.getElementById("answer").scrollIntoView({ behavior: "smooth", block: "center" }); }, 100);
  };
});

// ---- Background glides from dark blue to light blue; text turns black once it is light ----
var stops = [[10,26,69],[22,61,130],[42,98,168],[91,143,201],[155,191,227],[214,233,250]];
function tint() {
  var max = root.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
  var pg = document.getElementById("progress"); if (pg) pg.style.width = (p * 100) + "%";
  var x = p * (stops.length - 1), i = Math.min(Math.floor(x), stops.length - 2), t = x - i;
  var c = [0, 1, 2].map(function (k) { return Math.round(stops[i][k] + (stops[i + 1][k] - stops[i][k]) * t); });
  root.style.setProperty("--bg", "rgb(" + c.join(",") + ")");
  root.style.setProperty("--fg", 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] > 140 ? "#000" : "#fff");
}
addEventListener("scroll", tint, { passive: true }); addEventListener("resize", tint); tint();

// ---- Download the reference list ----
document.getElementById("dl").onclick = function () {
  var refs = [].map.call(document.querySelectorAll("#refs li"), function (li) { return li.textContent.trim(); });
  var creds = [].map.call(document.querySelectorAll("#credits li"), function (li) {
    var urls = [].map.call(li.querySelectorAll("a"), function (a) { return a.href; });
    return li.textContent.trim() + (urls.length ? " (" + urls.join("; ") + ")" : "");
  });
  var txt = "References\n\n" + refs.join("\n\n") + "\n\nImage and media credits\n\n" + creds.join("\n");
  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain" }));
  a.download = "references.txt"; a.click();
};
