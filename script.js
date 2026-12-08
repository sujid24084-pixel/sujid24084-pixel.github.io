
const API_URL = "https://sujid24084-pixelgithubio.vercel.app/api/chat";

let history = JSON.parse(localStorage.getItem("omemanse_history") || "[]");

function previewImage() {
  const file = document.getElementById("photo").files[0];
  const preview = document.getElementById("preview");

  if (file) {
    preview.src = URL.createObjectURL(file);
    preview.style.display = "block";
  }
}

function showHistory() {
  const box = document.getElementById("history");
  box.innerHTML = "";

  if (history.length === 0) {
    box.textContent = "아직 기록이 없습니다.";
    return;
  }

  history.forEach((item, index) => {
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

function clearHistory() {
  if (!confirm("대화 기록을 모두 삭제할까요?")) return;

  history = [];
  localStorage.removeItem("omemanse_history");
  showHistory();
}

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

    history.push({
      question: question || "사진에 대한 질문",
      reply: reply,
      date: new Date().toLocaleString("ko-KR")
    });

    localStorage.setItem("omemanse_history", JSON.stringify(history));

    showHistory();

    document.getElementById("question").value = "";
    document.getElementById("photo").value = "";
    document.getElementById("preview").style.display = "none";

  } catch (error) {
    answer.textContent = "연결 오류: " + error.message;
  }
}

showHistory();
