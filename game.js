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
      icon: "🩸",
      color: "#84d9ff",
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
      <div class="center-row"><button class="btn" id="launch" type="button" disabled>🚀 Launch shuttle</button></div>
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
          beep(660);
        } else {
          button.classList.add("wrong");
          $("#quiz-feedback").textContent = "Not quite. Read the science fact above and try again!";
          answeredCorrectly = false;
          $("#launch").disabled = true;
          beep(230, 0.16);
        }
      });
    });
    $("#launch").addEventListener("click", () => {
      if (answeredCorrectly) startFlight();
    });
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
      background.addColorStop(0, "#091522");
      background.addColorStop(1, "#0e2430");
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
