
module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "POST 요청만 가능합니다."
    });
  }

  try {
    const { message, image, history = [] } = req.body || {};

    if (!message && !image) {
      return res.status(400).json({
        error: "질문이나 사진을 보내 주세요."
      });
    }

    // 이전 대화 최대 15개 불러오기
    const contents = [];

    const previousHistory = Array.isArray(history)
      ? history.slice(-15)
      : [];

    for (const item of previousHistory) {
      if (item.question) {
        contents.push({
          role: "user",
          parts: [{ text: String(item.question) }]
        });
      }

      if (item.reply) {
        contents.push({
          role: "model",
          parts: [{ text: String(item.reply) }]
        });
      }
    }

    // 현재 질문 추가
    const parts = [];

    if (message) {
      parts.push({ text: message });
    }

    if (image) {
      parts.push({
        inline_data: {
          mime_type: image.mimeType,
          data: image.data
        }
      });
    }

    contents.push({
      role: "user",
      parts
    });

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "Gemini API 오류"
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("");

    if (!reply) {
      return res.status(500).json({
        error: JSON.stringify(data)
      });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    return res.status(500).json({
      error: "서버 오류: " + error.message
    });
  }
};
