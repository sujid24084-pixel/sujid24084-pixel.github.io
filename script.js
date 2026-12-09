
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

// AI 질문
async function askAI() {
  const question = document.getElementById("question").value.trim();
  const answer = document.getElementById("answer");
  const photo = document.getElementById("photo").files[0];

  if (!question && !photo) {
    answer.textContent = "질문이나 사진을 올려 주세요!제발.....";
    return;
  }

  answer.textContent = "흠....... 🤔";

  try {
    let image = null;

    if (photo) {
      if (!photo.type.startsWith("image/")) {
        answer.textContent = "이미지 파일만 올려 주세요.제발.....";
        return;
      }

      if (photo.size > 4 * 1024 * 1024) {
        answer.textContent = "사진은 4MB 이하로 올려 주세요.제발.....";
        return;
      }

      image = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          resolve({
            mimeType: photo.type,
            data: reader.result.split(",")[1]
          });
        };

        reader.onerror = reject;
        reader.readAsDataURL(photo);
      });
    }
    // 🔐 비밀번호 입력 시 미니게임 실행
    if (
      window.OME_SECRET_PASSWORD &&
      question.trim() === window.OME_SECRET_PASSWORD
    ) {
      const games = ["숫자 맞히기", "가위바위보", "간단한 수학 퀴즈"];

      let previous = sessionStorage.getItem("omeLastGame");
      let choices = games.filter(game => game !== previous);

      const game = choices[Math.floor(Math.random() * choices.length)];
      sessionStorage.setItem("omeLastGame", game);

      let result = "";

      if (game === "숫자 맞히기") {
        const answerNumber = Math.floor(Math.random() * 10) + 1;
        const guess = prompt("🎮 1부터 10까지 숫자를 맞혀 봐!");
        result = Number(guess) === answerNumber
          ? "정답이야!! 🎉"
          : "아쉽다! 정답은 " + answerNumber + "이야!";
      }

      if (game === "가위바위보") {
        const choices = ["가위", "바위", "보"];
        const computer = choices[Math.floor(Math.random() * 3)];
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

      if (game === "간단한 수학 퀴즈") {
        const a = Math.floor(Math.random() * 10) + 1;
        const b = Math.floor(Math.random() * 10) + 1;
        const guess = prompt(a + " + " + b + " = ?");
        result = Number(guess) === a + b
          ? "정답!! 🥳"
          : "아쉬워! 정답은 " + (a + b) + "이야!";
      }

      answer.textContent = "🎮 " + game + "\n" + result;
      document.getElementById("question").value = "";
      return;
    }
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: question, image })
    });

    const data = await res.json();

    if (!res.ok) {
      answer.textContent = "오류: " + (data.error || res.status);
      return;
    }

    const reply = data.reply || "답변이 없습니다.";
    answer.textContent = reply;

    await saveHistory(
      question || "사진에 대한 질문",
      reply
    );

    document.getElementById("question").value = "";
    document.getElementById("photo").value = "";
    document.getElementById("preview").style.display = "none";

  } catch (error) {
    answer.textContent = "연결 오류: " + error.message;
  }
}

// 처음 시작
window.addEventListener("load", async () => {
  await loadHistory();

  if (window.omeDB) {
    window.omeDB.auth.onAuthStateChange(() => {
      historyLoadedFor = null;
      setTimeout(loadHistory, 0);
    });
  }
});
