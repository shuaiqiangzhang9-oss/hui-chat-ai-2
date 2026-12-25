会聊天 AI 2.0（OpenAI API + Cloudflare Workers 测试版）
=====================================================

项目结构
- public/index.html：手机网页前端
- worker/worker.js：后端代理，OpenAI API Key 只放在服务器端
- worker/wrangler.toml：Cloudflare Workers 配置

重要说明
1. “免费测试”不等于 OpenAI API 免费。API 按实际 token / 图片用量计费，ChatGPT Plus/Free 订阅不包含 API 额度。
2. Cloudflare Workers 有免费额度，但额度、限制和政策可能调整；部署前查看官方价格页。
3. 不要把 OpenAI API Key 写进 index.html、发给别人或提交到 GitHub。
4. 本版本允许匿名调用演示端点，正式公开前必须增加身份验证、速率限制、用量限制和滥用防护；否则可能被他人盗刷 API 费用。
5. 上传截图前请遮挡姓名、头像、电话、地址等个人信息，并确保有权分享对话。图片会发送给 OpenAI 处理。

部署步骤（电脑操作更方便）
A. 准备
- 注册 Cloudflare 账号并登录
- 安装 Node.js（LTS）和 Wrangler CLI
- 注册 OpenAI API 平台账号，建立 API Key，并在 API 平台设置预算/用量提醒
- 注意：ChatGPT 订阅和 API 账单分开

B. 部署后端（Cloudflare Workers）
1. 在电脑上解压项目压缩包，进入 worker 文件夹。
2. 安装 Wrangler：npm install -g wrangler
3. 登录：wrangler login
4. 设置密钥（不要加引号）：wrangler secret put OPENAI_API_KEY
   按提示粘贴你的 OpenAI API Key。
5. 部署：wrangler deploy
6. 终端会显示 Worker URL，例如 https://hui-chat-ai-api.<你的子域>.workers.dev
7. 复制这个 URL，填到网页“连接设置”的服务地址中。

C. 发布网页前端（Cloudflare Pages）
1. 在 Cloudflare Dashboard 创建 Pages 项目，选择上传静态资源/Direct Upload（界面名称可能变化）。
2. 上传 public 文件夹中的 index.html 所在静态站点文件。
3. 发布后获得网页 URL，用 iPhone Safari 打开。
4. 网页连接设置里填入上一步的 Worker URL，保存即可测试。

D. 本地先预览网页
- 进入 public 文件夹
- 用任意静态文件服务器预览，例如：npx serve .
- 不建议直接 file:// 打开后测试截图/网络请求；用 HTTPS 网站地址更稳。

E. 验收
- 粘贴几轮对话，选风格，点“AI 分析并生成 5 条回复”
- 上传已去除隐私信息的聊天截图，确认模型可识别
- 测试空输入、超大图片、错误服务地址
- 在 OpenAI 使用量页面检查消耗

下一步上线前必做
- 给 Worker 增加用户登录或访问令牌（不能把全局秘密硬编码在公开前端）
- 增加每用户限额、IP/用户速率限制、每日预算告警
- 限制图片格式/尺寸和请求体大小
- 配置 CORS 为你的 Pages 域名，而不是 *
- 加入隐私政策、删除机制和明确的上传告知
- 不要把它描述成能准确读心；仅分析文本可观察到的沟通信号

遇到问题时，把报错文字（不要发送 API Key）发给 ChatGPT。
