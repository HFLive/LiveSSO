# 架构与关键边界

状态：Phase 0–5 与 Phase 7 已验收；Phase 6 代码/本机联调完成、生产部署证据待闭环
最后更新：2026-08-11

## 系统目标

HFLive Auth 是 HFLive 组织内项目的统一身份平台。它提供统一账号、显示名、头像和全局账号状态，但不接管各应用内部的业务角色与权限。

官方实例使用稳定 issuer `https://auth.hsfz.live`。平台不开放公共注册，也不允许第三方动态登记 OAuth client。非官方 LiveBoard 和成员自部署实例仍可选择本地认证。

## 组件关系

```text
用户浏览器
   │
   ├── HFLive Auth / Next.js
   │      ├── Better Auth 密码与会话
   │      ├── OAuth Provider / OIDC
   │      ├── HFLive 邀请、邮件、风险与恢复业务层
   │      └── Prisma
   │             └── PostgreSQL
   │
   ├── 对象存储：R2（官方）或 S3/MinIO（自部署）
   └── 事务邮件：HTTP API Provider（官方）或 Mailpit（开发）

接入应用（首个为 LiveBoard）
   ├── 通过 OIDC 登录并以 issuer + sub 识别全局身份
   ├── 保存自己的本地会话
   └── 保存自己的角色、权限和业务数据
```

## 认证协议

- OAuth 2.1 / OpenID Connect authorization code flow + PKCE。
- scopes：`openid profile email offline_access`。
- 稳定 claims：`sub`、`email`、`email_verified`、`preferred_username`、`name`、`picture`。
- issuer 是站点根域，不包含 Better Auth 的 `/api/auth` base path。
- authorization code 有效期 5 分钟；access/id token 15 分钟；refresh token 30 天。
- 使用 EdDSA JWKS；当前轮换周期和旧 key 宽限均为 30 天。成功 JWKS 响应允许公开缓存 5 分钟并短暂 stale-while-revalidate 5 分钟，失败响应不缓存。
- client secret、opaque access token 和 refresh token 使用摘要存储。

OIDC token 不携带 LiveBoard 管理员或业务角色。接入应用必须依据本地授权数据做最终权限判断。

## 身份与资料归属

| 数据                               | 权威来源     |
| ---------------------------------- | ------------ |
| `sub`、用户名、邮箱、邮箱验证状态  | HFLive Auth  |
| 用户自定义显示名、管理员设置的身份标签和真名、头像、全局账号状态 | HFLive Auth |
| LiveBoard member/admin/super_admin | LiveBoard    |
| 课堂、内容、通知和其他业务数据     | 对应接入应用 |

邮箱更改由本人会话、当前密码和新邮箱验证码授权；验证完成才更新全局邮箱并发布资料事件。邮箱变化不改变 `sub`，也不触发接入应用的自动账号关联。

用户本人确认当前密码后可以更改登录用户名，本人接口按账号在 PostgreSQL 中限制为每 10 分钟最多 5 次尝试；平台管理员也可以代为修改。用户名按 3–32 位 ASCII 字母、数字或下划线校验并转为小写保存，同时检查用户及有效邀请的占用。修改与审计、资料 outbox 在同一事务提交；用户 UUID、OIDC `sub`、账号权限及会话不变。已签发 JWT 中的旧用户名可保留至到期，新签发 claims 与 Directory 读取新值。

首次设置、修改和重置全局登录密码时均要求新密码为 8–128 个字符。已登录用户在资料页确认当前密码后可通过 Better Auth 修改密码，并撤销其他 HFLive Auth 会话。密码与会话由 HFLive Auth 管理，接入应用不维护该密码；既有应用本地会话是否撤销由各应用自身决定。

密码凭据的 `accountId` 使用其用户 UUID，与 Better Auth 的改密和找回流程一致。邮箱变更仅更新用户邮箱。已有邮箱标识的凭据由迁移补齐 UUID 标识；同一用户已有 UUID 凭据时，以该凭据为准。

活跃平台管理员可从成员详情为其他账号重置全局登录密码。凭据更新、平台会话撤销、待处理验证失效和审计在同一数据库事务提交。各接入应用继续管理自己的本地会话，已签发的 OIDC 令牌继续遵循现行有效期和撤销规则。

身份展示以用户可修改的 `name` 为主，后接较小的管理员标签和真名，下一行显示 `@username`；空间有限的列表可省略 `@username`。标签与真名仅由平台管理员设置，可清空；管理员也可在邀请时预设，接受邀请后由服务端写入新账号，成员不能通过接受请求改写。邀请用户名可选，留空时由成员选择，接受事务检查正式账号与其他有效邀请的占用；Directory 的 `directory:user:read` 返回这两个可选字段，资料事件触发接入应用重新读取。OIDC 稳定 claims 不变，`sub` 与会话不变。接入应用继续独立管理自己的业务标签。

资料事件是同步提示，接入应用应以 `(issuer, sub)` 定位既有账号，随后从 Directory 回拉权威快照。用户从本平台资料页返回接入应用时，接入应用也可主动回拉；头像或显示名保存本身不改变接入应用的业务角色、授权和本地用户 ID。

LiveBoard 将在 Phase 6 以 `(issuer, subject)` 建立 `ExternalIdentity`。用户名或邮箱冲突不得自动合并；需要旧账号密码证明或管理员人工关联。JIT 只能创建普通成员，不能提升管理员权限。

## 数据与运行状态

PostgreSQL 是唯一受支持的关系数据库。认证系统需要跨 Serverless 实例共享会话、限流、OAuth code/token、challenge、设备、审计和 outbox 状态，因此不得使用进程内存充当权威状态，也不支持 SQLite。

当前 Prisma schema 包含 Better Auth 基础表：

- `User`、`Session`、`Account`、`Verification`
- `Jwks`
- `OauthClient`、`OauthRefreshToken`、`OauthAccessToken`、`OauthConsent`
- `OauthResource`、`OauthClientResource`、`OauthClientAssertion`（Better Auth 1.7 Provider schema）
- `RateLimit`

HFLive 领域表已包含邀请、受信设备、风险 challenge、审计、资料资产、outbox、账号状态、管理员权限、client 审批状态和 webhook 订阅。状态机、保留期与并发契约见 [Phase 2 安全与领域数据参考](./reference/security-domain-data.md)，认证流程见 [Phase 3 认证流程参考](./reference/phase3-auth-flows.md)，内部应用协议见 [Phase 4 参考](./reference/phase4-internal-apps.md)。

## 部署模式

### 官方

- Vercel 运行 Next.js Web/API。
- 托管 PostgreSQL：runtime 使用 pooled URL，migration 使用 direct URL。
- R2 保存头像等对象。
- HTTP API 邮件供应商发送认证事务邮件。
- `DEPLOYMENT_MODE=official`；邮件能力不得静默降级。

### 自部署

- standalone Next.js 容器。
- PostgreSQL + MinIO/S3。
- Compose `migrate` 一次性服务成功后才启动 app。
- `DEPLOYMENT_MODE=self_hosted` 可以显式关闭尚未配置的邮件/对象存储功能。

## 安全边界

- 公开注册和 dynamic client registration 始终关闭。
- redirect URI 精确匹配；client 和 scope 由管理员审批。
- Directory JWT 的 audience 必须包含 `BETTER_AUTH_URL`，同时核对客户端身份、审批状态和 scope。OAuth Provider 的资源配置由服务端维护，浏览器会话无法调用资源管理 API。
- 登录响应避免用户枚举，登录路径使用数据库限流。
- 密码、OTP、token、code、secret 和私钥不得进入日志或文档。
- 新设备/风险登录使用邮箱 OTP；受信设备最长 30 天；TOTP 默认关闭。
- 邮箱验证后可主动选择在当前浏览器保留 30 天登录。普通 HFLive Auth 会话沿用 7 天有效期，续期以登录后 30 天为上限；服务端继续检查会话有效期和撤销状态。
- 登录验证码重发保留原期限和尝试额度，使用 PostgreSQL 保存冷却与重发次数，与消费共享行锁；浏览器只获得脱敏状态。主动退出同时取消当前浏览器绑定的待验证登录，不改变各接入应用独立管理会话的边界。
- 全局封禁采用事件通知 + 接入方周期刷新，不追求数秒内强一致。
- HFLive Auth 故障不能让接入应用自动提升权限；LiveBoard 保留受控回滚和本地紧急入口。

## 当前阶段边界

HFLive Auth 的头像、对象存储、版本化资料 URL、资料事件、Docker/MinIO、自部署恢复和官方生产基础设施均已验收，核心身份平台已上线。LiveBoard 尚未接入；Phase 6 将先完成现有认证/数据模型审查和设计冻结，再实现 OIDC 映射、JIT、状态同步与回滚。正式 client 的 OIDC/Directory `picture` 和 `user.profile.changed` webhook 验收属于该接入链路。
