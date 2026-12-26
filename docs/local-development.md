# 本地开发与验证

## 环境要求

- Node.js `>=22 <23`
- pnpm `11.7.0`
- Docker Desktop / Docker Engine + Compose
- 可用端口：`3000`、`55432`、`51025`、`58025`、`59000`、`59001`

## 正式界面验收

正式应用已采用 C 版票根。根目录执行 `pnpm install --frozen-lockfile` 后，按[首次启动](#首次启动)说明准备数据库、运行 `pnpm dev`，访问 [登录页](http://localhost:3000/sign-in)。使用本地测试账号检查资料编辑、菜单和有权限的管理页面。Chrome 检查 1440、390、320 像素宽度、错误焦点、键盘操作和横向溢出，另验证花纹暂停、继续与系统减少动态效果。公共认证布局变更还须执行常规验证、构建和完整 OIDC smoke。

同一个测试数据库复用已有 JWKS 时保持 `BETTER_AUTH_SECRET` 一致。每次随机生成密钥的隔离验收应使用新的 disposable 数据库，不要删除共享环境的密钥来修复测试配置。

## 界面选型预览

在仓库根目录执行以下命令。预览使用独立的 pnpm 依赖和 TypeScript 配置，无需启动 Next.js、Docker 或数据库。

```bash
cd prototypes/ui
pnpm install --frozen-lockfile
pnpm build
pnpm preview
```

访问 [光轨](http://127.0.0.1:4186/#orbit/login)、[青屿](http://127.0.0.1:4186/#isle/login) 或 [票根](http://127.0.0.1:4186/#pass/login)，也可以直接打开构建产物 `dist/index.html`。底栏切换设计和页面，右侧关闭按钮收起底栏。仅使用虚构信息，填写任意非空用户名和模拟密码即可进入个人资料。资料修改在刷新后恢复，不会创建会话、发邮件或写入数据库。

光轨和票根在底栏提供暂停、继续和重播按钮，重播保留表单输入。系统启用“减少动态效果”时自动使用静态画面并隐藏动效按钮。青屿保持静态。

修改原型后在该目录运行 `pnpm build`，其中包含独立的严格类型检查。仓库根目录的 `pnpm validate` 仍检查正式应用，根目录 ESLint 同时检查原型源码。

## 首次启动

```bash
pnpm install
docker compose up -d postgres minio mailpit
pnpm db:migrate
pnpm dev
```

访问地址：

- 应用：<http://localhost:3000>
- liveness：<http://localhost:3000/api/health>
- readiness：<http://localhost:3000/api/health/ready>
- Mailpit UI：<http://localhost:58025>
- MinIO Console：<http://localhost:59001>

`.env` 是被 Git 忽略的本地配置；从 `.env.example` 创建时必须更换占位 secret。不要将本地 `.env`、数据库 volume 或测试凭据复制到部署环境。

生产环境必须分别配置 `BETTER_AUTH_SECRET` 与 `SECURITY_HASH_SECRET`。后者用于邀请、OTP、受信设备和请求上下文摘要，不得与会话/JWKS 密钥复用。开发环境可以暂时回退到 `BETTER_AUTH_SECRET`，但不能把该降级带入任何生产部署。

本地验证邮件流程时设置：

```bash
MAIL_ENABLED=true
MAIL_TRANSPORT=smtp
MAIL_SMTP_HOST=localhost
MAIL_SMTP_PORT=51025
```

以上端口适用于宿主机运行 `pnpm dev`。Compose app 容器默认连接 `mailpit:1025`；可通过同名环境变量覆盖为外部 SMTP 或 HTTP provider。

使用本地测试账号触发邮件后，可在 Mailpit 的 HTML 和纯文本视图检查正文。缩窄预览区检查链接是否换行，确认邀请和重置按钮与下方备用链接指向同一地址，并核对验证码可整段复制、有效期与重发提示正确。

生产 HTTP 邮件供应商使用 `MAIL_TRANSPORT=http`、`MAIL_API_URL` 和可选 `MAIL_API_TOKEN`。自部署关闭邮件会同时关闭邀请与找回密码，并让风险登录以可审计的降级方式继续；官方生产不允许该降级。

静态资源默认继续由 Next.js/Vercel 提供（`STATIC_ASSET_PROVIDER=vercel`）。可选 EdgeOne 上传只在 `VERCEL=1` 且 `VERCEL_ENV=production` 的构建完成后执行；本地、Preview 和 Docker 构建不会访问 EdgeOne。完整变量、未备案区域限制、验证与回滚步骤见 [Phase 5 部署参考](./reference/phase5-profile-deployment.md#edgeone-可选静态资源分发)。

## 创建第一个本地用户

仅当数据库没有任何用户时运行，用于创建唯一的初始平台管理员：

```bash
BOOTSTRAP_EMAIL=you@example.com \
BOOTSTRAP_USERNAME=your_name \
BOOTSTRAP_NAME='Your Name' \
BOOTSTRAP_PASSWORD='use-a-long-random-password' \
pnpm user:create-initial
```

脚本使用 PostgreSQL advisory lock 串行化空库检查，显式创建 `ADMIN` 并写入 SYSTEM 审计。数据库已有用户时脚本会拒绝执行；正式的后续账号必须通过管理员邀请创建，并保持默认 `USER`。

`BOOTSTRAP_EMAIL` 必须是最长 254 字符的普通邮箱地址，不能带 shell 引号或显示名。历史版本如果已经创建了唯一 bootstrap 管理员且其邮箱格式无效，可在确认数据库仍只有该一个用户后运行 `pnpm user:repair-initial-email`；命令通过 `REPAIR_ADMIN_EMAIL` 读取新地址，只允许替换无效邮箱，同时取消遗留的待处理登录 challenge 并写入 CRITICAL SYSTEM 审计。已是有效邮箱或无法证明唯一 bootstrap 管理员时会拒绝执行。

## 常规验证

```bash
pnpm validate
pnpm build
pnpm test:db
pnpm test:phase3
pnpm test:phase4
pnpm test:phase5
pnpm test:email-change
pnpm test:username
pnpm test:admin-password-reset
pnpm test:invitations
```

`pnpm validate` 依次运行 ESLint、Prisma generate + TypeScript 和 Vitest。

`pnpm test:db` 需要本地 PostgreSQL，验证 Phase 2 一次性消费和 outbox 并发租约。数据库结构改动后应同时运行该命令。

`pnpm test:phase3` 还需要本地 Mailpit，验证受信设备换 IP 后直登、新设备邮件 OTP、选择保持登录后的会话期限和过期拒绝、枚举保护、数据库限流与公开注册关闭。

该命令同时执行登录验证恢复专项，验证脱敏状态、并发重发与冷却、原期限和失败额度保留、旧码失效、终态/停用拒绝、发送失败恢复、同源校验、退出取消、双标签页验证隔离、审计失败回滚和慢提醒邮件。恢复专项模拟邮件故障，并使用 disposable PostgreSQL 进行事务回滚测试；既有风险登录专项通过真实 SMTP 收件器读取邮件。浏览器验收另覆盖无有效验证直接访问、错码与重发、断网重试、账号切换、危险操作取消/确认，以及资料与后台的 1440/390/320px 布局。

`pnpm test:email-change` 需要已执行全部 migration 的 disposable PostgreSQL，覆盖身份/来源/密码检查、OTP 锁定/过期/单次消费、并发回滚、占用与停用拒绝、邮件失败和资料事件。该测试 mock 邮件发送，不访问生产邮箱。

`pnpm test:invitations` 需要已执行全部 migration 的 disposable PostgreSQL，验证管理员撤回邀请、释放邮箱与用户名预留、旧链接失效及并发终态。该测试不发送邮件。

`pnpm test:admin-password-reset` 使用已迁移的 disposable PostgreSQL，验证操作者权限、旧会话与恢复链接失效、新旧密码登录、待验证状态清理及审计。该套件关闭邮件，涉及安全提醒的人工验收可使用本地收件器。

`pnpm test:phase4` 需要本地 PostgreSQL，验证 client 审批、scope/redirect 拒绝、secret 摘要、Directory M2M token 和签名 outbox 投递。

`pnpm test:phase5` 需要本地 PostgreSQL 和 MinIO，并要求 `minio-init` 已创建 `hflive-auth` bucket；它验证真实对象写入、512×512 WebP 规范化、版本替换和资料事件。

## GitHub CI

`.github/workflows/ci.yml` 对 `main` push 和 pull request 运行三个最小权限 job：

- `validate-and-build`：锁定 Node.js 22 与 pnpm 11.7.0，执行 `pnpm validate` 和生产构建。
- `integration`：启动 disposable PostgreSQL、MinIO、Mailpit，应用 migration 后执行 Phase 2–5 专项测试，并总是删除 CI volume。
- MinIO server 与 bucket 初始化共用固定摘要的 `ghcr.io/coollabsio/minio` 镜像；镜像由 Coolify 团队根据 MinIO 源码构建，并包含 `mc`。Docker Hub 的 `minio/minio` 无法拉取，Quay 镜像在 GitHub runner 上返回 `unauthorized`。更新镜像版本与摘要时需重新运行容器集成验证。
- `container-build`：验证 Compose 配置并实际构建 migrator 与 standalone app 镜像。

工作流只使用 GitHub 官方 Action，并固定到完整 commit SHA；`GITHUB_TOKEN` 默认只有 contents read 权限。CI 变量均为 runner 内 disposable 值，禁止把生产 secret 写入 workflow。

事件 worker 端点必须配置至少 32 字符的 `OUTBOX_WORKER_SECRET`；Vercel Cron 也可使用平台注入的 `CRON_SECRET`。自部署需要每分钟以 Bearer token 调用 `/api/internal/outbox/dispatch`。官方 Hobby 若要让 Neon 空闲休眠，还需配置 `OUTBOX_WAKE_URL`（Worker `/wake`）并绑定 KV。两类 secret 都不能写入日志或接收方配置。

认证/OIDC 改动还必须针对已登记的测试 client 运行：

```bash
OIDC_SMOKE_USERNAME=... \
OIDC_SMOKE_PASSWORD=... \
OIDC_SMOKE_CLIENT_ID=... \
OIDC_SMOKE_CLIENT_SECRET=... \
pnpm oidc:smoke
```

不要把这些变量写入文档、脚本或提交。smoke 会验证登录、PKCE、state、nonce、consent、授权码交换、refresh token 和关键 ID token claims。

## 数据库变更

```bash
pnpm db:generate
pnpm prisma migrate dev --name describe_the_change
pnpm db:deploy
```

- 修改 `prisma/schema.prisma` 后必须创建 migration。
- Better Auth CLI generate 可能覆盖 schema；存在 HFLive 自定义模型后必须先生成到临时位置或严格审查 diff。
- 不使用 `db push` 代替正式 migration。

包含密码长度调整的版本同时包含凭据标识迁移。发布时执行 `pnpm db:deploy`，使已有凭据可由 Better Auth 的本人改密和密码恢复流程识别。迁移只更新凭据标识，已有密码和会话可继续使用。

## 完整 Docker 自部署验证

```bash
docker compose --profile app up -d --build
docker compose --profile app ps -a
docker compose logs --no-color migrate app
```

预期结果：

- `migrate` 以退出码 0 结束。
- `postgres`、`minio`、`mailpit` 健康。
- `minio-init` 以退出码 0 幂等创建私有 bucket。
- `app` 持续运行。
- `/api/health/ready` 返回 200 且 `database=connected`。

Compose 内 app 默认通过 `http://minio:9000` 访问对象存储。宿主机 `.env` 的 `S3_ENDPOINT=http://localhost:59000` 不会覆盖容器 endpoint；若容器需要连接外部 S3/R2，使用 `APP_S3_ENDPOINT`。

## 常见问题

### `EMFILE: too many open files, watch`

项目的 `pnpm dev` 已设置 `WATCHPACK_POLLING=true`。如果仍出现问题，先确认运行的确实是 package script，并检查是否有多个 watcher；不要在 Next.js 运行期间删除 `.next/dev`。

### `Failed to decrypt private key`

数据库中的 JWKS 私钥使用 `BETTER_AUTH_SECRET` 加密。应用必须使用生成该 key 时的同一 secret。不要通过关闭私钥加密来绕过；修正 secret 配置或在明确的密钥重建流程中处理旧 JWKS。

### readiness 为 503

依次检查 PostgreSQL 容器健康状态、`DATABASE_URL`、migration 日志和数据库网络。liveness 200 只表示进程活着，不代表数据库可用。

### Compose app 没有启动

查看 `migrate` 容器退出码和日志。app 被设计为只在 migration 成功后启动，不应跳过该依赖。

### 用户名修改专项验证

`pnpm test:username` 使用已迁移的 disposable PostgreSQL，关闭邮件发送，验证管理员权限、格式、大小写重名、邀请预留/过期、并发争用、审计/资料事件，以及旧用户名拒绝、新用户名与邮箱登录。CI integration job 执行该套件。后台 UI 还需检查桌面/手机编辑、保存、取消、错误提示与键盘操作；认证改动继续运行完整 `pnpm oidc:smoke`。

### 邀请可选资料验证

`pnpm test:invitations` 在 disposable PostgreSQL 覆盖省略/null/空白用户名、选填身份标签和真名、字段长度与控制字符、接受时忽略伪造资料、并发单次消费及其他邀请的用户名预留。邮件在该专项中使用 mock；浏览器验收可使用仅监听本机的 HTTP 邮件接收器。运行前先部署全部 migration；认证回归继续执行完整 `pnpm oidc:smoke`。
