const API_URL = "https://damp-wood-2d2c.suji-d24084.workers.dev";

async function askAI() {
  const question = document.getElementById("question").value;
  const answer = document.getElementById("answer");

  answer.textContent = "생각하는 중...";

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

    answer.textContent = data.reply || "답변이 없습니다.";

  } catch (e) {
    answer.textContent = "연결 오류: " + e.message;
  }
}
