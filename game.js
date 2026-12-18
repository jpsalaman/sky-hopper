// Grab references to the HTML elements we created in index.html
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreDisplay = document.getElementById("scoreDisplay");
const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const finalScoreEl = document.getElementById("finalScore");
const highScoreEl = document.getElementById("highScore");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");

// Game states: "start" | "playing" | "gameover"
let gameState = "start";

// Logical portrait playfield size (scales smoothly to any phone screen)
const WORLD_WIDTH = 450;
const WORLD_HEIGHT = 800;
const GROUND_Y = 650;

// Player setup (simple colored square for V1 greybox)
const player = {
  x: 90,
  y: GROUND_Y - 50,
  width: 50,
  height: 50,
  vy: 0,
  gravity: 2200,
  jumpVelocity: -780,
  grounded: true
};

let obstacles = [];
let coins = [];
let clouds = [
  { x: 80, y: 150, w: 90, h: 32, speed: 35 },
  { x: 260, y: 230, w: 120, h: 38, speed: 25 },
  { x: 410, y: 110, w: 75, h: 28, speed: 45 }
];

let speed = 280;
let score = 0;
let highScore = Number(localStorage.getItem("skyHopperHighScore") || 0);
let spawnTimer = 0;
let coinTimer = 0;
let groundScroll = 0;
let lastTime = 0;

highScoreEl.textContent = highScore;

// Resize canvas cleanly for sharp Retina/mobile screens
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function resetGame() {
  player.y = GROUND_Y - player.height;
  player.vy = 0;
  player.grounded = true;
  obstacles = [];
  coins = [];
  speed = 280;
  score = 0;
  spawnTimer = 0.8;
  coinTimer = 1.1;
  scoreDisplay.textContent = "0";
}

function startGame() {
  resetGame();
  gameState = "playing";
  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  scoreDisplay.classList.remove("hidden");
  lastTime = performance.now();
}

function triggerGameOver() {
  gameState = "gameover";
  const finalInt = Math.floor(score);
  if (finalInt > highScore) {
    highScore = finalInt;
    localStorage.setItem("skyHopperHighScore", String(highScore));
  }
  finalScoreEl.textContent = finalInt;
  highScoreEl.textContent = highScore;
  scoreDisplay.classList.add("hidden");
  gameOverScreen.classList.remove("hidden");
}

function jump() {
  if (gameState === "playing" && player.grounded) {
    player.vy = player.jumpVelocity;
    player.grounded = false;
  }
}

// Instant tap/click jump (ignores taps on buttons)
window.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button")) return;
  if (gameState === "playing") {
    jump();
  }
});

// Optional keyboard support for quick desktop testing
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp") {
    e.preventDefault();
    if (gameState === "start") startGame();
    else if (gameState === "playing") jump();
    else if (gameState === "gameover") startGame();
  }
});

startBtn.addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  startGame();
});

restartBtn.addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  startGame();
});

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function update(dt) {
  // Clouds always drift for a living background
  for (const c of clouds) {
    c.x -= c.speed * dt;
    if (c.x + c.w < -40) {
      c.x = WORLD_WIDTH + 40;
      c.y = 90 + Math.random() * 190;
    }
  }

  if (gameState !== "playing") return;

  // Gradually ramp speed up for excitement
  speed = Math.min(620, speed + dt * 8);
  score += dt * 12;
  scoreDisplay.textContent = String(Math.floor(score));

  // Scroll ground stripes
  groundScroll = (groundScroll + speed * dt) % 48;

  // Player physics
  player.vy += player.gravity * dt;
  player.y += player.vy * dt;
  if (player.y >= GROUND_Y - player.height) {
    player.y = GROUND_Y - player.height;
    player.vy = 0;
    player.grounded = true;
  }

  // Spawn obstacles
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    const tall = Math.random() < 0.35;
    obstacles.push({
      x: WORLD_WIDTH + 20,
      y: GROUND_Y - (tall ? 72 : 46),
      w: tall ? 38 : 44,
      h: tall ? 72 : 46
    });
    const minGap = Math.max(0.75, 1.45 - (speed - 280) / 700);
    spawnTimer = minGap + Math.random() * 0.7;
  }

  // Spawn floating coins
  coinTimer -= dt;
  if (coinTimer <= 0) {
    coins.push({
      x: WORLD_WIDTH + 20,
      y: GROUND_Y - (110 + Math.random() * 110),
      r: 16,
      collected: false
    });
    coinTimer = 1.2 + Math.random() * 1.1;
  }

  // Forgiving hitbox (slightly smaller than the drawn character)
  const playerBox = {
    x: player.x + 8,
    y: player.y + 6,
    w: player.width - 16,
    h: player.height - 10
  };

  // Move obstacles & check collisions
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    obs.x -= speed * dt;

    if (rectsOverlap(playerBox, obs)) {
      triggerGameOver();
      return;
    }
    if (obs.x + obs.w < -40) {
      obstacles.splice(i, 1);
    }
  }

  // Move coins & collect
  for (let i = coins.length - 1; i >= 0; i--) {
    const coin = coins[i];
    coin.x -= speed * dt;

    const coinBox = {
      x: coin.x - coin.r,
      y: coin.y - coin.r,
      w: coin.r * 2,
      h: coin.r * 2
    };

    if (!coin.collected && rectsOverlap(playerBox, coinBox)) {
      coin.collected = true;
      score += 25;
    }
    if (coin.collected || coin.x + coin.r < -40) {
      coins.splice(i, 1);
    }
  }
}

function draw() {
  const viewW = window.innerWidth;
  const viewH = window.innerHeight;

  // Fill entire screen edge-to-edge with sky color
  ctx.fillStyle = "#87ceeb";
  ctx.fillRect(0, 0, viewW, viewH);

  // Fit the portrait world cleanly inside the phone screen
  const scale = Math.min(viewW / WORLD_WIDTH, viewH / WORLD_HEIGHT);
  const offsetX = (viewW - WORLD_WIDTH * scale) / 2;
  const offsetY = (viewH - WORLD_HEIGHT * scale) / 2;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Clouds
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  for (const c of clouds) {
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, 16);
    ctx.fill();
  }

  // Ground
  ctx.fillStyle = "#4ade80";
  ctx.fillRect(-200, GROUND_Y, WORLD_WIDTH + 400, 26);
  ctx.fillStyle = "#78350f";
  ctx.fillRect(-200, GROUND_Y + 26, WORLD_WIDTH + 400, 400);

  // Scrolling grass ticks for speed feedback
  ctx.fillStyle = "#16a34a";
  for (let x = -groundScroll; x < WORLD_WIDTH + 48; x += 48) {
    ctx.fillRect(x, GROUND_Y, 24, 10);
  }

  // Obstacles (crates)
  for (const obs of obstacles) {
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 3;
    ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
  }

  // Coins
  for (const coin of coins) {
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(coin.x, coin.y, coin.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ca8a04";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Player (hero block)
  ctx.fillStyle = "#2563eb";
  ctx.fillRect(player.x, player.y, player.width, player.height);
  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 3;
  ctx.strokeRect(player.x, player.y, player.width, player.height);

  ctx.restore();
}

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000 || 0, 0.05);
  lastTime = now;

  update(dt);
  draw();

  requestAnimationFrame(loop);
}

lastTime = performance.now();
requestAnimationFrame(loop);
