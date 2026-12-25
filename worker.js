export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);
    if (url.pathname !== "/api/chat" || request.method !== "POST") {
      return Response.json({ error: "Not found" }, { status: 404, headers: cors });
    }
    if (!env.OPENAI_API_KEY) return Response.json({ error: "服务端尚未配置 OPENAI_API_KEY" }, { status: 500, headers: cors });
    try {
      const body = await request.json();
      const chat = String(body.chat || "").slice(0, 12000);
      const context = String(body.context || "").slice(0, 2000);
      const tone = String(body.tone || "自然真诚").slice(0, 40);
      const userContent = [];
      const prompt = `你是“会聊天AI”，一位尊重边界、自然真诚的中文沟通助手。请基于用户提供的聊天记录与背景，帮助用户组织合适回复。不要声称能确定对方真实心理；将推测标为可能性。不要鼓励操控、欺骗、骚扰或施压，尊重拒绝和边界。风格：${tone}。背景：${context || "未提供"}。聊天记录：${chat || "请先从图片识别聊天内容"}。请用简体中文输出严格 JSON，格式为 {"analysis":"简短分析对话语气、可观察信号和不确定性，约80-150字","replies":["回复1","回复2","回复3","回复4","回复5"]}。回复要有差异、像真人说话，不要过度油腻，不要编造用户经历。`;
      userContent.push({ type: "input_text", text: prompt });
      if (typeof body.image === "string" && body.image.startsWith("data:image/") && body.image.length < 7_000_000) {
        userContent.push({ type: "input_image", image_url: body.image, detail: "high" });
      }
      const apiResponse = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "Authorization": `Bearer ${env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: env.OPENAI_MODEL || "gpt-4.1-mini",
          input: [{ role: "user", content: userContent }],
          max_output_tokens: 900
        })
      });
      const payload = await apiResponse.json();
      if (!apiResponse.ok) {
        return Response.json({ error: payload.error?.message || "OpenAI 请求失败" }, { status: apiResponse.status, headers: cors });
      }
      const text = (payload.output || []).flatMap(x => x.content || []).filter(x => x.type === "output_text").map(x => x.text).join("\n");
      let parsed;
      try {
        const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
        parsed = JSON.parse(clean);
      } catch {
        return Response.json({ error: "模型返回格式异常，请重试" }, { status: 502, headers: cors });
      }
      return Response.json({ analysis: parsed.analysis || "", replies: Array.isArray(parsed.replies) ? parsed.replies.slice(0, 5) : [] }, { headers: { ...cors, "Cache-Control": "no-store" } });
    } catch (e) {
      return Response.json({ error: "请求处理失败：" + e.message }, { status: 500, headers: cors });
    }
  }
};