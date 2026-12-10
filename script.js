
const API_URL = "https://sujid24084-pixelgithubio.vercel.app/api/chat";

let history = [];
let historyLoadedFor = null;
let isAsking = false;

// ==============================
// 로그인 및 VIP
// ==============================

async function getCurrentUser() {
  if (!window.omeDB) return null;

  const { data, error } = await window.omeDB.auth.getUser();

  if (error || !data.user) return null;
  return data.user;
}

async function isVIPUser() {
  const user = await getCurrentUser();

  if (!user || typeof usernameToEmail !== "function") {
    return false;
  }

  const vipEmail = await usernameToEmail("ome083");
  return user.email === vipEmail;
}

async function updateVIPStyle() {
  const answer = document.getElementById("answer");
  if (!answer) return;

  const vip = await isVIPUser();

  if (vip) {
    answer.style.background = "linear-gradient(135deg, #352052, #63418c)";
    answer.style.color = "#fff2b0";
    answer.style.border = "2px solid #e6c56d";
    answer.style.borderRadius = "15px";
    answer.style.boxShadow = "0 0 15px rgba(230,197,109,0.5)";
    answer.style.padding = "15px";
  } else {
    answer.style.background = "";
    answer.style.color = "";
    answer.style.border = "";
    answer.style.borderRadius = "";
    answer.style.boxShadow = "";
    answer.style.padding = "";
  }
}

// ==============================
// 채팅 기록
// ==============================

async function loadHistory() {
  const user = await getCurrentUser();

  if (!user) {
    history = [];
    historyLoadedFor = null;
    showHistory();
    return;
  }

  if (historyLoadedFor === user.id) return;

  const { data, error } = await window.omeDB
    .from("chat_history")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("기록 불러오기 오류:", error.message);
    return;
  }

  history = (data || []).map(item => ({
    question: item.question,
    reply: item.reply,
    date: new Date(item.created_at).toLocaleString("ko-KR")
  }));

  historyLoadedFor = user.id;
  showHistory();
}

function showHistory() {
  const box = document.getElementById("history");
  if (!box) return;

  box.innerHTML = "";

  if (history.length === 0) {
    box.textContent = "아직 기록이 없습니다.";
    return;
  }

  history.forEach(item => {
    const div = document.createElement("div");
    div.className = "history-item";

    const date = document.createElement("b");
    date.textContent = "📅 " + item.date;

    const question = document.createElement("p");
    question.textContent = "나: " + item.question;

    const reply = document.createElement("p");
    reply.textContent = "오메: " + item.reply;

    const button = document.createElement("button");
    button.textContent = "💬 다시 보기";

    button.onclick = async () => {
      document.getElementById("question").value = item.question;
      document.getElementById("answer").textContent = item.reply;
      await updateVIPStyle();
    };

    div.append(date, question, reply, button);
    box.appendChild(div);
  });
}

async function clearHistory() {
  if (!confirm("내 대화 기록을 모두 삭제할까요?")) return;

  const user = await getCurrentUser();

  if (!user) {
    alert("먼저 로그인해 줘!");
    return;
  }

  const { error } = await window.omeDB
    .from("chat_history")
    .delete()
    .eq("user_id", user.id);

  if (error) {
    alert("삭제 오류: " + error.message);
    return;
  }

  history = [];
  showHistory();
}

async function saveHistory(question, reply) {
  const user = await getCurrentUser();
  if (!user) return;

  const { error } = await window.omeDB
    .from("chat_history")
    .insert({
      user_id: user.id,
      question,
      reply
    });

  if (error) {
    console.error("기록 저장 오류:", error.message);
    alert("기록 저장 오류: " + error.message);
    return;
  }

  historyLoadedFor = null;
  await loadHistory();
}

// ==============================
// 사진 미리보기
// ==============================

function previewImage() {
  const file = document.getElementById("photo")?.files?.[0];
  const preview = document.getElementById("preview");

  if (!file || !preview) return;

  preview.src = URL.createObjectURL(file);
  preview.style.display = "block";
}

// ==============================
// 게임 공통 화면
// ==============================

function createGameScreen(title) {
  document.getElementById("omeGameScreen")?.remove();

  const screen = document.createElement("div");
  screen.id = "omeGameScreen";

  screen.style.cssText = `
    position:fixed;
    inset:0;
    z-index:99999;
    background:#090d20;
    color:white;
    display:flex;
    flex-direction:column;
    align-items:center;
    justify-content:center;
    padding:12px;
    font-family:Arial,sans-serif;
    overflow:auto;
    box-sizing:border-box;
  `;

  screen.innerHTML = `
    <h2 style="color:#ff6464;margin:5px">${title}</h2>
    <div id="omeGameInfo"
      style="text-align:center;margin:8px;font-size:16px"></div>
    <div id="omeGameBoard" style="margin:8px auto"></div>
    <div id="omeGameControls"
      style="display:flex;flex-direction:column;align-items:center;gap:7px"></div>
    <button id="omeGameClose"
      style="margin-top:14px;padding:12px 25px;border:0;border-radius:12px;background:#555;color:white;font-size:16px">
      게임 나가기
    </button>
  `;

  document.body.appendChild(screen);
  screen._cleanup = null;

  screen.querySelector("#omeGameClose").onclick = () => {
    if (screen._cleanup) screen._cleanup();
    screen.remove();
  };

  return screen;
}

function addGameButton(container, label, action) {
  const button = document.createElement("button");
  button.textContent = label;

  button.style.cssText = `
    min-width:58px;
    min-height:45px;
    padding:8px;
    border:0;
    border-radius:10px;
    background:#5948b8;
    color:white;
    font-size:21px;
    font-weight:bold;
    touch-action:manipulation;
  `;

  button.onclick = action;
  container.appendChild(button);
  return button;
}

// ==============================
// 랜덤 미니게임
// ==============================

function playVIPGame(includeVIPGames = false) {
  const games = [
    "숫자 맞히기",
    "가위바위보",
    "수학 퀴즈"
  ];

  if (includeVIPGames) {
    games.push("미로 탈출", "우주 생존");
  }

  const previous = sessionStorage.getItem("omeLastGame");
  const choices = games.filter(game => game !== previous);
  const game = choices[Math.floor(Math.random() * choices.length)];

  sessionStorage.setItem("omeLastGame", game);

  if (game === "미로 탈출") {
    startMazeGame();
    return "👹 지옥 난이도 미로 탈출 시작!";
  }

  if (game === "우주 생존") {
    startSpaceGame();
    return "🚀 우주 생존 시작!";
  }

  let result = "";

  if (game === "숫자 맞히기") {
    const number = Math.floor(Math.random() * 10) + 1;
    const guess = prompt("🎮 1~10 중 숫자를 맞혀 봐!");

    result = guess === null ? "게임 취소!" :
      Number(guess) === number ? "정답!! 🎉" :
      "아쉽다! 정답은 " + number + "이야!";
  }

  if (game === "가위바위보") {
    const list = ["가위", "바위", "보"];
    const computer = list[Math.floor(Math.random() * 3)];
    const player = prompt("가위, 바위, 보 중 하나를 입력해!");

    if (player === null) {
      result = "게임 취소!";
    } else if (player === computer) {
      result = "오메는 " + computer + "! 비겼어!";
    } else if (
      (player === "가위" && computer === "보") ||
      (player === "바위" && computer === "가위") ||
      (player === "보" && computer === "바위")
    ) {
      result = "오메는 " + computer + "! 네가 이겼어! 🎉";
    } else {
      result = "오메는 " + computer + "! 오메가 이겼어!";
    }
  }

  if (game === "수학 퀴즈") {
    const a = Math.floor(Math.random() * 10) + 1;
    const b = Math.floor(Math.random() * 10) + 1;
    const answer = prompt(a + " + " + b + " = ?");

    result = answer === null ? "게임 취소!" :
      Number(answer) === a + b ? "정답!! 천재인데?! 🎉" :
      "아쉽다! 정답은 " + (a + b) + "이야!";
  }

  return "🎮 " + game + "\n\n" + result;
}

// ==============================
// 지옥 미로 탈출
// ==============================

function startMazeGame() {
  const screen = createGameScreen("🧩 지옥 미로 탈출");

  const SIZE = 13;
  const board = screen.querySelector("#omeGameBoard");
  const info = screen.querySelector("#omeGameInfo");
  const controls = screen.querySelector("#omeGameControls");

  const maze = Array.from(
    { length: SIZE },
    () => Array(SIZE).fill(1)
  );

  function generateMaze() {
    const stack = [{ x: 1, y: 1 }];
    maze[1][1] = 0;

    const directions = [
      [0, -2],
      [0, 2],
      [-2, 0],
      [2, 0]
    ];

    while (stack.length) {
      const current = stack[stack.length - 1];

      const possible = directions
        .map(([dx, dy]) => ({
          x: current.x + dx,
          y: current.y + dy,
          dx,
          dy
        }))
        .filter(p =>
          p.x > 0 &&
          p.y > 0 &&
          p.x < SIZE - 1 &&
          p.y < SIZE - 1 &&
          maze[p.y][p.x] === 1
        );

      if (!possible.length) {
        stack.pop();
        continue;
      }

      const next = possible[
        Math.floor(Math.random() * possible.length)
      ];

      maze[current.y + next.dy / 2][current.x + next.dx / 2] = 0;
      maze[next.y][next.x] = 0;

      stack.push({ x: next.x, y: next.y });
    }
  }

  generateMaze();

  let player = { x: 1, y: 1 };
  const exit = { x: 11, y: 11 };

  maze[11][11] = 0;
  maze[10][11] = 0;
  maze[11][10] = 0;
  maze[9][11] = 0;
  maze[9][10] = 0;
  maze[9][9] = 0;

  // 추가 통로 2개
  let opened = 0;

  while (opened < 2) {
    const x = 1 + Math.floor(Math.random() * 11);
    const y = 1 + Math.floor(Math.random() * 11);

    if (maze[y][x] !== 1) continue;

    const wallsAround = [
      maze[y - 1]?.[x],
      maze[y + 1]?.[x],
      maze[y]?.[x - 1],
      maze[y]?.[x + 1]
    ].filter(value => value === 0).length;

    if (wallsAround >= 2) {
      maze[y][x] = 0;
      opened++;
    }
  }

  const keys = [];
  const traps = [];
  const fakeExit = { x: 1, y: 11 };

  function randomFloor(excluded = []) {
    let point;
    let attempts = 0;

    do {
      point = {
        x: 1 + Math.floor(Math.random() * 11),
        y: 1 + Math.floor(Math.random() * 11)
      };
      attempts++;
    } while (
      attempts < 500 &&
      (
        maze[point.y][point.x] !== 0 ||
        excluded.some(p => p.x === point.x && p.y === point.y)
      )
    );

    return point;
  }

  for (let i = 0; i < 3; i++) {
    keys.push(randomFloor([
      player, exit, fakeExit, ...keys
    ]));
  }

  for (let i = 0; i < 10; i++) {
    traps.push(randomFloor([
      player, exit, fakeExit, ...keys, ...traps
    ]));
  }

  let collected = 0;
  let health = 3;
  let time = 90;
  let bossHealth = 3;
  let bossActive = false;
  let finished = false;
  let invincible = false;

  // 함정은 희미한 흔적만 남기고 움직임
  function moveTraps() {
    traps.forEach(trap => {
      const options = [
        { x: trap.x + 1, y: trap.y },
        { x: trap.x - 1, y: trap.y },
        { x: trap.x, y: trap.y + 1 },
        { x: trap.x, y: trap.y - 1 }
      ].filter(p =>
        p.x > 0 && p.y > 0 &&
        p.x < SIZE - 1 && p.y < SIZE - 1 &&
        maze[p.y][p.x] === 0
      );

      if (options.length && Math.random() < 0.4) {
        const next = options[Math.floor(Math.random() * options.length)];
        trap.x = next.x;
        trap.y = next.y;
      }
    });
  }

  function damage() {
    if (invincible || finished) return;

    health--;
    invincible = true;

    info.textContent = "💥 함정에 걸렸어! 체력 " + health;

    setTimeout(() => {
      invincible = false;
    }, 900);

    if (health <= 0) {
      endGame(false, "함정에 쓰러졌어!");
    }
  }

  function draw() {
    board.innerHTML = "";

    const grid = document.createElement("div");

    grid.style.cssText = `
      display:grid;
      grid-template-columns:repeat(13,min(6.5vw,29px));
      gap:2px;
    `;

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const cell = document.createElement("div");

        cell.style.cssText = `
          width:min(6.5vw,29px);
          height:min(6.5vw,29px);
          display:flex;
          align-items:center;
          justify-content:center;
          background:${maze[y][x] ? "#414a63" : "#d9e4f7"};
          border-radius:3px;
          font-size:min(5vw,20px);
          box-sizing:border-box;
        `;

        if (player.x === x && player.y === y) {
          cell.textContent = "🧑";
        } else if (keys.some(k => k.x === x && k.y === y && !k.used)) {
          cell.textContent = "🔑";
        } else if (traps.some(t => t.x === x && t.y === y)) {
          cell.textContent = "·";
          cell.style.background = "#cbd8eb";
          cell.style.color = "#aab8ce";
        } else if (fakeExit.x === x && fakeExit.y === y) {
          cell.textContent = "❌";
        } else if (exit.x === x && exit.y === y) {
          cell.textContent = "🚪";
        } else if (bossActive && x === 9 && y === 9) {
          cell.textContent = "👹";
        }

        grid.appendChild(cell);
      }
    }

    board.appendChild(grid);

    info.textContent =
      "❤️ " + health +
      " | 🔑 " + collected + "/3" +
      " | ⏱️ " + time + "초" +
      (bossActive ? " | 👹 보스 HP " + bossHealth : "");
  }

  function endGame(won, message) {
    if (finished) return;
    finished = true;
    clearInterval(timer);

    info.textContent = won
      ? "🏆 " + message
      : "💀 " + message;

    alert(
      (won ? "🏆 미로 클리어!" : "💀 게임 오버!") +
      "\n" + message
    );
  }

  function move(dx, dy) {
    if (finished) return;

    const nx = player.x + dx;
    const ny = player.y + dy;

    if (
      nx < 0 || ny < 0 ||
      nx >= SIZE || ny >= SIZE ||
      maze[ny][nx] === 1
    ) return;

    player = { x: nx, y: ny };

    const key = keys.find(k =>
      k.x === nx && k.y === ny && !k.used
    );

    if (key) {
      key.used = true;
      collected++;
    }

    if (traps.some(t => t.x === nx && t.y === ny)) {
      damage();
    }

    if (nx === fakeExit.x && ny === fakeExit.y) {
      damage();
      info.textContent = "❌ 가짜 출구였어!";
    }

    if (nx === 9 && ny === 9 && collected === 3) {
      bossActive = true;
    }

    if (bossActive && nx === 9 && ny === 9) {
      bossHealth--;

      if (bossHealth <= 0) {
        bossActive = false;
        info.textContent = "👹 보스 처치!";
      } else {
        info.textContent = "⚔️ 보스 공격 성공! 남은 체력 " + bossHealth;
      }
    }

    if (nx === exit.x && ny === exit.y) {
      if (collected < 3) {
        info.textContent = "🔒 열쇠 3개가 필요해!";
      } else if (bossActive) {
        info.textContent = "👹 보스를 먼저 물리쳐!";
      } else {
        endGame(true, "지옥 미로를 탈출했어!");
      }
    }

    // 막다른 길에 들어가면 체력 1 감소
    const nearby = [
      { x: nx + 1, y: ny },
      { x: nx - 1, y: ny },
      { x: nx, y: ny + 1 },
      { x: nx, y: ny - 1 }
    ].filter(p =>
      p.x >= 0 && p.y >= 0 &&
      p.x < SIZE && p.y < SIZE &&
      maze[p.y][p.x] === 0
    );

    if (nearby.length <= 1) {
      damage();
      info.textContent = "⚠️ 막다른 길! 체력 " + health;
    }

    moveTraps();
    draw();
  }

  addGameButton(controls, "⬆️", () => move(0, -1));

  const middle = document.createElement("div");
  middle.style.display = "flex";
  middle.style.gap = "7px";
  controls.appendChild(middle);

  addGameButton(middle, "⬅️", () => move(-1, 0));
  addGameButton(middle, "⬇️", () => move(0, 1));
  addGameButton(middle, "➡️", () => move(1, 0));

  function keyHandler(event) {
    const dirs = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0]
    };

    if (dirs[event.key]) {
      event.preventDefault();
      move(...dirs[event.key]);
    }
  }

  window.addEventListener("keydown", keyHandler);

  const timer = setInterval(() => {
    if (!screen.isConnected || finished) {
      clearInterval(timer);
      return;
    }

    time--;

    if (time <= 0) {
      endGame(false, "시간 초과!");
      return;
    }

    moveTraps();
    draw();
  }, 1000);

  screen._cleanup = () => {
    clearInterval(timer);
    window.removeEventListener("keydown", keyHandler);
  };

  draw();
}

// ==============================
// 우주 생존: 과녁 수집 + 보스 전투
// ==============================

function startSpaceGame() {
  const screen = createGameScreen("🚀 우주 생존");

  const board = screen.querySelector("#omeGameBoard");
  const info = screen.querySelector("#omeGameInfo");
  const controls = screen.querySelector("#omeGameControls");

  const lanes = 7;
  const rows = 9;

  let ship = 3;
  let rocks = [];
  let targets = [];
  let shots = [];

  let score = 0;
  let health = 3;
  let shield = 1;
  let missileCount = 0;
  let time = 0;

  let bossHealth = 0;
  let bossActive = false;
  let bossDefeated = false;
  let nextBossAt = 45;
  let bossAttackCount = 0;

  let finished = false;

  function draw() {
    board.innerHTML = "";

    const grid = document.createElement("div");

    grid.style.cssText = `
      display:grid;
      grid-template-columns:repeat(7,min(12vw,48px));
      gap:3px;
      background:#202b4b;
      padding:5px;
      border-radius:10px;
    `;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < lanes; x++) {
        const cell = document.createElement("div");

        cell.style.cssText = `
          width:min(12vw,48px);
          height:min(9vw,36px);
          display:flex;
          align-items:center;
          justify-content:center;
          background:#111a35;
          border-radius:4px;
          font-size:20px;
        `;

        const isShip = y === rows - 1 && x === ship;
        const isBoss = bossActive && y === 0 && x === 3;
        const isShot = shots.some(s => s.x === x && s.y === y);
        const isTarget = targets.some(t => t.x === x && t.y === y);
        const isRock = rocks.some(r => r.x === x && r.y === y);

        if (isShip) {
          cell.textContent = "🚀";
        } else if (isBoss) {
          cell.textContent = "👾";
        } else if (isShot) {
          cell.textContent = "⬆️";
        } else if (isTarget) {
          cell.textContent = "🎯";
        } else if (isRock) {
          cell.textContent = "☄️";
        } else {
          cell.textContent = "·";
          cell.style.color = "#52658d";
        }

        grid.appendChild(cell);
      }
    }

    board.appendChild(grid);

    info.textContent =
      "⭐ " + score +
      " | ❤️ " + health +
      " | 🛡️ " + shield +
      " | 🎯 미사일 " + missileCount +
      " | ⏱️ " + time + "초" +
      (bossActive ? " | 👾 보스 HP " + bossHealth : "");
  }

  function endGame(won) {
    if (finished) return;
    finished = true;
    clearInterval(timer);

    info.textContent = won
      ? "🏆 우주 생존 성공! 점수 " + score
      : "💥 우주선 파괴! 점수 " + score;

    alert(
      (won ? "🏆 우주 생존 성공!" : "💥 게임 오버!") +
      "\n최종 점수: " + score
    );
  }

  function moveShip(direction) {
    if (finished) return;

    ship = Math.max(0, Math.min(lanes - 1, ship + direction));
    draw();
  }

  function useShield() {
    if (finished || shield <= 0) return;

    shield--;
    rocks = [];
    info.textContent = "🛡️ 보호막 발동!";
    draw();
  }

  // 과녁을 소모해 미사일 발사
  function fireMissile() {
    if (finished) return;

    if (missileCount <= 0) {
      info.textContent = "🎯 과녁을 먼저 모아 미사일을 얻어!";
      return;
    }

    missileCount--;

    shots.push({
      x: ship,
      y: rows - 2
    });

    info.textContent = "🚀 미사일 발사!";
    draw();
  }

  addGameButton(controls, "⬅️", () => moveShip(-1));
  addGameButton(controls, "➡️", () => moveShip(1));

  const actionRow = document.createElement("div");
  actionRow.style.display = "flex";
  actionRow.style.flexWrap = "wrap";
  actionRow.style.justifyContent = "center";
  actionRow.style.gap = "7px";
  controls.appendChild(actionRow);

  const fireButton = addGameButton(
    actionRow,
    "🚀 발사",
    fireMissile
  );

  fireButton.style.background = "#c54b36";

  addGameButton(actionRow, "🛡️ 보호막", useShield);

  function keyHandler(event) {
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
      event.preventDefault();
      moveShip(-1);
    }

    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") {
      event.preventDefault();
      moveShip(1);
    }

    if (event.key === " " || event.key.toLowerCase() === "f") {
      event.preventDefault();
      fireMissile();
    }

    if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      useShield();
    }
  }

  window.addEventListener("keydown", keyHandler);

  function spawnBoss() {
    bossActive = true;
    bossHealth = 5;
    bossAttackCount = 0;
    rocks = [];

    info.textContent =
      "👾 보스 등장! 과녁을 모아서 미사일로 공격해!";
  }

  function hitPlayer() {
    if (shield > 0) {
      shield--;
      info.textContent = "🛡️ 보호막이 운석을 막았어!";
    } else {
      health--;
      info.textContent = "💥 우주선 피격! 체력 " + health;
    }

    if (health <= 0) {
      endGame(false);
      return true;
    }

    return false;
  }

  const timer = setInterval(() => {
    if (!screen.isConnected || finished) {
      clearInterval(timer);
      return;
    }

    time++;
    score++;

    const difficulty = 1 + Math.floor(time / 60);

    // 보스는 45초부터 등장
    if (time >= nextBossAt && !bossActive && !bossDefeated) {
      spawnBoss();
      nextBossAt += 60;
    }

    // 일반 운석 생성
    if (Math.random() < Math.min(0.55, 0.22 + difficulty * 0.035)) {
      rocks.push({
        x: Math.floor(Math.random() * lanes),
        y: 0
      });
    }

    // 과녁 아이템 생성
    if (Math.random() < 0.24) {
      targets.push({
        x: Math.floor(Math.random() * lanes),
        y: 0
      });
    }

    // 운석 이동
    rocks.forEach(rock => {
      rock.y++;
    });

    // 과녁 이동
    targets.forEach(target => {
      target.y++;
    });

    // 플레이어 미사일 이동
    shots.forEach(shot => {
      shot.y--;
    });

    // 보스 공격: 이전보다 느리게 공격
    if (bossActive) {
      bossAttackCount++;

      if (bossAttackCount % 4 === 0) {
        rocks.push({
          x: Math.floor(Math.random() * lanes),
          y: 0
        });
      }
    }

    // 미사일과 보스 충돌
    if (bossActive) {
      const bossShots = shots.filter(shot =>
        shot.x === 3 && shot.y <= 0
      );

      if (bossShots.length > 0) {
        bossHealth -= bossShots.length;
        shots = shots.filter(shot =>
          !(shot.x === 3 && shot.y <= 0)
        );

        info.textContent = "💥 보스 명중! 남은 체력 " + Math.max(0, bossHealth);

        if (bossHealth <= 0) {
          bossHealth = 0;
          bossActive = false;
          bossDefeated = true;
          score += 100;

          info.textContent = "🎉 보스 격파! 보너스 100점!";
        }
      }
    }

    // 과녁 획득
    const collectedTargets = targets.filter(target =>
      target.y >= rows - 1 && target.x === ship
    );

    if (collectedTargets.length > 0) {
      missileCount += collectedTargets.length;
      score += collectedTargets.length * 5;

      info.textContent =
        "🎯 과녁 획득! 미사일 +" + collectedTargets.length;
    }

    // 우주선과 운석 충돌
    const hitRocks = rocks.filter(rock =>
      rock.y >= rows - 1 && rock.x === ship
    );

    if (hitRocks.length > 0) {
      rocks = rocks.filter(rock =>
        !(rock.y >= rows - 1 && rock.x === ship)
      );

      if (hitPlayer()) return;
    }

    // 화면 밖 물체 제거
    rocks = rocks.filter(rock => rock.y < rows);
    targets = targets.filter(target => target.y < rows);
    shots = shots.filter(shot => shot.y >= 0);

    // 180초 생존하고 보스까지 격파하면 승리
    if (time >= 180 && bossDefeated && !bossActive) {
      endGame(true);
      return;
    }

    draw();
  }, 650);

  screen._cleanup = () => {
    clearInterval(timer);
    window.removeEventListener("keydown", keyHandler);
  };

  draw();
}

// ==============================
// VIP 효과 및 명령어
// ==============================

function playVIPEffect() {
  document.body.style.transition = "filter 1s";
  document.body.style.filter = "brightness(1.4) hue-rotate(80deg)";

  setTimeout(() => {
    document.body.style.filter = "";
  }, 1800);
}

async function runVIPCommand(question, answer) {
  const commands = ["503", "오메란다,얘야", "오징징"];

  if (!commands.includes(question)) return false;

  const vip = await isVIPUser();

  if (!vip) {
    answer.textContent = "👑 이 기능은 VIP 전용이야!";
    return true;
  }

  if (question === "503") {
    answer.textContent = playVIPGame(true);
  }

  if (question === "오메란다,얘야") {
    answer.textContent = "✨ 오메의 특별한 효과 발동!";
    playVIPEffect();
  }

  if (question === "오징징") {
    answer.textContent = "오징징징~ 🦑\n오메가 나타났다!! 도망쳐!!";
  }

  await updateVIPStyle();
  return true;
}

// ==============================
// 비밀 암호 미니게임
// ==============================

function runSecretGame(question, answer) {
  if (
    typeof window.OME_SECRET_PASSWORD !== "string" ||
    !window.OME_SECRET_PASSWORD ||
    question !== window.OME_SECRET_PASSWORD
  ) {
    return false;
  }

  answer.textContent = "🔐 비밀 암호 확인!\n" + playVIPGame(false);
  return true;
}

// ==============================
// AI 질문 보내기
// ==============================

async function askAI() {
  if (isAsking) return;

  const questionInput = document.getElementById("question");
  const answer = document.getElementById("answer");
  const photoInput = document.getElementById("photo");

  if (!questionInput || !answer) {
    alert("질문 입력창 또는 답변창을 찾을 수 없어!");
    return;
  }

  const question = questionInput.value.trim();
  const photo = photoInput?.files?.[0];

  if (!question && !photo) {
    answer.textContent = "질문이나 사진을 올려 주세요! 제발.....";
    return;
  }

  if (await runVIPCommand(question, answer)) return;
  if (runSecretGame(question, answer)) return;

  let image = null;

  if (photo) {
    if (photo.size > 4 * 1024 * 1024) {
      answer.textContent = "사진은 4MB 이하로 올려 줘!";
      return;
    }

    if (!photo.type.startsWith("image/")) {
      answer.textContent = "이미지 파일만 올릴 수 있어!";
      return;
    }

    try {
      image = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          resolve({
            mimeType: photo.type,
            data: reader.result.split(",")[1]
          });
        };

        reader.onerror = () => reject(new Error("사진을 읽지 못했어."));
        reader.readAsDataURL(photo);
      });
    } catch (error) {
      answer.textContent = "사진 오류: " + error.message;
      return;
    }
  }

  isAsking = true;
  answer.textContent = "흠....... 🤔";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);

    let response;

    try {
      response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: question,
          image,
          history: history.slice(-100).map(item => ({
            question: item.question,
            reply: item.reply
          }))
        }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error("서버가 올바른 JSON 답변을 보내지 않았어.");
    }

    if (!response.ok) {
      answer.textContent = "오류: " + (data.error || response.status);
      return;
    }

    const reply = data.reply;

    if (!reply) {
      answer.textContent = "오류: 서버에서 답변을 받지 못했어.";
      return;
    }

    answer.textContent = reply;

    questionInput.value = "";
    if (photoInput) photoInput.value = "";

    const preview = document.getElementById("preview");

    if (preview) {
      preview.style.display = "none";
      preview.removeAttribute("src");
    }

    await updateVIPStyle();

    try {
      await saveHistory(question || "사진에 대한 질문", reply);
    } catch (error) {
      console.error("기록 저장 실패:", error);
    }

  } catch (error) {
    if (error.name === "AbortError") {
      answer.textContent = "시간 초과: 서버 응답이 너무 늦어!";
    } else {
      answer.textContent = "연결 오류: " + error.message;
    }

    console.error("AI 요청 오류:", error);

  } finally {
    isAsking = false;
  }
}

// ==============================
// 화면 시작
// ==============================

document.addEventListener("DOMContentLoaded", async () => {
  await loadHistory();
  await updateVIPStyle();

  if (window.omeDB) {
    window.omeDB.auth.onAuthStateChange(async () => {
      historyLoadedFor = null;
      await loadHistory();
      await updateVIPStyle();
    });
  }
});
