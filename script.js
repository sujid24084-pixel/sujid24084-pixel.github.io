const API_URL = "https://sujid24084-pixelgithubio.vercel.app/api/chat";

let history = [];
let historyLoadedFor = null;
let isAsking = false;

let conversations = [];
let currentConversationId = null;

const LEGACY_CONVERSATION_ID =
  "00000000-0000-4000-8000-000000000001";

// ==============================
// 공통 유틸리티
// ==============================

function createConversationId() {
  if (window.crypto && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === "x" ? r : (r & 3 | 8)).toString(16);
  });
}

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
// 대화방 및 채팅 기록
// ==============================

async function loadHistory() {
  const user = await getCurrentUser();

  if (!user) {
    history = [];
    conversations = [];
    currentConversationId = null;
    historyLoadedFor = null;
    showHistory();
    renderConversationList();
    return;
  }

  const { data, error } = await window.omeDB
    .from("chat_history")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("기록 불러오기 오류:", error.message);
    return;
  }

  const groups = new Map();

  (data || []).forEach(item => {
    const id = item.conversation_id;

    if (!id) return;

    if (!groups.has(id)) {
      groups.set(id, []);
    }

    groups.get(id).push({
      question: item.question,
      reply: item.reply,
      date: new Date(item.created_at).toLocaleString("ko-KR"),
      createdAt: item.created_at
    });
  });

  conversations = Array.from(groups.entries()).map(([id, messages]) => ({
    id,
    messages,
    title: id === LEGACY_CONVERSATION_ID
      ? "이전 대화"
      : (messages[0]?.question || "새 대화").slice(0, 26),
    updatedAt: messages[messages.length - 1]?.createdAt || ""
  }));

  conversations.sort((a, b) =>
    new Date(b.updatedAt) - new Date(a.updatedAt)
  );

  const current = conversations.find(
    item => item.id === currentConversationId
  );

  if (!current && conversations.length > 0) {
    currentConversationId = conversations[0].id;
  }

  const selected = conversations.find(
    item => item.id === currentConversationId
  );

  history = selected ? [...selected.messages] : [];

  historyLoadedFor = user.id;

  showHistory();
  renderConversationList();
}

function showHistory() {
  const box = document.getElementById("history");
  if (!box) return;

  box.innerHTML = "";

  if (history.length === 0) {
    box.textContent = "이 대화에는 아직 기록이 없어.";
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
    reply.textContent = "😆오메: " + item.reply;

    div.append(date, question, reply);
    box.appendChild(div);
  });
}

// ==============================
// 대화 목록 표시
// ==============================

function renderConversationList() {
  const box = document.getElementById("conversation-list");
  if (!box) return;

  box.innerHTML = "";

  if (conversations.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "아직 대화가 없어!";
    empty.style.fontSize = "13px";
    box.appendChild(empty);
    return;
  }

  conversations.forEach(conversation => {
    const row = document.createElement("div");

    row.style.cssText = `
      display:flex;
      align-items:center;
      gap:5px;
      width:100%;
      margin-bottom:6px;
      position:relative;
    `;

    const button = document.createElement("button");

    button.className =
      "conversation-button" +
      (conversation.id === currentConversationId ? " active" : "");

    button.textContent = "💬 " + conversation.title;
    button.title = conversation.title;

    button.style.cssText = `
      flex:1;
      min-width:0;
      overflow:hidden;
      text-overflow:ellipsis;
      white-space:nowrap;
    `;

    button.onclick = () => openConversation(conversation.id);

    const menuButton = document.createElement("button");

    menuButton.textContent = "⋯";
    menuButton.title = "대화 메뉴";

    menuButton.style.cssText = `
      width:36px;
      min-width:36px;
      height:36px;
      border:0;
      border-radius:8px;
      background:#e9f0f5;
      color:#333;
      font-size:22px;
      cursor:pointer;
    `;

    menuButton.onclick = event => {
      event.stopPropagation();

      const oldMenu = row.querySelector(".conversation-menu");

      if (oldMenu) {
        oldMenu.remove();
        return;
      }

      document.querySelectorAll(".conversation-menu").forEach(menu => {
        menu.remove();
      });

      const menu = document.createElement("div");
      menu.className = "conversation-menu";

      menu.style.cssText = `
        position:absolute;
        right:0;
        top:38px;
        z-index:1000;
        background:white;
        border:1px solid #ddd;
        border-radius:10px;
        padding:5px;
        box-shadow:0 3px 12px rgba(0,0,0,0.15);
      `;

      const deleteButton = document.createElement("button");

      deleteButton.textContent = "🗑️ 대화 삭제";

      deleteButton.style.cssText = `
        border:0;
        background:white;
        color:#e53935;
        padding:10px 14px;
        border-radius:7px;
        cursor:pointer;
        font-size:14px;
      `;

      deleteButton.onclick = async () => {
        menu.remove();
        await deleteConversation(conversation.id);
      };

      menu.appendChild(deleteButton);
      row.appendChild(menu);
    };

    row.append(button, menuButton);
    box.appendChild(row);
  });
}

// ==============================
// 대화 개별 삭제
// ==============================

async function deleteConversation(id) {
  const conversation = conversations.find(item => item.id === id);

  if (!conversation) return;

  if (!confirm(
    '"' + conversation.title + '" 대화를 삭제할까?\n삭제하면 복구할 수 없어!'
  )) {
    return;
  }

  const user = await getCurrentUser();

  if (!user) {
    alert("먼저 로그인해 줘!");
    return;
  }

  const { error } = await window.omeDB
    .from("chat_history")
    .delete()
    .eq("user_id", user.id)
    .eq("conversation_id", id);

  if (error) {
    alert("대화 삭제 오류: " + error.message);
    console.error(error);
    return;
  }

  if (currentConversationId === id) {
    currentConversationId = null;
    history = [];

    const answer = document.getElementById("answer");

    if (answer) {
      answer.textContent = "대화를 삭제했어! 새 대화를 시작해 봐!";
    }

    const question = document.getElementById("question");
    if (question) question.value = "";

    const photo = document.getElementById("photo");
    if (photo) photo.value = "";

    const preview = document.getElementById("preview");

    if (preview) {
      preview.style.display = "none";
      preview.removeAttribute("src");
    }
  }

  historyLoadedFor = null;
  await loadHistory();

  await updateVIPStyle();

  alert("대화를 삭제했어! 🗑️");
}

// ==============================
// 대화 열기
// ==============================

async function openConversation(id) {
  const conversation = conversations.find(item => item.id === id);
  if (!conversation) return;

  currentConversationId = id;
  history = [...conversation.messages];

  showHistory();
  renderConversationList();

  const answer = document.getElementById("answer");

  if (answer) {
    answer.textContent = history.length
      ? history[history.length - 1].reply
      : "새 대화야! 무엇이든 물어봐!";
  }

  const question = document.getElementById("question");
  if (question) question.value = "";

  const photo = document.getElementById("photo");
  if (photo) photo.value = "";

  const preview = document.getElementById("preview");

  if (preview) {
    preview.style.display = "none";
    preview.removeAttribute("src");
  }

  await updateVIPStyle();
}

// ==============================
// 새 대화 만들기
// ==============================

function createNewConversation() {
  currentConversationId = createConversationId();
  history = [];

  const question = document.getElementById("question");
  const answer = document.getElementById("answer");
  const photo = document.getElementById("photo");
  const preview = document.getElementById("preview");

  if (question) question.value = "";
  if (answer) answer.textContent = "새 대화야! 무엇이든 물어봐!";
  if (photo) photo.value = "";

  if (preview) {
    preview.style.display = "none";
    preview.removeAttribute("src");
  }

  showHistory();
  renderConversationList();
  updateVIPStyle();
}

function newConversation() {
  createNewConversation();
}

// ==============================
// 모든 대화 삭제
// ==============================

async function clearHistory() {
  if (!confirm("내 대화 기록을 모두 삭제할까?")) return;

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
  conversations = [];
  currentConversationId = null;
  historyLoadedFor = null;

  showHistory();
  renderConversationList();

  const answer = document.getElementById("answer");
  if (answer) answer.textContent = "기록을 삭제했어!";

  alert("대화 기록을 모두 삭제했어!");
}

// ==============================
// 대화 저장
// ==============================

async function saveHistory(question, reply) {
  const user = await getCurrentUser();
  if (!user) return;

  if (!currentConversationId) {
    currentConversationId = createConversationId();
  }

  const { error } = await window.omeDB
    .from("chat_history")
    .insert({
      user_id: user.id,
      conversation_id: currentConversationId,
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
    "반응속도 게임",
    "보물찾기",
    "기억력 게임"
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
    return "💀 지옥 미로 탈출 시작!";
  }

  if (game === "우주 생존") {
    startSpaceGame();
    return "🚀 우주 생존 시작!";
  }

  if (game === "반응속도 게임") {
    startReactionGame();
    return "⚡ 반응속도 게임 시작!";
  }

  if (game === "보물찾기") {
    startTreasureGame();
    return "💎 보물찾기 시작!";
  }

  if (game === "기억력 게임") {
    startMemoryGame();
    return "🧠 기억력 게임 시작!";
  }

  return "게임을 찾을 수 없어!";
}

// ==============================
// ⚡ 반응속도 게임
// ==============================

function startReactionGame() {
  const screen = createGameScreen("⚡ 반응속도 게임");

  const board = screen.querySelector("#omeGameBoard");
  const info = screen.querySelector("#omeGameInfo");
  const controls = screen.querySelector("#omeGameControls");

  let state = "ready";
  let startTime = 0;
  let timeout = null;
  let stopped = false;

  const button = addGameButton(
    controls,
    "▶ 게임 시작!",
    clickGame
  );

  button.style.minWidth = "190px";
  button.style.minHeight = "65px";

  function clickGame() {
    if (stopped) return;

    if (state === "ready") {
      state = "waiting";

      button.textContent = "기다려...";
      button.style.background = "#b94343";

      board.innerHTML = `
        <div style="font-size:65px;padding:25px">🔴</div>
      `;

      info.textContent = "초록색이 될 때까지 기다려!";

      timeout = setTimeout(() => {
        if (stopped) return;

        state = "go";
        startTime = performance.now();

        button.textContent = "🟢 지금 눌러!";
        button.style.background = "#159447";

        board.innerHTML = `
          <div style="font-size:65px;padding:25px">🟢</div>
        `;

        info.textContent = "지금 눌러!!!";
      }, 1500 + Math.random() * 4000);

      return;
    }

    if (state === "waiting") {
      clearTimeout(timeout);
      state = "done";

      button.textContent = "다시 도전";
      button.style.background = "#5948b8";

      board.innerHTML = `
        <div style="font-size:35px;padding:20px">❌ 너무 빨라!</div>
      `;

      info.textContent = "초록색이 되기 전에 눌렀어!";
      return;
    }

    if (state === "go") {
      const result = Math.round(performance.now() - startTime);

      state = "done";

      button.textContent = "다시 도전";
      button.style.background = "#5948b8";

      board.innerHTML = `
        <div style="font-size:48px;color:#ffe36e;padding:20px">
          ${result}ms
        </div>
      `;

      info.textContent =
        result < 200 ? "🏆 초인적인 속도!" :
        result < 350 ? "🔥 엄청 빠르다!" :
        result < 550 ? "👍 괜찮은데?" :
        "🐢 조금 더 연습해 봐!";

      return;
    }

    if (state === "done") {
      state = "ready";
      button.textContent = "▶ 게임 시작!";
      button.style.background = "#5948b8";

      board.innerHTML = `
        <div style="font-size:25px;padding:20px">준비됐어?</div>
      `;

      info.textContent = "버튼을 눌러 다시 시작해!";
    }
  }

  board.innerHTML = `
    <div style="font-size:25px;padding:20px">
      초록색이 되면 최대한 빨리 눌러!
    </div>
  `;

  screen._cleanup = () => {
    stopped = true;
    clearTimeout(timeout);
  };
}

// ==============================
// 💎 보물찾기
// ==============================

function startTreasureGame() {
  const screen = createGameScreen("💎 보물찾기");

  const board = screen.querySelector("#omeGameBoard");
  const info = screen.querySelector("#omeGameInfo");

  const SIZE = 5;

  const treasure = {
    x: Math.floor(Math.random() * SIZE),
    y: Math.floor(Math.random() * SIZE)
  };

  let attempts = 12;
  let finished = false;

  const grid = document.createElement("div");

  grid.style.cssText = `
    display:grid;
    grid-template-columns:repeat(5,min(15vw,60px));
    gap:7px;
  `;

  function draw() {
    grid.innerHTML = "";

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const button = document.createElement("button");

        button.textContent = "❔";

        button.style.cssText = `
          width:min(15vw,60px);
          height:min(15vw,60px);
          font-size:25px;
          border:0;
          border-radius:10px;
          background:#34466b;
          color:white;
          touch-action:manipulation;
        `;

        button.onclick = () => {
          if (finished || button.disabled) return;

          attempts--;
          button.disabled = true;

          if (x === treasure.x && y === treasure.y) {
            button.textContent = "💎";
            button.style.background = "#159447";

            finished = true;
            info.textContent = "🏆 보물 발견! 대성공!";
            return;
          }

          const distance =
            Math.abs(x - treasure.x) +
            Math.abs(y - treasure.y);

          if (distance <= 1) {
            button.textContent = "🔥";
          } else if (distance <= 3) {
            button.textContent = "🌡️";
          } else {
            button.textContent = "❄️";
          }

          if (attempts <= 0) {
            finished = true;
            info.textContent = "💀 실패! 보물은 다른 곳에 있었어.";
          } else {
            info.textContent =
              "남은 기회: " + attempts +
              " | 🔥 가까움 ❄️ 멀리 있음";
          }
        };

        grid.appendChild(button);
      }
    }
  }

  board.appendChild(grid);

  info.textContent =
    "5×5 칸에서 보물을 찾아봐! 기회는 12번!";

  draw();
}

// ==============================
// 🧠 기억력 게임
// ==============================

function startMemoryGame() {
  const screen = createGameScreen("🧠 기억력 게임");

  const board = screen.querySelector("#omeGameBoard");
  const info = screen.querySelector("#omeGameInfo");

  const symbols = [
    "🐶", "🐱", "🐸", "🦊",
    "🐼", "🐵", "🐰", "🐯"
  ];

  let cards = [];
  let opened = [];
  let matched = [];
  let moves = 0;
  let locked = false;
  let finished = false;
  let timeout = null;

  const grid = document.createElement("div");

  grid.style.cssText = `
    display:grid;
    grid-template-columns:repeat(4,min(18vw,65px));
    gap:7px;
  `;

  function shuffleCards() {
    cards = [...symbols, ...symbols];

    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
  }

  function draw() {
    grid.innerHTML = "";

    cards.forEach((symbol, index) => {
      const button = document.createElement("button");

      const isMatched = matched.includes(index);
      const isOpened = opened.includes(index);

      button.textContent =
        isMatched || isOpened ? symbol : "❔";

      button.style.cssText = `
        width:min(18vw,65px);
        height:min(18vw,65px);
        border:0;
        border-radius:10px;
        font-size:27px;
        background:${isMatched ? "#3c9b68" : "#5547a8"};
        color:white;
        touch-action:manipulation;
      `;

      button.disabled = isMatched || isOpened || locked;

      button.onclick = () => {
        if (
          locked ||
          finished ||
          opened.includes(index) ||
          matched.includes(index)
        ) {
          return;
        }

        opened.push(index);
        draw();

        if (opened.length === 2) {
          moves++;
          locked = true;

          const [a, b] = opened;

          if (cards[a] === cards[b]) {
            matched.push(a, b);
            opened = [];
            locked = false;

            if (matched.length === cards.length) {
              finished = true;
              info.textContent =
                "🏆 성공! 총 " + moves + "번 만에 완성!";
            } else {
              info.textContent =
                "짝을 맞혔어! 시도 횟수: " + moves;
            }

            draw();
          } else {
            info.textContent = "틀렸어! 다시 기억해 봐!";

            timeout = setTimeout(() => {
              opened = [];
              locked = false;
              draw();
            }, 850);
          }
        }
      };

      grid.appendChild(button);
    });
  }

  function restart() {
    clearTimeout(timeout);

    opened = [];
    matched = [];
    moves = 0;
    locked = false;
    finished = false;

    shuffleCards();
    info.textContent = "같은 그림 두 장을 찾아봐!";
    draw();
  }

  board.appendChild(grid);

  const controls = screen.querySelector("#omeGameControls");

  addGameButton(controls, "🔄 다시 시작", restart);

  restart();

  screen._cleanup = () => {
    clearTimeout(timeout);
  };
}

// ==============================
// 지옥 미로 탈출
// ==============================

function startMazeGame() {
  const screen = createGameScreen("💀 지옥 미로 탈출");

  const SIZE = 17;
  const LAST = SIZE - 2;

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
      [0, -2], [0, 2], [-2, 0], [2, 0]
    ];

    while (stack.length) {
      const current = stack[stack.length - 1];

      const possible = directions
        .map(([dx, dy]) => ({
          x: current.x + dx,
          y: current.y + dy,
          dx, dy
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

  const exit = { x: LAST, y: LAST };

  maze[LAST][LAST] = 0;
  maze[LAST - 1][LAST] = 0;
  maze[LAST][LAST - 1] = 0;

  const bossPoint = { x: LAST - 2, y: LAST - 2 };
  maze[bossPoint.y][bossPoint.x] = 0;

  const keys = [];
  const traps = [];

  function randomFloor(excluded = []) {
    for (let attempts = 0; attempts < 1000; attempts++) {
      const point = {
        x: 1 + Math.floor(Math.random() * (SIZE - 2)),
        y: 1 + Math.floor(Math.random() * (SIZE - 2))
      };

      if (
        maze[point.y][point.x] === 0 &&
        !excluded.some(p => p.x === point.x && p.y === point.y)
      ) {
        return point;
      }
    }

    return { x: 3, y: 3 };
  }

  for (let i = 0; i < 3; i++) {
    keys.push(randomFloor([player, exit, bossPoint, ...keys]));
  }

  for (let i = 0; i < 10; i++) {
    traps.push(randomFloor([player, exit, bossPoint, ...keys, ...traps]));
  }

  let collected = 0;
  let health = 3;
  let time = 120;
  let bossHealth = 3;
  let bossActive = false;
  let finished = false;
  let invincible = false;
  let damageTimeout = null;

  function damage(message) {
    if (invincible || finished) return;

    health--;
    invincible = true;

    info.textContent = message + " ❤️ 체력 " + health;

    damageTimeout = setTimeout(() => {
      invincible = false;
    }, 850);

    if (health <= 0) {
      endGame(false, "체력이 모두 떨어졌어!");
    }
  }

  function moveTraps() {
    traps.forEach(trap => {
      const options = [
        { x: trap.x + 1, y: trap.y },
        { x: trap.x - 1, y: trap.y },
        { x: trap.x, y: trap.y + 1 },
        { x: trap.x, y: trap.y - 1 }
      ].filter(p =>
        p.x > 0 &&
        p.y > 0 &&
        p.x < SIZE - 1 &&
        p.y < SIZE - 1 &&
        maze[p.y][p.x] === 0 &&
        !(p.x === exit.x && p.y === exit.y)
      );

      if (options.length && Math.random() < 0.75) {
        const next = options[Math.floor(Math.random() * options.length)];
        trap.x = next.x;
        trap.y = next.y;
      }
    });
  }

  function checkSkullCollision() {
    if (traps.some(t => t.x === player.x && t.y === player.y)) {
      damage("💀 움직이는 해골에 닿았어!");
    }
  }

  function draw() {
    board.innerHTML = "";

    const grid = document.createElement("div");

    grid.style.cssText = `
      display:grid;
      grid-template-columns:repeat(${SIZE},min(5.2vw,27px));
      gap:2px;
      background:#10172b;
      padding:4px;
      border-radius:8px;
    `;

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const cell = document.createElement("div");

        cell.style.cssText = `
          width:min(5.2vw,27px);
          height:min(5.2vw,27px);
          display:flex;
          align-items:center;
          justify-content:center;
          background:${maze[y][x] ? "#30394f" : "#d9e4f7"};
          border-radius:3px;
          font-size:min(4.5vw,18px);
          box-sizing:border-box;
        `;

        if (player.x === x && player.y === y) {
          cell.textContent = "🧑";
        } else if (keys.some(k => k.x === x && k.y === y && !k.used)) {
          cell.textContent = "🔑";
        } else if (traps.some(t => t.x === x && t.y === y)) {
          cell.textContent = "💀";
          cell.style.background = "#f3caca";
        } else if (bossActive && bossPoint.x === x && bossPoint.y === y) {
          cell.textContent = "👹";
        } else if (exit.x === x && exit.y === y) {
          cell.textContent = "🚪";
        }

        grid.appendChild(cell);
      }
    }

    board.appendChild(grid);

    info.textContent =
      "❤️ " + health + "/3" +
      " | 🔑 " + collected + "/3" +
      " | ⏱️ " + time + "초" +
      (bossActive ? " | 👹 보스 HP " + bossHealth : "");
  }

  function endGame(won, message) {
    if (finished) return;

    finished = true;
    clearInterval(timer);
    clearTimeout(damageTimeout);

    info.textContent = won
      ? "🏆 " + message
      : "💀 " + message;

    alert((won ? "🏆 미로 클리어!" : "💀 게임 오버!") + "\n" + message);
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

    if (
      collected === 3 &&
      nx === bossPoint.x &&
      ny === bossPoint.y
    ) {
      bossActive = true;
    }

    if (bossActive && nx === bossPoint.x && ny === bossPoint.y) {
      bossHealth--;

      if (bossHealth <= 0) {
        bossHealth = 0;
        bossActive = false;
        info.textContent = "🎉 보스 처치!";
      } else {
        info.textContent = "⚔️ 보스 공격 성공! 남은 체력 " + bossHealth;
      }
    }

    const nearby = [
      { x: nx + 1, y: ny },
      { x: nx - 1, y: ny },
      { x: nx, y: ny + 1 },
      { x: nx, y: ny - 1 }
    ].filter(p =>
      p.x >= 0 &&
      p.y >= 0 &&
      p.x < SIZE &&
      p.y < SIZE &&
      maze[p.y][p.x] === 0
    );

    if (nearby.length <= 1) {
      damage("⚠️ 막다른 길에 들어갔어!");
    }

    moveTraps();
    checkSkullCollision();

    if (nx === exit.x && ny === exit.y) {
      if (collected < 3) {
        info.textContent = "🔒 열쇠 3개가 필요해!";
      } else if (bossActive) {
        info.textContent = "👹 보스를 먼저 물리쳐!";
      } else {
        endGame(true, "지옥 미로를 탈출했어!");
        return;
      }
    }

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
    checkSkullCollision();
    draw();
  }, 1000);

  screen._cleanup = () => {
    clearInterval(timer);
    clearTimeout(damageTimeout);
    window.removeEventListener("keydown", keyHandler);
  };

  draw();
}

// ==============================
// 우주 생존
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

  function fireMissile() {
    if (finished) return;

    if (missileCount <= 0) {
      info.textContent = "🎯 과녁을 먼저 모아 미사일을 얻어!";
      return;
    }

    missileCount--;
    shots.push({ x: ship, y: rows - 2 });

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

  const fireButton = addGameButton(actionRow, "🚀 발사", fireMissile);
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

    if (time >= nextBossAt && !bossActive) {
      spawnBoss();
      nextBossAt += 45;
    }

    if (Math.random() < Math.min(0.55, 0.22 + difficulty * 0.035)) {
      rocks.push({
        x: Math.floor(Math.random() * lanes),
        y: 0
      });
    }

    if (Math.random() < 0.24) {
      targets.push({
        x: Math.floor(Math.random() * lanes),
        y: 0
      });
    }

    rocks.forEach(rock => rock.y++);
    targets.forEach(target => target.y++);
    shots.forEach(shot => shot.y--);

    if (bossActive) {
      bossAttackCount++;

      if (bossAttackCount % 4 === 0) {
        rocks.push({
          x: Math.floor(Math.random() * lanes),
          y: 0
        });
      }
    }

    if (bossActive) {
      const bossShots = shots.filter(shot =>
        shot.x === 3 && shot.y <= 0
      );

      if (bossShots.length > 0) {
        bossHealth -= bossShots.length;

        shots = shots.filter(shot =>
          !(shot.x === 3 && shot.y <= 0)
        );

        info.textContent =
          "💥 보스 명중! 남은 체력 " + Math.max(0, bossHealth);

        if (bossHealth <= 0) {
          bossHealth = 0;
          bossActive = false;
          bossDefeated = true;
          score += 100;

          info.textContent = "🎉 보스 격파! 보너스 100점!";
        }
      }
    }

    const collectedTargets = targets.filter(target =>
      target.y >= rows - 1 && target.x === ship
    );

    if (collectedTargets.length > 0) {
      missileCount += collectedTargets.length;
      score += collectedTargets.length * 5;
    }

    const hitRocks = rocks.filter(rock =>
      rock.y >= rows - 1 && rock.x === ship
    );

    if (hitRocks.length > 0) {
      rocks = rocks.filter(rock =>
        !(rock.y >= rows - 1 && rock.x === ship)
      );

      if (hitPlayer()) return;
    }

    rocks = rocks.filter(rock => rock.y < rows);
    targets = targets.filter(target => target.y < rows);
    shots = shots.filter(shot => shot.y >= 0);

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
  const commands = ["503", "오메란다,얘야"];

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

  if (!currentConversationId) {
    currentConversationId = createConversationId();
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
startPresence();
  if (window.omeDB) {
    window.omeDB.auth.onAuthStateChange(async () => {
      startPresence();
        startAdminMessages();
      historyLoadedFor = null;
      currentConversationId = null;

      await loadHistory();
      await updateVIPStyle();
    });
  }
});
// ==============================
// 관리자 접속 현황
// ==============================

let presenceInterval = null;
let presenceBusy = false;
// ==============================
// 관리자 쪽지 알림
// ==============================

let messageInterval = null;
let messageBusy = false;

function showAdminMessage(message) {
  const box = document.createElement("div");

  box.textContent = message;
  box.style.cssText = `
    position:fixed;
    top:20px;
    left:50%;
    transform:translateX(-50%);
    z-index:1000000;
    width:calc(100% - 40px);
    max-width:420px;
    padding:18px;
    box-sizing:border-box;
    color:white;
    background:#211238;
    border:2px solid #b56cff;
    border-radius:16px;
    box-shadow:0 0 12px #a855f7, 0 0 30px #9333ea;
    font-size:16px;
    font-weight:bold;
    animation:omeMessageIn .45s ease-out;
    overflow-wrap:anywhere;
  `;

  document.body.appendChild(box);

  setTimeout(() => {
    box.style.transition = "opacity .5s, transform .5s";
    box.style.opacity = "0";
    box.style.transform = "translate(-50%, -15px)";

    setTimeout(() => box.remove(), 500);
  }, 10000);
}

async function checkAdminMessages() {
  if (messageBusy) return;

  messageBusy = true;

  try {
    const result = await presenceRequest("getMessages");
    const messages = result.messages || [];

    if (!messages.length) return;

    messages.forEach(item => {
      showAdminMessage(item.message);
    });

    await presenceRequest("markMessagesRead", {
      messageIds: messages.map(item => item.id)
    });

  } catch (error) {
    console.error("쪽지 확인 오류:", error.message);
  } finally {
    messageBusy = false;
  }
}

function startAdminMessages() {
  if (messageInterval) clearInterval(messageInterval);

  checkAdminMessages();
  messageInterval = setInterval(checkAdminMessages, 10000);
}
async function presenceRequest(action, extra = {}) {
  const { data } = await window.omeDB.auth.getSession();
  const token = data.session?.access_token;

  if (!token) throw new Error("로그인이 필요해.");

  const response = await fetch("/api/presence", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token
    },
    body: JSON.stringify({ action, ...extra })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "요청 실패");
  }

  return result;
}

async function sendPresence() {
  if (presenceBusy) return;
  presenceBusy = true;

  try {
    const result = await presenceRequest("heartbeat");
    const panel = document.getElementById("admin-panel");

    if (panel) {
      panel.style.display = result.isAdmin ? "block" : "none";
    }

    if (result.isAdmin) await loadOnlineUsers();
} catch (error) {
  const panel = document.getElementById("admin-panel");
  const count = document.getElementById("online-count");

  if (panel) panel.style.display = "block";

  if (count) {
    count.textContent = "접속 상태 오류: " + error.message;
  }

  console.error("접속 상태 오류:", error.message);
} finally {
  presenceBusy = false;
}
}



async function loadOnlineUsers() {
  const count = document.getElementById("online-count");
  const box = document.getElementById("online-users");

  if (!count || !box) return;

  count.textContent = "접속자 확인 중...";
  box.textContent = "";

  try {
    const result = await presenceRequest("list");
    const users = result.users || [];

    count.textContent = "🟢 현재 접속자: " + users.length + "명";

    if (!users.length) {
      box.textContent = "현재 접속 중인 사용자가 없어.";
      return;
    }

    users.forEach(user => {
      const item = document.createElement("div");

      item.style.cssText =
        "padding:12px;margin-top:8px;background:#e5fff6;border-radius:10px;cursor:pointer;";

      const name = document.createElement("b");
      name.textContent = "🟢 " + user.username;

      const date = document.createElement("p");
      date.textContent =
        "마지막 접속: " +
        new Date(user.last_seen).toLocaleString("ko-KR");

      item.append(name, date);

      item.addEventListener("click", async () => {
        const old = document.getElementById("user-detail-screen");
        if (old) old.remove();

        const screen = document.createElement("div");
        screen.id = "user-detail-screen";

        screen.style.cssText = `
          position:fixed;
          inset:0;
          z-index:99999;
          background:#100d20;
          color:white;
          overflow-y:auto;
          padding:20px;
          box-sizing:border-box;
          animation:omeDetailIn .3s ease;
        `;

        const style = document.createElement("style");
        style.textContent = `
          @keyframes omeDetailIn {
            from {opacity:0; transform:translateY(15px);}
            to {opacity:1; transform:translateY(0);}
          }
          #user-detail-screen .detail-card {
            background:#241b3b;
            border:1px solid #7652a8;
            border-radius:14px;
            padding:14px;
            margin-top:12px;
            box-shadow:0 0 14px #7545a855;
          }
        `;

        const header = document.createElement("h2");
        header.textContent = "👤 사용자 상세정보";

        const close = document.createElement("button");
        close.textContent = "← 접속자 목록으로";
        close.style.cssText =
          "padding:12px;border:0;border-radius:10px;background:#7044b8;color:white;font-weight:bold;";

        close.onclick = () => screen.remove();

        const title = document.createElement("h1");
        title.textContent = "🟢 " + user.username;

        const status = document.createElement("p");
        status.textContent = "상세 정보 불러오는 중...";
  // ==============================
  // 관리자 쪽지 보내기
  // ==============================

  const messageTitle = document.createElement("h2");
  messageTitle.textContent = "📨 사용자에게 쪽지 보내기";

  const messageInput = document.createElement("textarea");
  messageInput.placeholder = "보낼 쪽지를 입력해 줘...";
  messageInput.style.cssText = `
    width:100%;
    min-height:110px;
    padding:12px;
    box-sizing:border-box;
    border-radius:12px;
    background:#1b1530;
    color:white;
    border:1px solid #9b70e8;
    font-size:15px;
  `;

  const sendMessageButton = document.createElement("button");
  sendMessageButton.textContent = "📨 쪽지 보내기";
  sendMessageButton.style.cssText = `
    width:100%;
    padding:13px;
    margin-top:8px;
    border:0;
    border-radius:10px;
    background:#8048d8;
    color:white;
    font-weight:bold;
    cursor:pointer;
  `;

  const messageStatus = document.createElement("p");

  sendMessageButton.onclick = async () => {
    const message = messageInput.value.trim();

    if (!message) {
      messageStatus.textContent = "쪽지 내용을 입력해 줘.";
      return;
    }

    sendMessageButton.disabled = true;
    messageStatus.textContent = "쪽지 보내는 중...";

    try {
      await presenceRequest("sendMessage", {
        userId: user.user_id,
        message
      });

      messageStatus.textContent = "✅ 쪽지를 보냈어!";
      messageInput.value = "";

    } catch (error) {
      messageStatus.textContent = "❌ 전송 실패: " + error.message;
    } finally {
      sendMessageButton.disabled = false;
    }
  };
        const historyTitle = document.createElement("h2");
        historyTitle.textContent = "💬 질문 및 답변 기록";

        const historyBox = document.createElement("div");

          screen.append(
    style,
    close,
    title,
    email,
    status,

    messageTitle,
    messageInput,
    sendMessageButton,
    messageStatus,

    historyTitle,
    historyBox
  );

        document.body.appendChild(screen);

        try {
          const info = await presenceRequest("detail", {
            userId: user.user_id
          });

          if (info.user) {
            status.textContent =
              "🕒 마지막 접속: " +
              new Date(info.user.last_seen).toLocaleString("ko-KR");
          } else {
            status.textContent = "접속 기록을 찾을 수 없어.";
          }

          const historyResult = await presenceRequest("history", {
            userId: user.user_id
          });

          const records = historyResult.history || [];

          if (!records.length) {
            historyBox.textContent = "아직 질문 기록이 없어.";
          }

          records.forEach(record => {
            const card = document.createElement("div");
            card.className = "detail-card";

            const question = document.createElement("p");
            question.textContent = "🙋 질문: " + record.question;

            const reply = document.createElement("p");
            reply.textContent = "🤖 오메 답변: " + record.reply;

            const time = document.createElement("small");
            time.textContent = record.created_at
              ? new Date(record.created_at).toLocaleString("ko-KR")
              : "";

            card.append(question, reply, time);
            historyBox.appendChild(card);
          });

        } catch (error) {
          status.textContent = "정보 조회 오류: " + error.message;
        }
      });

      box.appendChild(item);
    });

  } catch (error) {
    count.textContent = "접속자 조회 실패";
    box.textContent = error.message;
  }
}

// ==============================
// 전체 사용자 검색 (온라인 + 오프라인)
// ==============================

async function searchUsers() {
  const input = document.getElementById("user-search");
  const box = document.getElementById("user-search-results");

  if (!input || !box) return;

  const query = input.value.trim();

  if (!query) {
    box.textContent = "검색할 아이디 또는 이메일을 입력해 줘.";
    return;
  }

  box.textContent = "🔍 사용자 검색 중...";

  try {
    const result = await presenceRequest("search", { query });
    const users = result.users || [];

    box.textContent = "";

    if (!users.length) {
      box.textContent = "검색 결과가 없어.";
      return;
    }

    users.forEach(user => {
      const item = document.createElement("div");

      item.style.cssText =
        "padding:12px;margin-top:8px;background:#eee5ff;border-radius:10px;cursor:pointer;";

      const name = document.createElement("b");
      name.textContent =
        (user.isOnline ? "🟢 " : "⚫ ") + user.username;

      const email = document.createElement("p");
      email.textContent = user.email || "이메일 정보 없음";

      const status = document.createElement("p");
      status.textContent = user.isOnline
        ? "현재 온라인"
        : "오프라인";

      item.append(name, email, status);

      item.onclick = () => {
        openUserDetail(user);
      };

      box.appendChild(item);
    });

  } catch (error) {
    box.textContent = "검색 오류: " + error.message;
  }
}
// ==============================
// 사용자 상세정보 화면
// ==============================

async function openUserDetail(user) {
  const old = document.getElementById("user-detail-screen");
  if (old) old.remove();

  const screen = document.createElement("div");
  screen.id = "user-detail-screen";

  screen.style.cssText = `
    position:fixed;
    inset:0;
    z-index:99999;
    background:#100d20;
    color:white;
    overflow-y:auto;
    padding:20px;
    box-sizing:border-box;
  `;

  const style = document.createElement("style");
  style.textContent = `
    #user-detail-screen .detail-card {
      background:#241b3b;
      border:1px solid #7652a8;
      border-radius:14px;
      padding:14px;
      margin-top:12px;
      box-shadow:0 0 14px #7545a855;
      overflow-wrap:anywhere;
    }
  `;

  const close = document.createElement("button");
  close.textContent = "← 돌아가기";
  close.style.cssText =
    "padding:12px;border:0;border-radius:10px;background:#7044b8;color:white;font-weight:bold;";
  close.onclick = () => screen.remove();

  const title = document.createElement("h1");
  title.textContent = "👤 " + (user.username || "이름 미등록");

  const email = document.createElement("p");
  email.textContent = "📧 " + (user.email || "이메일 정보 없음");

  const status = document.createElement("p");
  status.textContent = user.isOnline
    ? "🟢 현재 온라인"
    : "⚫ 오프라인";

  const historyTitle = document.createElement("h2");
  historyTitle.textContent = "💬 질문 및 답변 기록";

  const historyBox = document.createElement("div");
  historyBox.textContent = "기록 불러오는 중...";

  screen.append(
    style,
    close,
    title,
    email,
    status,
    historyTitle,
    historyBox
  );

  document.body.appendChild(screen);

  try {
    const result = await presenceRequest("history", {
      userId: user.user_id
    });

    const records = result.history || [];
    historyBox.textContent = "";

    if (!records.length) {
      historyBox.textContent = "아직 질문 기록이 없어.";
      return;
    }

    records.forEach(record => {
      const card = document.createElement("div");
      card.className = "detail-card";

      const question = document.createElement("p");
      question.textContent = "🙋 질문: " + record.question;

      const reply = document.createElement("p");
      reply.textContent = "🤖 오메 답변: " + record.reply;

      const time = document.createElement("small");
      time.textContent = record.created_at
        ? new Date(record.created_at).toLocaleString("ko-KR")
        : "";

      card.append(question, reply, time);
      historyBox.appendChild(card);
    });

  } catch (error) {
    historyBox.textContent = "기록 조회 오류: " + error.message;
  }
}
function startPresence() {
  if (presenceInterval) clearInterval(presenceInterval);

  sendPresence();
  presenceInterval = setInterval(sendPresence, 30000);
}
