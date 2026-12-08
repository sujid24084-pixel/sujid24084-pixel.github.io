const API_URL = "https://sujid24084-pixelgithubio.vercel.app/api/chat";

async function askAI() {
  const question = document.getElementById("question").value.trim();
  const answer = document.getElementById("answer");

  if (!question) {
    answer.textContent = "질문을 입력해 주세요!";
    return;
  }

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
  } catch (error) {
    answer.textContent = "연결 오류: " + error.message;
  }
}
