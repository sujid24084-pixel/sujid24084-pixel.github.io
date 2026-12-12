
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

    const validUserId = value =>
      typeof value === "string" &&
      /^[0-9a-f-]{36}$/i.test(value);

    async function supabaseRequest(path, options = {}) {
      const response = await fetch(
        `${SUPABASE_URL}${path}`,
        {
          ...options,
          headers: {
            apikey: SERVICE_KEY,
            Authorization: `Bearer ${SERVICE_KEY}`,
            ...(options.headers || {})
          }
        }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const text = await response.text();
      return text ? JSON.parse(text) : null;
    }

    function getUsername(account, record = null) {
      return (
        account.user_metadata?.username ||
        account.user_metadata?.full_name ||
        account.user_metadata?.name ||
        record?.username ||
        "이름 미등록"
      );
    }

    // ==============================
    // 접속 상태 기록
    // ==============================

    if (action === "heartbeat") {
      const username = getUsername(user);

      await supabaseRequest(
        "/rest/v1/online_users",
        {
          method: "POST",
          headers: {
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

      return res.status(200).json({
        success: true,
        isAdmin
      });
    }

    // ==============================
    // 사용자 쪽지 조회
    // 일반 사용자도 자기 쪽지만 조회 가능
    // ==============================

    if (action === "getMessages") {
      const messages = await supabaseRequest(
        `/rest/v1/admin_messages?select=id,message,created_at,read_at&user_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc&limit=50`
      );

      return res.status(200).json({
        success: true,
        messages: messages || []
      });
    }

    // ==============================
    // 사용자 쪽지 읽음 처리
    // ==============================

    if (action === "markMessagesRead") {
      const messageIds = Array.isArray(body.messageIds)
        ? body.messageIds.filter(validUserId)
        : [];

      if (!messageIds.length) {
        return res.status(400).json({
          error: "쪽지 ID가 필요합니다."
        });
      }

      const idFilter = messageIds
        .map(id => `"${id}"`)
        .join(",");

      await supabaseRequest(
        `/rest/v1/admin_messages?id=in.(${idFilter})&user_id=eq.${encodeURIComponent(user.id)}&read_at=is.null`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Prefer: "return=minimal"
          },
          body: JSON.stringify({
            read_at: new Date().toISOString()
          })
        }
      );

      return res.status(200).json({
        success: true
      });
    }

    // ==============================
    // 관리자 권한 확인
    // ==============================

    if (!isAdmin) {
      return res.status(403).json({
        error: "관리자만 사용할 수 있습니다."
      });
    }

    // ==============================
    // 관리자 쪽지 전송
    // 온라인 / 오프라인 모두 가능
    // ==============================

    if (action === "sendMessage") {
      const targetUserId = body.userId;
      const message = String(body.message || "").trim();

      if (!validUserId(targetUserId)) {
        return res.status(400).json({
          error: "사용자 ID가 올바르지 않습니다."
        });
      }

      if (!message) {
        return res.status(400).json({
          error: "쪽지 내용을 입력해 주세요."
        });
      }

      if (message.length > 2000) {
        return res.status(400).json({
          error: "쪽지는 2000자까지 보낼 수 있습니다."
        });
      }

      // 실제 가입된 계정인지 확인
      const accountResponse = await fetch(
        `${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`,
        {
          headers: {
            apikey: SERVICE_KEY,
            Authorization: `Bearer ${SERVICE_KEY}`
          }
        }
      );

      if (!accountResponse.ok) {
        return res.status(404).json({
          error: "대상 사용자를 찾을 수 없습니다."
        });
      }

      // 온라인 여부와 관계없이 저장
      const inserted = await supabaseRequest(
        "/rest/v1/admin_messages",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Prefer: "return=representation"
          },
          body: JSON.stringify({
            user_id: targetUserId,
            message
          })
        }
      );

      return res.status(200).json({
        success: true,
        message: "쪽지를 보냈습니다.",
        data: inserted?.[0] || null
      });
    }

    // ==============================
    // 온라인 사용자 목록
    // ==============================

    if (action === "list") {
      const twoMinutesAgo = new Date(
        Date.now() - 2 * 60 * 1000
      ).toISOString();

      const users = await supabaseRequest(
        `/rest/v1/online_users?select=user_id,username,last_seen&last_seen=gte.${encodeURIComponent(twoMinutesAgo)}&order=last_seen.desc`
      );

      return res.status(200).json({
        success: true,
        users: users || []
      });
    }

    // ==============================
    // 온라인 및 오프라인 사용자 검색
    // ==============================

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

      const onlineRecords = await supabaseRequest(
        "/rest/v1/online_users?select=user_id,username,last_seen"
      );

      const onlineMap = new Map(
        (onlineRecords || []).map(item => [item.user_id, item])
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

    // ==============================
    // 특정 사용자 상세정보
    // ==============================

    if (action === "detail") {
      const targetUserId = body.userId;

      if (!validUserId(targetUserId)) {
        return res.status(400).json({
          error: "사용자 ID가 올바르지 않습니다."
        });
      }

      const users = await supabaseRequest(
        `/rest/v1/online_users?select=user_id,username,last_seen&user_id=eq.${encodeURIComponent(targetUserId)}`
      );

      const target = users?.[0] || null;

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

    // ==============================
    // 특정 사용자 질문 및 답변 기록
    // ==============================

    if (action === "history") {
      const targetUserId = body.userId;

      if (!validUserId(targetUserId)) {
        return res.status(400).json({
          error: "사용자 ID가 올바르지 않습니다."
        });
      }

      const history = await supabaseRequest(
        `/rest/v1/chat_history?select=question,reply,created_at,conversation_id&user_id=eq.${encodeURIComponent(targetUserId)}&order=created_at.desc&limit=100`
      );

      return res.status(200).json({
        success: true,
        history: history || []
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
