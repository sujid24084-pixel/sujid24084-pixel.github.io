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
    // Cloudflare AI 이미지 생성 및 편집
    if (generateImage) {
      if (
        !process.env.CLOUDFLARE_API_TOKEN ||
        !process.env.CLOUDFLARE_ACCOUNT_ID
      ) {
        return res.status(500).json({
          error: "Cloudflare 환경 변수가 설정되지 않았어."
        });
      }

      const form = new FormData();

      form.append("prompt", String(message));
      form.append("width", "1024");
      form.append("height", "1024");

      // 사진이 있으면 편집 모드
      if (image?.data) {
        const imageBuffer = Buffer.from(image.data, "base64");

        const imageBlob = new Blob(
          [imageBuffer],
          { type: image.mimeType || "image/jpeg" }
        );

        form.append(
          "input_image_0",
          imageBlob,
          "input.jpg"
        );
      }

      const cfResponse = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-2-klein-4b`,
        {
          method: "POST",
          headers: {
            Authorization:
              `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`
          },
          body: form
        }
      );

      const cfData = await cfResponse.json();

      if (!cfResponse.ok || !cfData.success) {
        return res.status(500).json({
          error:
            cfData.errors?.[0]?.message ||
            "Cloudflare 이미지 생성 오류"
        });
      }

      const imageData =
        cfData.result?.image || cfData.result;

      if (!imageData) {
        return res.status(500).json({
          error: " 이미지를 받지 못했어."
        });
      }

      return res.status(200).json({
        reply: image?.data
          ? "사진 편집 완료! 🎨"
          : "이미지 생성 완료! 🎨",
        image: {
          mimeType: "image/png",
          data: imageData
        }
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
