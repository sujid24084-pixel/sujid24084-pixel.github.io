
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
    const {
      message,
      image,
      video,
      history = []
    } = req.body || {};

    if (!message && !image && !video) {
      return res.status(400).json({
        error: "질문이나 사진 또는 동영상을 보내 주세요."
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY 환경 변수가 설정되지 않았어."
      });
    }

    const contents = [];

    const previousHistory = Array.isArray(history)
      ? history.slice(-100)
      : [];

    for (const item of previousHistory) {
      if (item.question) {
        contents.push({
          role: "user",
          parts: [
            { text: String(item.question) }
          ]
        });
      }

      if (item.reply) {
        contents.push({
          role: "model",
          parts: [
            { text: String(item.reply) }
          ]
        });
      }
    }

    const parts = [];

    if (message) {
      parts.push({
        text: String(message)
      });
    }

    // 사진 처리
    if (image) {
      if (!image.mimeType || !image.data) {
        return res.status(400).json({
          error: "사진 데이터가 올바르지 않아."
        });
      }

      if (!image.mimeType.startsWith("image/")) {
        return res.status(400).json({
          error: "올바른 사진 파일이 아니야."
        });
      }

      parts.push({
        inline_data: {
          mime_type: image.mimeType,
          data: image.data
        }
      });
    }

    // 동영상 처리
    if (video) {
      if (!video.mimeType || !video.data) {
        return res.status(400).json({
          error: "동영상 데이터가 올바르지 않아."
        });
      }

      if (!video.mimeType.startsWith("video/")) {
        return res.status(400).json({
          error: "올바른 동영상 파일이 아니야."
        });
      }

      if (video.data.length > 4200000) {
        return res.status(413).json({
          error: "동영상이 너무 커. 3MB 이하의 짧은 영상으로 올려 줘."
        });
      }

      parts.push({
        inline_data: {
          mime_type: video.mimeType,
          data: video.data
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

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      return res.status(500).json({
        error:
          "Gemini 서버가 JSON이 아닌 응답을 보냈어: " +
          responseText.slice(0, 500)
      });
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error:
          data.error?.message ||
          "Gemini API 오류"
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("");

    if (!reply) {
      return res.status(500).json({
        error:
          data.candidates?.[0]?.finishReason ||
          "Gemini가 답변을 생성하지 못했어."
      });
    }

    return res.status(200).json({
      reply
    });

  } catch (error) {
    return res.status(500).json({
      error: "서버 오류: " + error.message
    });
  }
};
