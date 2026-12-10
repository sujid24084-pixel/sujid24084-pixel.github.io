```javascript
const API_URL = "https://sujid24084-pixelgithubio.vercel.app/api/chat";

let history = [];
let historyLoadedFor = null;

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

// 계정별 기록 불러오기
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
  const file = document.getElementById("photo").files[0];
  const preview = document.getElementById("preview");

  if (file) {
    preview.src = URL.createObjectURL(file);
    preview.style.display = "block";
  }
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
    button.onclick = () => {
      document.getElementById("question").value = item.question;
      document.getElementById("answer").textContent = item.reply;
      updateVIPStyle();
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

  if (!user) {
    alert("로그인하면 대화 기록을 계정에 저장할 수 있어!");
    return;
  }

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
function playVIPGame() {
  const games = ["숫자 맞히기", "가위바위보", "수학 퀴즈"];

  const previous = sessionStorage.getItem("omeLastGame");
  const choices = games.filter(game => game !== previous);
  const game = choices[Math.floor(Math.random() * choices.length)];

  sessionStorage.setItem("omeLastGame", game);

  let result = "";

  if (game === "숫자 맞히기") {
    const number = Math.floor(Math.random() * 10) + 1;
    const guess = prompt("🎮 1~10 중 숫자를 맞혀 봐!");

    result = Number(guess) === number
      ? "정답!! 🎉"
      : "아쉽다! 정답은 " + number + "이야!";
  }

  if (game === "가위바위보") {
    const list = ["가위", "바위", "보"];
    const computer = list[Math.floor(Math.random() * 3)];
    const player = prompt("가위, 바위, 보 중 하나를 입력해!");

    result = "오메는 " + computer + "!";

    if (player === computer) result += " 비겼어!";
    else if (
      (player === "가위" && computer === "보") ||
      (player === "바위" && computer === "가위") ||
      (player === "보" && computer === "바위")
    ) result += " 네가 이겼어! 🎉";
    else result += " 오메가 이겼어!";
  }

  if (game === "수학 퀴즈") {
    const a = Math.floor(Math.random() * 10) + 1;
    const b =
