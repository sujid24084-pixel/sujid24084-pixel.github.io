module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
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
      history = [],
      generateImage = false
    } = req.body || {};

    if (!message && !image && !video) {
      return res.status(400).json({
        error: "질문이나 사진 또는 동영상을 보내 주세요."
      });
    }

    if (generateImage && !message) {
      return res.status(400).json({
        error: "이미지를 만들거나 편집할 내용을 입력해 줘."
      });
    }

    if (generateImage && video) {
      return res.status(400).json({
        error: "이미지 만들기 모드에서는 동영상을 사용할 수 없어."
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY 환경 변수가 설정되지 않았어."
      });
    }

    const contents = [];

    // 이전 대화 기록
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

    // 이미지 생성 모드와 일반 채팅 모드의 모델 선택
    const model = generateImage
      ? "gemini-2.5-flash-image"
      : "gemini-3.5-flash-lite";

    const requestBody = generateImage
      ? {
          contents,
          generationConfig: {
            responseModalities: ["TEXT", "IMAGE"]
          }
        }
      : {
          contents
        };

    // Gemini API 요청
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },
        body: JSON.stringify(requestBody)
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

    // 응답에서 텍스트와 이미지 찾기
    const responseParts =
      data.candidates?.[0]?.content?.parts || [];

    const reply = responseParts
      .map(part => part.text || "")
      .filter(Boolean)
      .join("\n");

    const generatedImagePart = responseParts.find(
      part =>
        part.inlineData?.data ||
        part.inline_data?.data
    );

    let generatedImage = null;

    if (generatedImagePart) {
      generatedImage = {
        mimeType:
          generatedImagePart.inlineData?.mimeType ||
          generatedImagePart.inline_data?.mime_type ||
          "image/png",

        data:
          generatedImagePart.inlineData?.data ||
          generatedImagePart.inline_data?.data
      };
    }

    // 이미지 생성 요청인데 이미지가 없는 경우
    if (generateImage && !generatedImage) {
      return res.status(500).json({
        error:
          reply ||
          "이미지를 생성하지 못했어. 다른 설명으로 다시 시도해 줘."
      });
    }

    // 최종 응답
    return res.status(200).json({
      reply:
        reply ||
        (generatedImage
          ? "이미지를 만들었어! 🎨"
          : ""),

      image: generatedImage
    });

  } catch (error) {
    return res.status(500).json({
      error: "서버 오류: " + error.message
    });
  }
};
  // OPTIONS 요청 처리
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
      history = [],
      generateImage = false
    } = req.body || {};

    // 입력 확인
    if (!message && !image && !video) {
      return res.status(400).json({
        error: "질문이나 사진 또는 동영상을 보내 주세요."
      });
    }

    if (generateImage && !message) {
      return res.status(400).json({
        error: "만들거나 편집할 이미지 설명을 입력해 줘."
      });
    }

    if (generateImage && video) {
      return res.status(400).json({
        error: "이미지 만들기 기능에서는 동영상을 사용할 수 없어."
      });
    }

    // API 키 확인
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY 환경 변수가 설정되지 않았어."
      });
    }

    const contents = [];

    // 이전 대화 기록
    const previousHistory = Array.isArray(history)
      ? history.slice(-100)
      : [];

    for (const item of previousHistory) {
      if (item.question) {
        contents.push({
          role: "user",
          parts: [
            {
              text: String(item.question)
            }
          ]
        });
      }

      if (item.reply) {
        contents.push({
          role: "model",
          parts: [
            {
              text: String(item.reply)
            }
          ]
        });
      }
    }

    // 현재 질문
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
        inlineData: {
          mimeType: image.mimeType,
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
        inlineData: {
          mimeType: video.mimeType,
          data: video.data
        }
      });
    }

    contents.push({
      role: "user",
      parts
    });

    // 이미지 생성 모드와 일반 채팅 모드 구분
    const model = generateImage
      ? "gemini-2.5-flash-image"
      : "gemini-3.5-flash-lite";

    const requestBody = generateImage
      ? {
          contents,
          generationConfig: {
            responseModalities: ["TEXT", "IMAGE"]
          }
        }
      : {
          contents
        };

    // Gemini API 요청
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },
        body: JSON.stringify(requestBody)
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

    // API 오류 확인
    if (!response.ok) {
      return res.status(response.status).json({
        error:
          data.error?.message ||
          "Gemini API 오류"
      });
    }

    // 응답 데이터 추출
    const responseParts =
      data.candidates?.[0]?.content?.parts || [];

    // 텍스트 답변 추출
    const reply = responseParts
      .map(part => part.text || "")
      .filter(Boolean)
      .join("\n");

    // 생성된 이미지 추출
    const generatedImagePart = responseParts.find(part =>
      part.inlineData?.data ||
      part.inline_data?.data
    );

    let generatedImage = null;

    if (generatedImagePart) {
      generatedImage = {
        mimeType:
          generatedImagePart.inlineData?.mimeType ||
          generatedImagePart.inline_data?.mime_type ||
          "image/png",

        data:
          generatedImagePart.inlineData?.data ||
          generatedImagePart.inline_data?.data
      };
    }

    // 이미지 만들기를 요청했는데 이미지가 없는 경우
    if (generateImage && !generatedImage) {
      return res.status(500).json({
        error:
          data.candidates?.[0]?.finishReason ||
          "이미지를 만들지 못했어. 다시 시도해 줘."
      });
    }

    // 일반 채팅 답변이 없는 경우
    if (!generateImage && !reply) {
      return res.status(500).json({
        error:
          data.candidates?.[0]?.finishReason ||
          "Gemini가 답변을 생성하지 못했어."
      });
    }

    // 최종 응답
    return res.status(200).json({
      reply: reply || (
        generatedImage
          ? "이미지를 만들었어! 🎨"
          : ""
      ),

      image: generatedImage
    });

  } catch (error) {
    console.error("서버 오류:", error);

    return res.status(500).json({
      error: "서버 오류: " + error.message
    });
  }
};
