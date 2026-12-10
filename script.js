
const API_URL = "https://sujid24084-pixelgithubio.vercel.app/api/chat";

let history = [];
let historyLoadedFor = null;
let isAsking = false;

// 로그인 사용자 확인
async function getCurrentUser() {
  if (!window.omeDB) return null;

  const { data, error } = await window.omeDB.auth.getUser();

  if (error || !data.user) return null;
  return data.user;
}

// VIP 계정 확인
async function isVIPUser() {
  const user = await getCurrentUser();

  if (!user || typeof usernameToEmail !== "function") {
    return false;
  }

  const vipEmail = await usernameToEmail("ome083");
  return user.email === vipEmail;
}

// VIP 말풍선 효과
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

// 기록 불러오기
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
    .order("created_at", { ascending: false });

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

// 사진 미리보기
function previewImage() {
  const file = document.getElementById("photo")?.files?.[0];
  const preview = document.getElementById("preview");

  if (!file || !preview) return;

  preview.src = URL.createObjectURL(file);
  preview.style.display = "block";
}

// 기록 화면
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

// 기록 삭제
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

// 기록 저장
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

// 랜덤 미니게임
// VIP 게임은 includeVIPGames가 true일 때만 등장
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

  // 실제 조작형 VIP 게임
  if (game === "미로 탈출") {
    startMazeGame();
    return "🧩 VIP 미로 탈출 게임을 시작했어!";
  }

  if (game === "우주 생존") {
    startSpaceGame();
    return "🚀 VIP 우주 생존 게임을 시작했어!";
  }

  let result = "";

  // 숫자 맞히기
  if (game === "숫자 맞히기") {
    const number = Math.floor(Math.random() * 10) + 1;
    const guess = prompt("🎮 1~10 중 숫자를 맞혀 봐!");

    result = guess === null
      ? "게임 취소!"
      : Number(guess) === number
        ? "정답!! 🎉"
        : "아쉽다! 정답은 " + number + "이야!";
  }

  // 가위바위보
  if (game === "가위바위보") {
    const list = ["가위", "바위", "보"];
    const computer = list[Math.floor(Math.random() * 3)];
    const player = prompt("가위, 바위, 보 중 하나를 입력해!");

    if (player === null) {
      result = "게임 취소!";
    } else {
      result = "오메는 " + computer + "!";

      if (player === computer) {
        result += " 비겼어!";
      } else if (
        (player === "가위" && computer === "보") ||
        (player === "바위" && computer === "가위") ||
        (player === "보" && computer === "바위")
      ) {
        result += " 네가 이겼어! 🎉";
      } else {
        result += " 오메가 이겼어!";
      }
    }
  }

  // 수학 퀴즈
  if (game === "수학 퀴즈") {
    const a = Math.floor(Math.random() * 10) + 1;
    const b = Math.floor(Math.random() * 10) + 1;
    const answer = prompt(a + " + " + b + " = ?");

    result = answer === null
      ? "게임 취소!"
      : Number(answer) === a + b
        ? "정답!! 천재인데?! 🎉"
        : "아쉽다! 정답은 " + (a + b) + "이야!";
  }

  return "🎮 " + game + "\n\n" + result;
}

// 게임 화면 생성
function createGameScreen(title) {
  document.getElementById("omeGameScreen")?.remove();

  const screen = document.createElement("div");
  screen.id = "omeGameScreen";

  screen.style.cssText = `
    position:fixed;
    inset:0;
    z-index:99999;
    background:#10152b;
    color:white;
    display:flex;
    flex-direction:column;
    align-items:center;
    justify-content:center;
    padding:16px;
    font-family:Arial,sans-serif;
    overflow:auto;
    box-sizing:border-box;
  `;

  screen.innerHTML = `
    <h2 style="margin:8px">${title}</h2>
    <div id="omeGameInfo"
      style="margin:10px;text-align:center;font-size:17px">
      게임 시작!
    </div>
    <div id="omeGameBoard"
      style="margin:10px auto;max-width:95vw"></div>
    <div id="omeGameControls"
      style="display:flex;flex-direction:column;align-items:center;gap:8px">
    </div>
    <button id="omeGameClose"
      style="margin-top:18px;padding:12px 24px;border:0;border-radius:12px;background:#555;color:white;font-size:16px">
      게임 나가기
    </button>
  `;

  document.body.appendChild(screen);

  screen._cleanup = null;

  document.getElementById("omeGameClose").onclick = () => {
    if (typeof screen._cleanup === "function") {
      screen._cleanup();
    }
    screen.remove();
  };

  return screen;
}

// 게임 조작 버튼
function addGameButton(container, label, action) {
  const button = document.createElement("button");
  button.textContent = label;

  button.style.cssText = `
    min-width:65px;
    min-height:48px;
    border:0;
    border-radius:12px;
    background:#5948b8;
    color:white;
    font-size:22px;
    font-weight:bold;
    cursor:pointer;
    touch-action:manipulation;
  `;

  button.onclick = action;
  container.appendChild(button);

  return button;
}

// VIP 미로 탈출
function startMazeGame() {
  const screen = createGameScreen("🧩 VIP 미로 탈출");

  const map = [
    [1,1,1,1,1,1,1],
    [1,0,0,0,0,0,1],
    [1,0,1,1,1,0,1],
    [1,0,0,0,1,0,1],
    [1,1,1,0,1,0,1],
    [1,0,0,0,0,0,1],
    [1,1,1,1,1,1,1]
  ];

  let player = { x:1, y:1 };
  let hasKey = false;
  let finished = false;

  const key = { x:5, y:1 };
  const exit = { x:5, y:5 };

  const board = screen.querySelector("#omeGameBoard");
  const info = screen.querySelector("#omeGameInfo");
  const controls = screen.querySelector("#omeGameControls");

  function draw() {
    board.innerHTML = "";

    const grid = document.createElement("div");

    grid.style.cssText = `
      display:grid;
      grid-template-columns:repeat(7,min(10vw,42px));
      gap:3px;
    `;

    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const cell = document.createElement("div");

        cell.style.cssText = `
          width:min(10vw,42px);
          height:min(10vw,42px);
          display:flex;
          align-items:center;
          justify-content:center;
          border-radius:5px;
          background:${map[y][x] ? "#39415d" : "#dce7ff"};
          font-size:22px;
          box-sizing:border-box;
        `;

        if (player.x === x && player.y === y) {
          cell.textContent = "🧑";
        } else if (key.x === x && key.y === y && !hasKey) {
          cell.textContent = "🔑";
        } else if (exit.x === x && exit.y === y) {
          cell.textContent = "🚪";
        }

        grid.appendChild(cell);
      }
    }

    board.appendChild(grid);

    info.textContent = hasKey
      ? "🔑 열쇠 획득! 출구로 가자!"
      : "열쇠를 찾아 출구로 가자!";
  }

  function move(dx, dy) {
    if (finished) return;

    const nx = player.x + dx;
    const ny = player.y + dy;

    if (map[ny]?.[nx] !== 0) return;

    player.x = nx;
    player.y = ny;

    if (player.x === key.x && player.y === key.y) {
      hasKey = true;
    }

    if (player.x === exit.x && player.y === exit.y) {
      if (hasKey) {
        finished = true;
        info.textContent = "🏆 탈출 성공! VIP 보물을 찾았어!";
        alert("🎉 미로 탈출 성공!!");
      } else {
        info.textContent = "🔒 열쇠가 필요해!";
      }
    }

    draw();

    if (finished) {
      info.textContent = "🏆 탈출 성공! VIP 보물을 찾았어!";
    }
  }

  addGameButton(controls, "⬆️", () => move(0, -1));

  const middle = document.createElement("div");
  middle.style.cssText = "display:flex;gap:8px";
  controls.appendChild(middle);

  addGameButton(middle, "⬅️", () => move(-1, 0));
  addGameButton(middle, "⬇️", () => move(0, 1));
  addGameButton(middle, "➡️", () => move(1, 0));

  // 키보드 방향키도 지원
  function keyHandler(event) {
    const directions = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0]
    };

    if (directions[event.key]) {
      event.preventDefault();
      move(...directions[event.key]);
    }
  }

  window.addEventListener("keydown", keyHandler);

  screen._cleanup = () => {
    window.removeEventListener("keydown", keyHandler);
  };

  draw();
}

// VIP 우주 생존
function startSpaceGame() {
  const screen = createGameScreen("🚀 VIP 우주 생존");

  const lanes = 5;
  const rows = 7;

  let ship = 2;
  let rocks = [];
  let score = 0;
  let finished = false;

  const board = screen.querySelector("#omeGameBoard");
  const info = screen.querySelector("#omeGameInfo");
  const controls = screen.querySelector("#omeGameControls");

  function draw() {
    board.innerHTML = "";

    const grid = document.createElement("div");

    grid.style.cssText = `
      display:grid;
      grid-template-columns:repeat(5,min(16vw,58px));
      gap:4px;
      background:#202b4b;
      padding:6px;
      border-radius:10px;
    `;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < lanes; x++) {
        const cell = document.createElement("div");

        cell.style.cssText = `
          width:min(16vw,58px);
          height:min(11vw,42px);
          display:flex;
          align-items:center;
          justify-content:center;
          background:#111a35;
          border-radius:5px;
          font-size:23px;
        `;

        if (y === rows - 1 && x === ship) {
          cell.textContent = "🚀";
        } else if (rocks.some(rock => rock.x === x && rock.y === y)) {
          cell.textContent = "☄️";
        } else {
          cell.textContent = "·";
          cell.style.color = "#64749b";
        }

        grid.appendChild(cell);
      }
    }

    board.appendChild(grid);
    info.textContent = "⭐ 점수: " + score;
  }

  function moveShip(direction) {
    if (finished) return;

    ship = Math.max(0, Math.min(lanes - 1, ship + direction));
    draw();
  }

  addGameButton(controls, "⬅️", () => moveShip(-1));
  addGameButton(controls, "➡️", () => moveShip(1));

  // 키보드 방향키와 A/D 조작
  function keyHandler(event) {
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
      event.preventDefault();
      moveShip(-1);
    }

    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") {
      event.preventDefault();
      moveShip(1);
    }
  }

  window.addEventListener("keydown", keyHandler);

  const timer = setInterval(() => {
    if (!screen.isConnected || finished) {
      clearInterval(timer);
      return;
    }

    if (Math.random() < 0.65) {
      rocks.push({
        x: Math.floor(Math.random() * lanes),
        y: 0
      });
    }

    rocks.forEach(rock => rock.y++);

    if (rocks.some(rock => rock.y === rows - 1 && rock.x === ship)) {
      finished = true;
      clearInterval(timer);
      info.textContent = "💥 충돌! 최종 점수: " + score;
      alert("우주 생존 종료!\n점수: " + score);
      return;
    }

    rocks = rocks.filter(rock => rock.y < rows);
    score++;

    draw();
  }, 650);

  screen._cleanup = () => {
    clearInterval(timer);
    window.removeEventListener("keydown", keyHandler);
  };

  draw();
}

// VIP 화면 효과
function playVIPEffect() {
  document.body.style.transition = "filter 1s";
  document.body.style.filter = "brightness(1.4) hue-rotate(80deg)";

  setTimeout(() => {
    document.body.style.filter = "";
  }, 1800);
}

// VIP 명령어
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

// 비밀 암호 미니게임
// 비밀 암호 게임에는 기존 게임 3개만 등장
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

// AI 질문 보내기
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
          image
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

// 화면 시작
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
