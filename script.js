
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
// VIP 전용 게임은 includeVIPGames가 true일 때만 포함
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

  // VIP 전용: 미로 탈출
  if (game === "미로 탈출") {
    let success = true;
    const paths = ["왼쪽", "가운데", "오른쪽"];

    for (let i = 1; i <= 3; i++) {
      const safe = paths[Math.floor(Math.random() * 3)];

      const choice = prompt(
        "👑 VIP 미로 탈출 " + i + "/3\n\n" +
        "1. 왼쪽\n2. 가운데\n3. 오른쪽\n\n" +
        "안전한 길을 골라!"
      );

      if (choice === null) {
        success = false;
        result = "미로 탐험을 취소했어!";
        break;
      }

      const selected = paths[Number(choice) - 1];

      if (!selected) {
        success = false;
        result = "잘못된 선택이야!";
        break;
      }

      if (selected !== safe) {
        success = false;
        result = "💥 함정에 걸렸어!\n안전한 길은 " + safe + "이었어!";
        break;
      }

      alert("✨ 안전한 길이야! 다음으로!");
    }

    if (success) {
      result = "🏆 미로 탈출 성공!!\nVIP 보물을 찾았어!";
    }
  }

  // VIP 전용: 우주 생존
  if (game === "우주 생존") {
    let alive = true;
    let score = 0;

    for (let i = 1; i <= 5; i++) {
      const attack = Math.floor(Math.random() * 3) + 1;

      const choice = prompt(
        "🚀 VIP 우주 생존 " + i + "/5\n\n" +
        "적의 공격을 피해!\n\n" +
        "1. 왼쪽\n2. 가운데\n3. 오른쪽"
      );

      if (choice === null) {
        alive = false;
        result = "우주 탐험을 취소했어!";
        break;
      }

      const selected = Number(choice);

      if (![1, 2, 3].includes(selected)) {
        alive = false;
        result = "잘못된 조작이야!";
        break;
      }

      if (selected === attack) {
        alive = false;
        result = "💥 우주선이 공격받았어!\n생존 라운드: " + score;
        break;
      }

      score++;
      alert("✨ 회피 성공! " + score + "/5");
    }

    if (alive) {
      result = "🏆 우주 생존 성공!!\n5라운드 모두 살아남았어!";
    }
  }

  return "🎮 " + game + "\n\n" + result;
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
