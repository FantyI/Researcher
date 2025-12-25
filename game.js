const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const welcomeScreen = document.getElementById("welcome-screen");
const resultScreen = document.getElementById("result-screen");
const loseScreen = document.getElementById("lose-screen");
const playerNameInput = document.getElementById("player-name");
const startButton = document.getElementById("start-button");

let playerName = "";
let gameRunning = false;
let paused = false;
let elapsedSeconds = 0;
let power = 50;
let backgroundOffset = 0;
let gameTime = 0;
let startTime = 0;
let lastSecond = -1;

const player = {
  x: 100,
  y: HEIGHT / 2 - 15,
  size: 32,
  speed: 6,
};

let walls = [];
let batteries = [];
let nextWallX = WIDTH + 200;
let particles = [];

const WALL_WIDTH = 55;
const WALL_GAP_HORIZONTAL = 300;
const BATTERY_SIZE = 28;
const SPEED = 3.5;

let chargeAnim = 0;
let crashAnim = 0;

const keys = {};

function generateParticles() {
  for (let i = 0; i < 5; i++) {
    particles.push({
      x: WIDTH,
      y: Math.random() * HEIGHT,
      vx: -1 - Math.random() * 2,
      vy: (Math.random() - 0.5) * 0.5,
      life: 1.0,
      size: 1 + Math.random() * 3,
    });
  }
}

playerNameInput.addEventListener("input", () => {
  startButton.disabled = playerNameInput.value.trim() === "";
});

function startGame() {
  playerName = playerNameInput.value.trim() || "Игрок";
  welcomeScreen.classList.remove("visible");
  initGame();
  gameRunning = true;
  paused = false;
  startTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function initGame() {
  elapsedSeconds = 0;
  power = 50;
  player.y = HEIGHT / 2 - player.size / 2;
  walls = [];
  batteries = [];
  particles = [];
  nextWallX = WIDTH + 200;
  backgroundOffset = 0;
  chargeAnim = 0;
  crashAnim = 0;
  gameTime = 0;

  document.getElementById("name-display").textContent = `Имя: ${playerName}`;
  document.getElementById("hud").style.display = "block";
}

function restartGame() {
  resultScreen.classList.remove("visible");
  loseScreen.classList.remove("visible");
  initGame();
  gameRunning = true;
  startTime = performance.now();
  lastSecond = -1;
  requestAnimationFrame(gameLoop);
}

function endGame(type) {
  gameRunning = false;
  document.getElementById("hud").style.display = "none";

  if (type === "power") {
    document.getElementById("result-name").textContent = playerName;
    document.getElementById("result-time").textContent =
      formatTime(elapsedSeconds);
    resultScreen.classList.add("visible");
  } else {
    document.getElementById("end-time").textContent =
      formatTime(elapsedSeconds);
    crashAnim = 50;
    setTimeout(() => loseScreen.classList.add("visible"), 200);
  }
}

function formatTime(sec) {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, "0");
  const s = (sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function spawnWallAndBattery() {
  const height = 120 + Math.random() * 380;
  const fromTop = Math.random() < 0.5;
  const wall = {
    x: nextWallX,
    y: fromTop ? 0 : HEIGHT - height,
    width: WALL_WIDTH,
    height: height,
    fromTop: fromTop,
  };
  walls.push(wall);

  if (Math.random() < 0.75 && walls.length > 1) {
    const prevWall = walls[walls.length - 2];
    let safeYMin = prevWall.fromTop ? prevWall.height + 60 : 60;
    let safeYMax = prevWall.fromTop ? HEIGHT - 60 : prevWall.y - 60;
    if (safeYMax - safeYMin > BATTERY_SIZE * 2) {
      const safeY =
        safeYMin + Math.random() * (safeYMax - safeYMin - BATTERY_SIZE);
      const batteryX =
        wall.x - WALL_GAP_HORIZONTAL / 2 + Math.random() * 150 - 75;

      batteries.push({
        x: batteryX,
        y: safeY,
        collected: false,
      });
    }
  }
}

function update(deltaTime) {
  if (!gameRunning || paused) return;

  gameTime += deltaTime;
  backgroundOffset += SPEED;

  const now = performance.now();
  const currentSeconds = Math.floor((now - startTime) / 1000);
  if (currentSeconds > lastSecond) {
    power = Math.max(0, power - 1);
    lastSecond = currentSeconds;
    elapsedSeconds = currentSeconds;
  }

  document.getElementById("time-display").textContent = `Время: ${formatTime(
    elapsedSeconds
  )}`;
  document.getElementById("power-display").textContent = `Заряд: ${Math.floor(
    power
  )}%`;

  if (power <= 0) {
    endGame("power");
    return;
  }

  if ((keys["ц"] || keys["w"] || keys["arrowup"]) && player.y > 0)
    player.y -= player.speed;
  if (
    (keys["ы"] || keys["s"] || keys["arrowdown"]) &&
    player.y < HEIGHT - player.size
  )
    player.y += player.speed;

  walls.forEach((w) => (w.x -= SPEED));
  batteries.forEach((b) => (b.x -= SPEED));

  particles.forEach((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.01;
  });
  particles = particles.filter((p) => p.life > 0 && p.x > -10);
  generateParticles();

  walls = walls.filter((w) => w.x + WALL_WIDTH > -50);
  batteries = batteries.filter((b) => b.x + BATTERY_SIZE > -50);

  if (
    walls.length === 0 ||
    walls[walls.length - 1].x + WALL_WIDTH < WIDTH - 200
  ) {
    spawnWallAndBattery();
  }

  batteries.forEach((b) => {
    if (
      !b.collected &&
      player.x + player.size > b.x &&
      player.x < b.x + BATTERY_SIZE &&
      player.y + player.size > b.y &&
      player.y < b.y + BATTERY_SIZE
    ) {
      b.collected = true;
      power = Math.min(100, power + 5);
      chargeAnim = 50;
    }
  });

  for (let w of walls) {
    if (
      player.x + player.size > w.x &&
      player.x < w.x + WALL_WIDTH &&
      player.y + player.size > w.y &&
      player.y < w.y + w.height
    ) {
      endGame("crash");
      return;
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  const bgGradient = ctx.createRadialGradient(
    WIDTH / 2,
    HEIGHT / 2,
    0,
    WIDTH / 2,
    HEIGHT / 2,
    WIDTH
  );
  bgGradient.addColorStop(0, "rgba(50,50,70,0.8)");
  bgGradient.addColorStop(0.5, "rgba(20,20,40,1)");
  bgGradient.addColorStop(1, "rgba(0,0,20,1)");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(60,40,20,0.3)";
  for (let i = 0; i < 8; i++) {
    const x =
      ((backgroundOffset * 0.3 + i * 120) % (WIDTH * 1.5)) - WIDTH * 0.25;
    ctx.fillRect(x, 0, 25, HEIGHT);
  }

  particles.forEach((p) => {
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.fillStyle = `rgba(200,200,220,${p.life})`;
    ctx.fillRect(p.x, p.y, p.size, p.size);
    ctx.restore();
  });

  walls.forEach((w) => {
    const wallGradient = ctx.createLinearGradient(
      w.x,
      w.y,
      w.x + WALL_WIDTH,
      w.y + w.height
    );
    wallGradient.addColorStop(0, "#A0522D");
    wallGradient.addColorStop(0.5, "#8B4513");
    wallGradient.addColorStop(1, "#654321");
    ctx.fillStyle = wallGradient;
    ctx.fillRect(w.x + 2, w.y + 2, WALL_WIDTH - 4, w.height - 4);

    ctx.strokeStyle = "#5D3A1A";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let i = 20; i < w.height - 20; i += 35) {
      ctx.beginPath();
      ctx.moveTo(w.x + 5, w.y + i);
      ctx.lineTo(w.x + WALL_WIDTH - 5, w.y + i);
      ctx.stroke();
    }

    ctx.lineWidth = 2;
    for (let j = 15; j < WALL_WIDTH; j += 22) {
      ctx.beginPath();
      ctx.moveTo(w.x + j, w.y + 10);
      ctx.lineTo(w.x + j, w.y + w.height - 10);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(139,69,19,0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w.x + 10, w.y + 50);
    ctx.quadraticCurveTo(w.x + 25, w.y + 80, w.x + 40, w.y + 60);
    ctx.stroke();

    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(w.x + WALL_WIDTH - 8, w.y, 8, w.height);
  });

  batteries.forEach((b) => {
    if (!b.collected) {
      const batGradient = ctx.createRadialGradient(
        b.x + BATTERY_SIZE / 2,
        b.y + BATTERY_SIZE / 2,
        0,
        b.x + BATTERY_SIZE / 2,
        b.y + BATTERY_SIZE / 2,
        BATTERY_SIZE
      );
      batGradient.addColorStop(0, "#FFD700");
      batGradient.addColorStop(0.7, "#FFA500");
      batGradient.addColorStop(1, "#FF8C00");
      ctx.fillStyle = batGradient;
      ctx.fillRect(b.x, b.y, BATTERY_SIZE, BATTERY_SIZE);

      ctx.fillStyle = "#00FF00";
      for (let k = 0; k < 3; k++) {
        ctx.fillRect(b.x + 4, b.y + 6 + k * 7, 20, 4);
      }

      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fillRect(b.x + 5, b.y + 5, 8, 5);
    }
  });

  ctx.save();
  ctx.translate(player.x + player.size / 2, player.y + player.size / 2);

  if (chargeAnim > 0) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, player.size * 1.5);
    glow.addColorStop(0, "rgba(0,255,0,0.8)");
    glow.addColorStop(0.6, "rgba(0,255,0,0.3)");
    glow.addColorStop(1, "rgba(0,255,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(
      -player.size / 2 - 20,
      -player.size / 2 - 20,
      player.size + 40,
      player.size + 40
    );
    chargeAnim--;
  }

  if (crashAnim > 0) {
    const explosion = ctx.createRadialGradient(0, 0, 0, 0, 0, player.size * 2);
    explosion.addColorStop(0, "rgba(255,100,0,0.9)");
    explosion.addColorStop(0.4, "rgba(255,50,0,0.6)");
    explosion.addColorStop(1, "rgba(255,0,0,0)");
    ctx.fillStyle = explosion;
    ctx.fillRect(
      -player.size / 2 - 40,
      -player.size / 2 - 40,
      player.size + 80,
      player.size + 80
    );
    crashAnim--;
  }

  const bodyGradient = ctx.createLinearGradient(
    -player.size / 2,
    -player.size / 2,
    player.size / 2,
    player.size / 2
  );
  bodyGradient.addColorStop(0, "#4A90E2");
  bodyGradient.addColorStop(0.5, "#0066CC");
  bodyGradient.addColorStop(1, "#003366");
  ctx.fillStyle = bodyGradient;
  ctx.fillRect(
    -player.size / 2 + 2,
    -player.size / 2 + 2,
    player.size - 4,
    player.size - 4
  );

  ctx.fillStyle = "#00FFAA";
  ctx.beginPath();
  ctx.arc(0, -3, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#00AA77";
  ctx.beginPath();
  ctx.arc(0, -3, 3, 0, Math.PI * 2);
  ctx.fill();

  const propellerSpeed = gameTime * 30;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(
      (player.size / 2 - 8) * (i % 2 ? 1 : -1),
      (player.size / 2 - 8) * (i < 2 ? 1 : -1)
    );
    ctx.rotate(propellerSpeed + (i * Math.PI) / 2);

    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(15, -2);
    ctx.moveTo(0, 2);
    ctx.lineTo(15, 2);
    ctx.stroke();

    ctx.fillStyle = "#CCCCCC";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  ctx.fillStyle = `hsl(${(gameTime * 50) % 360}, 100%, 60%)`;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-8 + i * 8, player.size / 2 - 4, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

let lastTime = performance.now();

function gameLoop(currentTime) {
  const deltaTime = (currentTime - lastTime) / 1000;
  lastTime = currentTime;

  update(deltaTime);
  draw();

  if (gameRunning && !paused) {
    requestAnimationFrame(gameLoop);
  }
}

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
  }

  keys[e.key.toLowerCase()] = true;
  if (e.key === "Escape" && gameRunning) {
    paused = !paused;
    if (!paused) {
      lastTime = performance.now();
      requestAnimationFrame(gameLoop);
    }
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
});

spawnWallAndBattery();
