
const API_URL = "https://sujid24084-pixelgithubio.vercel.app/api/chat";

// 저장된 대화 기록 불러오기
let history = JSON.parse(localStorage.getItem("omemanse_history") || "[]");

function showHistory() {
  const historyBox = document.getElementById("history");

  if (history.length === 0) {
    historyBox.textContent = "아직 기록이 없습니다.";
    return;
  }

  historyBox.textContent = history.map((item, index) =>
    `${index + 1}. 나: ${item.question}\n오메: ${item.reply}`
  ).join("\n\n");
}

// AI 질문하기
async function askAI() {
  const question = document.getElementById("question").value.trim();
  const answer = document.getElementById("answer");

  if (!question) {
    answer.textContent = "질문을 입력해 주세요!";
    return;
  }

  answer.textContent = "흠.......";

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: question })
    });

    const data = await res.json();

    if (!res.ok) {
      answer.textContent = "오류: " + (data.error || res.status);
      return;
    }

    const reply = data.reply || "답변이 없습니다.";
    answer.textContent = reply;

    // 대화 기록 저장
    history.push({
      question: question,
      reply: reply,
      date: new Date().toLocaleString()
    });

    localStorage.setItem("omemanse_history", JSON.stringify(history));

    showHistory();

    document.getElementById("question").value = "";

  } catch (error) {
    answer.textContent = "연결 오류: " + error.message;
  }
}

// 페이지를 열 때 기록 표시
showHistory();
