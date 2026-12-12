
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

    // 사용자 이름 가져오기
    function getUsername(account, record = null) {
      return (
        account.user_metadata?.username ||
        account.user_metadata?.full_name ||
        account.user_metadata?.name ||
        record?.username ||
        "이름 미등록"
      );
    }

    // 접속 상태 기록
    if (action === "heartbeat") {
      const username =
        user.user_metadata?.username ||
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        "이름 미등록";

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

    // 관리자 권한 확인
    if (!isAdmin) {
      return res.status(403).json({
        error: "관리자만 사용할 수 있습니다."
      });
    }

    // 온라인 사용자 목록
    if (action === "list") {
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

      return res.status(200).json({
        success: true,
        users: await response.json()
      });
    }

    // 온라인 및 오프라인 사용자 검색
    if (action === "search") {
      const query = String(body.query || "").trim().toLowerCase();

      if (!query) {
        return res.status(400).json({
          error: "검색어를 입력해 주세요."
        });
      }

      let allUsers = [];
      let page = 1;

      while (page <= 100) {
        const response = await fetch(
          `${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=100`,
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

        const data = await response.json();
        const batch = data.users || [];

        allUsers = allUsers.concat(batch);

        if (batch.length < 100) break;

        page++;
      }

      const onlineResponse = await fetch(
        `${SUPABASE_URL}/rest/v1/online_users?select=user_id,username,last_seen`,
        {
          headers: {
            apikey: SERVICE_KEY,
            Authorization: `Bearer ${SERVICE_KEY}`
          }
        }
      );

      if (!onlineResponse.ok) {
        throw new Error(await onlineResponse.text());
      }

      const onlineRecords = await onlineResponse.json();

      const onlineMap = new Map(
        onlineRecords.map(item => [item.user_id, item])
      );

      const now = Date.now();

      const results = allUsers
        .map(account => {
          const record = onlineMap.get(account.id);
          const username = getUsername(account, record);
          const email = account.email || "";
          const lastSeen = record?.last_seen || null;

          return {
            user_id: account.id,
            username,
            email,
            last_seen: lastSeen,
            isOnline: lastSeen
              ? now - new Date(lastSeen).getTime() < 2 * 60 * 1000
              : false
          };
        })
        .filter(account =>
          account.username.toLowerCase().includes(query) ||
          account.email.toLowerCase().includes(query)
        )
        .slice(0, 50);

      return res.status(200).json({
        success: true,
        users: results
      });
    }

    // 특정 사용자 상세정보
    if (action === "detail") {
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
      const target = users[0] || null;

      return res.status(200).json({
        success: true,
        user: target
          ? {
              ...target,
              isOnline:
                Date.now() - new Date(target.last_seen).getTime() <
                2 * 60 * 1000
            }
          : null
      });
    }

    // 특정 사용자 질문 및 답변 기록
    if (action === "history") {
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

      return res.status(200).json({
        success: true,
        history: await response.json()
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
