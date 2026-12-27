# Phase 5 头像与部署参考

状态：Phase 5 完成；正式 client 的 OIDC/Directory/webhook 验收转入 Phase 6
最后更新：2026-12-27

## 头像契约

- 已登录且状态为 `ACTIVE` 的用户通过 `/profile` 管理个人资料；页面集中展示头像、显示名、用户名、邮箱验证状态、账号类型和加入时间。显示名通过 `PATCH /api/profile`、头像通过 `POST /api/profile/avatar` 由本人修改；用户名仍由管理员维护；邮箱可通过当前密码和新邮箱验证码自助更改，见 [邮箱更改契约](./phase3-auth-flows.md#自助更改邮箱)。
- 已批准应用可在资料页 URL 中携带 `returnTo`。服务端只接受与已审批、启用 client 的 redirect URI 同源的 HTTPS 页面，移除 fragment；资料页会显示“完成并返回”和经确认的产品名，头像保存成功后也会自动返回该页面。直接访问资料页仍显示“返回首页”，未批准目标会被忽略，避免开放重定向。
- 浏览器在本地提供正方形选框、移动、缩放、旋转、重置和圆形预览。仅在保存时上传选中的 512×512 正方形图像。服务端仍重新解码并输出 512×512 WebP。再次裁切当前头像时读取已保存的版本，无法还原之前裁掉的部分。
- 输入只接受 JPEG、PNG、WebP，原文件最大 8 MiB，任一边最大 8192 像素；解码失败、像素炸弹或错误格式统一拒绝。
- 对象键使用 `avatars/{sub}/{uuid}.webp`，bucket 保持私有。应用通过 `GET /api/profile/avatar/{sub}?v={version}` 流式读取，不把对象存储凭据或临时签名 URL 暴露给浏览器。
- `User.image` 与 OIDC `picture` 使用同源、版本化 URL。成功替换后旧 `ACTIVE` 资产转为 `REPLACED`，新资产转为 `ACTIVE`。
- 版本化响应使用一年 immutable cache；旧版本至少保留 30 天，以覆盖已签发 token 和接入应用缓存。后续清理任务只能删除已超过保留期的 `REPLACED/DELETED` 对象。
- 头像读取要求合法 UUID 与正整数版本；参数错误、未找到和存储故障均显式使用 `private, no-store`，只有成功的版本化对象可以公开 immutable 缓存。
- 显示名或头像更新事务写入 `user.profile.changed` 审计，并为每个启用且订阅该事件的已批准 client 建立独立 outbox；接入应用收到事件后通过 Directory API 校准完整资料。

## 对象存储环境

| 变量 | 说明 |
| --- | --- |
| `OBJECT_STORAGE_ENABLED` | 是否启用头像；官方生产必须为 `true` |
| `S3_ENDPOINT` | S3 兼容 endpoint；R2 使用账户 endpoint，宿主机 MinIO 使用 `http://localhost:59000` |
| `S3_REGION` | R2/MinIO 默认 `auto` |
| `S3_BUCKET` | 私有 bucket 名，默认示例为 `hflive-auth` |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | 最小 bucket 读写凭据 |
| `S3_FORCE_PATH_STYLE` | MinIO 使用 `true`；R2 通常使用 `false` |
| `APP_S3_ENDPOINT` | 仅 Compose app 覆盖；默认使用 `http://minio:9000`，避免宿主机 `localhost` endpoint 泄漏进容器 |

官方生产缺少对象存储时环境校验必须启动失败。自部署可以显式关闭，`/profile` 会展示能力降级且上传 API 返回 503。

## 官方部署检查

1. Vercel production 绑定固定域名 `auth.hsfz.live`，`BETTER_AUTH_URL` 与 `NEXT_PUBLIC_AUTH_URL` 均为 `https://auth.hsfz.live`。
2. `DATABASE_URL` 使用 pooled PostgreSQL URL，`DIRECT_DATABASE_URL` 使用 direct URL；Neon 连接串显式使用 `sslmode=verify-full`（保留 Neon 提供的 `channel_binding=require`），避免依赖 `pg` 即将变化的 `sslmode=require` 兼容语义。Vercel Production 构建通过 `pnpm vercel:build` 先执行 `pnpm db:deploy`，migration 失败必须阻止发布；Preview 构建不修改生产数据库。
3. R2 bucket 保持私有，S3 API token 仅授予该 bucket 的对象读写；Vercel 使用 R2 S3 endpoint，`S3_FORCE_PATH_STYLE=false`。
4. `DEPLOYMENT_MODE=official`、`MAIL_ENABLED=true`、`MAIL_TRANSPORT=http`，并配置邮件 API；同时配置独立的会话、摘要和 worker secret。
5. Vercel Pro 可直接配置每分钟 Cron。Hobby 不支持该频率，必须部署 `infrastructure/cloudflare-outbox-scheduler`，将同一 `OUTBOX_WORKER_SECRET` 作为 Cloudflare Worker secret 注入，并保持 `* * * * *` Cron Trigger。再创建 KV namespace `OUTBOX_PENDING` 绑定到 Worker，并在 Vercel 设置 `OUTBOX_WAKE_URL` 为该 Worker 的 HTTPS `/wake`。未绑定 KV 时分钟 Cron 仍会每次打 Auth（旧行为）；绑定后空闲期间不再查询 Neon。
6. 部署后验证 readiness、邀请邮件、风险 OTP、头像上传/读取、OIDC `picture`、Directory `picture` 和 `user.profile.changed` webhook。

正式验收必须记录实际 deployment URL、migration 结果、R2 对象元数据、邮件 provider 接收结果和完整 OIDC smoke；不能用本地构建替代。

Vercel 使用框架集成生成函数产物，`DEPLOYMENT_MODE=official` 或平台 `VERCEL=1` 时不启用 Next.js `output: "standalone"`。Docker/self-hosted 构建继续生成 `.next/standalone`，供 Dockerfile 的 runner stage 使用。两种产物不能在部署配置中混用。

### EdgeOne 可选静态资源分发

官方 Vercel 部署可选择把本次 Next.js 构建生成的公开 `/_next/static/*` 上传到 EdgeOne Pages Makers。HTML、认证/API 请求、头像与其他 R2 对象仍由 `auth.hsfz.live`、Vercel 和私有 R2 提供；EdgeOne 不接触 cookie、token、用户资料或服务端响应。

| 变量 | 说明 |
| --- | --- |
| `STATIC_ASSET_PROVIDER` | 默认 `vercel`；启用时设为 `edgeone` |
| `EDGEONE_ASSET_ORIGIN` | 已绑定到 Makers 项目的独立 HTTPS origin，例如 `https://static-auth.hsfz.live` |
| `EDGEONE_PROJECT_NAME` | Makers 项目名；默认 `hflive-auth-static-eo` |
| `EDGEONE_API_TOKEN` | 仅用于 Production 构建上传的敏感 token，不得写入仓库或日志 |

启用步骤：

1. 在 EdgeOne Pages 创建 Direct Upload/Makers 项目 `hflive-auth-static-eo`，区域选择 `overseas`，再绑定独立静态域名。
2. 先保持 `STATIC_ASSET_PROVIDER=vercel`，确认静态域名证书和 DNS 可用；随后在 Vercel Production 环境添加 origin、项目名和敏感 token。
3. 将 `STATIC_ASSET_PROVIDER` 切换为 `edgeone` 并触发 Production redeploy。Preview 和本地构建不会上传。
4. 构建脚本只复制 `.next/static`，为哈希资源设置一年 immutable cache 与跨源读取头，上传后从配置的公开 origin 回读文件，并校验 HTTP 状态、JavaScript MIME 和精确字节。上传或校验失败会让 Production 构建失败，避免 HTML 引用尚未可用的资源。
5. 验收页面 HTML 中的 `/_next/static/` URL 已使用静态 origin，并分别从中国大陆网络和境外网络记录首字节、完整加载、失败率及回源情况。没有真实网络测量时不得宣称大陆访问已提速。

`hsfz.live` 当前没有中国大陆 ICP 备案，因此项目必须固定使用 `overseas`，不能启用中国大陆或全球可用区，也不能把该路径描述为“中国大陆 CDN”。它可能改善跨境路由和缓存命中，但不保证中国大陆访问速度。回滚只需把 `STATIC_ASSET_PROVIDER` 改回 `vercel` 并重新部署；已上传的内容哈希资源不含秘密，可以在确认新部署不再引用后按 EdgeOne 保留策略清理。

### Vercel Hobby 的 Cloudflare 调度器

`vercel.json` 不登记 Cron，以免 Hobby 部署因每分钟计划被拒绝。Cloudflare Worker 配置位于 `infrastructure/cloudflare-outbox-scheduler/wrangler.jsonc`，生产域名固定为 `https://auth.hsfz.live`。部署 Worker 前先在 Vercel 设置至少 32 字符的 `OUTBOX_WORKER_SECRET`，再把完全相同的值通过 Cloudflare secret 管理注入 Worker；不得把值写入 Wrangler 配置、命令参数、日志或仓库。

Worker 向 `/api/internal/outbox/dispatch` 发送带 Bearer 鉴权的 HTTPS `POST`。绑定 `OUTBOX_PENDING` 后，仅在 KV 标记存在（或 6 小时一次兜底）时才发起该请求；应用在写入 outbox 后 `POST /wake` 设置标记。非 2xx 响应只记录状态码并让本次 Cron 失败，不读取失败响应正文，也不会输出 secret。成功响应只解析 `claimed` 计数以决定是否清除标记。Cron Trigger 变更可能需要数分钟传播；验收时应检查 Cloudflare invocation 成功以及空闲时 Neon 可休眠，而不能只确认 Worker 已部署。

### 2026-08-09 官方生产验收快照

- Vercel Hobby 从个人私有 fork 部署，固定域名为 `https://auth.hsfz.live`，函数区域为 `hkg1`；readiness 返回数据库 connected。
- Neon Singapore 的 6 个 migration 已应用，pooled/direct URL 显式使用 `sslmode=verify-full`；生产连接串和凭据未写入仓库。
- Resend 真实新设备 OTP 已投递并完成管理员登录；初始管理员、会话和 `/admin` 权限通过验收。
- 私有 R2 通过真实头像上传、同源读取和刷新后持久化验收。
- Cloudflare Worker 使用加密 `OUTBOX_WORKER_SECRET` 和 `* * * * *` trigger；版本 `f4053126-4dd4-4c32-a55a-d2d3cf826a3a` 的真实 scheduled invocation 为 `outcome: ok`、无异常。
- EdgeOne Makers `hflive-auth-static-eo` 使用排除中国大陆的全球可用区，`static-auth.hsfz.live` 已启用 Force HTTPS 与 HTTP/2；Vercel Production 已完成真实静态上传、公开回读和登录页引用验收。
- Phase 5 已完成。正式 client 的 OIDC smoke、OIDC/Directory `picture` 与 `user.profile.changed` webhook 转入 Phase 6 LiveBoard 接入验收；真实成员邀请和跨区域性能测量作为非阻塞运营验收继续记录。

## 自部署检查

`docker compose --profile app up -d --build` 会先等待 PostgreSQL、幂等创建 MinIO bucket、执行 migration，再启动 standalone app。检查 `migrate` 与 `minio-init` 均退出 0、app 持续运行且 readiness 为 200。宿主机专项测试使用 `pnpm test:phase5`。

备份与恢复见 [操作手册](../operations/backup-restore.md)。
