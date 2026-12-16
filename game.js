"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const menu = document.getElementById("menu");
const roundOverlay = document.getElementById("round-overlay");
const roundTitle = document.getElementById("round-title");
const roundKicker = document.getElementById("round-kicker");
const pauseMenu = document.getElementById("pause-menu");
const pauseButton = document.getElementById("pause-button");
const armory = document.getElementById("armory");
const weaponGrid = document.getElementById("weapon-grid");
const armoryNotice = document.getElementById("armory-notice");

const weapons = [
  {
    id: "pulse",
    name: "Pulse Kit",
    type: "BALANCED",
    description: "Reliable energy blade and a steady plasma shot.",
    price: 0,
    meleeDamage: 11,
    meleeCooldown: 30,
    blastDamage: 8,
    blastCooldown: 48,
    blastSpeed: 9,
    blastKnockback: 6,
    color: "#35e6ff",
  },
  {
    id: "titan",
    name: "Titan Edge",
    type: "HEAVY",
    description: "Slower swings, crushing hits, and heavier blasts.",
    price: 100,
    meleeDamage: 17,
    meleeCooldown: 42,
    blastDamage: 13,
    blastCooldown: 64,
    blastSpeed: 7,
    blastKnockback: 9,
    color: "#ffb84d",
  },
  {
    id: "viper",
    name: "Viper Drive",
    type: "RAPID",
    description: "Fast attacks and quick shots with lighter impact.",
    price: 160,
    meleeDamage: 8,
    meleeCooldown: 19,
    blastDamage: 5,
    blastCooldown: 28,
    blastSpeed: 12,
    blastKnockback: 4,
    color: "#c27bff",
  },
];

const saveKey = "neon-rivals-save";
function loadSave() {
  const saved = localStorage.getItem(saveKey);
  if (!saved) return { credits: 120, ownedWeapons: ["pulse"], equippedWeapon: "pulse" };
  try {
    const data = JSON.parse(saved);
    const ownedWeapons = Array.isArray(data.ownedWeapons)
      ? [...new Set(data.ownedWeapons.filter((id) => weapons.some((weapon) => weapon.id === id)))]
      : ["pulse"];
    if (!ownedWeapons.includes("pulse")) ownedWeapons.push("pulse");
    const equippedWeapon = ownedWeapons.includes(data.equippedWeapon) ? data.equippedWeapon : "pulse";
    return {
      credits: Number.isFinite(data.credits) && data.credits >= 0 ? data.credits : 0,
      ownedWeapons,
      equippedWeapon,
    };
  } catch (error) {
    console.error("Could not read the saved loadout.", error);
    return { credits: 120, ownedWeapons: ["pulse"], equippedWeapon: "pulse" };
  }
}

const save = loadSave();
function persistSave() {
  localStorage.setItem(saveKey, JSON.stringify(save));
  renderArmory();
  document.getElementById("menu-credits").textContent = `${save.credits} CR`;
}

let mode = "pvp";
let state = "menu";
let round = 1;
let scores = [0, 0];
let timer = 60;
let timerAccumulator = 0;
let shake = 0;
let flash = 0;
let lastTime = 0;
let particles = [];
let projectiles = [];

const keys = {};
window.addEventListener("keydown", (event) => {
  keys[event.key.toLowerCase()] = true;
  if (event.key === "Enter" && state === "menu" && !armory.classList.contains("visible")) startMatch();
  if (event.key === "Escape") {
    if (state === "playing") pause();
    else if (state === "paused") resume();
  }
});
window.addEventListener("keyup", (event) => keys[event.key.toLowerCase()] = false);

document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".mode-button").forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    mode = button.dataset.mode;
  });
});

document.getElementById("start-button").addEventListener("click", startMatch);
document.getElementById("armory-open").addEventListener("click", () => {
  menu.classList.remove("visible");
  armory.classList.add("visible");
  armoryNotice.textContent = "";
  renderArmory();
});
document.getElementById("armory-back").addEventListener("click", () => {
  armory.classList.remove("visible");
  menu.classList.add("visible");
});
weaponGrid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-weapon]");
  if (!button) return;
  const weapon = weapons.find((item) => item.id === button.dataset.weapon);
  if (!weapon) return;

  if (!save.ownedWeapons.includes(weapon.id)) {
    if (save.credits < weapon.price) {
      armoryNotice.textContent = "Not enough credits. Win more rounds to earn some.";
      return;
    }
    save.credits -= weapon.price;
    save.ownedWeapons.push(weapon.id);
  }
  save.equippedWeapon = weapon.id;
  armoryNotice.textContent = `${weapon.name} equipped for your next match.`;
  persistSave();
});
pauseButton.addEventListener("click", pause);
document.getElementById("resume-button").addEventListener("click", resume);
document.getElementById("quit-button").addEventListener("click", () => showMenu());

function renderArmory() {
  const creditDisplay = document.getElementById("armory-credits");
  if (!creditDisplay) return;
  creditDisplay.textContent = String(save.credits);
  weaponGrid.innerHTML = weapons.map((weapon) => {
    const owned = save.ownedWeapons.includes(weapon.id);
    const equipped = save.equippedWeapon === weapon.id;
    const action = equipped
      ? '<button class="weapon-action equipped-action" disabled>EQUIPPED</button>'
      : `<button class="weapon-action" data-weapon="${weapon.id}">${owned ? "EQUIP" : `BUY · ${weapon.price} CR`}</button>`;
    return `
      <article class="weapon-card${equipped ? " equipped" : ""}">
        <p class="weapon-type">${weapon.type}</p>
        <h3>${weapon.name}</h3>
        <p class="weapon-description">${weapon.description}</p>
        <div class="weapon-stats">
          <span>MELEE <strong>${weapon.meleeDamage}</strong></span>
          <span>BLAST <strong>${weapon.blastDamage}</strong></span>
          <span>RATE <strong>${Math.round(60 / weapon.meleeCooldown)}/s</strong></span>
        </div>
        ${action}
      </article>`;
  }).join("");
}

document.getElementById("menu-credits").textContent = `${save.credits} CR`;

const platforms = [
  { x: 0, y: 458, w: 960, h: 82 },
  { x: 100, y: 348, w: 190, h: 18 },
  { x: 670, y: 348, w: 190, h: 18 },
  { x: 365, y: 270, w: 230, h: 18 },
];

function makeFighter(index) {
  return {
    id: index,
    x: index === 0 ? 170 : 790,
    y: 390,
    w: 44,
    h: 68,
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    color: index === 0 ? "#35e6ff" : "#ff2b78",
    dark: index === 0 ? "#176ab6" : "#9c174f",
    weaponId: save.equippedWeapon,
    health: 100,
    grounded: false,
    attacking: 0,
    attackCooldown: 0,
    blastCooldown: 0,
    invincible: 0,
    hit: 0,
  };
}

let fighters = [makeFighter(0), makeFighter(1)];

function startMatch() {
  menu.classList.remove("visible");
  pauseButton.classList.add("visible");
  scores = [0, 0];
  round = 1;
  resetRound(true);
}

function showMenu() {
  state = "menu";
  armory.classList.remove("visible");
  pauseMenu.classList.remove("visible");
  pauseButton.classList.remove("visible");
  menu.classList.add("visible");
  projectiles = [];
  particles = [];
}

function pause() {
  if (state !== "playing") return;
  state = "paused";
  pauseMenu.classList.add("visible");
}

function resume() {
  state = "playing";
  pauseMenu.classList.remove("visible");
  lastTime = performance.now();
}

function resetRound(withIntro = false) {
  fighters = [makeFighter(0), makeFighter(1)];
  projectiles = [];
  particles = [];
  timer = 60;
  timerAccumulator = 0;

  if (withIntro) {
    state = "intro";
    roundKicker.textContent = `ROUND ${round}`;
    roundTitle.textContent = "FIGHT!";
    roundOverlay.classList.add("visible");
    setTimeout(() => {
      roundOverlay.classList.remove("visible");
      state = "playing";
      lastTime = performance.now();
    }, 1200);
  } else {
    state = "playing";
  }
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

function addParticles(x, y, color, amount = 12, speed = 5) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.4 + Math.random()) * speed;
    particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      size: 2 + Math.random() * 5,
      life: 18 + Math.random() * 18,
      color,
    });
  }
}

function updateFighter(fighter, dt) {
  const i = fighter.id;
  const left = i === 0 ? "a" : "arrowleft";
  const right = i === 0 ? "d" : "arrowright";
  const jump = i === 0 ? "w" : "arrowup";
  const melee = i === 0 ? "f" : "k";
  const blast = i === 0 ? "g" : "l";

  let move = 0;
  if (i === 1 && mode === "bot" && state === "playing") {
    const target = fighters[0];
    const dx = target.x - fighter.x;
    const dy = target.y - fighter.y;
    if (Math.abs(dx) > 130) move = Math.sign(dx);
    else if (Math.abs(dx) < 75) move = -Math.sign(dx);
    if (fighter.grounded && dy < -35 && Math.random() < 0.012) fighter.vy = -13;
    if (Math.abs(dx) < 65 && Math.random() < 0.035) keys[melee] = true;
    if (Math.abs(dx) > 90 && Math.abs(dx) < 420 && Math.random() < 0.018) keys[blast] = true;
  } else {
    if (keys[left]) move -= 1;
    if (keys[right]) move += 1;
  }

  if (move) {
    fighter.vx += move * 1.3 * dt;
    fighter.vx = Math.max(-7.2, Math.min(7.2, fighter.vx));
    fighter.facing = move;
  } else {
    fighter.vx *= Math.pow(0.78, dt);
  }

  if (keys[jump] && fighter.grounded) {
    fighter.vy = -13.2;
    fighter.grounded = false;
  }

  if (keys[melee] && fighter.attackCooldown <= 0) {
    const weapon = weapons.find((item) => item.id === fighter.weaponId);
    fighter.attacking = 12;
    fighter.attackCooldown = weapon.meleeCooldown;
    const hitX = fighter.x + (fighter.facing > 0 ? fighter.w : -34);
    const hitBox = { x: hitX, y: fighter.y + 12, w: 34, h: 44 };
    const opponent = fighters[1 - i];
    if (rectsOverlap(hitBox, opponent) && opponent.invincible <= 0) {
      damage(opponent, weapon.meleeDamage, fighter.facing * 8, -3);
    } else {
      addParticles(hitX + (fighter.facing > 0 ? 30 : 4), fighter.y + 34, fighter.color, 4, 2);
    }
  }

  if (keys[blast] && fighter.blastCooldown <= 0) {
    const weapon = weapons.find((item) => item.id === fighter.weaponId);
    fighter.blastCooldown = weapon.blastCooldown;
    projectiles.push({
      x: fighter.x + fighter.w / 2 + fighter.facing * 25,
      y: fighter.y + 32,
      vx: fighter.facing * weapon.blastSpeed,
      vy: 0,
      w: 18,
      h: 10,
      owner: i,
      color: weapon.color,
      damage: weapon.blastDamage,
      knockback: weapon.blastKnockback,
      life: 110,
    });
  }

  fighter.vy += 0.72 * dt;
  fighter.vy = Math.min(fighter.vy, 18);
  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;

  fighter.grounded = false;
  for (const platform of platforms) {
    if (fighter.x + fighter.w > platform.x &&
        fighter.x < platform.x + platform.w &&
        fighter.y + fighter.h >= platform.y &&
        fighter.y + fighter.h - fighter.vy * dt <= platform.y + 6 &&
        fighter.vy >= 0) {
      fighter.y = platform.y - fighter.h;
      fighter.vy = 0;
      fighter.grounded = true;
    }
  }

  if (fighter.x < 0) { fighter.x = 0; fighter.vx = 0; }
  if (fighter.x + fighter.w > W) { fighter.x = W - fighter.w; fighter.vx = 0; }
  if (fighter.y > H + 100) {
    damage(fighter, 25, -fighter.facing * 5, -8);
    fighter.x = i === 0 ? 170 : 790;
    fighter.y = 390;
    fighter.vx = 0;
    fighter.vy = 0;
  }

  fighter.attacking = Math.max(0, fighter.attacking - dt);
  fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
  fighter.blastCooldown = Math.max(0, fighter.blastCooldown - dt);
  fighter.invincible = Math.max(0, fighter.invincible - dt);
  fighter.hit = Math.max(0, fighter.hit - dt);
}

function damage(fighter, amount, knockX, knockY) {
  if (fighter.invincible > 0) return;
  fighter.health = Math.max(0, fighter.health - amount);
  fighter.vx = knockX;
  fighter.vy = knockY;
  fighter.hit = 8;
  fighter.invincible = 18;
  shake = 8;
  flash = 4;
  addParticles(fighter.x + fighter.w / 2, fighter.y + fighter.h / 2, fighter.color, 16, 6);
  if (fighter.health <= 0) endRound(1 - fighter.id);
}

function endRound(winner) {
  if (state !== "playing") return;
  scores[winner]++;
  save.credits += 50;
  persistSave();
  state = "ended";
  roundOverlay.classList.add("visible");
  roundKicker.textContent = `PLAYER ${winner + 1} WINS · +50 CREDITS`;
  roundTitle.textContent = scores[winner] >= 2 ? "VICTORY!" : "K.O.";
  setTimeout(() => {
    roundOverlay.classList.remove("visible");
    if (scores[winner] >= 2) {
      showMenu();
      return;
    }
    round++;
    resetRound(true);
  }, 1700);
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const projectile = projectiles[i];
    projectile.x += projectile.vx * dt;
    projectile.life -= dt;
    for (const fighter of fighters) {
      if (fighter.id !== projectile.owner &&
          rectsOverlap(projectile, fighter) &&
          fighter.invincible <= 0) {
        damage(fighter, projectile.damage, Math.sign(projectile.vx) * projectile.knockback, -2);
        addParticles(projectile.x, projectile.y, projectile.color, 10, 5);
        projectile.life = 0;
      }
    }
    if (projectile.life <= 0 || projectile.x < -30 || projectile.x > W + 30) {
      projectiles.splice(i, 1);
    }
  }
}

function update(dt) {
  if (state !== "playing") return;
  updateFighter(fighters[0], dt);
  updateFighter(fighters[1], dt);
  updateProjectiles(dt);

  timerAccumulator += dt / 60;
  if (timerAccumulator >= 1) {
    timer -= Math.floor(timerAccumulator);
    timerAccumulator -= Math.floor(timerAccumulator);
  }
  if (timer <= 0) {
    const winner = fighters[0].health >= fighters[1].health ? 0 : 1;
    endRound(winner);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 0.22 * dt;
    particle.life -= dt;
    if (particle.life <= 0) particles.splice(i, 1);
  }
  shake = Math.max(0, shake - dt);
  flash = Math.max(0, flash - dt);
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, "#10172a");
  gradient.addColorStop(.68, "#090e1b");
  gradient.addColorStop(1, "#060811");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(53,230,255,.04)";
  for (let x = -H; x < W + H; x += 54) {
    ctx.beginPath();
    ctx.moveTo(x, 458);
    ctx.lineTo(x + 54, 458);
    ctx.lineTo(x - 120 + 54, 0);
    ctx.lineTo(x - 120, 0);
    ctx.fill();
  }

  ctx.fillStyle = "#151d31";
  ctx.fillRect(0, 458, W, 82);
  ctx.fillStyle = "#27344a";
  ctx.fillRect(0, 458, W, 5);

  ctx.globalAlpha = .15;
  ctx.strokeStyle = "#35e6ff";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 458); ctx.lineTo(x - 120, H); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const platform of platforms.slice(1)) {
    ctx.fillStyle = "#1b263a";
    ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
    ctx.fillStyle = "rgba(255,255,255,.09)";
    ctx.fillRect(platform.x, platform.y, platform.w, 3);
  }

  ctx.globalAlpha = .18;
  ctx.fillStyle = "#71819e";
  ctx.fillRect(70, 180, 90, 100);
  ctx.fillRect(800, 145, 110, 135);
  ctx.fillRect(255, 115, 60, 65);
  ctx.fillRect(645, 90, 75, 90);
  ctx.globalAlpha = 1;
}

function drawFighter(fighter) {
  ctx.save();
  ctx.translate(fighter.x + fighter.w / 2, fighter.y + fighter.h / 2);
  ctx.scale(fighter.facing, 1);

  if (fighter.hit > 0) ctx.filter = "brightness(2)";
  ctx.globalAlpha = fighter.invincible > 0 && Math.floor(fighter.invincible / 3) % 2 ? .42 : 1;

  ctx.fillStyle = "rgba(0,0,0,.28)";
  ctx.beginPath();
  ctx.ellipse(0, 38, 28, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = fighter.dark;
  ctx.fillRect(-16, 10, 32, 25);
  ctx.fillStyle = fighter.color;
  ctx.fillRect(-20, -22, 40, 36);

  ctx.fillStyle = "#d9e4ef";
  ctx.beginPath();
  ctx.moveTo(-12, -18); ctx.lineTo(12, -18); ctx.lineTo(16, -5); ctx.lineTo(9, 5);
  ctx.lineTo(-12, 5); ctx.lineTo(-18, -7); ctx.closePath(); ctx.fill();

  ctx.fillStyle = "#0a0e18";
  ctx.fillRect(-13, -10, 27, 8);
  ctx.fillStyle = fighter.color;
  ctx.fillRect(4, -8, 8, 3);

  ctx.fillStyle = fighter.dark;
  ctx.fillRect(-17, 31, 13, 25);
  ctx.fillRect(5, 31, 13, 25);

  ctx.fillStyle = fighter.color;
  ctx.fillRect(-20, -3, 8, 28);
  ctx.fillRect(12, -3, 8, 28);

  if (fighter.attacking > 0) {
    ctx.strokeStyle = fighter.color;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(18, 4, 42, -1.2, 1.1);
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(18, 4, 38, -1.1, 1);
    ctx.stroke();
  }

  ctx.restore();
  ctx.filter = "none";
  ctx.globalAlpha = 1;
}

function drawHUD() {
  ctx.save();
  ctx.textAlign = "center";
  for (let i = 0; i < 2; i++) {
    const left = i === 0;
    const x = left ? 30 : W - 330;
    ctx.fillStyle = "rgba(5,8,16,.82)";
    ctx.fillRect(x, 28, 300, 76);
    ctx.fillStyle = fighters[i].color;
    ctx.fillRect(x, 28, 8, 66);
    ctx.textAlign = left ? "left" : "right";
    ctx.font = "700 18px Rajdhani, sans-serif";
    ctx.fillText(`P${i + 1}`, left ? x + 24 : x + 276, 51);

    ctx.textAlign = "center";
    ctx.font = "700 12px Rajdhani, sans-serif";
    ctx.fillStyle = "#8d99aa";
    ctx.fillText(left ? "WINS " + scores[i] : scores[i] + " WINS", left ? x + 240 : x + 60, 51);

    ctx.fillStyle = "#242d40";
    ctx.fillRect(x + 24, 62, 252, 17);
    const hp = 252 * fighters[i].health / 100;
    const hpGradient = ctx.createLinearGradient(x + 24, 0, x + 276, 0);
    hpGradient.addColorStop(0, fighters[i].dark);
    hpGradient.addColorStop(1, fighters[i].color);
    ctx.fillStyle = hpGradient;
    ctx.fillRect(x + 24, 62, hp, 17);
    ctx.textAlign = left ? "left" : "right";
    ctx.font = "700 10px Rajdhani, sans-serif";
    ctx.fillStyle = weapons.find((weapon) => weapon.id === fighters[i].weaponId).color;
    ctx.fillText(weapons.find((weapon) => weapon.id === fighters[i].weaponId).name.toUpperCase(), left ? x + 24 : x + 276, 98);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(5,8,16,.9)";
  ctx.fillRect(W / 2 - 48, 24, 96, 74);
  ctx.fillStyle = "#dfefff";
  ctx.font = "700 12px Rajdhani, sans-serif";
  ctx.fillText("TIME", W / 2, 43);
  ctx.font = "800 38px Rajdhani, sans-serif";
  ctx.fillText(String(Math.max(0, timer)).padStart(2, "0"), W / 2, 82);
  ctx.restore();
}

function draw() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  drawBackground();

  for (const projectile of projectiles) {
    ctx.shadowBlur = 18;
    ctx.shadowColor = projectile.color;
    ctx.fillStyle = projectile.color;
    ctx.beginPath();
    ctx.ellipse(projectile.x, projectile.y, projectile.w, projectile.h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  drawFighter(fighters[0]);
  drawFighter(fighters[1]);

  for (const particle of particles) {
    ctx.globalAlpha = Math.min(1, particle.life / 12);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;

  if (state !== "menu") drawHUD();
  ctx.restore();

  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${flash / 20})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function loop(time) {
  const dt = Math.min(2, (time - lastTime) / (1000 / 60) || 1);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

draw();
requestAnimationFrame(loop);
