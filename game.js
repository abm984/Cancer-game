"use strict";
(() => {
  const $ = (selector) => document.querySelector(selector);
  const stage = $("#stage");
  const menu = $("#menu");
  const STORAGE_KEY = "cell-shuttle-v1";
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const rand = (max) => Math.floor(Math.random() * max);

  const missions = {
    leukemia: {
      title: "Blood Cell Rescue",
      subtitle: "The Bone Marrow Belt",
      icon: "💧",
      color: "#84d9ff",
      bg: ["#2b0d1c", "#4a1426"],
      person: "In this made-up story, 9-year-old Alex has been feeling tired. Alex’s care team runs tests and studies some immature white blood cells.",
      fact: "Some leukemias begin in blood-forming cells in the bone marrow. Acute lymphoblastic leukemia (ALL) involves too many immature cells called lymphoblasts.",
      question: "Which cell type is linked to ALL?",
      options: ["Lymphoblasts", "Melanocytes", "Bone-forming cells"],
      correct: 0,
      targetName: "lymphoblast",
      glyph: "L",
      fieldNote: "Blood cells are made in bone marrow. In ALL, a type of immature white blood cell grows out of control."
    },
    melanoma: {
      title: "Pigment Patrol",
      subtitle: "The Sunbeam System",
      icon: "🌈",
      color: "#ffd273",
      bg: ["#3a2214", "#6a3e22"],
      person: "In this made-up story, a science team studies a skin sample in a lab. The team uses special tests to learn which cells are involved.",
      fact: "Melanoma starts in melanocytes—the cells that make melanin, the pigment that gives skin, hair, and eyes some of their color.",
      question: "Which cells make the pigment melanin?",
      options: ["Lymphoblasts", "Melanocytes", "Bone-forming cells"],
      correct: 1,
      targetName: "melanocyte",
      glyph: "M",
      fieldNote: "Melanocytes make melanin. Real melanoma is diagnosed by medical professionals using tests—not by matching colors or shapes."
    },
    osteosarcoma: {
      title: "Bone Builder Beacon",
      subtitle: "The Comet-Bone Cluster",
      icon: "🦴",
      color: "#ff9fbd",
      bg: ["#14233a", "#2c3e56"],
      person: "In this made-up story, a lab team studies a bone tissue sample from a teenager. The team checks the cells with specialist tests.",
      fact: "Osteosarcoma is a type of bone cancer. It begins in cells that make bone tissue and is often diagnosed in children and teens.",
      question: "Which cells make bone tissue?",
      options: ["Lymphoblasts", "Melanocytes", "Bone-forming cells"],
      correct: 2,
      targetName: "bone-forming cell",
      glyph: "B",
      fieldNote: "Osteosarcoma begins in cells that make bone tissue. Specialists use tests to identify it."
    }
  };
  const lineages = [
    { key: "lymphoblast", marker: "L", color: "#7ad7ff" },
    { key: "melanocyte", marker: "M", color: "#ffd273" },
    { key: "bone-forming cell", marker: "B", color: "#ff9fbd" }
  ];

  let data;
  let storageWarning = false;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    const validMissions = saved && saved.missions && typeof saved.missions === "object" && !Array.isArray(saved.missions);
    data = validMissions && Number.isFinite(saved.xp) && saved.xp >= 0
      ? { xp: saved.xp, missions: saved.missions }
      : { xp: 0, missions: {} };
    if (saved && !validMissions) storageWarning = true;
  } catch (error) {
    data = { xp: 0, missions: {} };
    storageWarning = true;
    console.warn("Could not read saved Cell Shuttle progress.", error);
  }
  let activeMission = null;
  let cleanupFlight = null;
  let muted = false;
  let audioContext = null;

  function toast(message) {
    let element = $(".toast");
    if (!element) {
      element = document.createElement("div");
      element.className = "toast";
      element.setAttribute("role", "status");
      document.body.appendChild(element);
    }
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove("show"), 2600);
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      if (!storageWarning) {
        console.warn("Could not save Cell Shuttle progress.", error);
        toast("Progress could not be saved on this device.");
        storageWarning = true;
      }
    }
  }

  function beep(frequency, duration = 0.1) {
    if (muted) return;
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.055, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + duration);
    } catch (error) {
      console.warn("Audio is unavailable in this browser.", error);
    }
  }

  function updateProgress() {
    const level = Math.floor(Math.sqrt(data.xp / 100)) + 1;
    const lower = 100 * (level - 1) ** 2;
    const upper = 100 * level ** 2;
    $("#lvl").textContent = `CADET ${level}`;
    $("#xp").style.width = `${((data.xp - lower) / (upper - lower)) * 100}%`;
    $("#score").textContent = `⭐ ${data.xp}`;
    menu.querySelectorAll(".tile").forEach((tile) => {
      const best = data.missions[tile.dataset.mission];
      tile.querySelector(".best").textContent = best ? `BEST ${best.score}%` : "NEW MISSION";
    });
  }

  function stopFlight() {
    if (cleanupFlight) {
      cleanupFlight();
      cleanupFlight = null;
    }
  }

  function selectMission(id) {
    stopFlight();
    activeMission = missions[id];
    menu.querySelectorAll(".tile").forEach((tile) => tile.classList.toggle("on", tile.dataset.mission === id));
    showBriefing();
  }

  function showBriefing() {
    const mission = activeMission;
    stage.className = "stage briefing";
    stage.innerHTML = `
      <p class="eyebrow">MISSION BRIEFING · ${mission.subtitle.toUpperCase()}</p>
      <h2>${mission.icon} ${mission.title}</h2>
      <div class="case-card">
        <p><b>A fictional, case-inspired story:</b> ${mission.person}</p>
        <div class="fact"><b>Science fact:</b> ${mission.fact}</div>
      </div>
      <div class="quiz">
        <h3>${mission.question}</h3>
        <div class="answers">${mission.options.map((option, index) =>
          `<button class="answer" type="button" data-answer="${index}">${option}</button>`).join("")}</div>
        <p class="quiz-feedback" id="quiz-feedback" aria-live="polite">Choose an answer to unlock your flight.</p>
      </div>
      <div class="center-row"><button class="btn" id="launch" type="button" disabled>💉 Begin the journey</button><button class="btn secondary" id="skip-journey" type="button" disabled>Skip to tagging</button></div>
    `;
    let answeredCorrectly = false;
    stage.querySelectorAll(".answer").forEach((button) => {
      button.addEventListener("click", () => {
        const answer = Number(button.dataset.answer);
        stage.querySelectorAll(".answer").forEach((item) => item.classList.remove("correct", "wrong"));
        if (answer === mission.correct) {
          button.classList.add("correct");
          $("#quiz-feedback").textContent = "That’s it, cadet! You matched the science clue.";
          answeredCorrectly = true;
          $("#launch").disabled = false;
          $("#skip-journey").disabled = false;
          beep(660);
        } else {
          button.classList.add("wrong");
          $("#quiz-feedback").textContent = "Not quite. Read the science fact above and try again!";
          answeredCorrectly = false;
          $("#launch").disabled = true;
          $("#skip-journey").disabled = true;
          beep(230, 0.16);
        }
      });
    });
    $("#launch").addEventListener("click", () => {
      if (answeredCorrectly) startJourney();
    });
    $("#skip-journey").addEventListener("click", () => {
      if (answeredCorrectly) startFlight();
    });
  }

  // ---------- Story journey: IV injection -> blood vessels -> destination ----------
  function makeRoute(o) {
    return [
      { kind: "iv", place: o.site, title: "Chapter 1 · The IV Needle", say: o.ivSay, act: "🔬 SHRINK!",
        hint: "Press SHRINK (or Space) to join the blood." },
      { kind: "vein", place: "Vein", title: "Chapter 2 · The Vein Highway",
        say: `Whoosh! ${o.veinSay} Grab 5 oxygen bubbles (O₂) as they float by.`, need: 5, act: "🫧 GRAB O₂",
        hint: "Click the floating O₂ bubbles — or press Space to grab the nearest one." },
      { kind: "heart", place: "Heart", title: "Chapter 3 · The Heart Pump",
        say: "Welcome to the heart! This strong muscle squeezes about once every second to push blood around the whole body (after a quick stop at the lungs to pick up oxygen). Tap when the glowing ring reaches the heart — 3 times!",
        act: "💓 TAP THE BEAT", hint: "Click, press Space, or use the button when the ring touches the heart." },
      { kind: "branch", place: "Arteries", title: "Chapter 4 · The Road Map", say: o.branchSay,
        options: o.options, correct: o.correct, hint: "Choose a road with the buttons below." },
      { kind: "dest", place: o.destPlace, title: `Chapter 5 · ${o.destTitle}`, say: o.destSay, dest: o.dest,
        landmarks: o.landmarks, act: "🔍 SCAN", hint: "Click each glowing spot — or press Space — to scan 3 landmarks." }
    ];
  }

  const routes = {
    leukemia: makeRoute({
      site: "Hand",
      ivSay: "In our made-up story, medicine can travel through an IV — a thin tube placed in a vein in the hand. Your shuttle is about to shrink to the size of a blood cell and ride along. Press SHRINK!",
      veinSay: "Veins are soft tubes that carry blood back toward the heart. Those red discs are red blood cells, carrying oxygen.",
      branchSay: "Strong tubes called arteries carry blood from the heart to every part of the body. Remember: blood cells are made in the soft middle of some bones, called bone marrow. Which road leads there?",
      options: ["Skin layer", "Bone marrow", "Lungs"], correct: 1,
      destPlace: "Bone marrow", destTitle: "The Marrow Factory", dest: "marrow",
      destSay: "You made it! Bone marrow is a blood-cell factory. Scan the 3 glowing spots to learn what lives here.",
      landmarks: [
        { x: 250, y: 170, icon: "🌱", name: "Blood stem cell", fact: "Blood stem cells grow into red cells, white cells, and platelets." },
        { x: 560, y: 330, icon: "🔴", name: "Red blood cell", fact: "Red blood cells carry oxygen all around the body." },
        { x: 760, y: 190, icon: "🛡️", name: "Young white cell", fact: "White cells help fight germs. In ALL, too many immature cells called lymphoblasts crowd the marrow. Next: tag the L symbols!" }
      ]
    }),
    melanoma: makeRoute({
      site: "Forearm",
      ivSay: "In our made-up story, your shuttle joins fluid from an IV in the forearm. A pretend ‘shrink ray’ makes it small enough to ride inside the blood. Press SHRINK!",
      veinSay: "Veins carry blood back toward the heart, and the red blood cells inside carry oxygen to every part of you.",
      branchSay: "Blood reaches every part of the body — even the skin, your body’s largest organ. Melanocytes live in the skin. Which road leads there?",
      options: ["Skin layer", "Bone marrow", "Lungs"], correct: 0,
      destPlace: "Skin", destTitle: "The Sunbeam Skin Layers", dest: "skin",
      destSay: "You’ve reached the skin! Scan the 3 glowing spots to learn how skin gets its color.",
      landmarks: [
        { x: 300, y: 70, icon: "🖐️", name: "Epidermis", fact: "The epidermis is the outer layer of skin. It protects your body." },
        { x: 520, y: 215, icon: "🎨", name: "Melanocyte", fact: "Melanocytes are tiny pigment makers. Melanoma starts in these cells." },
        { x: 740, y: 330, icon: "🌰", name: "Melanin", fact: "Melanin is the pigment that gives skin its color and helps shield skin from the sun. Next: tag the M symbols!" }
      ]
    }),
    osteosarcoma: makeRoute({
      site: "Elbow crease",
      ivSay: "In our made-up story, an IV goes into a vein at the bend of the arm. Your shuttle shrinks down to join the flow of blood. Press SHRINK!",
      veinSay: "Veins carry blood back toward the heart. The blood also brings food and oxygen to the cells that build bones.",
      branchSay: "Bones are alive! They have blood vessels and cells that build and repair them. Which road leads to the bone?",
      options: ["Skin layer", "Bone", "Lungs"], correct: 1,
      destPlace: "Bone", destTitle: "The Bone Builder Workshop", dest: "bone",
      destSay: "You’ve arrived inside a bone! Scan the 3 glowing spots to see how bone is built.",
      landmarks: [
        { x: 260, y: 310, icon: "🏗️", name: "Bone matrix", fact: "Bone is a hard frame made of minerals and tough fibers." },
        { x: 520, y: 170, icon: "🔨", name: "Bone-forming cell", fact: "These cells build new bone tissue. Osteosarcoma begins in cells that make bone." },
        { x: 750, y: 340, icon: "📏", name: "Growth area", fact: "Kids’ and teens’ bones are growing longer, so lots of bone building happens. Next: tag the B symbols!" }
      ]
    })
  };

  function startJourney() {
    stopFlight();
    const mission = activeMission;
    const missionId = Object.keys(missions).find((key) => missions[key] === mission);
    const route = routes[missionId];
    const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const motion = reduced ? 0.35 : 1;

    stage.className = "stage flight journey";
    stage.innerHTML = `
      <ol class="body-map" aria-label="Journey progress">${route.map((c) => `<li>${c.place}</li>`).join("")}</ol>
      <div class="journey-title" id="j-title"></div>
      <canvas class="game-canvas" id="journey-canvas" width="960" height="500" tabindex="0" role="img" aria-label="Story scene inside the body. Follow the narration below the picture."></canvas>
      <p class="narrator" id="j-say" aria-live="polite"></p>
      <div class="j-choices" id="j-choices"></div>
      <div class="flight-controls"><span id="j-hint"></span>
        <div class="center-row"><button class="btn secondary" id="j-skip" type="button">Skip journey</button><button class="btn" id="j-act" type="button"></button><button class="btn" id="j-next" type="button" disabled></button></div></div>
    `;
    const canvas = $("#journey-canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) { startFlight(); return; }
    const W = 960;
    const H = 500;
    const aim = { x: 480, y: 250 };
    const rbcs = Array.from({ length: 34 }, () => ({ x: Math.random() * W, u: Math.random(), r: 9 + Math.random() * 7, s: 0.6 + Math.random() * 0.8, ph: Math.random() * 6.28 }));
    let alive = true;
    let frame = 0;
    let last = 0;
    let index = 0;
    let chapter = null;
    let cs = null;

    const say = (text) => { $("#j-say").textContent = text; };
    const hint = (text) => { $("#j-hint").textContent = text; };

    function enter(i) {
      index = i;
      chapter = route[i];
      cs = { t: 0, done: false, count: 0, shrink: 0, shrinking: false, bubbles: [], spawn: 0.3, lastBeat: -1, pulse: 0, chosen: -1, travel: 0, scanned: [], deco: [], fade: 1 };
      if (chapter.kind === "dest") {
        for (let k = 0; k < 34; k += 1) cs.deco.push({ x: Math.random() * W, y: Math.random() * H, r: 6 + Math.random() * 26, a: Math.random() });
      }
      stage.querySelectorAll(".body-map li").forEach((li, n) => {
        li.classList.toggle("on", n === i);
        li.classList.toggle("past", n < i);
        if (n === i) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      });
      $("#j-title").textContent = chapter.title;
      say(chapter.say);
      hint(chapter.hint);
      const actButton = $("#j-act");
      actButton.hidden = chapter.kind === "branch";
      actButton.textContent = chapter.act || "";
      const next = $("#j-next");
      next.disabled = true;
      next.textContent = i === route.length - 1 ? "🚀 Begin tagging mission" : "Next chapter ▶";
      const choices = $("#j-choices");
      if (chapter.kind === "branch") {
        choices.innerHTML = chapter.options.map((option, n) => `<button class="answer" type="button" data-i="${n}">🛣️ ${option}</button>`).join("");
        choices.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
          if (cs.chosen >= 0) return;
          const n = Number(button.dataset.i);
          if (n === chapter.correct) {
            cs.chosen = n;
            button.classList.add("correct");
            hint("Great choice! Hold on…");
            beep(660);
          } else {
            button.classList.add("wrong");
            hint("Not that road — read the clue again and try another!");
            beep(230, 0.16);
          }
        }));
      } else {
        choices.innerHTML = "";
      }
    }

    function finish() {
      if (cs.done) return;
      cs.done = true;
      $("#j-next").disabled = false;
      hint("Chapter complete! Press Next.");
      beep(780, 0.18);
    }

    function act(lenient) {
      if (cs.done) return;
      const kind = chapter.kind;
      if (kind === "iv") {
        if (!cs.shrinking) { cs.shrinking = true; hint("Shrinking…"); beep(500, 0.25); }
      } else if (kind === "vein") {
        let best = -1;
        let bestDistance = lenient ? Infinity : 44;
        cs.bubbles.forEach((b, n) => {
          const d = Math.hypot(b.x - aim.x, (b.cy === undefined ? b.y : b.cy) - aim.y);
          if (d < bestDistance) { bestDistance = d; best = n; }
        });
        if (best < 0) { beep(180, 0.06); return; }
        cs.bubbles.splice(best, 1);
        cs.count += 1;
        hint(`🫧 ${cs.count}/${chapter.need} oxygen bubbles`);
        beep(500 + cs.count * 60, 0.1);
        if (cs.count >= chapter.need) finish();
      } else if (kind === "heart") {
        const p = (cs.t % 1.2) / 1.2;
        const beat = Math.round(cs.t / 1.2);
        if ((p > 0.8 || p < 0.12) && beat !== cs.lastBeat) {
          cs.lastBeat = beat;
          cs.count += 1;
          cs.pulse = 1;
          hint(`💓 ${cs.count}/3 beats`);
          beep(300 + cs.count * 90, 0.14);
          if (cs.count >= 3) finish();
        } else if (beat !== cs.lastBeat) {
          hint("Almost! Tap when the ring touches the heart.");
          beep(180, 0.06);
        }
      } else if (kind === "dest") {
        let best = -1;
        let bestDistance = Infinity;
        chapter.landmarks.forEach((l, n) => {
          if (cs.scanned.includes(n)) return;
          const d = Math.hypot(l.x - aim.x, l.y - aim.y);
          if (d < bestDistance) { bestDistance = d; best = n; }
        });
        if (best < 0) return;
        if (!lenient && bestDistance > 60) { hint("Move closer to a glowing spot and try again."); return; }
        cs.scanned.push(best);
        const l = chapter.landmarks[best];
        say(`${l.icon} ${l.name}: ${l.fact}`);
        hint(`🔍 ${cs.scanned.length}/3 scanned`);
        beep(560 + cs.scanned.length * 70, 0.14);
        if (cs.scanned.length >= 3) finish();
      }
    }

    // ----- drawing helpers -----
    function paintBackground(c1, c2) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    function wavyBand(yEdge, fromTop, color, time, amp) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, fromTop ? 0 : H);
      for (let x = 0; x <= W; x += 20) ctx.lineTo(x, yEdge + Math.sin(x / 70 + time / 900) * amp);
      ctx.lineTo(W, fromTop ? 0 : H);
      ctx.closePath();
      ctx.fill();
    }
    function drawRbc(x, y, r) {
      ctx.fillStyle = "#d83a4f";
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.15, r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#a82338";
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.5, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    function flow(dt, time, y1, y2, speed) {
      rbcs.forEach((c) => {
        c.x += speed * c.s * dt * motion;
        if (c.x > W + 30) c.x = -30;
        drawRbc(c.x, y1 + c.u * (y2 - y1) + Math.sin(time / 600 + c.ph) * 6, c.r);
      });
    }
    function drawShuttleAt(x, y, scale, time) {
      ctx.save();
      ctx.translate(x, y + Math.sin(time / 280) * 3 * motion);
      ctx.fillStyle = "rgba(120,240,194,.5)";
      ctx.beginPath();
      ctx.moveTo(-8 * scale, 8 * scale);
      ctx.lineTo(0, 34 * scale + Math.sin(time / 70) * 3 * scale * motion);
      ctx.lineTo(8 * scale, 8 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.font = `${Math.max(8, Math.round(42 * scale))}px "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🚀", 0, 0);
      ctx.restore();
    }
    function label(text, x, y, color = "#f4fbff", size = 15) {
      ctx.font = `700 ${size}px "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(0,0,0,.45)";
      ctx.fillText(text, x + 1, y + 1);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }
    function heartPath(cx, cy, s) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * 0.9);
      ctx.bezierCurveTo(cx - s * 1.6, cy - s * 0.1, cx - s * 0.9, cy - s * 1.3, cx, cy - s * 0.45);
      ctx.bezierCurveTo(cx + s * 0.9, cy - s * 1.3, cx + s * 1.6, cy - s * 0.1, cx, cy + s * 0.9);
      ctx.closePath();
    }
    const bezier = (p0, p1, p2, p3, u) => {
      const v = 1 - u;
      return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
    };
    const branchY = [80, 250, 420];

    // ----- scenes -----
    function sceneIv(time, dt) {
      paintBackground("#2a0a14", "#4a1020");
      wavyBand(172, true, "#b8445f", time, 5);
      ctx.fillStyle = "#e8b48f";
      ctx.fillRect(0, 0, W, 120);
      wavyBand(410, false, "#8a2440", time, 6);
      flow(dt, time, 200, 390, 70);
      label(`${chapter.place} · skin`, 440, 30, "#6b3b24");
      // needle
      ctx.strokeStyle = "#cfd8dc";
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(70, 20);
      ctx.lineTo(320, 255);
      ctx.stroke();
      ctx.strokeStyle = "#78f0c2";
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(52, 4);
      ctx.lineTo(80, 30);
      ctx.stroke();
      ctx.lineCap = "butt";
      label("IV needle & tube", 150, 150, "#d8f6ff", 13);
      const p = cs.shrink;
      const ease = p * p * (3 - 2 * p);
      drawShuttleAt(560 + (320 - 560) * ease, 80 + (270 - 80) * ease, 1.5 - 1.1 * ease, time);
      if (!cs.shrinking) label("Normal size!", 560, 140, "#fff6d6", 13);
      if (p >= 1) label("Tiny and ready!", 480, 450, "#78f0c2", 16);
    }
    function sceneVein(time, dt) {
      paintBackground("#2a0a14", "#4a1020");
      wavyBand(120, true, "#8a2440", time, 7);
      wavyBand(400, false, "#8a2440", time, 7);
      flow(dt, time, 150, 370, 170);
      cs.spawn -= dt;
      if (cs.spawn <= 0 && cs.bubbles.length < 4) {
        cs.spawn = 1.1;
        cs.bubbles.push({ x: -20, y: 160 + Math.random() * 190, ph: Math.random() * 6.28 });
      }
      for (let n = cs.bubbles.length - 1; n >= 0; n -= 1) {
        const b = cs.bubbles[n];
        b.x += 75 * dt * Math.max(motion, 0.6);
        if (b.x > W + 30) cs.bubbles.splice(n, 1);
      }
      cs.bubbles.forEach((b) => {
        const y = b.y + Math.sin(time / 400 + b.ph) * 8 * motion;
        b.cy = y;
        ctx.save();
        ctx.shadowColor = "#9be8ff";
        ctx.shadowBlur = 14;
        ctx.fillStyle = "rgba(155,232,255,.28)";
        ctx.strokeStyle = "#9be8ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(b.x, y, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        label("O₂", b.x, y, "#e8fbff", 14);
      });
      drawShuttleAt(150, 255, 0.5, time);
      label("Vein — blood flows toward the heart ➜", 480, 455, "#ffd8df", 14);
    }
    function sceneHeart(time, dt) {
      paintBackground("#3a0c1a", "#1d050d");
      flow(dt, time, 30, 470, 40);
      const p = (cs.t % 1.2) / 1.2;
      const beat = p < 0.12 ? 1 + 0.1 * (1 - p / 0.12) : 1;
      cs.pulse = Math.max(0, cs.pulse - dt * 3);
      ctx.save();
      ctx.shadowColor = "#ff5b7a";
      ctx.shadowBlur = 30 + cs.pulse * 30;
      heartPath(480, 255, 110 * (beat + cs.pulse * 0.06));
      ctx.fillStyle = "#b8213f";
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(255,200,210,.35)";
      ctx.lineWidth = 3;
      heartPath(480, 255, 110 * beat);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(480, 175);
      ctx.lineTo(480, 330);
      ctx.moveTo(400, 250);
      ctx.lineTo(560, 250);
      ctx.stroke();
      const radius = 130 + (1 - p) * 130;
      ctx.strokeStyle = (p > 0.8 || p < 0.12) ? "#78f0c2" : "rgba(255,255,255,.6)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(480, 255, radius, 0, Math.PI * 2);
      ctx.stroke();
      drawShuttleAt(480, 250, 0.45, time);
      label(`Heart · beats ${cs.count}/3`, 480, 460, "#ffd8df", 15);
    }
    function sceneBranch(time, dt) {
      paintBackground("#2a0a14", "#3c0e1d");
      const strokeTubes = (width, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(0, 250);
        ctx.lineTo(330, 250);
        branchY.forEach((y) => {
          ctx.moveTo(330, 250);
          ctx.bezierCurveTo(520, 250, 580, y, 960, y);
        });
        ctx.stroke();
      };
      strokeTubes(84, "#8a2440");
      strokeTubes(66, "#3a0c1a");
      if (cs.chosen >= 0) {
        ctx.strokeStyle = "rgba(120,240,194,.5)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(330, 250);
        ctx.bezierCurveTo(520, 250, 580, branchY[cs.chosen], 960, branchY[cs.chosen]);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
      for (let k = 0; k < 6; k += 1) {
        const u = ((time / 2600) * motion + k / 6) % 1;
        drawRbc(u * 330, 250 + Math.sin(k + time / 500) * 14, 9);
        branchY.forEach((y, n) => {
          drawRbc(bezier(330, 520, 580, 960, u), bezier(250, 250, y, y, u), 8);
        });
      }
      chapter.options.forEach((option, n) => label(option, 830, branchY[n] - 50, "#fff6d6", 15));
      let sx = 190;
      let sy = 250;
      if (cs.chosen >= 0) {
        cs.travel += dt / 1.8;
        if (cs.travel >= 1) { cs.travel = 1; finish(); }
        if (cs.travel < 0.3) {
          sx = 190 + (330 - 190) * (cs.travel / 0.3);
        } else {
          const u = (cs.travel - 0.3) / 0.7;
          sx = bezier(330, 520, 580, 960, u);
          sy = bezier(250, 250, branchY[cs.chosen], branchY[cs.chosen], u);
        }
      }
      drawShuttleAt(sx, sy, 0.5, time);
      label("Arteries — roads from the heart to the whole body", 330, 470, "#ffd8df", 14);
    }
    function sceneDest(time, dt) {
      const kind = chapter.dest;
      if (kind === "marrow") {
        paintBackground("#3a1530", "#1f0b1b");
        cs.deco.forEach((d) => { ctx.strokeStyle = `rgba(231,185,201,${0.1 + d.a * 0.14})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 1.6, 0, Math.PI * 2); ctx.stroke(); });
        flow(dt, time, 40, 460, 25);
        label("Inside the bone marrow", 160, 28, "#f3d3df", 14);
      } else if (kind === "skin") {
        paintBackground("#b8546a", "#7a2e44");
        ctx.fillStyle = "#e7b48f"; ctx.fillRect(0, 0, W, 120);
        ctx.fillStyle = "#c98a63"; ctx.fillRect(0, 120, W, 40);
        cs.deco.forEach((d) => { ctx.fillStyle = `rgba(90,50,30,${0.15 + d.a * 0.25})`; ctx.beginPath(); ctx.arc(d.x, 130 + (d.y % 30), 2 + d.a * 3, 0, Math.PI * 2); ctx.fill(); });
        flow(dt, time, 250, 470, 20);
        label("Epidermis (outer layer)", 130, 100, "#6b3b24", 13);
        label("Dermis (deeper layer)", 130, 200, "#ffe3ea", 13);
        ctx.font = "34px 'Segoe UI Emoji', sans-serif"; ctx.textAlign = "center"; ctx.fillText("☀️", 880, 40);
      } else {
        paintBackground("#172336", "#0f1824");
        [60, 105, 150, 195, 240].forEach((r, n) => { ctx.strokeStyle = `rgba(217,207,180,${0.28 - n * 0.04})`; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(480, 250, r, 0, Math.PI * 2); ctx.stroke(); });
        cs.deco.forEach((d) => { ctx.fillStyle = `rgba(217,207,180,${0.08 + d.a * 0.12})`; ctx.beginPath(); ctx.arc(d.x, d.y, 2 + d.a * 4, 0, Math.PI * 2); ctx.fill(); });
        flow(dt, time, 215, 285, 15);
        label("Inside a growing bone", 150, 28, "#e9e0c8", 14);
      }
      chapter.landmarks.forEach((l, n) => {
        const done = cs.scanned.includes(n);
        const pulse = 1 + Math.sin(time / 300 + n) * 0.1 * motion;
        ctx.save();
        ctx.shadowColor = done ? "#78f0c2" : "#ffd273";
        ctx.shadowBlur = 20;
        ctx.fillStyle = done ? "rgba(120,240,194,.2)" : "rgba(255,210,115,.18)";
        ctx.strokeStyle = done ? "#78f0c2" : "#ffd273";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(l.x, l.y, 34 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.font = "30px 'Segoe UI Emoji', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(l.icon, l.x, l.y + 2);
        if (done) label(`✔ ${l.name}`, l.x, l.y + 56, "#c9ffe9", 13);
      });
      drawShuttleAt(90, 440, 0.5, time);
    }

    function draw(time, dt) {
      cs.t += dt;
      if (chapter.kind === "iv" && cs.shrinking && !cs.done) {
        cs.shrink = Math.min(1, cs.shrink + dt / 1.8);
        if (cs.shrink >= 1) finish();
      }
      if (chapter.kind === "heart" && cs.t > 22) finish();
      ({ iv: sceneIv, vein: sceneVein, heart: sceneHeart, branch: sceneBranch, dest: sceneDest })[chapter.kind](time, dt);
      if (cs.fade > 0) {
        cs.fade = Math.max(0, cs.fade - dt * 1.6);
        ctx.fillStyle = `rgba(9,21,34,${cs.fade})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    function tick(time) {
      if (!alive) return;
      const dt = last ? Math.min((time - last) / 1000, 0.05) : 0;
      last = time;
      draw(time, dt);
      frame = requestAnimationFrame(tick);
    }

    function setAim(event) {
      const rect = canvas.getBoundingClientRect();
      aim.x = clamp((event.clientX - rect.left) * W / rect.width, 0, W);
      aim.y = clamp((event.clientY - rect.top) * H / rect.height, 0, H);
    }
    const pointerDown = (event) => { setAim(event); act(false); };
    const keyDown = (event) => {
      if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        act(true);
      }
    };
    canvas.addEventListener("pointermove", setAim);
    canvas.addEventListener("pointerdown", pointerDown);
    window.addEventListener("keydown", keyDown);
    cleanupFlight = () => {
      alive = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", keyDown);
    };
    $("#j-act").addEventListener("click", () => act(true));
    $("#j-skip").addEventListener("click", startFlight);
    $("#j-next").addEventListener("click", () => {
      if (index === route.length - 1) startFlight();
      else enter(index + 1);
    });
    enter(0);
    frame = requestAnimationFrame(tick);
  }

  function startFlight() {
    stopFlight();
    const mission = activeMission;
    const targetLineage = lineages.find((lineage) => lineage.key === mission.targetName);
    const missionId = Object.keys(missions).find((key) => missions[key] === mission);
    const totalTargets = 8;
    const duration = 45;
    let tagged = 0;
    let misses = 0;
    let shields = 3;
    let remaining = duration;
    let alive = true;
    let frame = 0;
    let lastFrame = 0;
    let lastSecond = -1;
    let beam = null;
    const effects = [];
    const entities = [];
    const stars = Array.from({ length: 75 }, () => ({
      x: Math.random() * 960,
      y: Math.random() * 500,
      size: Math.random() * 1.8 + 0.35,
      phase: Math.random() * Math.PI * 2
    }));

    stage.className = "stage flight";
    stage.innerHTML = `
      <div class="flight-hud">
        <div><div class="flight-title">${mission.icon} ${mission.title} · Aim and tag!</div>
          <span class="flight-target">Tag the ${mission.targetName} symbol ${mission.glyph} — leave other cells alone.</span></div>
        <div class="hud-stats"><span class="pill" id="tag-count">🎯 0/${totalTargets}</span><span class="pill" id="timer">⏱ 45</span><span class="pill" id="shield">🛡️ 3</span></div>
      </div>
      <div class="cell-key">L = lymphoblast &nbsp; · &nbsp; M = melanocyte &nbsp; · &nbsp; B = bone-forming cell</div>
      <canvas class="game-canvas" id="flight-canvas" width="960" height="500" tabindex="0" role="img" aria-label="Space flight game. Move your pointer and click a matching ${mission.targetName} cell symbol to tag it."></canvas>
      <div class="flight-controls"><span>Move your mouse to aim, then click a matching symbol. On touchscreens, tap a cell or use the TAG button. Press Space to fire.</span><button class="btn" id="fire" type="button">✦ TAG CELL</button></div>
    `;
    const canvas = $("#flight-canvas");
    const context = canvas.getContext("2d");
    if (!context) {
      stage.innerHTML = "<h2>Flight deck unavailable</h2><p>Your browser could not start the game canvas. Try a recent version of Chrome, Edge, Firefox, or Safari.</p>";
      return;
    }
    const aim = { x: 480, y: 250 };
    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;

    function newEntity(isTarget) {
      const choices = lineages.filter((lineage) => isTarget || lineage.key !== mission.targetName);
      const lineage = isTarget ? targetLineage : choices[rand(choices.length)];
      const radius = isTarget ? 30 + Math.random() * 8 : 26 + Math.random() * 6;
      entities.push({
        x: 70 + Math.random() * 820,
        y: 80 + Math.random() * 340,
        vx: (Math.random() - 0.5) * 54,
        vy: (Math.random() - 0.5) * 44,
        radius,
        lineage,
        isTarget,
        phase: Math.random() * Math.PI * 2
      });
    }

    for (let i = 0; i < totalTargets; i += 1) newEntity(true);
    for (let i = 0; i < 3; i += 1) newEntity(false);

    function drawCell(entity, time) {
      const { x, y, radius, lineage } = entity;
      const pulse = 1 + Math.sin(time / 330 + entity.phase) * 0.045;
      context.save();
      context.translate(x, y);
      context.scale(pulse, pulse);
      context.shadowColor = lineage.color;
      context.shadowBlur = entity.isTarget ? 19 : 10;
      context.fillStyle = `${lineage.color}2b`;
      context.strokeStyle = lineage.color;
      context.lineWidth = entity.isTarget ? 2.5 : 1.5;
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.shadowBlur = 0;
      context.fillStyle = "#f4fbff";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.font = `700 ${Math.round(radius * 0.9)}px "Segoe UI", Arial, sans-serif`;
      context.fillText(lineage.marker, 0, 1);
      for (let dot = 0; dot < 5; dot += 1) {
        const angle = entity.phase + dot * (Math.PI * 2 / 5);
        context.fillStyle = `${lineage.color}b0`;
        context.beginPath();
        context.arc(Math.cos(angle) * radius * 0.77, Math.sin(angle) * radius * 0.77, 2, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }

    function drawShuttle(time) {
      const x = 485 + Math.sin(time / 800) * 17;
      const y = 455 + Math.sin(time / 280) * 3;
      context.save();
      context.translate(x, y);
      context.fillStyle = "rgba(120,240,194,.55)";
      context.beginPath();
      context.moveTo(-10, -8);
      context.lineTo(0, -34 - Math.sin(time / 70) * 4);
      context.lineTo(10, -8);
      context.closePath();
      context.fill();
      context.font = "42px 'Segoe UI Emoji', sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText("🚀", 0, 0);
      context.restore();
    }

    function draw(time, delta) {
      context.clearRect(0, 0, canvasWidth, canvasHeight);
      const background = context.createLinearGradient(0, 0, 0, canvasHeight);
      background.addColorStop(0, mission.bg[0]);
      background.addColorStop(1, mission.bg[1]);
      context.fillStyle = background;
      context.fillRect(0, 0, canvasWidth, canvasHeight);

      stars.forEach((star) => {
        context.globalAlpha = 0.4 + (Math.sin(time / 500 + star.phase) + 1) * 0.28;
        context.fillStyle = "#d6f4ff";
        context.beginPath();
        context.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        context.fill();
      });
      context.globalAlpha = 1;
      context.strokeStyle = "rgba(132,217,255,.075)";
      context.lineWidth = 1;
      for (let x = 0; x < canvasWidth; x += 80) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, canvasHeight);
        context.stroke();
      }
      for (let y = 0; y < canvasHeight; y += 80) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(canvasWidth, y);
        context.stroke();
      }

      entities.forEach((entity) => {
        entity.x += entity.vx * delta;
        entity.y += entity.vy * delta;
        if (entity.x < entity.radius || entity.x > canvasWidth - entity.radius) entity.vx *= -1;
        if (entity.y < 55 || entity.y > canvasHeight - 80) entity.vy *= -1;
        drawCell(entity, time);
      });

      effects.forEach((effect) => {
        effect.life -= delta;
        context.globalAlpha = clamp(effect.life / 0.48, 0, 1);
        context.strokeStyle = effect.color;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(effect.x, effect.y, 13 + (0.48 - effect.life) * 48, 0, Math.PI * 2);
        context.stroke();
      });
      context.globalAlpha = 1;
      for (let i = effects.length - 1; i >= 0; i -= 1) {
        if (effects[i].life <= 0) effects.splice(i, 1);
      }
      if (beam) {
        beam.life -= delta;
        context.globalAlpha = clamp(beam.life / 0.16, 0, 1);
        context.strokeStyle = "#b6ffe3";
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(485, 430);
        context.lineTo(beam.x, beam.y);
        context.stroke();
        context.globalAlpha = 1;
        if (beam.life <= 0) beam = null;
      }
      drawShuttle(time);

      context.strokeStyle = "rgba(120,240,194,.95)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(aim.x, aim.y, 15, 0, Math.PI * 2);
      context.moveTo(aim.x - 23, aim.y);
      context.lineTo(aim.x - 7, aim.y);
      context.moveTo(aim.x + 7, aim.y);
      context.lineTo(aim.x + 23, aim.y);
      context.moveTo(aim.x, aim.y - 23);
      context.lineTo(aim.x, aim.y - 7);
      context.moveTo(aim.x, aim.y + 7);
      context.lineTo(aim.x, aim.y + 23);
      context.stroke();
    }

    function setAim(event) {
      const rect = canvas.getBoundingClientRect();
      aim.x = clamp((event.clientX - rect.left) * canvasWidth / rect.width, 0, canvasWidth);
      aim.y = clamp((event.clientY - rect.top) * canvasHeight / rect.height, 0, canvasHeight);
    }

    function tagCell() {
      if (!alive) return;
      beam = { x: aim.x, y: aim.y, life: 0.16 };
      const nearest = entities.reduce((best, entity, index) => {
        const distance = Math.hypot(entity.x - aim.x, entity.y - aim.y);
        return distance < best.distance ? { distance, index, entity } : best;
      }, { distance: Infinity, index: -1, entity: null });
      if (!nearest.entity || nearest.distance > nearest.entity.radius + 22) {
        misses += 1;
        beep(180, 0.08);
        return;
      }
      const { entity, index } = nearest;
      effects.push({ x: entity.x, y: entity.y, life: 0.48, color: entity.isTarget ? "#78f0c2" : "#ff9fbd" });
      entities.splice(index, 1);
      if (entity.isTarget) {
        tagged += 1;
        $("#tag-count").textContent = `🎯 ${tagged}/${totalTargets}`;
        beep(620 + tagged * 35, 0.1);
        if (tagged < totalTargets) newEntity(true);
        if (tagged === totalTargets) endFlight("All target symbols safely tagged!");
      } else {
        misses += 1;
        shields -= 1;
        $("#shield").textContent = `🛡️ ${shields}`;
        beep(190, 0.18);
        toast("That was a different cell symbol. Check the target clue and try again!");
        newEntity(false);
        if (shields <= 0) endFlight("Your shuttle needs a shield recharge!");
      }
    }

    function pointerDown(event) {
      setAim(event);
      tagCell();
    }
    function keyDown(event) {
      if (event.code === "Space" && alive) {
        event.preventDefault();
        tagCell();
      }
      if (event.code === "Escape" && alive) endFlight("Flight paused. You can try the mission again!");
    }

    canvas.addEventListener("pointermove", setAim);
    canvas.addEventListener("pointerdown", pointerDown);
    $("#fire").addEventListener("click", tagCell);
    window.addEventListener("keydown", keyDown);
    function tick(time) {
      if (!alive) return;
      const delta = lastFrame ? Math.min((time - lastFrame) / 1000, 0.05) : 0;
      lastFrame = time;
      remaining = Math.max(0, remaining - delta);
      const second = Math.ceil(remaining);
      if (second !== lastSecond) {
        lastSecond = second;
        $("#timer").textContent = `⏱ ${second}`;
      }
      draw(time, delta);
      if (remaining <= 0) {
        endFlight("Flight time is up!");
        return;
      }
      frame = requestAnimationFrame(tick);
    }

    function endFlight(message) {
      if (!alive) return;
      alive = false;
      cancelAnimationFrame(frame);
      stopFlight();
      const accuracy = tagged / totalTargets;
      const speedBonus = remaining / duration;
      const score = Math.round(clamp(accuracy * 85 + speedBonus * 15 - misses * 4, 0, 100));
      const previous = data.missions[missionId];
      const xp = 15 + Math.round(tagged * 3) + (tagged === totalTargets ? 10 : 0);
      data.xp += xp;
      data.missions[missionId] = {
        score: Math.max(score, previous ? previous.score : 0),
        runs: (previous ? previous.runs : 0) + 1
      };
      save();
      updateProgress();
      showSummary(mission, message, tagged, totalTargets, score, xp);
    }
    cleanupFlight = () => {
      alive = false;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointermove", setAim);
      canvas.removeEventListener("pointerdown", pointerDown);
      $("#fire")?.removeEventListener("click", tagCell);
      window.removeEventListener("keydown", keyDown);
    };
    frame = requestAnimationFrame(tick);
  }

  function showSummary(mission, message, tagged, total, score, xp) {
    stage.className = "stage";
    stage.innerHTML = `
      <div class="summary-stars">${tagged === total ? "✦ ✦ ✦" : tagged >= total / 2 ? "✦ ✦" : "✦"}</div>
      <p class="eyebrow">MISSION DEBRIEF</p>
      <h2>${message}</h2>
      <p>You tagged <b>${tagged} of ${total}</b> target symbols.</p>
      <div class="summary-fact"><b>Remember:</b> ${mission.fieldNote}<br><br>Those colorful symbols are just game clues. Real cancer cells need specialist tests to identify.</div>
      <span class="tag">MISSION SCORE ${score}%</span><span class="tag">+${xp} XP</span>
      <div class="center-row"><button class="btn" id="retry" type="button">Fly this mission again</button><button class="btn secondary" id="briefing" type="button">Review science clue</button></div>
    `;
    $("#retry").addEventListener("click", showBriefing);
    $("#briefing").addEventListener("click", showBriefing);
    if (tagged === total) toast(`Perfect flight! +${xp} mission XP`);
  }

  Object.entries(missions).forEach(([id, mission]) => {
    const button = document.createElement("button");
    button.className = "tile";
    button.type = "button";
    button.dataset.mission = id;
    button.style.setProperty("--tile-color", mission.color);
    button.innerHTML = `<span class="tile-icon" aria-hidden="true">${mission.icon}</span><span class="best"></span><b>${mission.title}</b><small>${mission.subtitle}</small>`;
    button.addEventListener("click", () => selectMission(id));
    menu.appendChild(button);
  });

  $("#mute").addEventListener("click", () => {
    muted = !muted;
    $("#mute").textContent = muted ? "🔇" : "🔊";
    $("#mute").setAttribute("aria-label", muted ? "Turn sound on" : "Turn sound off");
  });
  updateProgress();
  if (storageWarning) toast("Saved progress was unavailable. You can still play!");
})();
