/* =========================================================
   Posada Desarrollo 2026 — lógica de la invitación
   Sin llaves: el frontend solo llama a Supabase Edge Functions
   públicas (sin JWT). Los secretos viven en Supabase.
   ========================================================= */
(function () {
  "use strict";

  var CONFIG = {
    functionsUrl: "https://gsweoumtsptsiiktdppj.supabase.co/functions/v1",
    // 19 dic 2026, 18:00 – 20 dic 2026, 01:00 (America/Monterrey, UTC-6)
    inicio: new Date("2026-12-19T18:00:00-06:00"),
    fin: new Date("2026-12-20T01:00:00-06:00"),
    titulo: "Posada Desarrollo 2026",
    lugar: "Paseo Murazano 3577, Lomas del Paseo Residencial Sector II",
    mapa: "https://maps.app.goo.gl/GyfLFKH36MazwqAb8",
    invitacion: "https://anagatuna.github.io/InvitacionPosada26/"
  };

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function api(path, body) {
    return fetch(CONFIG.functionsUrl + "/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var e = new Error(data.error || "Error " + r.status);
          e.status = r.status;
          throw e;
        }
        return data;
      });
    });
  }

  /* ---------------- Cuenta regresiva ---------------- */
  (function countdown() {
    var box = $("#countdown");
    var msg = $("#countdown-msg");
    var quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    var nums = ["Días", "Horas", "Minutos", "Segundos"].map(function (lbl) {
      var u = el("div", "count"), n = el("span", "count__num", "--");
      u.appendChild(n);
      u.appendChild(el("span", "count__lbl", lbl));
      box.appendChild(u);
      return n;
    });

    function pad(n) { return n < 10 ? "0" + n : String(n); }
    function poner(n, v) {
      if (n.textContent === v) return;
      var primera = n.textContent === "--";
      n.textContent = v;
      if (!primera && n.animate && !quieto.matches) {
        n.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
      }
    }
    function tick() {
      var now = Date.now();
      var diff = CONFIG.inicio.getTime() - now;
      if (diff <= 0) {
        box.hidden = true;
        msg.hidden = false;
        msg.textContent = now < CONFIG.fin.getTime()
          ? "¡La posada ya comenzó! Te estamos esperando."
          : "Gracias por acompañarnos. ¡Feliz Navidad!";
        return now < CONFIG.fin.getTime();
      }
      var s = Math.floor(diff / 1000);
      [s / 86400, (s % 86400) / 3600, (s % 3600) / 60, s % 60].forEach(function (v, i) { poner(nums[i], pad(Math.floor(v))); });
      return true;
    }
    if (tick()) {
      var id = setInterval(function () { if (!tick()) clearInterval(id); }, 1000);
    }
  })();

  /* ---------------- Google Calendar ---------------- */
  (function calendar() {
    function fmt(d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
    var params = new URLSearchParams({
      action: "TEMPLATE",
      text: CONFIG.titulo,
      details: "Dress code: Fancy / Elegante.\nMapa: " + CONFIG.mapa + "\nInvitación: " + CONFIG.invitacion,
      location: CONFIG.lugar,
      ctz: "America/Monterrey"
    });
    $("#btn-gcal").href = "https://calendar.google.com/calendar/render?" + params.toString() +
      "&dates=" + fmt(CONFIG.inicio) + "/" + fmt(CONFIG.fin);
  })();

  /* ---------------- Tarjetas de minijuegos ---------------- */
  (function flips() {
    var wrap = $("#flips");
    var data = window.ACTIVIDADES || [];
    data.forEach(function (a) {
      var card = el("button", "flip");
      card.type = "button";
      card.setAttribute("aria-pressed", "false");
      card.setAttribute("aria-label", a.titulo + ": ver dinámica");

      var inner = el("div", "flip__inner");
      var front = el("div", "flip__face flip__front");
      front.appendChild(el("span", "flip__icon", a.icono || "✦"));
      if (a.ronda) front.appendChild(el("span", "flip__round", a.ronda));
      front.appendChild(el("h3", "flip__title", a.titulo));
      if (a.frase) front.appendChild(el("p", "flip__tag", a.frase));

      var back = el("div", "flip__face flip__back");
      back.appendChild(el("h3", null, a.titulo));
      back.appendChild(el("p", "flip__desc", a.descripcion || ""));
      if (a.detalles && a.detalles.length) {
        var ul = el("ul", "flip__meta");
        a.detalles.forEach(function (d) { ul.appendChild(el("li", null, d)); });
        back.appendChild(ul);
      }

      inner.appendChild(front);
      inner.appendChild(back);
      card.appendChild(inner);
      card.addEventListener("click", function () {
        var on = card.classList.toggle("is-flipped");
        card.setAttribute("aria-pressed", on ? "true" : "false");
      });
      wrap.appendChild(card);
    });
  })();

  /* ---------------- Audio: assets/audio/cascabeles.mp3 en bucle ---------------- */
  var cascabeles = (function bellAudio() {
    var btn = $("#sonido"), txt = $("#sonido-txt");
    var AC = window.AudioContext || window.webkitAudioContext;
    var ARCHIVO = "assets/audio/cascabeles.mp3";
    var VOLUMEN = 1.2;       // ✏️ volumen general (1 = original; máximo recomendado 1.5)
    // ✏️ tramo que se repite (segundos). Si cambias el mp3, ajusta estos valores.
    var INICIO = 0.9, DURACION = 4.2, CRUCE = 0.12, GOLPE = 0.62;
    var ctx = null, gain = null, audio = null, cargando = null, src = null, on = false, offTimer = null, tag = null, respaldo = false, vigia = null;
    var IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    if (!btn) return { ring: function () {} };
    if (!AC) { btn.hidden = true; return { ring: function () {} }; }

    // Bucle sin corte: el final del tramo se funde con el principio
    function loopBuffer(b) {
      var sr = b.sampleRate, s = Math.floor(INICIO * sr), n = Math.floor(DURACION * sr), f = Math.floor(CRUCE * sr);
      n = Math.min(n, b.length - s - f);
      if (n < sr / 2) return b;      // mp3 más corto de lo esperado: se repite completo
      var out = ctx.createBuffer(b.numberOfChannels, n, sr);
      for (var c = 0; c < b.numberOfChannels; c++) {
        var a = b.getChannelData(c), d = out.getChannelData(c);
        for (var i = 0; i < n; i++) {
          d[i] = a[s + i];
          if (i < f) {
            var t = i / f * Math.PI / 2;
            d[i] = a[s + i] * Math.sin(t) + a[s + n + i] * Math.cos(t);
          }
        }
      }
      return out;
    }
    function cargar() {
      if (!cargando) {
        cargando = fetch(ARCHIVO).then(function (r) {
          if (!r.ok) throw new Error("audio " + r.status);
          return r.arrayBuffer();
        }).then(function (ab) {
          return new Promise(function (ok, no) { var p = ctx.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); });
        }).then(function (b) { audio = { original: b, bucle: loopBuffer(b) }; })
          .catch(function (e) { cargando = null; throw e; });
      }
      return cargando;
    }
    function rampa(v, s) {
      var t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(v, t + s);
    }
    // Se ejecuta dentro del toque: los celulares solo permiten audio si nace de un toque.
    function desbloquear() {
      // iPhone: que suene como música, aunque el interruptor esté en silencio
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* no disponible */ }
      var b = ctx.createBuffer(1, 1, ctx.sampleRate), s0 = ctx.createBufferSource();
      s0.buffer = b; s0.connect(ctx.destination); s0.start();
      if (!tag) {
        tag = new Audio();
        tag.setAttribute("playsinline", "");
      }
      if (!respaldo) {
        tag.src = silencio();
        tag.loop = IOS && !navigator.audioSession;
        tag.play().catch(function () { /* sin respaldo */ });
      }
    }
    // WAV mudo de medio segundo
    var mudo = "";
    function silencio() {
      if (mudo) return mudo;
      var n = 4000, d = new Uint8Array(44 + n), v = new DataView(d.buffer);
      "RIFF....WAVEfmt ................data....".split("").forEach(function (c, i) { d[i] = c.charCodeAt(0); });
      v.setUint32(4, 36 + n, true); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
      v.setUint32(40, n, true);
      d.fill(128, 44);
      mudo = URL.createObjectURL(new Blob([d], { type: "audio/wav" }));
      return mudo;
    }
    // Plan B: si el audio principal no arranca, se reproduce el mp3 directo
    function usarRespaldo() {
      if (!on || !tag) { if (on) falla(); return; }
      respaldo = true;
      tag.src = ARCHIVO;
      tag.loop = true;
      tag.play().catch(falla);
    }
    function falla() {
      if (!on) return;
      respaldo = false;
      pinta(false);
      pause();
      txt.textContent = "Sin audio";
    }
    function play() {
      clearTimeout(offTimer);
      clearTimeout(vigia);
      if (respaldo) { tag.loop = true; tag.play().catch(falla); return; }
      ctx.resume().catch(function () { /* lo revisa el vigía */ });
      cargar().then(function () {
        if (!on || document.hidden || respaldo) return;
        if (!src) {
          src = ctx.createBufferSource();
          src.buffer = audio.bucle;
          src.loop = true;
          src.connect(gain);
          src.start();
        }
        rampa(VOLUMEN, 0.7);
        vigia = setTimeout(function () {
          if (on && !document.hidden && ctx.state !== "running") usarRespaldo();
        }, 1200);
      }).catch(usarRespaldo);
    }
    // Silenciar corta todo en el momento; no depende de temporizadores
    function pause() {
      clearTimeout(vigia);
      clearTimeout(offTimer);
      if (tag) { tag.loop = false; tag.pause(); }
      var viejo = src;
      src = null;
      if (viejo) {
        rampa(0, 0.15);
        try { viejo.stop(ctx.currentTime + 0.16); } catch (e) { viejo.disconnect(); }
      }
      offTimer = setTimeout(function () { if (!src) ctx.suspend(); }, 400);
    }
    function pinta(v) {
      on = v;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.title = on ? "Silenciar cascabeles" : "Activar sonido de cascabeles";
      txt.textContent = on ? "Silenciar" : "Sonido";
    }
    btn.addEventListener("click", function () {
      if (!ctx) {
        ctx = new AC();
        gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(ctx.destination);
        // una llamada u otra app puede cortar el audio: se retoma al tocar la página
        document.addEventListener("pointerup", function () {
          if (on && !respaldo && ctx.state !== "running") ctx.resume().catch(function () {});
        });
      }
      pinta(!on);
      if (on) { desbloquear(); play(); } else pause();
    });
    document.addEventListener("visibilitychange", function () {
      if (!on) return;
      if (document.hidden) pause(); else play();
    });
    return {
      ring: function (rate) {
        if (!on || !audio || ctx.state !== "running") return;
        var s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
        s.buffer = audio.original;
        s.playbackRate.value = rate || 1;
        g.gain.setValueAtTime(VOLUMEN, t);
        g.gain.linearRampToValueAtTime(0, t + 0.5);
        s.connect(g); g.connect(ctx.destination);
        s.start(t, GOLPE, 0.5);
      }
    };
  })();

  /* ---------------- Fondo: copos de nieve + cascabeles con profundidad ---------------- */
  (function particles() {
    var canvas = $("#particulas");
    var ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return;
    var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    var parts = [], raf = null, w = 0, h = 0, dpr = 1;
    var COPOS = [copo(0), copo(1), copo(2)], HALO = halo();
    var SUAVE = new Image();     // cascabeles desenfocados
    if (!mq.matches) cargarImg();

    function cargarImg() {
      if (SUAVE.src) return;
      SUAVE.src = "assets/img/cascabeles-suave.webp";
    }
    function lienzo(n) { var c = document.createElement("canvas"); c.width = c.height = n; return c; }
    // Cristal de hielo de seis brazos
    function copo(tipo) {
      var c = lienzo(96), x = c.getContext("2d");
      x.translate(48, 48);
      x.strokeStyle = "#fbf3dd"; x.lineWidth = 3; x.lineCap = "round";
      x.shadowColor = "rgba(236,215,154,.9)"; x.shadowBlur = 7;
      for (var i = 0; i < 6; i++) {
        x.beginPath();
        x.moveTo(0, 0); x.lineTo(0, -38);
        (tipo === 0 ? [[16, 9], [27, 8]] : tipo === 1 ? [[13, 6], [21, 10], [30, 6]] : [[24, 12]]).forEach(function (r) {
          x.moveTo(0, -r[0]); x.lineTo(r[1], -r[0] - r[1] * 0.75);
          x.moveTo(0, -r[0]); x.lineTo(-r[1], -r[0] - r[1] * 0.75);
        });
        x.stroke();
        if (tipo === 2) { x.beginPath(); x.moveTo(0, -12); x.lineTo(10.4, -6); x.stroke(); }
        x.rotate(Math.PI / 3);
      }
      return c;
    }
    // Resplandor dorado que integra el cascabel con el fondo
    function halo() {
      var c = lienzo(128), x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(224,194,122,.5)"); g.addColorStop(0.45, "rgba(168,60,52,.2)"); g.addColorStop(1, "rgba(92,22,38,0)");
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      return c;
    }
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function nieve(tipo, dentro) {
      var z = Math.random();           // profundidad: 0 lejos, 1 cerca
      return {
        k: tipo, x: Math.random() * w, y: dentro ? Math.random() * h : -20,
        r: tipo === "copo" ? 8 + z * 15 : 0.7 + z * 1.6,
        vy: tipo === "copo" ? 0.22 + z * 0.45 : 0.15 + z * 0.35,
        a: tipo === "copo" ? 0.16 + z * 0.34 : 0.2 + z * 0.4,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.008,
        sway: Math.random() * 6, oro: Math.random() < 0.4,
        img: COPOS[Math.floor(Math.random() * 3)]
      };
    }
    // Carriles: [posición x, tamaño, opacidad, velocidad, se puede tocar]
    function carriles() {
      return w >= 900 ? [
        [0.07, 170, 0.72, 0.42, 1], [0.93, 186, 0.72, 0.46, 1],
        [0.15, 92, 0.5, 0.26, 1], [0.86, 84, 0.48, 0.24, 1],
        [0.005, 310, 0.46, 0.7, 1], [0.985, 330, 0.44, 0.74, 1],
        [0.33, 62, 0.2, 0.18, 0], [0.68, 66, 0.2, 0.2, 0]
      ] : [
        [0.04, 116, 0.62, 0.36, 1], [0.97, 124, 0.62, 0.4, 1],
        [0.9, 60, 0.34, 0.22, 0], [0.12, 56, 0.3, 0.2, 0]
      ];
    }
    function init() {
      resize();
      parts = [];
      var i, puntos = w >= 900 ? 46 : 24, copos = w >= 900 ? 30 : 14;
      for (i = 0; i < puntos; i++) parts.push(nieve("punto", true));
      for (i = 0; i < copos; i++) parts.push(nieve("copo", true));
      // los cascabeles, de lejos a cerca
      carriles().map(function (c, n) {
        return { k: "bell", x0: c[0] * w, x: c[0] * w, y: ((n * 0.618 + 0.1) % 1) * (h + 300) - 150, r: c[1], a: c[2], vy: c[3], toca: c[4], sway: n * 1.7, shake: 0 };
      }).sort(function (a, b) { return a.vy - b.vy; }).forEach(function (b) { parts.push(b); });
    }
    function bell(p) {
      p.sway += 0.016;
      p.y += p.vy;
      p.x = p.x0 + Math.sin(p.sway * 0.45) * p.r * 0.14;
      if (p.y > h + p.r) { p.y = -p.r - Math.random() * h * 0.35; p.shake = 0; }
      if (!SUAVE.complete || !SUAVE.naturalWidth) return;
      var brillo = p.shake > 0 ? 1 : 0.75 + Math.sin(p.sway * 1.3) * 0.25;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = p.a * 0.5 * brillo;
      ctx.drawImage(HALO, p.x - p.r * 0.85, p.y - p.r * 0.85, p.r * 1.7, p.r * 1.7);
      ctx.globalCompositeOperation = "source-over";
      ctx.save();
      ctx.globalAlpha = p.shake > 0 ? 1 : p.a;
      ctx.translate(p.x, p.y - p.r * 0.24);      // se mece desde el nudo del moño
      ctx.rotate(Math.sin(p.sway) * 0.1 + Math.sin(p.shake * 0.9) * p.shake * 0.009);
      ctx.drawImage(SUAVE, -p.r / 2, -p.r * 0.26, p.r, p.r);
      ctx.restore();
      if (p.shake > 0) p.shake = Math.max(0, p.shake - 0.5);
    }
    function frame() {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (p.k === "bell") { bell(p); continue; }
        p.sway += 0.012;
        p.y += p.vy; p.x += Math.sin(p.sway) * 0.3;
        if (p.y > h + 25) { parts[i] = nieve(p.k, false); continue; }
        if (p.k === "copo") {
          p.rot += p.vr;
          ctx.save();
          // al centro, más tenues: ahí va el texto
          ctx.globalAlpha = p.a * (0.45 + 0.55 * Math.min(1, Math.abs(p.x / w - 0.5) * 2.4));
          ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.drawImage(p.img, -p.r, -p.r, p.r * 2, p.r * 2);
          ctx.restore();
        } else {
          ctx.globalAlpha = p.a;
          ctx.fillStyle = p.oro ? "#ecd79a" : "#fbf3dd";
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    function start() { if (raf || mq.matches || document.hidden) return; cargarImg(); raf = requestAnimationFrame(frame); }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = null; ctx.clearRect(0, 0, w, h); }
    function sync() { if (mq.matches) stop(); else start(); }

    // Tocar un cascabel lo sacude (y suena si el audio está activado)
    document.addEventListener("click", function (ev) {
      if (!raf || (ev.target.closest && ev.target.closest("a,button,input,textarea,label,.card,.spx"))) return;
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        if (p.k === "bell" && p.toca && Math.hypot(ev.clientX - p.x, ev.clientY - p.y) < p.r * 0.42) {
          p.shake = 30;
          cascabeles.ring(1 + (170 - p.r) / 700);
          break;
        }
      }
    });

    init();
    sync();
    var rt, lastW = window.innerWidth;
    window.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        // en celular la barra del navegador cambia el alto: no reiniciar por eso
        if (window.innerWidth === lastW) { resize(); return; }
        lastW = window.innerWidth; init();
      }, 150);
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else sync(); });
    if (mq.addEventListener) mq.addEventListener("change", sync);
    else if (mq.addListener) mq.addListener(sync);
  })();

  /* ---------------- Canciones (Spotify vía Edge Function) ---------------- */
  (function songs() {
    var form = $("#song-form");
    var input = $("#song-q");
    var hp = $("#song-web");
    var status = $("#song-status");
    var list = $("#song-results");
    var timer = null, seq = 0;

    function setStatus(text, kind) {
      status.textContent = text || "";
      status.className = "songs__status" + (kind ? " " + kind : "");
    }

    function render(tracks) {
      list.innerHTML = "";
      if (!tracks.length) { setStatus("Sin resultados. Prueba con otro nombre."); return; }
      setStatus("");
      tracks.forEach(function (t) {
        var li = el("li", "song");
        var img = el("img");
        img.alt = ""; img.loading = "lazy"; img.width = 48; img.height = 48;
        if (t.image) img.src = t.image;
        var info = el("div", "song__info");
        info.appendChild(el("span", "song__name", t.name));
        info.appendChild(el("span", "song__artist", t.artists));
        var btn = el("button", "song__add", "Agregar");
        btn.type = "button";
        btn.setAttribute("aria-label", "Agregar " + t.name + " de " + t.artists);
        btn.addEventListener("click", function () { add(t, btn); });
        li.appendChild(img); li.appendChild(info); li.appendChild(btn);
        list.appendChild(li);
      });
    }

    function search(q) {
      var my = ++seq;
      setStatus("Buscando…");
      api("song", { action: "search", q: q, website: hp.value }).then(function (d) {
        if (my !== seq) return;
        render(d.tracks || []);
      }).catch(function (e) {
        if (my !== seq) return;
        list.innerHTML = "";
        setStatus(e.status === 429 ? "Demasiadas búsquedas. Espera un momento." : "No pudimos buscar en este momento. Intenta de nuevo.", "err");
      });
    }

    function add(t, btn) {
      btn.disabled = true;
      btn.textContent = "…";
      api("song", { action: "add", uri: t.uri, website: hp.value }).then(function (d) {
        btn.textContent = d.duplicate ? "Ya está" : "Agregada ✓";
        btn.classList.add("is-done");
        document.dispatchEvent(new CustomEvent("playlist:changed", { detail: { uri: t.uri } }));
        setStatus(d.duplicate ? "“" + t.name + "” ya estaba en la playlist." : "¡Listo! “" + t.name + "” se agregó a la fila.", "ok");
      }).catch(function (e) {
        btn.disabled = false;
        btn.textContent = "Agregar";
        setStatus(e.status === 429 ? "Has agregado varias canciones seguidas. Intenta en unos minutos." : "No se pudo agregar. Intenta de nuevo.", "err");
      });
    }

    input.addEventListener("input", function () {
      clearTimeout(timer);
      var q = input.value.trim();
      if (q.length < 2) { seq++; list.innerHTML = ""; setStatus(""); return; }
      timer = setTimeout(function () { search(q); }, 450);
    });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      clearTimeout(timer);
      var q = input.value.trim();
      if (q.length >= 2) search(q);
      input.blur();
    });
  })();

  /* ---------------- Playlist en vivo (estilo reproductor de Spotify) ---------------- */
  (function playlist() {
    var box = $("#spx");
    if (!box) return;
    var listEl = $("#spx-list");
    var REFRESH_MS = 30000;
    var timer = null, loading = false, lastKey = "", highlight = null;

    function fmtDur(ms) {
      var s = Math.round(ms / 1000);
      return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
    }

    function render(d) {
      var key = d.total + "|" + d.tracks.map(function (t) { return t.uri; }).join(",");
      $("#spx-title").textContent = d.name;
      $("#spx-owner").textContent = d.owner;
      $("#spx-count").textContent = d.total === 1 ? "1 canción" : d.total + " canciones";
      ["#spx-logo", "#spx-open", "#spx-play"].forEach(function (s) { $(s).href = d.url; });
      var cover = $("#spx-cover");
      if (d.image && cover.getAttribute("src") !== d.image) cover.src = d.image;
      box.hidden = false;
      if (key === lastKey && !highlight) return; // nada nuevo: no redibujar
      lastKey = key;

      listEl.innerHTML = "";
      if (!d.tracks.length) {
        listEl.appendChild(el("li", "spx__empty", "Aún no hay canciones. ¡Sé el primero en agregar una!"));
        return;
      }
      d.tracks.forEach(function (t, i) {
        var li = el("li", "spx__row" + (highlight === t.uri ? " is-new" : ""));
        var a = el("a", "spx__link");
        a.href = "https://open.spotify.com/track/" + t.id;
        a.target = "_blank"; a.rel = "noopener";
        a.appendChild(el("span", "spx__num", String(d.total - i)));
        var img = el("img", "spx__thumb");
        img.alt = ""; img.loading = "lazy"; img.width = 40; img.height = 40;
        if (t.image) img.src = t.image;
        a.appendChild(img);
        var info = el("span", "spx__info");
        var name = el("span", "spx__name", t.name);
        info.appendChild(name);
        var art = el("span", "spx__artist");
        if (t.explicit) art.appendChild(el("span", "spx__e", "E"));
        art.appendChild(document.createTextNode(t.artists));
        info.appendChild(art);
        a.appendChild(info);
        a.appendChild(el("span", "spx__dur", fmtDur(t.duration)));
        li.appendChild(a);
        listEl.appendChild(li);
      });
      if (highlight) {
        listEl.scrollTop = 0;
        highlight = null;
      }
    }

    function load() {
      if (loading) return;
      loading = true;
      api("song", { action: "list" }).then(render).catch(function () {
        /* si falla, se conserva lo último que se mostró */
      }).then(function () { loading = false; });
    }

    function schedule() {
      clearInterval(timer);
      timer = document.hidden ? null : setInterval(load, REFRESH_MS);
    }

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) load();
      schedule();
    });
    document.addEventListener("playlist:changed", function (ev) {
      highlight = ev.detail && ev.detail.uri;
      loading = false;
      load();
    });

    load();
    schedule();
  })();

  /* ---------------- RSVP por pasos ---------------- */
  (function rsvp() {
    var form = $("#rsvp-form");
    var people = $("#people");
    var msg = $("#rsvp-msg"), btn = $("#rsvp-btn"), back = $("#rsvp-back");
    var acomp = $("#f-acomp"), correo = $("#f-correo"), mensaje = $("#f-mensaje"), ok = $("#f-ok"), sug = $("#sugerencia");
    var loadedAt = Date.now(), paso = 1, lista = [], enviando = false;

    var MAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
    var NOMBRE = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.\-]*( [A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.\-]*)+$/;
    var DOMINIOS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "icloud.com", "live.com", "uanl.edu.mx", "uanl.mx"];

    function val(n) { var r = form.querySelector('input[name="' + n + '"]:checked'); return r ? r.value : ""; }
    function limpio(s) { return s.replace(/\s+/g, " ").trim(); }
    function persona() { var id = val("persona"); return lista.filter(function (p) { return p.id === id; })[0] || null; }
    function llevaAcomp() { var p = persona(); return !!(p && p.lugares > 0 && val("asistencia") === "si" && val("plus") === "si"); }
    function err(id, text, input) {
      $("#e-" + id).textContent = text || "";
      if (input) { if (text) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid"); }
      return !text;
    }
    function aviso(text) { msg.textContent = text || ""; msg.className = "form-msg" + (text ? " err" : ""); }

    /* ---- Lista de participantes ---- */
    function cargar() {
      people.innerHTML = "";
      var m = el("p", "people__msg", "Cargando lista…");
      m.setAttribute("role", "status");
      people.appendChild(m);
      btn.disabled = true;
      api("rsvp", { action: "lista" }).then(function (d) {
        if (!d.personas || !d.personas.length) throw new Error("lista vacía");
        lista = d.personas;
        people.innerHTML = "";
        lista.forEach(function (p) {
          var l = el("label", "person"), i = el("input"), s = el("span");
          i.type = "radio"; i.name = "persona"; i.value = p.id;
          var mono = el("i", null, p.nombre.charAt(0));
          mono.setAttribute("aria-hidden", "true");
          s.appendChild(mono);
          s.appendChild(el("b", null, p.nombre));
          if (p.respondio) { i.disabled = true; l.className += " is-listo"; s.appendChild(el("small", null, "✓ Ya respondió")); }
          else if (p.lugares) s.appendChild(el("small", null, "+" + p.lugares + " acompañante"));
          l.appendChild(i); l.appendChild(s);
          people.appendChild(l);
        });
        btn.disabled = lista.every(function (p) { return p.respondio; });
        if (btn.disabled) aviso("Ya recibimos todas las respuestas. ¡Gracias!");
      }).catch(function () {
        people.innerHTML = "";
        people.appendChild(el("p", "people__msg", "No pudimos cargar la lista. Revisa tu conexión."));
        var r = el("button", "btn btn--outline", "Reintentar");
        r.type = "button"; r.style.gridColumn = "1 / -1"; r.style.justifySelf = "center";
        r.addEventListener("click", cargar);
        people.appendChild(r);
      });
    }

    /* ---- Cambios en vivo ---- */
    function sync() {
      var p = persona(), si = val("asistencia") === "si";
      $("#plus").hidden = !(p && p.lugares > 0 && si);
      $("#plus-field").hidden = !llevaAcomp();
      if (p) $("#hola").textContent = p.nombre.split(" ")[0] + ", ¿nos acompañas?";
    }
    form.addEventListener("change", function (ev) {
      var n = ev.target.name;
      if (n === "persona") {
        // otra persona: se borran las respuestas anteriores
        form.querySelectorAll('input[name="asistencia"],input[name="plus"]').forEach(function (r) { r.checked = false; });
        acomp.value = "";
        err("acomp", "", acomp);
      }
      if (n === "persona" || n === "asistencia" || n === "plus") { err(n === "plus" ? "plus" : n, ""); sync(); }
      ok.checked = ev.target === ok ? ok.checked : false;
      if (ok.checked) err("ok", "");
    });

    function vAcomp() {
      if (!llevaAcomp()) return err("acomp", "", acomp);
      var v = limpio(acomp.value), p = persona();
      if (!v) return err("acomp", "Escribe el nombre de tu acompañante.", acomp);
      if (!NOMBRE.test(v)) return err("acomp", "Escribe nombre y apellido, solo con letras.", acomp);
      if (v.toLowerCase() === p.nombre.toLowerCase()) return err("acomp", "Aquí va el nombre de tu acompañante, no el tuyo.", acomp);
      return err("acomp", "", acomp);
    }
    function vCorreo() {
      var v = correo.value.trim(), bien = false;
      if (!v) err("correo", "Escribe tu correo.", correo);
      else if (!MAIL.test(v) || v.indexOf("..") > -1) err("correo", "Revisa el correo. Ejemplo: nombre@gmail.com", correo);
      else { err("correo", "", correo); bien = true; }
      correo.dataset.ok = bien ? "1" : "";
      return bien;
    }
    function dist(a, b) {
      var d = [], i, j;
      for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; }
      return d[a.length][b.length];
    }
    function sugerir() {
      var v = correo.value.trim().toLowerCase(), at = v.lastIndexOf("@"), dom = v.slice(at + 1), mejor = "";
      sug.hidden = true;
      if (at < 1 || !dom || DOMINIOS.indexOf(dom) > -1) return;
      DOMINIOS.forEach(function (d) { if (!mejor && dist(dom, d) <= 2 && d.length > 7) mejor = d; });
      if (!mejor) return;
      sug.textContent = "¿Quisiste decir " + v.slice(0, at + 1) + mejor + "?";
      sug.dataset.v = v.slice(0, at + 1) + mejor;
      sug.hidden = false;
    }
    sug.addEventListener("click", function () { correo.value = sug.dataset.v; sug.hidden = true; vCorreo(); correo.focus(); });
    correo.addEventListener("blur", function () { if (correo.value.trim()) { vCorreo(); sugerir(); } });
    correo.addEventListener("input", function () { sug.hidden = true; if (correo.getAttribute("aria-invalid")) vCorreo(); });
    acomp.addEventListener("blur", function () { if (acomp.value.trim()) { acomp.value = limpio(acomp.value); vAcomp(); } });
    acomp.addEventListener("input", function () { if (acomp.getAttribute("aria-invalid")) vAcomp(); });
    mensaje.addEventListener("input", function () { $("#f-cuenta").textContent = mensaje.value.length + " / 500"; });

    /* ---- Pasos ---- */
    function valida(n) {
      var bien = true, foco = null;
      if (n === 1 && !persona()) { bien = err("persona", "Elige tu nombre para continuar."); foco = people.querySelector("input:not(:disabled)"); }
      if (n === 2) {
        if (!val("asistencia")) { bien = err("asistencia", "Dinos si asistirás."); foco = form.querySelector('[name="asistencia"]'); }
        else if (!$("#plus").hidden && !val("plus")) { bien = err("plus", "Dinos si vas con acompañante."); foco = form.querySelector('[name="plus"]'); }
        else if (!vAcomp()) { bien = false; foco = acomp; }
      }
      if (n === 3 && !vCorreo()) { bien = false; foco = correo; }
      if (n === 4 && !ok.checked) { bien = err("ok", "Marca la casilla para confirmar que eres tú."); foco = ok; }
      if (foco) foco.focus();
      return bien;
    }
    function pinta(mover) {
      form.querySelectorAll(".step").forEach(function (f) { f.hidden = +f.dataset.step !== paso; });
      Array.prototype.forEach.call($("#rsvp-steps").children, function (li, i) {
        li.className = i + 1 === paso ? "is-on" : i + 1 < paso ? "is-done" : "";
        if (i + 1 === paso) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      });
      back.hidden = paso === 1;
      btn.textContent = paso === 4 ? "Enviar respuesta" : "Continuar";
      aviso("");
      if (mover) {
        var f = form.querySelector('.step[data-step="' + paso + '"]');
        $("legend", f).focus({ preventScroll: true });
        form.scrollIntoView({ block: "start" });
      }
    }
    function resumen() {
      var p = persona(), si = val("asistencia") === "si", dl = $("#resumen");
      var filas = [["Nombre", p.nombre], ["Asistencia", si ? "Sí, ahí estaré" : "No podré asistir"]];
      if (si && p.lugares) filas.push(["Acompañante", llevaAcomp() ? limpio(acomp.value) : "Voy por mi cuenta"]);
      filas.push(["Correo", correo.value.trim().toLowerCase()]);
      if (mensaje.value.trim()) filas.push(["Mensaje", mensaje.value.trim()]);
      dl.innerHTML = "";
      filas.forEach(function (f) {
        var d = el("div");
        d.appendChild(el("dt", null, f[0])); d.appendChild(el("dd", null, f[1]));
        dl.appendChild(d);
      });
      $("#f-ok-txt").textContent = "Soy " + p.nombre + " y mis datos son correctos.";
      ok.checked = false;
      err("ok", "");
    }
    back.addEventListener("click", function () { if (paso > 1 && !enviando) { paso--; pinta(true); } });

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (enviando || !lista.length || !valida(paso)) return;
      if (paso < 4) {
        paso++;
        if (paso === 4) resumen();
        pinta(true);
        return;
      }
      for (var n = 1; n < 4; n++) if (!valida(n)) { paso = n; pinta(false); valida(n); return; }
      enviar();
    });

    function enviar() {
      var p = persona(), si = val("asistencia") === "si";
      var datos = {
        id: p.id, asistencia: si ? "si" : "no",
        acompanante: llevaAcomp() ? limpio(acomp.value) : "",
        correo: correo.value.trim().toLowerCase(), mensaje: mensaje.value.trim(),
        website: $("#f-web").value, t: Date.now() - loadedAt
      };
      enviando = true;
      btn.disabled = back.disabled = true;
      btn.textContent = "Enviando…";
      aviso("");
      api("rsvp", datos).then(function () {
        var done = el("div", "rsvp-done");
        done.setAttribute("tabindex", "-1");
        done.appendChild(el("h3", null, si ? "¡Te esperamos, " + p.nombre.split(" ")[0] + "!" : "Gracias por avisarnos, " + p.nombre.split(" ")[0]));
        done.appendChild(el("p", null, si
          ? "Tu asistencia quedó confirmada. Enviamos los detalles a " + datos.correo + ". Si no los ves, revisa spam o promociones."
          : "Te extrañaremos. Enviamos la confirmación a " + datos.correo + "."));
        form.innerHTML = "";
        form.appendChild(done);
        done.focus({ preventScroll: true });
        form.scrollIntoView({ block: "center" });
      }).catch(function (e) {
        enviando = false;
        btn.disabled = back.disabled = false;
        btn.textContent = "Enviar respuesta";
        if (e.status === 409) { // ya había una respuesta con ese nombre
          paso = 1; pinta(true); cargar(); aviso(e.message);
          return;
        }
        aviso((e.status === 429 || e.status === 400) && e.message ? e.message : "No pudimos enviar tu respuesta. Intenta de nuevo.");
      });
    }

    pinta(false);
    cargar();
  })();
})();
