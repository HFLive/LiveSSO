# 开发日志

本文件按日期追加已经发生的开发事实、关键问题和验证结果。当前状态不要从日志推断，应读取 [development-progress.md](./development-progress.md)。

## 2026-09-28 — 联合身份展示

- 新增管理员设置的可选身份标签和真名、迁移、管理界面及资料页展示；Directory 扩展这两个字段，资料变更通过可靠 outbox 通知接入应用重新读取。
- 隔离 PostgreSQL 16 上从空库应用 9 项 migration 成功；`pnpm validate` 通过 64 项单元测试，管理员资料/用户名集成测试 6 项、Directory 集成测试 6 项通过；临时独立安全配置下 `pnpm build` 和完整 OIDC 授权码 smoke 通过。
- 本机真实浏览器用 disposable 管理员验证管理表单以 Enter 保存标签、资料页读取更新值，390px 与 1280px 资料页无横向溢出；该验证不代表生产同步已完成。
- 本地 PostgreSQL 首次连接缺少显式用户名导致 Prisma schema engine 报空错误，补入本机 disposable 用户后成功；未使用生产数据库。

## 2026-08-09 — Phase 0/1 初始化

### 方向确认

- 官方域名和 OIDC issuer 确认为 `https://auth.hsfz.live`。
- 平台限定为 HFLive 内部/批准项目，不开放公共注册或第三方动态 client。
- 确认用户名或邮箱 + 密码为主登录路径，风险登录未来追加邮箱 OTP。
- 确认 PostgreSQL-only、Vercel 官方部署与 Docker 自部署两条路径。
- 确认 LiveBoard 将保留本地会话和应用角色，并在未来增加 `local | hybrid | hflive_oidc`。

### 工程实现

- 初始化 Next.js App Router、React、TypeScript、pnpm 工程。
- 接入 Better Auth、username、JWT/JWKS 和 OAuth Provider。
- 接入 Prisma 7 PostgreSQL driver adapter，生成并应用初始 migration。
- 建立根域 OIDC discovery、OAuth metadata、认证 catch-all 和健康检查。
- 实现用户名/邮箱单输入框登录和 consent 基础界面。
- 增加初版深色科技风 token、安全响应头和 robots noindex。
- 增加 Vercel、standalone Docker、PostgreSQL、MinIO、Mailpit 和 migrator 配置。
- 增加初始唯一用户脚本和完整 OIDC smoke 脚本。

### 验证中发现并修正

- pnpm 11 阻止依赖构建脚本：建立最小 `allowBuilds` 清单，没有全局放开脚本。
- TypeScript 7 与当前 typescript-eslint 不兼容：固定到 TypeScript 6.0.3。
- ESLint 10 与当前 React lint plugin 不兼容：固定到 ESLint 9.39.5。
- Next.js watcher 在本机触发 `EMFILE`：开发命令启用 `WATCHPACK_POLLING=true`。
- OAuth Provider 默认 issuer 包含 `/api/auth`：通过 JWT 配置明确固定站点根域 issuer。
- Docker slim 缺少 OpenSSL：基础镜像安装运行所需 OpenSSL。
- `.pnpm-store` 导致 Docker context 约 848 MB：补充 `.dockerignore`，复测降至小体积增量。
- Docker app 与首次生成 JWKS 使用不同 secret，导致私钥解密失败：Compose 改为统一读取 `BETTER_AUTH_SECRET`。
- 初版 Compose 不自动迁移数据库：增加一次性 migrator，并让 app 等待迁移成功。

### 验收结果

- username 和 email 登录均实际成功。
- OIDC authorization code + PKCE、state、nonce、consent、access/id/refresh token 和 claims 实际通过。
- `pnpm validate`、`pnpm build`、Docker image build 通过。
- migrator 退出码 0，standalone app readiness 返回 HTTP 200。
- 登录用户创建 OAuth client 被拒绝，符合当前默认关闭管理面的策略。
- 浏览器检查首页和登录页无横向溢出或控制台错误。

## 2026-08-09 — Phase 2 安全与领域数据

### 目标

- 冻结管理员权限、邀请、受信设备、风险 challenge、审计、头像元数据和 outbox 模型。
- 把一次性消费、失败计数和事件投递并发语义放入 PostgreSQL。
- 建立敏感值摘要、保留期和关键管理员操作审计契约。

### 实现

- `User` 增加默认 `USER` 的 `platformRole`，数据层角色变更会锁定 actor、验证 `ADMIN` 并记录成功或拒绝审计。
- 增加 `Invitation`、`TrustedDevice`、`LoginChallenge`、`AuditEvent`、`ProfileAsset` 和 `OutboxEvent` 模型及枚举、索引、外键和 check constraint。
- 邀请按规范化邮箱限制一个 pending 记录；邀请和 challenge 通过条件更新只消费一次。
- challenge 失败计数以单条 SQL 原子递增并在上限锁定。
- outbox 使用幂等键、`FOR UPDATE SKIP LOCKED`、有界租约、尝试上限、重试和死信状态。
- 审计事件禁止更新，只有超过 `expiresAt` 才允许删除；actor/subject/client ID 保存为不可变快照。
- 增加用途隔离 HMAC-SHA-256 摘要工具；生产环境强制独立 `SECURITY_HASH_SECRET`。
- 增加 Phase 2 数据参考和 `pnpm test:db` 真实 PostgreSQL 集成测试。

### 关键决定或问题

- 并发测试清理用户时发现已接受邀请的 `SET NULL` 与终态约束冲突，修正为以 `acceptedAt` 保留终态事实。
- 审计用户外键会在账号删除时改写追加式历史，因此移除审计外键，只保留 UUID 快照和查询索引。
- Compose 的必填变量插值会阻断 dependency-only 命令，改为由生产应用 env schema 在 app 真正启动时校验摘要 secret。
- 本地 `.env` 未配置新 secret 时，普通 `pnpm build` 按契约拒绝；使用一次性构建占位值验证通过，未修改本地 secret 文件。

### 验证

- 已有 Phase 1 PostgreSQL 数据库原地应用 3 个 Phase 2 migration 通过；全新临时数据库应用全部 4 个 migration 通过。
- `pnpm test:db`：真实 PostgreSQL 并发测试通过。
- `pnpm validate`：通过，6 个普通测试通过，数据库集成套件在该命令中按设计跳过。
- `SECURITY_HASH_SECRET=<build-only> pnpm build`：通过。
- Docker app/migrator 镜像构建通过；容器 migrator 在空库应用全部 migration 后退出 0。
- 新 app 镜像连接空库启动，`/api/health/ready` 返回 `200` 与 `database=connected`。

### 遗留事项

- Phase 3 实现邀请/首次密码、邮件 OTP、风险规则和 30 天受信设备业务流程与界面。
- Phase 4 实现 outbox 投递 worker、Directory API 和客户端管理流程。

## 2026-08-09 — Phase 3 邀请制账号与邮件

### 目标

- 完成管理员邀请、首次设置密码、单输入框登录、邮件 OTP、找回密码和安全提醒。
- 落实可解释风险规则、30 天受信设备、枚举保护和数据库暴力尝试限制。
- 提供登录、验证、邀请、恢复和统一错误页面。

### 实现

- 增加 Better Auth 自定义风险认证端点，关闭可绕过风险层的原始密码登录和公开注册端点。
- 邀请固定创建普通用户，7 天有效；邀请接受在事务中创建 Better Auth credential account 并原子消费 token。
- 新设备、近期失败、异常频率、IP 与 User-Agent 变化触发 10 分钟邮件 OTP；验证成功后才创建会话，可保存 30 天受信设备。
- 增加 `AccountStatus` 和 migration；停用账号与不存在账号、错误密码返回统一错误。
- 增加 SMTP/Mailpit 与通用 HTTP API 邮件 transport、密码恢复、全会话撤销和安全提醒。
- 增加 Phase 3 页面、移动端样式、`test:phase3` 真实 PostgreSQL + Mailpit 集成测试，并更新 OIDC smoke 使用受保护登录端点。

### 关键决定或问题

- 风险登录必须在 OTP 完成前不创建会话，因此由业务端点直接验证 credential，并仅在普通路径或 challenge 原子消费后调用 Better Auth 会话能力。
- 自部署可明确关闭邮件：邀请/恢复不可用，风险登录记录 `mailDegraded` 后继续；官方生产仍由 env schema 强制邮件可用。
- 安全提醒发送失败不能让已经成功的账号创建、密码重置或登录伪装成失败，因此提醒采用不回滚主安全操作的尽力投递；首次邀请和 OTP 发送失败仍会阻断对应流程。

### 验证

- `pnpm validate`：通过，普通套件 9 项通过，数据库专项按设计跳过。
- `SECURITY_HASH_SECRET=<build-only> pnpm build`：通过，13 个页面/路由完成生产构建。
- `pnpm db:deploy`：已有 PostgreSQL 原地应用第 5 个 migration；`pnpm test:db` 4 项通过。
- `pnpm test:phase3`：5 项通过，覆盖受信设备直登、风险 OTP、枚举一致、数据库限流和公开注册关闭。
- `pnpm oidc:smoke`：更新后的风险认证入口完成 authorization code + PKCE、consent、token 与 claims 回归。
- Docker app/migrator 新镜像构建通过；migrator 识别 5 个 migration 并退出 0；readiness 200；公开注册端点 404。
- 浏览器在 1280×720 和 390×844 检查登录、OTP、邀请、恢复和错误页面，无横向溢出或控制台错误；原生控件均在默认 Tab 顺序中。

### 遗留事项

- Phase 4 实现 client/用户/审计管理、Directory API 和可靠 outbox 投递。
- Phase 5 完成头像对象存储与官方/自部署正式环境验收。

## 2026-08-09 — Phase 4 内部应用管理

### 目标

- 完成管理员 client 生命周期、用户状态和审计控制面。
- 提供最小权限 Directory API 与可靠、可验签的账号事件。
- 验收未审批 client、错误 redirect URI、越权 scope 和 secret 一次性展示边界。

### 实现

- `OauthClient` 增加显式审批状态、审批人和时间；数据库约束要求未审批 client 必须停用。新增一对一 `ClientWebhook`，签名 secret 使用 AES-256-GCM 加密。
- `/admin` 和 `/api/admin/*` 支持 client 创建、回调/scope 维护、停用/恢复、secret 轮换、用户状态和最近审计。OAuth secret 只在创建/轮换响应中出现，数据库只保存 SHA-256 摘要。
- 授权端点在登录前校验审批、停用状态、精确 redirect URI 与 scope。配置修改、停用和轮换撤销相应 token；配置修改同时撤销旧 consent。
- 增加 `directory:user:read` 与 `directory:user:status`，仅接受 `client_credentials` access token；拒绝 authorization-code 用户 token。
- 用户停用在事务中撤销全局 session，并为每个订阅 client 生成独立 outbox。worker 使用 Phase 2 租约/重试/死信原语、10 秒超时、禁止重定向和时间戳 HMAC 签名。
- Vercel 增加每分钟 cron；生产要求 `OUTBOX_WORKER_SECRET` 或平台 `CRON_SECRET`。增加 Phase 4 参考文档与可自清理的 OIDC smoke fixture。

### 关键决定或问题

- OAuth Provider 的 M2M access token 在当前配置下默认是 opaque token，不应假设总是 JWT。Directory 鉴权同时覆盖数据库摘要 opaque token 与 EdDSA JWT，并在两条路径都重新检查 client、scope、期限和服务主体边界。
- 首次浏览器验收捕获 React hydration 错误：容器 SSR 与浏览器默认时区不同导致审计时间文本不一致。改为显式 `Asia/Shanghai` 格式化后复测无控制台错误。
- 第一次 Docker 构建暴露 smoke 脚本动态 import 带 `.ts` 后缀与容器 TypeScript 配置不兼容；修正为无扩展名 import，宿主与容器构建均通过。

### 验证

- 现有 PostgreSQL 原地应用第 6 个 migration；`pnpm test:db` 4 项通过。
- `pnpm validate`：9 项普通测试通过；`pnpm test:phase3` 5 项和 `pnpm test:phase4` 4 项通过。
- 生产构建与 Docker app/migrator 镜像构建通过；migrator 识别 6 个 migration 后退出 0；readiness 返回 `200` 与 `database=connected`。
- `pnpm oidc:smoke:phase4` 使用自动创建并清理的用户/client 完成 authorization code + PKCE、consent、token 与 claims 回归。
- 浏览器 1280×720 和 390×844 检查 `/admin`：页面无横向溢出；移动表格 `overflow-x:auto`；表单错误可读；修正后无新增控制台错误。

### 遗留事项

- Phase 5 实现头像裁切、对象存储、版本化 URL，并完成 Vercel/R2 与 Docker/MinIO 正式部署验收。

## 2026-08-09 — Phase 5 头像与自部署验收

### 目标

- 完成头像上传、裁切、服务端格式校验、对象存储和版本化资料 URL。
- 接通 `user.profile.changed` 审计/outbox，并验证 Docker + PostgreSQL + MinIO 路径。
- 建立 PostgreSQL 与对象 bucket 的一致备份、隔离恢复和回滚操作手册。

### 实现

- 新增 `/profile` 与头像上传/读取 API；浏览器提供缩放和横纵裁切控制，服务端使用 Sharp 重新解码并统一生成 512×512 WebP。
- S3 兼容存储适配 R2/MinIO；bucket 保持私有，`User.image` 使用同源版本化 API URL，响应使用 immutable cache。
- 头像替换复用 `ProfileAsset` 状态机；激活时锁定用户、替换旧版本、写入审计，并为每个订阅 client 创建独立资料事件。
- 官方生产环境强制启用对象存储并校验完整 S3 配置；自部署允许明确降级。
- Compose 增加幂等 `minio-init`，并用独立 `APP_S3_ENDPOINT` 区分宿主机 `localhost:59000` 与容器 `minio:9000`。
- 增加 Phase 5 专项真实集成测试、资料/部署参考和备份恢复操作手册。

### 关键决定或问题

- 第一次浏览器上传失败暴露宿主机 S3 endpoint 被原样注入容器；容器中的 `localhost` 指向 app 本身，因此改用 Compose 专用 endpoint 变量。
- 第一次宿主机备份演练暴露 MinIO 必须启用 path-style；补充 `S3_FORCE_PATH_STYLE=true` 后真实 SDK 写入和清理通过。
- 测试清理不能删除未到保留期的追加式审计事件；专项测试保留审计快照，只清理自己创建的用户、client、outbox 和对象。

### 验证

- `pnpm validate`：11 项普通测试通过，专项按开关跳过。
- `pnpm test:phase5`：2 项通过；真实 PostgreSQL + MinIO 验证 PNG/JPEG 解码、512×512 WebP、对象读回、版本替换、用户 URL 和按 client 资料事件。
- `pnpm build` 与 Compose app/migrator 镜像构建通过；migrator 与 minio-init 退出 0，readiness 返回 200。
- `pnpm oidc:smoke:phase4`：authorization code + PKCE、state、nonce、consent、token、refresh token 与关键 claims 回归通过。
- 浏览器真实上传通过；键盘滑杆、成功/错误状态、390×844 无横向溢出且无控制台错误；头像响应为 200、WebP、512×512、immutable cache。
- PostgreSQL custom dump 与 MinIO mirror 恢复到隔离数据库/bucket；源/恢复用户数均为 3、头像元数据均为 2，两个对象均恢复。隔离资源和测试对象已删除。
- 重启 PostgreSQL 与 MinIO 容器后用户数保持 2，disposable 对象内容一致，app readiness 仍为 200；对象随后删除。

### 遗留事项

- 当前工作区没有 Vercel、托管 PostgreSQL、R2 和生产邮件 API 的授权配置，因此官方真实环境验收尚未执行。Phase 5 不能标记全部完成，也不能开始生产上线。
- 获得官方资源后按 Phase 5 参考清单执行 migration、邮件、头像、OIDC/Directory `picture` 和 webhook 全链路验收。

## 2026-08-09 — GitHub CI 与仓库治理

### 目标

- 为新发布的 `HFLive/LiveSSO` 建立最小权限 CI、依赖更新、安全报告和评审入口。
- 让普通校验、真实依赖集成测试和容器构建在 pull request 上自动回归。

### 实现

- 增加 `validate-and-build`、`integration`、`container-build` 三个 GitHub Actions job；工作流只有 contents read 权限。
- 仅使用 GitHub 官方 `checkout` 与 `setup-node` v7 Action，并固定完整 commit SHA；pnpm 由 Corepack 锁定到 11.7.0。
- 集成 job 使用 disposable PostgreSQL、MinIO、Mailpit 和 volume，应用正式 migration 后运行 Phase 2–5 专项。
- 增加 pnpm/GitHub Actions 每周 Dependabot 更新、CODEOWNERS、中文 PR 模板和私密漏洞报告策略。
- README 增加 CI 状态和安全入口；开发文档同步仓库、CI 与私有 Free 分支保护限制。

### 验证

- CI 与 Dependabot YAML 可由本地 YAML parser 读取；Compose 配置校验通过，`minio-init` 实际退出 0。
- `pnpm validate`：11 项普通测试通过，专项按开关跳过。
- 生产构建通过，20 个 Next.js 路由完成生成。
- Draft PR #1 首轮 GitHub Actions 中，`validate-and-build` 与 `container-build` 通过；`integration` 因全新 runner 未生成 Prisma Client 而失败。
- 已在集成任务安装依赖后增加 `pnpm db:generate`，并把两个官方 Action 更新到当前 v7 稳定版本的完整 SHA。
- 修正后本地 Prisma Client 生成、YAML 解析、Compose 配置及 Phase 2–5 四组真实集成测试全部通过。
- Draft PR #1 第二轮 GitHub Actions（run `31306012397`）三项全部通过：`integration` 1 分 14 秒、`validate-and-build` 1 分 22 秒、`container-build` 1 分 53 秒。

### 遗留事项

- 私有 GitHub Free 仓库无法启用 branch protection/ruleset；当前以 CODEOWNERS、Draft PR 和人工评审约定补足，升级 Team 或公开后再启用强制规则。

## 2026-08-09 — 依赖安全基线

### 目标

- 处理仓库启用 Dependabot 后发现的 16 个 npm 告警，同时避免为清零告警把认证核心直接升级到预发布版本。

### 实现

- 移除代码、脚本和文档均未使用的 `@better-auth/cli@1.4.21`；继续使用 Prisma CLI 管理当前手写并审查的 schema 与 migration。
- 锁文件删除该 CLI 带入的旧 Better Auth、Drizzle ORM、Lodash 和相关工具链，共减少 66 个安装包。
- OAuth Provider 显式固定单一 `validAudiences: [BETTER_AUTH_URL]`；Directory JWT 校验继续只接受 issuer audience。
- Dependabot 忽略 `@types/node` 主版本更新但继续接收 24.x minor/patch，避免 Node.js 22 项目被自动升级到 Node 26 类型基线。

### 关键决定或问题

- `@better-auth/oauth-provider@1.6.26` 的 GHSA-p2fr-6hmx-4528 仅在 1.7 beta/RC 中修复，且升级需要 schema migration 和 claims API 变更，本轮不采用预发布认证依赖。
- 当前部署不配置多 audience，资源服务也不依赖客户端选择的 `resource` 做授权；按公告 workaround 固定单一 audience，并保留告警直至稳定版修复可用。

### 验证

- 移除前 `pnpm audit` 为 1 critical、9 high、4 moderate、1 low；移除后仅剩上述 1 个 moderate runtime 告警。
- `pnpm install --frozen-lockfile`、`pnpm validate` 和使用一次性构建占位 secret 的生产构建通过；20 个 Next.js 路由完成生成。
- Phase 4 真实集成测试通过，并新增非白名单 `resource` 被 400 拒绝、M2M opaque token 继续通过 Directory 最小权限校验的回归断言。
- 在独立 3100 端口运行新生产构建，完整 OIDC authorization code + PKCE、state、nonce、consent、token、refresh token 与 claims smoke 通过；临时服务已停止。
- migrator 与 app Docker 镜像实际构建通过，容器内 frozen lockfile 安装和供应链策略检查通过。

### 遗留事项

- Better Auth 1.7 稳定版发布后，单独评估 schema migration、`customAccessTokenClaims` API、授权码/刷新令牌 resource 绑定和回滚，再关闭 GHSA-p2fr-6hmx-4528。

## 2026-08-09 — Hobby 官方部署调度方案

### 目标

- 在不升级 Vercel Pro 的前提下保留可靠事件每分钟分发，并解除 Hobby 部署对高频原生 Cron 的限制。

### 实现

- 从 `vercel.json` 移除 Hobby 不支持的每分钟 Cron。
- 增加 Cloudflare Worker Cron 配置，每分钟以 HTTPS `POST` 和 Bearer secret 调用既有 outbox worker 端点。
- Worker 强制 HTTPS、禁止跟随重定向，失败时只暴露 HTTP 状态码，不读取响应正文或记录 secret。
- 更新 Phase 4/5 契约和进度，明确 Vercel 与 Cloudflare Worker 必须注入同一个独立 `OUTBOX_WORKER_SECRET`。

### 关键决定或问题

- Vercel Hobby 仅支持低频原生 Cron，不能满足当前每分钟 outbox 契约；外部调度只替换触发器，不改变数据库租约、重试、dead letter 或 webhook 签名语义。
- Cloudflare Worker Free 每分钟约 1,440 次调用，低于当前免费请求配额；生产验收仍需检查实际 invocation 和 outbox 状态。

### 验证

- `pnpm validate` 通过：Lint、类型检查和常规测试均成功；新增 3 个 Worker 测试覆盖 Bearer 请求、HTTPS 限制、禁止重定向和不读取失败响应正文。
- 使用一次性构建占位 secret 的 `pnpm build` 通过，20 个页面/路由完成生产构建；未配置生产专用摘要和 worker secret 时构建继续按安全门禁失败。
- Wrangler 4.120.0 `deploy --dry-run` 通过，正确识别 `AUTH_ORIGIN` binding，未创建远程 Worker 或触发器。
- Vercel 部署与 Cloudflare Cron 真实触发仍待验收。

### 遗留事项

- 正式域名可用且 Vercel 环境变量生效后部署 Worker，并记录首次成功调度证据。

## 2026-08-09 — Vercel 与 Docker 双构建产物

### 目标

- 修复 Vercel 首次部署在收集 Next.js tracing 产物时缺少 `.next/next-server.js.nft.json` 的构建错误，同时保留 Docker standalone 镜像。

### 实现

- Vercel 平台或 `DEPLOYMENT_MODE=official` 构建交由 Vercel Next.js 框架集成生成函数产物，不再强制 `output: "standalone"`。
- 非 Vercel/self-hosted 构建继续生成 `.next/standalone`，Dockerfile runner stage 无需改变。

### 关键决定或问题

- Vercel 首次构建已完成 Next.js 编译，但平台收集阶段读取不存在的 standalone tracing 清单并以 `ENOENT` 失败；数据库 migration 已在部署前成功应用，不属于本次错误原因。
- 两类部署共享业务代码，但使用各自原生的打包产物，避免 Vercel 函数收集器与 Docker standalone 目录互相干扰。

### 验证

- `VERCEL=1 DEPLOYMENT_MODE=official` 的生产构建通过，20 个页面/路由生成完成；`.next/standalone` 不存在且 `.next/next-server.js.nft.json` 存在。
- `DEPLOYMENT_MODE=self_hosted` 的生产构建通过，`.next/standalone` 与 server tracing 清单均存在。
- `pnpm validate` 通过：Lint、类型检查和常规测试均成功。
- `docker build -t hflive-auth:vercel-output-fix .` 通过，runner stage 成功复制 standalone 与静态产物；仅报告既有 build-only 占位 ENV 的 Docker secret lint 警告，不包含生产 secret。
- 真实 Vercel 重新部署仍待验收。

### 遗留事项

- 修复合并并同步个人 fork 后重新部署，记录 deployment URL 与 readiness。

## 2026-08-09 — 初始平台管理员闭环

### 目标

- 修复角色模型加入后 bootstrap 用户仍继承默认 `USER`、导致空生产实例没有任何管理员的阻塞缺陷。

### 实现

- 将空数据库 bootstrap 明确为唯一初始 `ADMIN` 创建路径；邀请、JIT 和普通用户默认角色不变。
- 使用 PostgreSQL transaction advisory lock 串行化“空数据库”检查，防止两个初始化进程并发创建多个管理员。
- 在同一事务写入 `platform.admin.bootstrap` SYSTEM/CRITICAL 审计，保留 400 天；成功日志不再输出用户名或邮箱。
- 更新初始化说明、Phase 2 角色不变量和 Phase 5 当前状态。

### 关键决定或问题

- 正式域名、readiness、OIDC discovery 和 JWKS 已通过真实生产只读检查，但在此修复合并前不会创建生产用户。

### 验证

- 新增 2 个单元测试，覆盖 advisory lock 先于空库检查、显式 `ADMIN`、SYSTEM/CRITICAL 审计和已有用户拒绝；`pnpm validate` 全部通过，共 16 个常规测试成功。
- 在独立临时 PostgreSQL 数据库应用 6 个 migration 后执行真实 bootstrap，验证结果为 `ADMIN|platform.admin.bootstrap|SYSTEM|CRITICAL`；第二次执行按设计失败，临时数据库已删除。
- 首次临时验证发现 Prisma 7 driver adapter 不能反序列化 advisory lock 的 `void` 返回列；查询改为保留锁副作用但只返回整数后再次完整验证通过，失败尝试未写入用户。
- Vercel managed-output 与 self-hosted standalone 两类生产构建均通过，20 个页面/路由完成生成。
- GitHub CI 待验证。

### 遗留事项

- 修复合并后仅在确认生产 `user` 表为空时执行一次 bootstrap，并验证管理员登录与审计记录。

## 2026-08-09 — Neon 生产 bootstrap 事务等待窗口

### 目标

- 修复初始管理员命令连接 Neon Singapore direct endpoint 时无法在 Prisma 默认等待窗口内开始事务的问题。

### 实现

- 仅将 bootstrap interactive transaction 的 `maxWait` 和 `timeout` 显式设为 15 秒；不改变 Web、认证或其他数据库请求的连接与超时策略。
- 官方 Neon 部署说明改为显式使用 `sslmode=verify-full`，并保留 Neon 提供的 channel binding 参数，避免依赖 `pg` 下一主版本将变化的兼容语义。
- 单元测试新增 bootstrap 事务选项断言。

### 关键决定或问题

- 首次生产执行在事务开始前以 Prisma `P2028` 失败，因此没有创建用户或审计记录；同次输出的 SSL mode 警告不是该失败的直接原因。
- 初始化事务包含 advisory lock、空库检查和两次写入；提高的是等待取得连接/开始事务的窗口，不移除并发保护。

### 验证

- bootstrap 单元测试通过，覆盖 15 秒事务等待/执行窗口以及既有管理员创建与重复执行拒绝契约。
- `pnpm validate` 通过：Lint、类型检查和 16 个常规测试全部成功。
- Vercel managed-output 生产构建通过，20 个页面/路由生成完成；`.next/standalone` 不存在且 server tracing 清单存在。
- self-hosted standalone 生产构建通过，standalone server 与 server tracing 清单均存在。
- 第一次本地 Vercel 构建模拟未注入 build-only 生产必需变量，被环境校验按设计拒绝；加入非生产占位值后重新构建通过，未使用生产 secret。

### 遗留事项

- 修复合并并重新部署后，使用 direct URL 重试一次 bootstrap，再验证管理员登录和审计记录。

## 2026-08-09 — 初始管理员无效邮箱修复

### 目标

- 修复 bootstrap 只检查邮箱非空、允许无效值进入生产数据库并导致首次风险登录 OTP 被 Resend 拒绝的问题。

### 实现

- bootstrap 入口与领域函数都使用最长 254 字符的邮箱格式校验，拒绝 shell 引号、显示名和其他非普通邮箱值。
- 新增受限修复命令：只允许唯一用户、有效 bootstrap SYSTEM 审计、`ACTIVE ADMIN` 且现有邮箱格式无效时更新邮箱。
- 修复与 bootstrap 共用 advisory lock；事务内取消该管理员遗留的 `PENDING` 登录 challenge，并写入不包含邮箱值的 CRITICAL SYSTEM 审计。

### 关键决定或问题

- 正式登录已通过密码验证并进入新设备 OTP 路径；Resend 日志明确返回 `422 validation_error: Invalid to field`，因此不重新 bootstrap、不关闭风险登录，也不直接执行宽泛 SQL。

### 验证

- 新增专项单元测试覆盖无效 bootstrap 邮箱拒绝、受限修复、challenge 取消、审计和已有效邮箱拒绝；`pnpm validate` 通过，共 19 个常规测试成功。
- 在独立临时 PostgreSQL 数据库应用 6 个 migration，模拟唯一 bootstrap ADMIN、无效邮箱和 `PENDING` challenge；修复后验证邮箱精确匹配、`emailVerified=true`、challenge=`CANCELLED`、`platform.admin.bootstrap_email_repaired|SYSTEM|CRITICAL`，第二次修复按设计拒绝，临时数据库已删除。
- Vercel managed-output 与 self-hosted standalone 两类生产构建均通过，20 个页面/路由完成生成，产物模式断言通过。

### 遗留事项

- 修复合并后在生产 direct 连接上执行一次受限邮箱修复，重新登录并验证 Resend OTP、会话与管理页面。

## 2026-08-09 — Phase 5 官方核心基础设施验收

### 目标

- 完成 Vercel、Neon、Resend、R2 与 Cloudflare 外部调度器的真实生产闭环，并明确仍待正式 client 验证的边界。

### 实现

- 将 Neon pooled/direct 连接串显式切换为 `sslmode=verify-full` 并重新部署，保留既有 channel binding 参数。
- 使用受限命令修复唯一 bootstrap 管理员的历史无效邮箱，取消遗留 challenge；通过 Resend OTP 完成首次新设备登录。
- 部署 `hflive-auth-outbox-scheduler`，以 Cloudflare secret binding 注入与 Vercel 相同的独立 worker secret，并启用每分钟 Cron。

### 关键决定或问题

- 首次 Cloudflare 注入时发现随机值被误用为 binding 名称；在启用正式调度后立即撤下 Cron、删除错误 binding，并同时轮换 Vercel 与 Cloudflare 两端密钥。旧值不再有效，仓库和文档未记录任何 secret 值。
- Worker 首次创建使用无 Cron 临时配置；仅在确认 binding 名称为 `OUTBOX_WORKER_SECRET` 后才部署仓库正式 trigger，临时文件随后删除且未进入 Git。

### 验证

- 多次正式 redeploy 后 `https://auth.hsfz.live/api/health/ready` 均返回 200、数据库 connected，`x-vercel-id` 显示 `hkg1`。
- 管理员密码验证、Resend 6 位 OTP、会话、根路径回跳、`/admin` 权限均通过真实浏览器验收。
- R2 真实头像上传、应用读取和刷新后持久化通过。
- Cloudflare 正式版本 `f4053126-4dd4-4c32-a55a-d2d3cf826a3a` 已绑定 `* * * * *`；实时 tail 捕获 scheduled event `outcome: ok`，无 exception 或错误日志。

### 遗留事项

- 创建正式接入 client，运行 authorization code + PKCE OIDC smoke，验证 OIDC/Directory `picture` 与 `user.profile.changed` webhook。
- 使用真实成员邮箱验收邀请邮件与接受流程；不在生产创建 disposable 测试账号。

## 2026-08-09 — EdgeOne 可选静态资源分发

### 目标

- 参考 LiveBoard 的静态资源发布边界，把 Next.js 内容哈希资源作为可选路径发布到 EdgeOne，同时保持认证和用户数据仍由原有 Vercel/R2 链路提供。

### 实现

- 新增 `vercel | edgeone` 静态资源 provider 配置；默认 `vercel`，EdgeOne origin 只接受无凭据、路径、查询或 fragment 的 HTTPS origin。
- Next.js 使用受校验的 `assetPrefix`；Production postbuild 只暂存 `.next/static` 并通过固定版本 EdgeOne Makers CLI 上传到 `overseas` 项目。
- 上传内容设置 immutable/CORS 响应头；脚本从公开 origin 回读代表性资源，验证 HTTP、JavaScript MIME 与精确字节，失败时阻止 Production 部署。
- 增加环境变量示例、配置单元测试，以及未备案区域限制、启用、验收和一键回滚文档。

### 关键决定或问题

- `hsfz.live` 未备案，不能使用 EdgeOne 中国大陆或全球可用区；实现固定为 `overseas`，不把该能力描述为确定的中国大陆加速。
- EdgeOne 只接收公开 `/_next/static/*`。HTML、API、认证 cookie/token、头像和私有 R2 对象均不迁移。
- 上传只在 Vercel Production 执行；Preview、本地和 Docker 构建无外部副作用。默认 provider 不改变现有生产部署。

### 验证

- `pnpm validate` 通过：Lint、类型检查及 22 个常规测试成功，15 个需外部服务的测试按条件跳过。
- Vercel managed-output 构建通过，20 个页面/路由生成完成；静态 HTML/RSC 已引用测试 EdgeOne origin，server tracing 清单存在且 `.next/standalone` 不存在。
- self-hosted standalone 构建使用非生产 build-only 占位值通过；standalone server 与 tracing 清单均存在，产物不包含测试 EdgeOne origin。
- Production 默认 `vercel` 路径确认跳过上传；选择 `edgeone` 但缺少 token 时确认以非零状态拒绝构建。

### 遗留事项

- 创建真实 EdgeOne Makers `overseas` 项目、绑定静态域名并在 Vercel Production 注入 token 后完成首次真实上传和公开回读。
- 分别进行中国大陆与境外网络测量，再决定是否长期启用；若结果不佳则切回 `STATIC_ASSET_PROVIDER=vercel`。

## 2026-08-09 — EdgeOne 生产静态资源验收

### 目标

- 在不改变认证、API 和私有对象路径的前提下，启用并验证 EdgeOne Makers 生产静态资源 origin。

### 实现

- 创建国际版 Makers Direct Upload 项目 `hflive-auth-static-eo`，区域使用排除中国大陆的全球可用区。
- 将 Production 自定义域名绑定为 `static-auth.hsfz.live`，启用 Force HTTPS 与 HTTP/2。
- 在 Vercel Production 注入 provider、origin、项目名和敏感 API Token，重新部署后由 postbuild 自动上传本次 `.next/static`。

### 关键决定或问题

- API Token 为 Makers 账户级凭据，设置有效期并仅保存在 Vercel Production；未注入 Preview、Development 或仓库。
- 未备案边界不变：该项目不使用中国大陆节点，技术链路通过不能表述为已证明大陆访问提速。

### 验证

- `static-auth.hsfz.live` CNAME 指向 EdgeOne Pages，HTTP 返回 302 至 HTTPS，HTTPS 使用 HTTP/2 并返回 200。
- `https://auth.hsfz.live/sign-in` 的生产 HTML 已引用该静态 origin；readiness 保持 HTTP 200、数据库 connected，Vercel 路由仍为 `hkg1`。
- 抽查 CSS、JavaScript 和 WOFF2 均返回 HTTP/2 200，MIME 分别为 `text/css`、`application/javascript`、`font/woff2`，并包含一年 immutable cache、`Access-Control-Allow-Origin: *` 与 `Cross-Origin-Resource-Policy: cross-origin`。
- JavaScript 首次外部抽查为 EdgeOne cache miss，随后重复请求为 cache hit，ETag 与内容长度保持一致。

### 遗留事项

- 从中国大陆与境外真实用户网络采集页面加载时间和失败率，与 Vercel 基线对比后判断实际收益。
- 在 API Token 到期前完成轮换，并通过一次 Production redeploy 验证新 token。

## 2026-08-09 — JWKS 与敏感 API 缓存硬化

### 目标

- 减少 JWKS 的重复动态请求，同时确保认证、Directory 和头像错误响应不会进入共享缓存，并修复非法头像用户 ID 导致的 500。

### 实现

- Better Auth JWKS 仅对成功响应设置 5 分钟公开缓存与 5 分钟 stale-while-revalidate；失败响应和其他认证端点保留原有缓存策略。
- Directory 完整资料与状态接口的 401/404 分支显式使用 `private, no-store`，成功响应策略不变。
- 头像读取在 PostgreSQL 查询前校验 UUID；参数错误、未找到、对象缺失和存储故障均为 `private, no-store`，成功的版本化头像继续使用一年 immutable cache。

### 关键决定或问题

- JWKS 轮换周期与旧 key 宽限均为 30 天；5 分钟缓存可减少请求且保持较短传播窗口，不复用 discovery 的一小时 stale 窗口。
- 不对版本化成功头像降级缓存，因为 URL 版本变化、ETag 和旧对象保留共同保证内容不可变。

### 验证

- 新增 8 项路由单元测试，覆盖 JWKS 成功/失败/非 JWKS、Directory 401/404、头像非法 UUID/错误响应和成功 immutable 响应。
- `pnpm validate` 通过：Lint、类型检查及 30 个常规测试成功，15 个需外部服务的测试按条件跳过。
- Vercel managed-output 与 self-hosted standalone 两类生产构建均通过，20 个页面/路由完成生成，产物模式断言通过；postbuild 在非 Vercel Production 环境按设计跳过外部上传。

### 遗留事项

- 合并并完成 Vercel Production 部署后，从公开端点复验 JWKS、Directory 401、头像 400/404 和 session 响应头。

## 2026-08-09 — Phase 5 完成与 Phase 6 启动

### 目标

- 修正仍停留在“等待生产凭据”的现行文档，正式结束 Phase 5 并进入 LiveBoard 后端接入阶段。

### 实现

- README、总体计划、架构和动态进度页统一更新为 Phase 0–5 完成、Phase 6 进行中。
- Phase 5 参考标记为完成；正式 client 的 OIDC/Directory `picture` 与 `user.profile.changed` webhook 归入 Phase 6 接入验收。
- 真实成员邀请和中国大陆/境外性能测量保留为非阻塞运营验收，不再阻塞阶段切换。
- Phase 4 参考修正为资料事件已由 Phase 5 实现，不再保留未来时表述。

### 关键决定或问题

- HFLive Auth 核心平台已经生产上线，但 LiveBoard 尚未接入；文档分别表述平台生产状态与首个接入方状态，避免将两者混为一谈。
- Phase 6 先进行 LiveBoard 现有认证、用户、session、数据库和部署结构的只读审查及设计冻结，再修改实现。

### 验证

- 全仓搜索并消除现行 README、总体计划、架构、动态进度和 Phase 4/5 参考中的过时阶段结论；历史开发日志保持原有时点记录不变。
- `git diff --check` 通过。

### 遗留事项

- 开始 Phase 6 只读审查，形成数据迁移、冲突处理、状态传播、故障宽限、回滚和验收矩阵后再实施 LiveBoard 代码改动。

## 2026-08-09 — Phase 6 LiveBoard 后端设计冻结

### 已完成

- 只读审查 LiveBoard 当前认证 controller/service、全局 ActiveUserGuard、HMAC Cookie、用户管理、共享类型、Prisma schema/migrations、自托管 Compose/`.run` 和 Vercel Web/API 双项目结构。
- 确认 LiveBoard 当前没有邮箱字段或服务端浏览器 session 表；现有安全链是 7 天签名 Cookie、每请求数据库状态检查和 `sessionVersion` 撤销。
- 冻结 `local | hybrid | hflive_oidc`、固定 issuer、authorization code + PKCE、`ExternalIdentity`、JIT member、显式关联和本地角色不变量。
- 冻结 webhook 快速撤销、Directory 15 分钟刷新、最近 ACTIVE 最长 60 分钟宽限、本地停用优先以及 break-glass 边界。
- 明确采用向前兼容 schema 扩展：JIT 仍保存有效非空随机 Argon2 哈希并关闭本地密码，确保切回旧代码时安全拒绝而不是空哈希报错。
- 新增完整 migration/灰度顺序、运行时和代码回滚边界，以及协议、冲突、并发、事件、双部署和日志验收矩阵。

### 当前边界

- 本轮只修正文档，没有修改 `/Users/xiang/Desktop/liveboard` 代码或数据库。
- 设计基线见 [Phase 6 LiveBoard 后端接入设计](./reference/phase6-liveboard-backend.md)；下一步才进入 LiveBoard 后端实现。

### 验证

- `git diff --check` 通过。
- `pnpm validate` 通过：ESLint、TypeScript/Prisma generate 和 30 项常规测试成功，15 项需外部服务的测试按条件跳过。
- 最终状态检查确认 LiveBoard 仍为干净的 `main`，本轮改动仅位于 LiveSSO 的计划和文档文件。

## 2026-08-11 — Phase 6 LiveBoard 后端实现与隔离验收

### 目标

- 按冻结设计完成 LiveBoard 后端接入，不修改 Phase 7 登录/关联界面，也不迁移现有用户。

### 实现

- 在 LiveBoard 新增向前 migration：兼容邮箱和本地密码开关、`ExternalIdentity`、幂等事件、追加式认证审计、规范化用户名唯一预检和并发状态刷新租约。
- 新增 `local | hybrid | hflive_oidc` 服务端能力、固定 issuer 的 `openid-client` code + PKCE S256/state/nonce、10 分钟 Redis 单次事务和 returnTo 注入防护。
- 实现现有映射、JIT member、用户名/邮箱冲突票据、旧密码/本地 session/管理员显式关联，以及不含 subject/email 的管理端同步状态接口。
- 保留 LiveBoard 7 天 Cookie 和 `sessionVersion`；普通本地登录在纯 OIDC 模式查询用户前统一拒绝，独立 break-glass 仅允许 active super_admin 并写审计。
- `ActiveUserGuard` 加入本地状态与外部状态 AND 检查、15 分钟刷新、60 分钟 ACTIVE 宽限、10 秒数据库租约与 local 运行时回滚旁路。
- webhook 在 JSON 解析前校验原始 body、5 分钟时间窗、双 secret HMAC、event/client/type；状态/资料以 Directory 校准，重复和乱序事件持久化幂等。
- LiveBoard `.env`、`.run` 升级器、Vercel/Ubuntu/README 和独立 HFLive Auth 运维文档同步更新；既有自托管实例只补 `AUTH_MODE=local`。

### 关键决定或问题

- `openid-client` v6 是 ESM，而 LiveBoard Nest API 编译为 CommonJS；使用固定模块名的运行时 dynamic import，并以编译后产物真实加载验证，避免把整个 API 改为 NodeNext。
- 首次真实并发 webhook 测试触发 PostgreSQL/Prisma `P2034`；JIT、关联和事件事务统一加入最多 3 次 Serializable 有界重试，复测后只产生一次状态变更。
- Docker Desktop 未运行且系统没有 `redis-server`。不连接当前 `.env` 数据库，改用 `/tmp` 隔离 PostgreSQL；真实 Redis 与 Compose 证据明确保留为正式联调项。
- LiveBoard 任务前已有未跟踪 `improveteach.md`、`teach.md`；本轮保留不动。前者既有格式问题会让全量 `pnpm validate` 在 format 阶段退出，因此其余验证拆分执行。

### 验证

- 隔离 PostgreSQL 16：全新空库 9 个 migration 全部应用；baseline + 旧用户再应用 Phase 6 migration 成功，旧用户结果为 `LegacyTeacher|true|0`。
- `pnpm test:phase6`：真实 PostgreSQL 双并发 JIT 与重复 event ID webhook 2 项通过；真实 Redis 项因本机无 server 按条件跳过。
- Phase 6/guard/auth/health 定向单元测试 32 项通过；仓库级 API 472、Web 272、shared 16 项测试通过，发布 bundle、HTTPS agent 和 legacy baseline transition 脚本通过。
- 任务文件 Prettier 检查、仓库级 typecheck、API/Web/shared production build 和 `git diff --check` 通过。
- 正式 discovery/readiness 只读探测返回固定 issuer、authorization/token/JWKS、code、PKCE S256 与数据库 connected；编译产物实际生成包含 state、nonce、S256 verifier 的授权 URL。

### 遗留事项

- 配置正式 HFLive client/redirect/Directory/webhook secret 后，完成真实 authorization code callback、Directory 和签名 webhook smoke。
- Docker 可用后复验 Compose migrator/readiness、HTTP/HTTPS Cookie；随后验证 Vercel Preview 隔离与 Production 稳定同源 `/api` 回调。
- 上述外部证据闭环前，Phase 6 仍标记进行中，不能宣称官方 LiveBoard 已接入或现有用户已迁移。

## 2026-08-11 — Phase 6 正式 client 与本机 dev 联调

### 目标

- 使用正式 `https://auth.hsfz.live`、本机 LiveBoard Web/API 和真实 PostgreSQL/Redis 完成后端链路验收，不进入 Phase 7 UI 实现。

### 实现

- 在 HFLive Auth 管理端创建并审批独立 OIDC dev client 与 Directory client；回调精确登记为 localhost Web 同源 `/api/auth/hflive/callback`，Directory 使用最小 `directory:user:read | directory:user:status` scope。
- LiveBoard 以 `hybrid` 运行，OIDC token endpoint 改用 discovery 明确支持的 `client_secret_post`；保留安全诊断字段，仅记录错误类型、稳定 code、OAuth error 和 HTTP status。
- 修正 `pnpm test:phase6`，自动加载仓库本地环境并默认覆盖真实 PostgreSQL、webhook 事务和 Redis 单次消费。

### 关键决定或问题

- HFLive 当前 OAuth Provider 对 `client_secret_basic` 中经过表单编码的 `-`、`_` 解析不完整；RFC 客户端发送的合法 Basic 凭据因此被误判为 `invalid_client`。LiveBoard 采用已公布的 `client_secret_post`，没有弱化 redirect、PKCE、state、nonce 或 client 审批。
- 首次 OIDC 登录检测到 HFLive `admin` 与既有 LiveBoard `admin` 冲突并返回单次票据，没有自动合并。密码票据自助关联按设计只允许 `member`；本地 `super_admin` 改走已有会话加近期密码证明的 `LOCAL_SESSION` 流程，角色没有降级或提升。

### 验证

- 正式 Directory client 的 `client_credentials` 与用户资料/状态查询通过；OIDC authorization code、PKCE S256、token exchange、claims、Directory 校准和 localhost callback 全链路通过，浏览器最终进入 `/app/classrooms`。
- LiveBoard 数据库仅有一个该 issuer 映射：本地 `admin` 保持 `super_admin`、active、本地密码启用与原 `sessionVersion`，外部身份为 `ACTIVE / LOCAL_SESSION / CURRENT`；审计记录 `oidc.link SUCCESS`。
- 本机签名 webhook smoke 已产生 `APPLIED` 成功审计；`pnpm test:phase6` 的并发 JIT、重复 webhook 和真实 Redis `GETDEL` 3 项通过。
- OIDC 定向单元测试 10 项、API typecheck、API build、任务文件 Prettier 检查均通过。

### 遗留事项

- 将稳定生产回调登记并部署到 LiveBoard Vercel Production，验证 HTTPS Cookie、Web `/api` rewrite 和 Preview 隔离。
- 配置 HFLive outbox 到 LiveBoard 生产 webhook，验证真实状态/资料事件投递、重试和快速撤销；完成前保持 `hybrid`，不进入 Phase 8 用户迁移。

## 2026-08-11 — Phase 7 LiveBoard 前端接入完成

### 目标

- 完成模式感知登录、账号冲突/主动关联和统一资料入口，不进入 Phase 8 真实用户迁移。

### 实现

- LiveBoard 登录页改为读取服务端 `GET /auth/config`：local 只显示本地登录，hybrid
  以 HFLive 为主并保留本地登录，纯 OIDC 只显示 HFLive；break-glass 仅在服务端明确
  开启时折叠展示。
- OIDC callback 将账号冲突重定向到 `/login/link`；单次票据只放 URL fragment，页面
  读入后立即移除。普通成员使用旧账号密码显式证明归属，失败/过期后必须重新发起。
- 个人设置新增当前用户安全身份摘要、已有本地会话主动关联、同步冲突提示和 HFLive
  `/profile` 入口；响应使用 `private, no-store` 且不返回 subject 或凭据。
- 已关联且外部认证启用时，显示名和头像只读，当前/公开 UserProfile 优先外部 picture；
  bio、Banner、徽章和偏好继续本地可编辑。API 同时拒绝绕过界面修改统一字段。
- 补充加载骨架、中文 401、过期票据、16px 移动输入和无横向溢出处理；local 回滚继续
  使用旧本地资料，不删除身份映射。
- LiveBoard 与 HFLive Auth 文档同步记录 Phase 7 契约、验证和 Phase 8 边界。

### 关键决定或问题

- 冲突票据不放 query，避免进入 HTTP access log/referrer；使用 fragment + Redis
  `GETDEL` 形成浏览器和服务端两层单次语义。
- 首轮浏览器验收发现身份 API 完成前会短暂显示“当前实例使用本地身份”；改用稳定
  页面骨架，禁止用未加载状态冒充真实账号归属。
- 通用 API 401 跳转原本会吞掉冲突页的错误反馈；将公开的本地登录、break-glass 和
  冲突密码证明端点从“会话过期跳转”中排除，并显示中文、不可枚举的失败信息。

### 验证

- `pnpm typecheck`、`pnpm test`、`pnpm build` 通过：API 477 项、Web 280 项、Shared
  16 项，以及 deploy bundle、HTTPS agent、legacy baseline transition 脚本通过。
- `pnpm test:phase6` 真实 PostgreSQL/Redis 的并发 JIT、重复 webhook 和 state
  `GETDEL` 3 项通过；Phase 7 定向 API/Web 测试全部通过。
- 真实 `hybrid`、正式 HFLive dev client 和已关联本地管理员账号浏览器验收通过：
  1280×720 与 390×844 无横向溢出，移动输入 16px，冲突票据从地址栏移除，过期票据
  不显示证明表单，外部头像/只读显示名/HFLive 入口生效，控制台无错误。
- LiveBoard 任务文件格式化和 `git diff --check` 通过；任务前已有 `improveteach.md`、
  `teach.md` 保持未修改。

### 遗留事项

- Phase 6 仍需完成 Vercel Production 稳定同源 callback、HTTPS Cookie、Preview 隔离
  和 HFLive outbox 到生产 webhook 的真实投递证据。
- Phase 8 尚未开始：不邀请/迁移真实成员，不批量建立映射，不切换官方默认入口。

## 2026-08-11 — 正式 OIDC 回跳、邀请与统一头像体验修正

### 目标

- 修复 LiveBoard 登录完成后停留在 HFLive Auth 首页的问题，并补齐管理员邀请、consent 应用名称、头像修改返回体验。

### 实现

- 登录页识别原始和 Better Auth 恢复后的 OIDC authorize 参数，风险验证码完成后继续原授权请求。
- 邀请由管理员预先指定用户名，pending 状态按大小写不敏感保留；接受端以服务端邀请记录为准，兼容历史邀请。发送成功使用页面顶部悬浮通知。
- consent 只从已审批且启用的 client 读取应用名，并把登录 scopes 合并为普通用户可理解的账号资料用途，不显示内部 client ID 或 scope 名称。
- 资料页 `returnTo` 只接受已审批 client 回调同源的 HTTPS 页面，移除 fragment；头像保存成功后自动返回，未授权目标被忽略。
- 按相同的信息层级审查普通用户页面：首页改为登录/管理头像的明确入口；登录、邮箱验证、邀请、找回/重置密码、头像和错误页移除内部协议、安全实现术语，并为失效或退出路径提供清晰下一步。管理控制台保持原有高密度运维界面。

### 关键决定或问题

- `Invitation.username` 保持 nullable 只为兼容已有 pending 记录；新邀请 API 强制提供用户名，并由数据库部分唯一索引处理并发保留。
- 回跳白名单来自 client 注册数据，不接受浏览器提供的应用名称或任意外部 URL，避免 consent 欺骗和开放重定向。
- 授权文案参考 Google 对纯登录 scopes 整体同意的模式，以及 GitHub 强调应用名称和具体数据类型的做法；协议字段仍只在后台参与授权。

### 验证

- 新 migration 在现有 PostgreSQL 和空数据库均通过 `prisma migrate deploy`；`pnpm test:phase3` 6 项、`pnpm test:phase4` 5 项通过。
- `pnpm validate` 通过 37 项单元测试（另 17 项按环境跳过），production build 与完整 authorization code + PKCE smoke 通过。
- Edge 真实浏览器确认 consent 展示已审批应用名和普通用户文案，桌面宽度无横向溢出；恶意 `returnTo` 被丢弃并只返回本地 `/profile`。
- Edge 逐页检查首页、登录、额外验证、找回/重置密码、邀请失效和错误页的标题、说明及返回路径；首页和 consent 桌面渲染正常，consent 430px 移动宽度无横向溢出且底部提示居中。

### 遗留事项

- 合并并部署后，使用正式 LiveBoard client 复验 OIDC 回跳、邀请通知/用户名、`LiveBoard Production` consent 名称、头像同步和保存后返回。

## 2026-08-11 — 会话感知首页、个人资料与邀请有效期

### 目标

- 让 HFLive Auth 用户界面正确识别已有会话，统一认证服务命名，并把单一头像工具升级为可信的账号资料页。
- 允许管理员按场景控制邀请链接有效期，并明确未接受用户名的释放规则。

### 实现

- 首页按服务端会话显示当前账号摘要；已登录时移除登录按钮，改为资料管理及按权限显示管理后台。登录页在已有会话时直接继续同源 callback/OIDC authorize，请求外部 callback 时回到安全的 `/profile`。
- 用户界面、事务邮件与授权说明中，指向 `auth.hsfz.live` 的服务统一称为 `HFLive Auth` 或“Live 统一认证系统”；协议标识、API 路径和事件 Header 保持兼容。
- `/profile` 改为“个人资料”结构，分层展示账号头像、显示名、用户名、邮箱验证、账号类型和加入时间；只把当前可修改的头像标为“可编辑”，不伪造其他资料编辑入口。
- 首页品牌使用 `icon.svg` 几何标志，并在深色页面以浅色 mask 渲染；favicon 自身根据浏览器配色选择深/浅图形。
- 邀请表单和 API 支持 `2h | 1d | 7d | 30d`；邮件、顶部成功通知和审计 metadata 使用服务端确认的有效期。创建邀请前原子标记所有到期 pending 邀请为 `EXPIRED`，释放其邮箱和大小写不敏感用户名。

### 验证

- `pnpm validate`：13 个测试文件、44 项测试通过，4 个数据库/环境专项文件按条件跳过。
- `pnpm test:phase3`：7 项通过，新增到期用户名释放和重新预留验证。
- `pnpm test:phase5`：2 项头像对象存储、规范化和资料事件测试通过。
- 使用一次性构建占位 secret 的 `STATIC_ASSET_PROVIDER=vercel pnpm build` 通过；外部静态上传按非 Vercel Production 规则跳过。
- Edge 本地真实浏览器确认：已有会话访问 OIDC 登录入口直接进入 consent 且无密码框；首页已登录时无登录按钮，未登录时两个操作同为 46px 且顶部/底部对齐；个人资料展示完整账号字段，页面和邀请表单在桌面宽度均无横向溢出。

### 遗留事项

- 合并后由用户从既有 `cyx2007/LiveSSO` 来源触发 Vercel 部署，再复验正式域名会话复用、资料页和邀请邮件。

## 2026-08-11 — 资料编辑、邀请故障诊断与资源显示修正

### 目标

- 修复正式环境邀请失败时误报占用、页头品牌图标受静态域名影响，以及资料页缺少显示名编辑和外部返回语义的问题。

### 实现

- 邀请 API 将已有账号、待处理预留、邮件投递失败和数据库故障拆分为稳定错误代码；邀请与审计改为同一事务，投递失败会撤销邀请。管理页面显示对应且可操作的错误提示。
- Vercel Production 构建改为先执行 `prisma migrate deploy`，成功后再运行 Next.js 构建；Preview 不执行正式数据库迁移。由此避免代码已引用新字段但生产 schema 尚未迁移的状态。
- 页头品牌标记改为内联 SVG，不再由 EdgeOne CSS 以根路径请求 `icon.svg`；浏览器 favicon 继续由 Next.js metadata route 提供。
- 新增本人修改显示名的 `PATCH /api/profile`，更新事务写入审计并为订阅 client 建立 `user.profile.changed` outbox；资料页即时更新头像占位符和标题。
- 外部应用进入资料页时，页头显示“完成并返回”和经审批 client 解析出的产品名；正式 LiveBoard 域名展示为 `LiveBoard`。目标仍限制为已审批、启用 client 的 HTTPS redirect origin，直接访问时保留“返回首页”。

### 验证

- `pnpm validate`：15 个测试文件、50 项测试通过，4 个文件按环境跳过。
- `pnpm test:phase3`：7 项邀请、登录和风险验证集成测试通过。
- `pnpm test:phase5`：3 项头像、显示名与资料事件集成测试通过。
- 生产形态 `pnpm vercel:build`：迁移检查先成功完成，随后 Next.js 生产构建和 Vercel 静态资源路径完成。
- 真实浏览器 1280×720 验证品牌标记可见、外部资料页显示“完成并返回 LiveBoard”、显示名保存后页面即时更新且无横向溢出；直接访问资料页只显示“返回首页”。

## 2026-08-11 — 邀请成功反馈误报修正

- 修复管理员邀请已经创建且邮件已经发出后，页面却显示“无法连接邀请服务”的问题。
- 根因是异步请求完成后再次读取 React 提交事件的 `currentTarget` 来重置表单；该引用在异步边界后可能失效并抛出前端异常，随后被网络错误兜底捕获。
- 提交开始时保存真实表单元素，成功响应后通过稳定引用重置表单并显示顶部成功通知。

## 2026-08-23 — Outbox 空闲跳过 Neon

### 目标

- 官方 Hobby 上 Cloudflare 每分钟 outbox Cron 在没有待投递事件时不再连接 Neon，让计算可以休眠。

### 实现

- Worker 增加 `POST /wake` 与可选 KV `OUTBOX_PENDING`：分钟 Cron 在标记缺失时跳过 Auth；UTC 每 6 小时第 7 分钟兜底巡检。
- 资料改名、头像替换和账号状态变更在写入 outbox 后调用 `markOutboxPending`（`OUTBOX_WAKE_URL`）。
- 未绑定 KV 时保持每次 dispatch，避免未完成迁移时漏投递。

### 验证

- `pnpm validate`：16 个测试文件、57 项测试通过，5 个文件按环境跳过。

### 遗留事项

- 生产需创建 KV、写入 wrangler binding、配置 `OUTBOX_WAKE_URL` 并重新部署 Worker。

## 后续记录格式

新增日期条目时使用以下结构，并只写实际发生的内容：

```markdown
## YYYY-MM-DD — 阶段或主题

### 目标

### 实现

### 关键决定或问题

### 验证

### 遗留事项
```


## 2026-09-25 自助更改邮箱

- 接续已有未提交的 EmailChangeRequest schema、domain-store、摘要用途及邮箱服务/插件草稿，补齐 Better Auth 插件注册、个人资料表单、迁移和 CI 专项测试。
- 发起时验证当前密码，向新邮箱发送 10 分钟验证码；5 次错误锁定，支持取消与刷新恢复。占用原因统一隐藏，保持原邮箱直至验证完成。
- 修正草稿中消费 OTP 后才启动更新事务的问题；现将消费、最终占用检查、邮箱验证状态、credential accountId、审计与资料 outbox 原子提交，并测试并发至多一次成功和冲突回滚。
- 更改后取消旧邮箱的待处理登录 challenge 与密码恢复凭据；密码重置取消待处理邮箱更改。现有会话和已签发 JWT 到期策略不变，不改变 issuer/sub/角色或自动关联应用账号。
- 验证：`pnpm validate` 57 项通过，邮箱真实 PostgreSQL 专项 6 项通过；`pnpm build` 通过。`pnpm oidc:smoke:phase4` 创建 disposable client/user 并执行完整 `oidc-smoke.ts`，authorization code、PKCE、state、nonce、consent、token/claims 通过。
- 新增 migration 在空库以及 7 个旧 migration 的已有库通过 `prisma migrate deploy`。本机 Docker 缺少可运行入口，因此使用仅监听本机 55439 的隔离 PostgreSQL 16；未改动生产数据库或其他项目服务。
- 测试覆盖未登录/跨源/密码拒绝、验证码摘要/过期/锁定/替换/取消/重复消费、邮箱占用、停用账号、邮件失败、数据库限流、旧/新邮箱登录以及审计/outbox。邮件使用 mock 或本机 HTTP 接收器，无真实邮件外发。
- 变更保留在本地 `codex/profile-email-change` 分支，未提交或发布；生产迁移、邮件和接入方 webhook 仍需部署验收。
- Chromium 桌面 1280×900 和手机 390×844 实测通过：真实登录 OTP、当前密码错误、新邮箱 OTP 错误、键盘 Tab/Enter、刷新恢复、成功后资料读回与取消，无页面横向溢出或运行时异常。视觉复核后复用现有输入框/焦点样式，移动输入保持 16px。


## 2026-09-25 后台修改登录用户名

- 用户明确需求为登录用户名；新增后台每行编辑表单、保存/取消/中文错误反馈，内部 UUID 和 OIDC subject 不变。
- 新增用户名服务与管理员 PATCH 分支：3–32 位字母/数字/下划线、小写规范化、用户与有效邀请的大小写不敏感占用检查、权限复核、同源校验、事务审计及资料 outbox。邀请创建的用户占用检查移入 Serializable 事务，覆盖与改名的并发分配。
- 新增 4 项路由回归测试、5 项真实数据库专项与 `pnpm test:username`/CI 接入。验证 `pnpm validate` 61 项通过、专项 5 项通过，旧用户名拒绝、新用户名/邮箱登录及并发至多一个成功。
- 本机 Docker 未运行，使用 `/tmp` 内隔离 PostgreSQL 16（仅本机 55432）；全部 8 个已有 migration 正常应用，无新增迁移。测试初版因试图删除保留期内审计及无效邀请时间戳失败，修正测试夹具后通过，未放宽数据库约束。
- 首次 build 因本地缺少生产要求的独立安全 secret 失败，注入临时生成的独立测试配置后 `pnpm build` 通过；完整 `pnpm oidc:smoke` 在改名后通过授权码、PKCE、state、nonce、consent、token/claims 断言。
- Chromium 桌面 1440×1000 与手机 390×844 实测并检查截图：修改保存、重名错误、短用户名拒绝、取消、键盘提交及无页面横向溢出；API 实测未登录 401、非管理员/跨源 403、非法格式 400，无页面运行时异常。
- 未提交、未发布、未连接生产数据库或更改 LiveBoard；生产 webhook 消费仍待部署后验收。

## 2026-09-26 修复 CI 的 MinIO 镜像拉取

- PR #36 的 GitHub Actions run `36136846285` 中，`validate-and-build` 和 `container-build` 通过，`integration` 在启动依赖时因 Docker Hub 无法拉取 `minio/minio` 失败，尚未执行数据库和认证测试。
- 首次改用 MinIO 官方 Quay 镜像，run `36167529333` 的 `integration` 仍在拉取时失败，错误为 `unauthorized`；另外两个 job 通过。
- 随后改用公开的 `ghcr.io/coollabsio/minio` 固定发行版与多平台摘要；同一镜像包含 MinIO server 和 `mc`。健康检查改用 `mc ready`，bucket 初始化通过 `MC_HOST_local` 配置连接，不依赖镜像内 shell。
- 本地 `docker compose config --quiet`、`pnpm validate`（61 项通过）及 `git diff --check` 通过。本机 Docker daemon 未运行，容器启动与完整集成测试留给 GitHub CI 验证。
- PR #36 run `36167920748` 三项均通过：`integration` 成功启动依赖、初始化 bucket、应用 migration 并完成数据库和认证专项测试；`validate-and-build` 与 `container-build` 同时通过。此结果只验证了 GitHub disposable runner，未在本机或生产自部署环境运行新镜像。

## 2026-09-26 — 邀请管理与主动撤回

- 管理员邀请页增加有效邀请及最近历史列表、刷新和二次确认撤回。列表仅暴露管理字段，不返回邀请 token 或摘要。
- 新增同源管理员撤回接口；以条件更新在事务内将仍有效的 `PENDING` 邀请置为 `REVOKED` 并写审计，数据库既有部分唯一索引随提交释放邮箱及用户名。服务端拒绝已接受、已过期或重复撤回，并在竞态中保留单次终态。
- 隔离 PostgreSQL 16 从空库应用现有 8 个 migration；专项测试验证撤回释放预留、旧 token 无法消费、非管理员拒绝、并发只有一次成功。`pnpm validate` 和撤回路由单元测试通过。无 schema 变更。
- 首次生产构建因本地缺少生产要求的两个独立安全 secret 失败；注入仅用于本地构建的临时配置后 `pnpm build` 通过。真实浏览器以 disposable 管理员和邀请测试数据检查确认、撤回、列表反馈、键盘提交与邮件停用错误；390px 手机宽度及桌面断点无横向溢出，页面无运行时错误。

## 2026-09-26 — 账号入口与管理页信息层级

- 阅读现有页面和安全/产品文档，参考 Clerk Account Portal、Auth0 Universal Login、Atlassian Administration 的任务分层。对应取舍写入 `docs/reference/interface-ux.md`，界面只留下当前操作所需信息。
- 首页改为按会话显示登录、个人资料或管理后台入口；登录页精简文案，增加密码显示控制与网络错误反馈。后台先呈现应用与成员，添加应用表单按需展开，保留技术参数在管理员编辑区。
- 错误态检查发现创建应用时无效 redirect URI 被 `superRefine` 中的 `new URL` 抛错变成 500，前端又直接解析非 JSON 响应，按钮卡在“创建中”。改用可解析性保护，并在表单内显示具体的回调地址错误；浏览器复测为可恢复的错误反馈。
- 最终 `pnpm validate` 63 项通过。初次生产构建因本地缺少独立安全 secret 失败；以仅用于构建的临时值重跑 `pnpm build` 通过。隔离 PostgreSQL 16 的 8 个已有 migration 从空库部署，创建 disposable 管理员，`pnpm oidc:smoke:phase4` 完整授权码 + PKCE、state、nonce、consent 与 claims 回归通过。真实浏览器完成登录并查看首页、后台和资料页；桌面 1280px 与手机 390px 检查布局，表单展开、密码显示和无效地址错误可操作，手机无页面横向溢出。
- 本次未改认证协议、权限或数据模型；未提交、部署或验证生产界面。
- PR 准备阶段复跑 `pnpm validate`（63 项通过）和使用临时独立安全配置的 `pnpm build`（通过）；CI `integration` 增加邀请撤回专项测试，验证命令同步到本地开发文档。

## 2026-09-28 — 身份姓名排版修正

- 个人资料页的管理员标签和真名继承了大标题的负字距，截图中小字发生重叠。将显示名与小字拆为可换行的排版单元，小字重置字距和行高；首页与个人资料页统一改用半角括号。
- `pnpm validate` 通过（64 项测试通过）。本地文件预览被浏览器安全策略拒绝，未将其计作真实页面视觉验收。

## 2026-09-28 — 资料页入口与用户名自助修改

- 将头像、显示名、邮箱和登录用户名的修改入口移到当前值附近，独立弹窗承载编辑、头像裁剪和邮箱验证；概览不再嵌入展开表单。普通用户资料页隐藏账号类型、身份资料及标题中的管理员身份信息；账号正常状态不再占据页面空间。
- 新增本人用户名修改 API，要求有效会话、同源请求和当前密码；账号级尝试次数保存在 PostgreSQL，10 分钟最多 5 次。复用管理员改名事务，继续校验其他用户及有效邀请占用，原子写入审计和资料 outbox。内部 UUID、OIDC subject、权限及现有会话不变。
- 本地一次性 PostgreSQL 测试覆盖错误密码、重名、限流、旧用户名失效、新用户名登录、资料事件和 UUID 保持。`pnpm validate` 64 项通过、专项 8 项通过，使用仅对命令有效的独立测试密钥完成生产构建，授权码 + PKCE OIDC smoke 通过。
- 本地浏览器使用一次性普通用户检查错误反馈、成功修改和刷新后读回；390px 与 1280px 均无页面横向溢出。生产同步和邮箱邮件发送尚未在本轮验证。
- 后续根据资料页反馈，将原本嵌在概览中的编辑表单移入独立弹窗，保留当前值旁的入口。浏览器检查了四项入口、邮箱弹窗、头像选择与裁剪、手机 390px 的用户名弹窗、焦点和关闭行为；`pnpm validate` 与 `pnpm build` 再次通过。邮箱验证码邮件及生产同步没有因此次界面调整重新验证。

## 2026-09-29 — 统一密码修改入口

- 在个人资料“密码”行加入修改弹窗，要求当前密码、新密码与确认输入，复用 Better Auth `/change-password` 校验和哈希，并通过 `revokeOtherSessions` 撤销其他 HFLive Auth 会话；对错误密码、频率限制和失效会话给出明确反馈。
- 资料页接受 `action=password` 并直接打开弹窗；未登录时的登录回跳保留该参数。LiveBoard 已关联账号的密码入口指向此弹窗，其本地改密 API 拒绝普通已关联账号，应急登录最高管理员保留独立密码轮换。
- 本地 `pnpm validate` 通过（64 项常规测试），使用命令内临时独立密钥的 `pnpm build` 通过。隔离 PostgreSQL 16 的 9 条 migration 从空库部署成功；真实 Chromium 在 1280×900 与 390×844 检查登录回跳、弹窗初始焦点、错误密码反馈、成功修改、旧密码登录 401、新密码登录 200，均无横向溢出。`pnpm oidc:smoke:phase4` 的授权码 + PKCE 流程通过；生产行为未验证。

## 2026-10-08 标题左侧返回箭头

- 后续按界面反馈移除资料页标题右侧的 HFLive Auth 品牌名及图标，只保留返回箭头和标题；再次通过 `pnpm validate`（64 项）及 Chromium 1280px/390px/320px 布局与焦点检查，生成更新截图。验证使用测试资料，未部署。

- 资料页的返回应用/首页、组织管理页的账号中心入口、成员邀请页的返回控制台统一为标题左侧左箭头；资料页使用“个人资料”作为页面标题，账号显示名作为二级标题。保留原有目标 URL 校验和返回目的地。
- 共用 44×44px 返回链接，提供悬停提示、屏幕阅读器名称与键盘焦点。`pnpm validate` 通过（64 项通过，41 项环境专项跳过）；临时独立构建密钥下的 `pnpm build` 通过。
- 真实 Chromium 使用临时 Next.js 展示路由及测试资料检查 1280px、390px、320px 下的资料/管理/邀请标题、无横向溢出、Tab/Enter 返回和模拟保存错误后的 Esc 关闭；桌面与手机截图已生成。临时展示路由已移除，删除残留的开发路由类型后生产构建成功。未连接真实账号数据库或验证跨站 LiveBoard 跳转，未提交或部署。

- PR 准备阶段确认旧密码入口 PR #41 已合并且当前树与最新 `origin/main` 一致；复跑 `pnpm validate`（64 项通过、41 项环境专项跳过）和临时独立密钥下 `pnpm build` 均通过，本轮界面调整单独提交。

## 2026-10-08 邀请用户名与身份资料选填

- 创建邀请支持省略、null 或空白用户名，条件构造占用查询，避免未指定用户名时 Prisma 的 undefined 条件误匹配；邮件区分管理员指定与成员自选路径。
- Invitation 新增可空 identityLabel/realName 与 migration；管理员表单增加折叠选填区域，列表与接受页面展示资料，接受端仅采用数据库中的管理员资料。保持 USER 权限和既有 OIDC 身份契约。
- 接受事务补充有效邀请预留检查并使用 Serializable；接受表单补充网络错误与恢复可重试按钮。
- 验证：`pnpm validate` 64 项通过，`pnpm test:invitations` 4 项通过，最终 `pnpm build` 通过；隔离 PostgreSQL 16 的空库 10 项 migration 和含旧邀请的 9→10 升级通过。
- 完整 `pnpm oidc:smoke:phase4` 通过授权码、PKCE、state、nonce、consent、token、refresh 与 claims。第一次运行时本机启用邮件，风险登录进入 OTP 而 smoke 脚本要求直登，因此授权跳回登录；改用本机明确关闭邮件的自部署测试配置后通过，未改变认证代码或断言。
- 真实 Chromium 验证 1280/390/320px、键盘展开与提交、重复邀请错误、指定/未指定用户名接受、失效链接、网络失败后重试及无页面错误；人工查看最终手机截图。邮件仅进入本机 HTTP 接收器。
- 本地分支 `codex/optional-invitation-identity`；未提交、推送或部署到生产。临时服务和临时安全配置于验收后清理。

- PR 准备阶段复跑 `pnpm validate`（64 项通过）与 `git diff --check`；使用当前 GitHub 账号的 noreply 邮箱提交，分支送往 Draft PR 审查，不合并或部署。

## 2026-10-15 Favicon 与品牌图标

- favicon 改为固定双色、64×64 viewBox 的独立 SVG：薄荷绿圆角底与深墨绿几何 H，延续原斜带的连接方向。首页和登录页的内联 BrandMark 同步，尺寸调为 24px 并移除阴影；增加 SVG 对比图，展示新旧轮廓及 16/20/24/32px 深浅背景效果。
- 初次预览发现开发服务器仍返回旧的内联品牌组件；停止并重新启动同一本地 Next.js 服务后，HTTP 源码和浏览器截图均确认新图形，无需删除或更换构建目录。
- 本地 `pnpm validate` 64 项通过、43 项环境专项跳过；仅在命令环境注入临时独立密钥的 `pnpm build` 通过，外部静态资源上传按配置跳过。SVG XML、图标 HTTP 200/MIME 和 `git diff --check` 通过。
- 真实浏览器检查登录页 1280px/390px、手机首页、品牌链接的 Shift+Tab/Enter 导航、空表单“请填写此字段”反馈和横向溢出；查看新旧图标的深浅背景预览并保留截图。本轮未连接真实账号数据库、未发布。


## 2026-10-15 — 全站视觉重设计

- 在已有未提交的几何 H 图标基础上完成全站视觉更新，按用户明确反馈移除绿色霓虹、全页网格、玻璃模糊和辉光。新主题使用石墨黑底、暖白主操作和低饱和陶土米色；状态色单独维护。同步品牌 SVG 与 favicon 预览，保留斜向横梁形状。
- 抽出 AuthFrame 与 IdentityArt，共用认证页头、页脚和任务布局；桌面登录采用品牌与表单双栏，手机只展示核心表单。个人资料分为基本资料与登录安全，继续使用行旁入口与原生编辑弹窗；后台概览使用当前真实数据，表格横向滚动限制在自己的容器内。
- 整理公共 CSS 与资料页 CSS，去掉重复旧主题规则。加入跳过导航链接，统一触控尺寸、可见焦点、错误面板和减少动态效果偏好。未改变认证端点、redirect、cookie、issuer、token、权限或迁移。
- 本地旧 Next.js 进程仍返回旧构建，确认其 cwd 与端口属于本项目后重启加载当前源码，没有删除或更换 `.next`。使用仅监听本机的隔离 PostgreSQL 16 应用全部 10 项 migration，临时密钥和测试凭据仅保存在权限受限的临时目录，未修改 `.env`。
- `pnpm validate` 64 项通过、43 项环境专项跳过；`pnpm build` 成功，外部静态资源上传按本地环境规则跳过；`pnpm oidc:smoke:phase4` 完整授权码 + PKCE smoke 通过。
- 生产构建 Chrome 验收覆盖首页、登录、找回密码、无效重置、验证码、有效/无效邀请、错误、授权、资料、管理与邀请管理，共 12 个页面状态，各自在 1440、390、320px 无页面横向溢出。检查键盘跳过导航、密码显示、真实错误密码与焦点、资料保存及刷新读回、密码直达/错误/Esc、原生弹窗键盘操作、后台无效回调与邀请邮件未启用反馈。测试仅使用本地数据。
- 初次截图在 React hydration 前隐藏插入光标，触发由测试工具临时样式导致的警告；改为页面稳定后截图并保留原始光标样式，最终生产构建验收无该警告。测试脚本另修正对 Next.js 空播报区域的误匹配，并按原生 dialog 允许焦点经过浏览器工具栏的行为检查键盘导航，未通过修改产品代码规避检查。
- 设计参考与页面截图存入 `docs/reference/interface-ux.md` 和 `docs/design/visual-refresh-2026-10/`。头像存储上传与真实邮件投递本轮没有复测；未提交、推送或部署，LiveBoard 未修改。


## 2026-10-16 — 视觉验收收尾

- 继续完成输入控件的边界对比度校准：将强边界调整为 `#6c6a61`，与输入底色 `#1b1b19` 为 3.18:1，与面板 `#20201e` 为 3.01:1；次文字对页面底色为 7.38:1。为邀请选填区域补充上方间距。
- 最终 `pnpm build` 通过，刷新登录、个人资料、管理后台与邀请页的交付截图；复核 320px 无页面横向溢出、输入边界计算样式、密码弹窗初始焦点与 Esc。浏览器无未捕获异常或 hydration 警告。
- 本机预览使用一次性数据库与临时环境配置；代码尚未提交、推送或部署。

## 2026-10-16 — 连续列表与开放布局

- 按用户进一步减少 block 布局、包括管理页面的反馈，移除登录品牌区域、资料分组、后台和邀请页的外层面板；以留白、列对齐和细分隔线组织信息。保留当前石墨黑、暖白和陶土米色系统，输入与弹窗继续使用明确边界。
- 后台去除独立数字概览块，将真实应用/成员数量附在吸顶导航中。应用改成原生 `details` 行，展开后并列显示登录设置与事件通知；新增表单在列表下按需展开。成员表和最近操作直接铺在页面上；邀请页采用窄表单、宽记录列与单条竖分隔线。
- 手机成员表以带字段标签的纵向记录呈现，保留表格语义角色；用户名和身份资料编辑时占满行宽，身份编辑焦点进入首个输入框。应用展开箭头在手机上保留；全局错误与一次性凭据出现时滚入视野并获得焦点，避免长页面中的操作结果被忽略。
- 开发服务器继续提供旧 CSS，浏览器计算样式与源文件不一致；停止本任务的开发进程后使用新生产构建复核，未删除或更换 `.next`，最终箭头及手机编辑宽度符合源码。
- `pnpm validate` 64 项通过、43 项环境专项跳过；`pnpm build` 成功。生产构建 Chrome 在 1440/1024/768/390/320px 检查首页、登录、资料、管理与邀请页面及应用/创建展开状态，均无页面横向溢出；390/320px 成员列表无需横向拖动。
- 实际浏览器操作通过：键盘展开应用/创建表单、无效配置的 400 与错误焦点、创建失败后重试成功及一次性凭据展示、成员重名 409、手机身份资料保存与刷新读回、邀请选填展开、撤回确认取消和邮件停用反馈。临时应用已从本地数据库移除，成员资料已还原；未发送邮件。另复核登录跳过导航、错误焦点与密码弹窗 Esc。
- 更新设计说明及桌面/手机截图。无认证协议、权限、数据库模型或 LiveBoard 改动；本轮保留在本地，未提交、推送或部署。

## 2026-10-16 — 管理页面拆分与服务端分页

- 根据“应用/成员/操作记录分页展示、不要堆在一页跳转”的反馈，将管理控制台拆成应用、成员、邀请、操作记录四个独立地址，`/admin` 重定向至应用列表。移除旧 `AdminConsole`，共享页面标题、导航、搜索与分页；保留石墨底色、开放排版、紧凑行和分隔线。
- 应用、成员、邀请列表每页 15 条，操作记录每页 20 条；按当前搜索和筛选计数，只查询当前页。排序使用创建时间及 ID；搜索、页码、邀请状态和应用设置分类存入 URL。新增页码边界、参数编码与标量查询处理的 3 项测试。
- 创建应用和发送邀请使用独立表单页；应用详情按登录设置、事件通知、凭据与状态拆分，成员详情集中处理单个人的用户名、身份资料与状态。列表返回链接保留搜索和页码；创建、编辑与撤回刷新服务器数据。清除邀请搜索保留历史筛选，凭据及邀请结果主动获得焦点。
- 每个新页面在读数据库前重新检查 `ACTIVE + ADMIN`。检查登录路径时发现新管理守卫使用了登录流程不消费的 `returnTo` 参数，修正为现有的 `callbackURL`，并验证登录后回到原搜索页。复用既有安全回跳校验，未改变会话、cookie、issuer、JWKS、token 或权限规则。
- 本地预览的隔离 PostgreSQL 进程曾停止，恢复同一临时数据库后继续验证；未修改项目 `.env`。分页测试数据补齐审批时间、邀请时间关系，并统一 SQL 连接时区为 UTC，避免直接 SQL 与 Prisma 时间基准不同而误判列表排序。清理遵守审计只追加与保留期约束，不绕过触发器；临时账号、应用、邀请及可清理的合成事件已移除，真实 API 审计保留在一次性数据库。
- 最终 `pnpm validate` 67 项通过、43 项环境专项跳过；`pnpm build` 成功，全部 8 个新/调整管理路由生成；完整 `pnpm oidc:smoke:phase4` 授权码 + PKCE 回归通过。
- Chrome 验证四类列表的真实多页数据、无重复、空结果、越界页码、搜索清除、刷新与前进后退；应用子页与详情返回保留上下文。实际验证应用创建错误与重试、一次性凭据确认、停用及列表刷新，成员重名冲突、用户名/身份资料保存与读回、状态停用恢复及禁止自停用，邀请撤回确认/取消、撤回后分页更新及历史查询。
- 未登录、普通成员、停用管理员分别访问全部 8 个路由，均被拒绝；不存在的应用和无效成员 ID 返回 404。真实登录从带搜索和页码的受保护地址回到原位置。8 个路由在 1440/1024/768/390/320px 均无横向溢出，320px 成员编辑和邀请选填支持键盘；未出现页面异常或 hydration 警告。
- 邀请邮件停用错误使用真实本地 API；成功结果与继续邀请界面使用模拟成功响应，未发送邮件。更新界面、Phase 3/4 参考、进度页与最终桌面/手机截图。未修改 LiveBoard、数据库 schema 或 API 契约；未提交、推送或部署。

## 2026-10-16 — PR 提交验收

- 核对远端 PR #49 已合并，原分支提交与最新 `origin/main` 文件树一致；从最新主线建立 `codex/visual-refresh-admin-pagination`，保留全部待提交的视觉、后台分页、文档与截图改动，避免在 PR 中重复包含邀请功能。
- 复跑 `pnpm validate`（67 项通过、43 项环境专项跳过）和 `pnpm build` 成功；外部静态资源上传按本地规则跳过。复用一次性 PostgreSQL，确认 10 项 migration 均已应用、readiness 200，并通过完整 `pnpm oidc:smoke:phase4` 授权码 + PKCE 回归。
- 新生产构建 Chrome 复跑四类列表的跨页无重复、搜索与清除、前进后退、详情返回、创建错误重试、一次性凭据确认、成员资料读回、停用恢复、邀请撤回及登录回跳。全部 8 个管理路由重新验证未登录、普通成员和停用管理员的访问限制，并在 1440/1024/768/390/320px 检查横向溢出和键盘编辑；临时数据已按既有保留约束清理。
- 认证公共页面与资料页另在 1440/390/320px 复核；跳过导航、密码显示、真实错误密码反馈与焦点、资料弹窗初始焦点和 Esc 均通过。检查新桌面/手机截图，无浏览器运行异常或 hydration 警告。SVG XML 与 `git diff --check` 通过；待提交文件未包含本地测试密钥、密码或会话凭据。
- 本轮按 Draft PR 提交，未合并或部署；GitHub CI 单独提供远端证据。Docker、真实邮件投递、头像对象存储和生产跨应用联动未在本轮复测，LiveBoard 未修改。

## 2026-11-06 — 邮箱验证码与会话保留

- 受信设备单独换 IP 或短时重复登录可直接通过密码认证。密码失败阈值从 15 分钟内两次调到五次；保留新设备、User-Agent 变化及 IP 变化叠加高频登录的验证规则。
- 邮箱验证成功后，主动勾选的会话与浏览器 Cookie 可保留 30 天；普通会话仍使用 7 天有效期并可续期。数据库在续期时执行 30 天上限，旧会话保留原到期时间。停用账号的待验证 challenge 无法消费。
- 在隔离 PostgreSQL 和 Mailpit 中通过 `pnpm test:db`（5 项）与 `pnpm test:phase3`（7 项），包括模拟闲置 8 天后复用会话、到期拒绝及普通续期。生产构建和 `pnpm oidc:smoke:phase4` 通过，`pnpm validate` 通过 72 项。
- Chrome 在 1440、390 和 320px 实测验证码收发、错误提示、键盘勾选、横向溢出与 30 天和 7 天 Cookie。改动保留在本地。

## 2026-11-08 — 界面问题修复与认证反馈

- 根据界面评审补齐账号菜单、退出与切换账号；匿名首页直接进入登录，仅在批准应用、精确回调和有效权限下显示来源应用名。资料页改为 URL 标签切换，保留密码直达和受控应用返回；成员等列表收紧标题、筛选与首行间距，统一字号、焦点与触控尺寸。390px 测试资料下，成员首行由约 376px 提前至 268px，密码入口由约 1087px 提前至 578px。
- 增加 challenge 状态与重发端点，复用数据库限流表和行锁，不新增 schema。重发保留原 10 分钟有效期、5 次验证预算，60 秒冷却并最多 3 次；投递失败条件回滚摘要。页面使用服务端时间计算倒计时，展示遮盖邮箱、剩余次数及可恢复错误。初次投递失败取消 challenge；退出取消浏览器绑定的待验证状态并清 Cookie。
- 找回密码与验证请求补齐超时、异常和 finally 状态恢复。邮件停用在查账号前统一拒绝；投递故障只写经过筛选的审计，公开结果继续保持一致。新增 8 项认证集成测试，另补来源应用校验和审计归属回归，匿名密码失败不再误标为系统工作。
- 停用、轮换和会撤销已有授权的配置更新统一确认框，默认取消并保留内部失败反馈。应用创建与编辑共用中文权限选择；一次性凭据默认遮盖、显式复制、确认保存及离开保护，未保存配置同时保护链接、账号退出和支持 Navigation API 的历史切换。邀请状态与操作结果立即提交，操作记录显示中文事件和有权限查看的成员 / 应用名称。
- 最终常规检查 80 项通过、52 项环境专项跳过；生产构建、数据库专项 5 项、认证专项 15 项、内部应用专项 6 项、完整授权码 + PKCE OIDC smoke 通过。另在隔离 PostgreSQL 与本地 SMTP 上完成 94 项 HTTP 验收，覆盖账号枚举边界、验证码状态 / 限额 / 并发、邮件失败、管理员及普通成员权限、应用创建 / 轮换 / 停用、退出取消待验证状态和撤销会话。
- 真实 Edge 验收验证码新旧码、重发保留时限与次数、找回密码断网重试、资料保存与读回、菜单及弹窗键盘 / Esc、确认框内 400 错误、筛选和历史导航、未保存内容离开取消 / 确认以及切换账号保护。8 个资料与管理页面在 1440 / 390 / 320px 均无页面横向溢出。一次性凭据使用无权限占位值完成复制 / 显隐 / 保存保护验收，随后移除临时展示路由；定向清除停机后遗留的开发路由类型再构建，未删除运行中的构建目录。截图与验收边界见 docs/design/ui-fixes-2026-11/README.md。
- 本轮只修改 LiveSSO，未改变 issuer、token / 会话有效期或数据库模型；未复测 Docker、外部邮件、对象存储或生产联动，未提交、推送或部署。
- 验收结束后停止本任务的 Web、SMTP 和 PostgreSQL，移除临时凭据、邮件记录与一次性数据库；已恢复浏览器尺寸并关闭任务标签，保留截图和仓库测试。

## 2026-11-09 — 草稿 PR 提交前复核

- PR #56 合入后的 `main` 与界面修复的原基准文件树一致，将提交基准移至该合并提交，使 PR 差异从界面修复开始。
- `pnpm validate` 通过 80 项常规测试，52 项环境专项跳过。`pnpm build` 通过。使用隔离 PostgreSQL 16 空库部署全部 10 条现有迁移，启动生产构建后 readiness 返回 200，`pnpm oidc:smoke:phase4` 完成授权码与 PKCE 回归。

## 2026-11-09 — Better Auth 1.7 依赖升级

- Better Auth 与 OAuth Provider 同步升级到 1.7.18，补齐增量 PostgreSQL 迁移。数据库同步现有机器授权范围，LiveBoard 的表单凭据登录和 Directory 的 Basic 凭据继续兼容。
- 在隔离 PostgreSQL 与 Mailpit 上验证空库部署、邮件验证码与数据库集成。用 1.6 生产构建签发合成会话和令牌，迁移后复验会话、JWKS、旧访问与刷新令牌、新授权码 + PKCE 及 Directory 请求。恢复 1.6 应用后再次验证授权码流程。

## 2026-11-16 — 事务邮件版式

- 将账号邀请、登录验证码（含重发）、密码重置、邮箱更改验证码和安全提醒接入共享 HTML 模板，同步生成纯文本。链接按钮和备用链接复用各流程生成的 URL；动态内容在 HTML 中转义，邮件无需请求外部图片或字体。
- Chrome 检查 8 种样例在 1440、390、320px 及深浅色下的排版，验证窄屏长链接换行、移除样式块后的基本布局、键盘打开操作链接与验证码连续选取。Mailpit 验证实际登录邮件和模板样例的双正文，本地 HTTP 接收器验证邮件 API 字段。
- `pnpm validate` 通过 84 项常规测试，52 项环境专项跳过；`pnpm build`、`pnpm test:phase3`（15 项）、`pnpm test:email-change`（6 项）、`pnpm test:invitations`（4 项）及 `pnpm oidc:smoke:phase4` 通过。验收使用本地测试数据，生产投递与真实邮箱客户端待验收。
- 提交 PR 前，在 `23ea1a2` 基线上重新安装锁定依赖、部署 11 条现有迁移并复跑上述构建及测试。Better Auth 1.7 的授权码、PKCE 与刷新流程通过，本地 SMTP 接收器确认登录验证码和安全提醒都包含双正文。

## 2026-12-03 — 管理员重置成员密码

- 成员详情增加重置表单及确认反馈。接口复核同源、当前会话和活跃管理员权限，凭据更新、状态撤销和审计通过同一 PostgreSQL 事务提交。
- 隔离 PostgreSQL 16 部署了 11 条现有迁移。`pnpm validate`（84 项通过）、`pnpm build`、`pnpm test:admin-password-reset`（2 项）及使用重置后密码的 `pnpm oidc:smoke` 通过。专项测试沿用审计保留约束，并为每次运行分配独立的测试来源地址。
- Chrome 在 1440、390、320 像素下验证弹窗、键盘、密码不一致、网络失败重试和审计展示。本地 HTTP 邮件接收器确认 HTML 和纯文本提醒均已发送，正文仅通知操作结果。

## 2026-12-03 — 登录错误提示与验证码修复

- 登录与验证码页面识别无业务错误码的 HTTP 429，登录页校验去除首尾空格后的标识符和输入长度。验证码请求按各自的 ID、Cookie 和标签页回跳地址隔离。
- PostgreSQL 事务覆盖验证码消费、Better Auth 会话、受信设备和登录审计。注入审计写入失败后仍可用原验证码完成登录。安全提醒移至 Next.js 响应后任务。
- `pnpm validate`、`pnpm test:phase3`（19 项）、`pnpm build` 与完整 OIDC 授权码、PKCE、consent 和刷新检查通过。Chrome 在 1440 和 390 像素下检查键盘、错误反馈与横向溢出。用 Mailpit 在两个标签页分别接收及提交验证码，确认各自的回跳地址和登录安全提醒。

## 2026-12-04 — 密码长度调整

- 参照 [Google Workspace Directory API 的最短密码长度](https://developers.google.com/workspace/admin/directory/reference/rest/v1/users)，将 LiveSSO 新密码下限由 12 个字符降到 8 个字符，保留 128 个字符上限。Better Auth、邀请与管理员重置接口、表单和初始化命令复用同一配置。
- 浏览器验收发现 Better Auth 1.7 用用户 UUID 查找改密凭据，受邀账号原先使用邮箱作为凭据标识。邀请和管理员补建凭据改用 UUID，邮箱更改保留凭据标识，已有账号通过数据迁移补齐。迁移保留已有 UUID 凭据、密码摘要和会话。
- `pnpm validate` 通过 84 项常规测试，`pnpm build` 通过。隔离 PostgreSQL 上空库和已有凭据的迁移通过，认证、邀请、管理员重置、邮箱和用户名专项共 39 项通过。初始管理员命令拒绝 7 和 129 个字符并接受 8 个字符，使用该账号运行完整 `pnpm oidc:smoke` 通过。
- Chrome 在 1440 和 390 像素下验证邀请设密、本人改密、管理员重置和找回重置，检查键盘提交、错误反馈和横向溢出。四个接口均拒绝 7 和 129 个字符并接受 8 个字符。

## 2026-12-26 — 独立界面选型

- 在 `prototypes/ui` 复用 LiveBoard 的 shadcn Base Nova 组件和 Lucide 图标，新增三组 SVG 品牌图标、插画与响应式布局。原型单独构建并检查类型，Next.js 的 TypeScript 工程不加载该独立包。未改动正式路由、会话、权限或 OIDC。
- 原型构建通过。Chrome 在 1440、1366、1024、768、390、320 像素宽度检查三版登录、个人资料和成员管理，无页面横向溢出。1440、390、320 像素下用离线文件验证键盘提交、空值错误、密码显隐、找回入口、资料弹窗焦点与 Esc、成员搜索与模拟邀请，未发出网络请求。
- 根目录 `pnpm validate` 通过 84 项常规测试。本地生产模式构建初次因缺少两项环境变量中止，在构建进程内提供一次性 `SECURITY_HASH_SECRET` 和 `OUTBOX_WORKER_SECRET` 后 `pnpm build` 通过。未部署。

## 2026-12-26 — 光轨和票根动效预览

- 在独立预览中为光轨加入流动曲线和追光，为票根加入入场、花纹旋转、印章和条码扫描。两版支持暂停和重播，保留表单输入。青屿和正式应用未调整。
- 原型构建与根目录 `pnpm validate` 通过。Chrome 验证动效播放、暂停、继续、重播、减少动态效果和 320 至 1440 像素布局。修正暂停状态下切换资料页会出现半透明内容的问题，复测两版均完整显示。

## 2026-12-26 — C 版票根迁入正式应用

- 按选型结果替换 favicon 和内联品牌图标，认证页共用票根布局。账号中心、资料区、应用、成员、邀请与操作记录统一采用暖白纸面、橙黑配色和 Lucide 图标。花纹与条码可暂停，遵从减少动态效果偏好。引入 shadcn/ui Base Nova、Base UI 和带前缀的 Tailwind 4，保留原生确认框、表单约束、授权与回跳检查。
- 首次构建发现动效工具类不能嵌套在 CSS 层内，改为顶层导入。最终 `pnpm install --frozen-lockfile`、`pnpm validate`（84 项常规测试通过）及 `pnpm build` 通过。调整窄屏登录说明与身份区花纹位置，使用 standalone 构建复测。
- 临时环境重启更换了 Better Auth 密钥，旧测试库无法解密原 JWKS，导致令牌交换失败。在全新的隔离 PostgreSQL 库部署已有迁移，使用固定的同一服务进程连续两次通过 `pnpm oidc:smoke`，覆盖授权码、PKCE、consent、ID token 声明及刷新。没有修改密钥策略、认证协议或现有迁移。
- Chrome 在 1440、390、320 像素检查 25 个页面及状态，无横向溢出。验证错误提示与焦点、键盘登录、账号菜单、资料保存与刷新、弹窗 Esc、成员搜索、重置密码与停用确认的取消焦点、测试应用创建与密钥遮盖、审计筛选和退出。验证码、邀请和重置入口检查无效请求状态，未接入外部邮件或对象存储。验收后停止临时数据库和应用，未部署。

## 2026-12-27 — 个人资料头像裁切

- 将头像编辑从资料表单拆出，改用可移动、可拉角的正方形选框。圆形预览使用待上传的画布，网格和遮罩单独显示。保留原有头像接口、版本化 URL 和保存后回跳逻辑。
- 320×568 下原弹窗多出 13px 滚动，已压缩说明并给错误消息预留空间。5∶1 长图的最小选框上，Chrome 触屏模拟会把中心按压分配给角点。改为按实际触点区分中心拖动与角点缩放，横图、竖图、方图复测时移动 32px 均保持选框大小。
- `pnpm validate` 通过 92 项常规测试（含 8 项选框测试），跳过 58 项环境专项。隔离 PostgreSQL 部署现有迁移，另以 MinIO 运行 `phase5-profile.integration.test.ts`，3 项通过。首次构建时本机默认数据库不可用，使用隔离库重新执行 `pnpm build` 通过。
- Chrome 在 1440、1280、390、320px 检查裁切弹窗、键盘、鼠标、触屏模拟、重新选同一文件、坏图、格式和大小限制、取消、模拟保存失败与重试。通过真实本地接口上传，刷新后回读 512×512 WebP，核对预览并再次裁切。已停止临时服务，未发布。
