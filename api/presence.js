
module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST만 허용됩니다." });
  }

  try {
    const SUPABASE_URL = process.env.SUPABASE_URL;
    const ANON_KEY = process.env.SUPABASE_ANON_KEY;
    const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const ADMIN_ID = process.env.OME_ADMIN_USER_ID;

    if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY || !ADMIN_ID) {
      throw new Error("Vercel 환경 변수가 설정되지 않았습니다.");
    }

    const token = (req.headers.authorization || "").replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({ error: "로그인이 필요합니다." });
    }

    const authResponse = await fetch(
      `${SUPABASE_URL}/auth/v1/user`,
      {
        headers: {
          apikey: ANON_KEY,
          Authorization: `Bearer ${token}`
        }
      }
    );

    if (!authResponse.ok) {
      return res.status(401).json({ error: "로그인 인증 실패" });
    }

    const user = await authResponse.json();
    const body = req.body || {};
    const action = body.action;
    const isAdmin = user.id === ADMIN_ID;

    // 접속 상태 기록
    if (action === "heartbeat") {
      const username =
        user.user_metadata?.username ||
        user.email?.split("@")[0] ||
        "사용자";

      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/online_users`,
        {
          method: "POST",
          headers: {
            apikey: SERVICE_KEY,
            Authorization: `Bearer ${SERVICE_KEY}`,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates"
          },
          body: JSON.stringify({
            user_id: user.id,
            username,
            last_seen: new Date().toISOString()
          })
        }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return res.status(200).json({ success: true, isAdmin });
    }

    // 관리자만 접속자 목록 조회
    if (action === "list") {
      if (!isAdmin) {
        return res.status(403).json({
          error: "관리자만 사용할 수 있습니다."
        });
      }

      const twoMinutesAgo = new Date(
        Date.now() - 2 * 60 * 1000
      ).toISOString();

      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/online_users?select=user_id,username,last_seen&last_seen=gte.${encodeURIComponent(twoMinutesAgo)}&order=last_seen.desc`,
        {
          headers: {
            apikey: SERVICE_KEY,
            Authorization: `Bearer ${SERVICE_KEY}`
          }
        }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const users = await response.json();

      return res.status(200).json({
        success: true,
        users
      });
    }

    // 관리자만 특정 사용자의 마지막 접속 시간 조회
    if (action === "detail") {
      if (!isAdmin) {
        return res.status(403).json({
          error: "관리자만 사용할 수 있습니다."
        });
      }

      const targetUserId = body.userId;

      if (
        typeof targetUserId !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(targetUserId)
      ) {
        return res.status(400).json({
          error: "사용자 ID가 올바르지 않습니다."
        });
      }

      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/online_users?select=user_id,username,last_seen&user_id=eq.${encodeURIComponent(targetUserId)}`,
        {
          headers: {
            apikey: SERVICE_KEY,
            Authorization: `Bearer ${SERVICE_KEY}`
          }
        }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const users = await response.json();

      return res.status(200).json({
        success: true,
        user: users[0] || null
      });
    }
    // 관리자 전용 사용자 질문 기록 조회
    if (action === "history") {
      if (!isAdmin) {
        return res.status(403).json({
          error: "관리자만 사용할 수 있습니다."
        });
      }

      const targetUserId = body.userId;

      if (
        typeof targetUserId !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(targetUserId)
      ) {
        return res.status(400).json({
          error: "사용자 ID가 올바르지 않습니다."
        });
      }

      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/chat_history?select=question,reply,created_at,conversation_id&user_id=eq.${encodeURIComponent(targetUserId)}&order=created_at.desc&limit=100`,
        {
          headers: {
            apikey: SERVICE_KEY,
            Authorization: `Bearer ${SERVICE_KEY}`
          }
        }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const history = await response.json();

      return res.status(200).json({
        success: true,
        history
      });
    }
    return res.status(400).json({
      error: "잘못된 요청입니다."
    });

  } catch (error) {
    console.error("Presence API 오류:", error);

    return res.status(500).json({
      error: error.message || "서버 오류"
    });
  }
};
