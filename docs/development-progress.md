# 开发进度

最后更新：2026-12-27
当前阶段：Phase 6/7 生产接入稳定化，继续完善会话复用、资料管理与邀请运营体验
生产状态：HFLive Auth 核心平台已上线。登录修复、邮件版式、管理员密码重置和密码长度调整待发布。

本文件是项目当前完成度和下一步的唯一动态状态页。总体阶段定义见 [实施方案](../IMPLEMENTATION_PLAN.md)，Phase 1 的完成时证据见 [历史验收快照](../PHASE_1_STATUS.md)。

## 2026-12-27 头像编辑

- 个人资料支持拖入换图、裁切当前头像、移动正方形选框、四角缩放、键盘微调、旋转和圆形预览。[桌面与手机截图](./design/ticket-2026-12/README.md)。
- 本地常规检查、生产构建、隔离 PostgreSQL 与 MinIO 专项通过。Chrome 验证触屏模拟、键盘、错误重试和头像保存后回读。待发布。

## 2026-12-26 票根界面

- 已选 C 版票根，完成正式应用的认证页、账号中心、个人资料及管理后台迁移。保留[独立选型预览](./local-development.md#界面选型预览)，另附[正式页面截图](./design/ticket-2026-12/README.md)。
- 本地常规检查、生产构建、隔离库完整 OIDC smoke 和 Chrome 验收通过。此界面更新待发布。

## 2026-12-04 密码长度调整

- 邀请设密、本人改密、找回密码、管理员重置和初始管理员创建统一接受 8–128 个字符的新密码。
- 凭据沿用 Better Auth 的用户 UUID 标识，修复旧邀请账号能登录却无法本人改密的问题。发布包含凭据标识迁移。
- 本地常规检查、生产构建和 PostgreSQL 专项通过。使用 8 个字符的密码完成 OIDC 授权码、PKCE 和刷新验证。Chrome 在 1440 和 390 像素下通过四种密码表单的边界、键盘、错误和横向溢出检查。

## 2026-12-03 登录错误提示与验证码修复

- 登录单独提示输入格式问题和限流。并行打开的验证码页面按验证请求分别保存 Cookie 和回跳。验证码消费、会话、受信设备和审计一起提交，登录安全提醒在响应后发送。
- 隔离 PostgreSQL、Mailpit、完整 OIDC smoke 和本地 Chrome 验收通过。修复待发布，使用现有数据库 schema。

## 2026-12-03 管理员重置成员密码

- 成员详情支持管理员设置其他账号的新密码。提交时撤销目标账号现有的 HFLive Auth 会话和受信设备，取消待验证登录和邮箱更改，使旧找回链接失效，并写入高影响审计。邮件启用时发送安全提醒。
- 本功能在隔离副本通过常规检查、生产构建、PostgreSQL 专项、完整 OIDC smoke 和本地邮件验收。Chrome 覆盖 1440、390、320 像素、键盘、请求失败和真实重置。功能待发布。

## 2026-11-16 事务邮件版式

- 邀请、登录验证码及重发、密码重置、邮箱更改验证码与账号安全提醒已使用统一 HTML 版式，并提供纯文本正文。邀请与重置邮件显示操作按钮、有效期和可复制链接；验证码以可选中的连续数字呈现。
- `pnpm validate`、`pnpm build`、认证、邮箱更改与邀请专项和完整 OIDC smoke 通过。Mailpit 与本地 HTTP 接收器均验证了 HTML 和纯文本正文；Chrome 检查了桌面及手机宽度的深浅色排版。生产投递与真实邮箱客户端待验收。

## 2026-11-09 草稿 PR 提交前复核

- 界面修复分支以 PR #56 合入后的 `main` 为基准。提交前复跑 `pnpm validate`（80 项通过、52 项环境专项跳过）、`pnpm build` 和完整 OIDC 授权码 + PKCE smoke，均通过。隔离 PostgreSQL 16 空库成功应用全部 10 条现有迁移，readiness 返回 200。

## 2026-11-08 界面问题修复与验收

- 账号中心、资料页和后台提供当前账号菜单、退出与切换账号。匿名首页直接进入登录；来源应用名称仅在审批状态、回调白名单和申请权限均有效时展示。资料页使用独立的基本资料 / 登录安全标签，后台收紧标题与列表间距，提升正文、输入和触控目标的可读性。
- 验证码页只在有效 challenge 下展示发送状态、遮盖邮箱、有效期、剩余尝试与重发倒计时。重发间隔 60 秒、最多 3 次，不延长原 10 分钟有效期或重置 5 次尝试；投递失败保留可恢复状态。退出会取消当前浏览器的待验证 challenge。找回密码和验证请求都有超时及重试反馈，恢复邮件故障不会向公开响应暴露账号是否存在。
- 停用成员 / 应用、轮换密钥和会撤销授权的配置保存增加明确后果的确认弹窗，默认聚焦取消，失败留在弹窗内。一次性凭据遮盖、复制并提示保存；未保存的应用配置与未确认保存的凭据保护链接、账号退出及支持 Navigation API 的前进后退。
- 邀请状态切换、操作结果筛选立即更新 URL 和结果；操作记录展示中文事件、操作者与对象，匿名登录尝试明确标为登录请求。创建和编辑应用共用中文权限选择。
- `pnpm validate` 通过（80 项通过、52 项环境专项跳过），`pnpm build`、`pnpm test:db`（5 项）、`pnpm test:phase3`（15 项）、`pnpm test:phase4`（6 项）和完整 `pnpm oidc:smoke:phase4` 通过；另完成隔离数据库上的 94 项 HTTP 验收。
- 真实 Edge 验收覆盖验证码错误 / 重发 / 新旧码、找回密码断网恢复、资料保存读回、键盘和 Esc、确认框内错误、筛选历史、离开取消 / 确认及切换账号保护；实际退出后访问后台要求重新登录。8 个资料 / 管理页面在 1440、390、320px 均无横向溢出。一次性凭据的复制、显隐与保存保护用无实际权限的占位值验收；临时展示路由已移除。[截图与验收说明](./design/ui-fixes-2026-11/README.md)已保存。
- 未修改 LiveBoard、数据库 schema、issuer、密钥轮换协议或会话保留时长。Docker、外部邮件、对象存储和生产跨应用链路本轮未复测。

## 2026-11-06 登录风险与会话保留

- 受信设备换网时通常直接完成密码登录；浏览器标识变化、短时间多次密码失败或换网与高频登录同时出现时仍触发邮箱验证码。
- 验证码页面可主动选择在当前浏览器保持登录 30 天。普通会话按原 7 天有效期续期，续期以登录后 30 天为上限。已停用账号无法使用待验证的登录验证码。
- `pnpm validate`、`pnpm build`、`pnpm test:db`、`pnpm test:phase3` 与完整 OIDC smoke 均通过。Chrome 在 1440、390 和 320px 验证默认不勾选、键盘操作、验证码错误反馈和登录后的 Cookie 期限。

## 2026-10-16 PR 提交验收

- 从最新 `origin/main` 建立 `codex/visual-refresh-admin-pagination`，包含全站视觉、品牌 SVG、后台独立页面与服务端分页，以及对应文档和截图；已合并的邀请功能（PR #49）不重复纳入差异。
- 本轮复跑 `pnpm validate`（67 项通过、43 项环境专项跳过）、`pnpm build`、完整 `pnpm oidc:smoke:phase4`、SVG XML 校验和 `git diff --check`，均通过。一次性本地 PostgreSQL 已应用全部 10 项 migration，readiness 返回 200。
- Chrome 复跑四类列表的分页、搜索、历史导航、错误重试、保存读回和权限检查；全部 8 个管理路由在 1440/1024/768/390/320px 无横向溢出。认证与资料页在 1440/390/320px 复核，并通过键盘跳过导航、密码显示、真实登录错误焦点及弹窗焦点/Esc 检查，无运行异常或 hydration 警告。
- GitHub CI 结果以 PR 检查为准。Docker 镜像构建、真实邮件投递、头像对象存储和生产联动本轮未复测；LiveBoard 未修改，发布仍需后续明确安排。

## 2026-10-16 管理后台独立页面与分页

- 按用户反馈，以应用、成员、邀请、操作记录四个独立页面替代此前同页锚点跳转。`/admin` 默认进入 `/admin/applications`；共享导航显示当前栏目，每页只查询自身数据。
- 应用、成员、邀请每页 15 条，操作记录每页 20 条；支持服务端搜索、空结果、越界页码收敛。URL 保存搜索、邀请状态筛选与页码，翻页及浏览器前进后退可还原上下文。
- 新建应用、发送邀请、应用设置和成员详情各有独立页面。应用设置进一步按登录、事件、凭据与状态分开；返回详情来源列表保留搜索和页码。创建、保存、撤回后刷新列表；凭据与邀请结果获得焦点，一次性凭据不写入 URL 或本地存储。
- 每个新管理页在查询前复核有效管理员身份。未登录的深链接通过现有 `callbackURL` 流程回到原页面和查询条件；不改变回跳白名单、issuer、cookie、会话寿命、权限或数据库模型。
- 最终 `pnpm validate` 通过（67 项通过、43 项环境专项跳过），`pnpm build` 和完整 `pnpm oidc:smoke:phase4` 通过。新增 3 项测试覆盖分页边界、筛选参数编码和重复/超长查询处理。
- 真实 Chrome 使用隔离本地数据验证四类列表跨页无重复、搜索/筛选/清除、直接打开、刷新、前进后退、详情返回及键盘导航；实际执行应用创建失败重试、凭据确认、应用停用、成员改名冲突/保存、身份资料读回、成员停用恢复、邀请撤回与历史记录更新。未登录、普通成员、停用管理员均无法访问全部 8 个管理路由，错误资源返回 404，登录后正确返回原筛选页。
- 8 个管理路由在 1440/1024/768/390/320px 无页面横向溢出；320px 编辑表单及邀请选填展开通过键盘检查。浏览器无未捕获异常或 hydration 警告。临时成员、应用和邀请已清理，审计保留规则未绕过；邮件停用错误为真实响应，发送成功界面仅使用模拟响应验收，未发送邮件。
- [设计说明](./reference/interface-ux.md#页面布局)和[桌面/手机截图](./design/visual-refresh-2026-10/README.md)已同步，随本轮 Draft PR 提交。LiveBoard 未修改，尚未部署。

## 2026-10-15—16 全站视觉重设计

- 根据用户反馈移除绿色霓虹、发光网格、玻璃效果和旧主题覆盖，改用石墨黑、暖白与少量陶土米色。保留当前 H 轮廓，统一 favicon、内联标识和低对比度几何插画；此前 favicon 的绿色方案在本轮被替换。
- 首页与登录页采用开放排版；登录、恢复、验证、邀请、授权和错误页复用 `AuthFrame`。资料页分为基本资料与登录安全，使用资料行与分隔线；后台采用吸顶导航、可展开应用行、成员表与操作记录，移除独立概览块和大卡片。
- `pnpm validate` 通过（64 项通过、43 项环境专项跳过），`pnpm build` 通过；隔离 PostgreSQL 16 部署全部 10 项 migration，完整 `pnpm oidc:smoke:phase4` 通过授权码与 PKCE 回归。
- Chrome 检查 12 个页面状态在 1440/390/320px 下均无页面横向溢出；检查跳过导航、密码显示、错误焦点、真实显示名保存并刷新读回、密码错误、弹窗键盘/Esc、后台无效回调错误和邀请未启用邮件提示。生产构建页面未出现未捕获异常或 hydration 警告。
- 10 月 16 日补充可读性校准：输入边界对输入底色为 3.18:1、对面板为 3.01:1，调整邀请选填区域间距；最终生产构建通过，更新全部交付截图，并复核 320px 布局与密码弹窗键盘操作。
- 根据后续减少 block 布局的反馈，继续移除登录品牌区域、资料和后台的外层面板；邀请页改为窄表单与宽记录列表。手机成员表改为带字段标签的纵向记录，编辑表单占满行宽；应用展开箭头在手机上保留。
- 扁平布局的最终 `pnpm validate`（64 项通过、43 项环境专项跳过）与 `pnpm build` 通过。生产构建 Chrome 在 1440/1024/768/390/320px 检查首页、登录、资料、管理、邀请及后台展开状态，均无页面横向溢出；390/320px 成员列表无需横向滚动。实际验证应用配置错误的焦点、新建失败后重试与一次性凭据、成员用户名冲突、身份资料保存及刷新读回、邀请选填/撤回确认和邮件停用错误。临时应用已清理，成员资料已还原。
- [设计说明](./reference/interface-ux.md#2026-10-视觉系统)与[验收截图](./design/visual-refresh-2026-10/README.md)已保存。验证使用 disposable 本地账号；头像存储上传、邮件投递与生产联动未在本轮复测。未修改 LiveBoard、认证协议、权限或数据库模型，未发布。

## 2026-10-15 Favicon 与品牌图标

- 将三条分离斜带重构为薄荷绿圆角底上的几何 H，保留斜向连接；首页与登录页内联标记同步，并移除小尺寸辉光。独立 SVG 为 222 字节，附新旧对比和深浅背景小尺寸预览。
- 本地 `pnpm validate`（64 项通过、43 项环境专项跳过）、`pnpm build`、SVG XML 校验与 `git diff --check` 通过；浏览器检查 1280px/390px 页面、键盘返回首页、空表单提示与无横向溢出。
- `/icon.svg` 返回 HTTP 200 和 `image/svg+xml`，页面引用新图标。改动在本地 `codex/refine-favicon` 分支，未提交或部署。

## 2026-10-08 邀请用户名与身份资料选填

- 邀请用户名改为可选；未指定时由受邀者选择，指定时继续只读并由服务端强制采用。管理员可在折叠区域分别预设身份标签和真名，接受邀请时仅从数据库邀请记录复制到新账号，列表可查看资料。
- 接受事务使用 Serializable，检查其他有效邀请的用户名预留；并发接受只成功一次。新账号仍为普通成员，显示名仍由受邀者填写。
- `pnpm validate`（64 项）、`pnpm test:invitations`（4 项）和 `pnpm build` 通过；完整 `pnpm oidc:smoke:phase4` 授权码 + PKCE 回归通过。
- 新 migration 在隔离 PostgreSQL 16 空库部署全部 10 项成功；已有 9 项 migration 且包含旧邀请的数据库升级成功，旧用户名保留、新资料为空。
- Chromium 1280/390/320px 检查无横向溢出；键盘展开/提交、重复邀请错误、指定与自选用户名接受、链接单次使用和网络错误后重试通过。邮件使用本机 HTTP 接收器，未外发真实邮件。
- 代码、migration 和文档通过分支 `codex/optional-invitation-identity` 提交 Draft PR 审查；尚未合并或部署，发布前必须先部署 migration。

## 2026-10-08 标题左侧返回箭头

- 后续按界面反馈移除资料页标题右侧的 HFLive Auth 品牌名及图标，只保留返回箭头和标题；再次通过 `pnpm validate`（64 项）及 Chromium 1280px/390px/320px 布局与焦点检查，生成更新截图。验证使用测试资料，未部署。

- 资料页的返回应用/首页、组织管理页的账号中心入口、成员邀请页的返回控制台统一为标题左侧左箭头；资料页使用“个人资料”作为页面标题，账号显示名作为二级标题。保留原有目标 URL 校验和返回目的地。
- 共用 44×44px 返回链接，提供悬停提示、屏幕阅读器名称与键盘焦点。`pnpm validate` 通过（64 项通过，41 项环境专项跳过）；临时独立构建密钥下的 `pnpm build` 通过。
- 真实 Chromium 使用临时 Next.js 展示路由及测试资料检查 1280px、390px、320px 下的资料/管理/邀请标题、无横向溢出、Tab/Enter 返回和模拟保存错误后的 Esc 关闭；桌面与手机截图已生成。临时展示路由已移除，删除残留的开发路由类型后生产构建成功。未连接真实账号数据库或验证跨站 LiveBoard 跳转，待 PR 合并与部署。

## 2026-09-29 账号密码归属

- LiveSSO 资料页加入当前密码、新密码和确认密码表单；使用 Better Auth 修改全局登录密码并撤销其他 HFLive Auth 会话。LiveBoard 已关联账号的密码入口直达此表单，本地改密 API 拒绝普通已关联账号，最高管理员已启用的应急登录密码仍可单独轮换。
- 本地 `pnpm validate`（64 项常规测试通过）与使用临时独立密钥的 `pnpm build` 已通过。一次性 PostgreSQL 16 的 9 条迁移应用成功；真实 Chromium 验证登录回跳、输入焦点、错误旧密码、成功改密、旧密码登录 401 与新密码登录 200，1280px/390px 均无横向溢出。完整授权码 + PKCE OIDC smoke 通过。生产链路尚未验证。

## 2026-09-28 统一身份展示

- 资料页采用“显示名（管理员标签 真名）”及下一行 `@登录用户名`；管理员可设置或清空标签与真名。Directory 将这两个可选字段提供给已授权应用，资料事件使 LiveBoard 重新同步。
- 两项目的迁移均已在隔离 PostgreSQL 空库通过 `prisma migrate deploy`；本项目 `pnpm validate`、临时独立安全配置下 `pnpm build`、管理员资料与 outbox 集成测试、Directory scope/字段集成测试及完整授权码 OIDC smoke 通过。
- 本机浏览器使用 disposable 管理员验证资料页、管理后台的保存和键盘提交；390px 与 1280px 下资料页无横向溢出。未验证生产 Directory/Webhook 投递。
- 改动仅在本地，未部署；LiveBoard 的独立验证状态见其 `docs/hflive-auth.md`。

## 2026-09-28 资料页与用户名自助修改

- 资料页在头像、显示名、用户名、邮箱当前值旁提供更改入口；编辑使用独立弹窗，头像裁剪和邮箱验证只在弹窗中出现。普通用户不显示账号类型和身份资料，页面不展示没有操作价值的“账号正常”。
- 用户本人确认当前密码后可修改登录用户名，按账号持久化限制每 10 分钟最多 5 次尝试，并复用管理员改名的格式、占用、审计和资料事件事务。UUID、OIDC `sub`、会话与接入应用绑定保持不变。
- 本地 `pnpm validate`（64 项通过）、`pnpm test:username`（8 项）、临时独立密钥下 `pnpm build` 以及完整 `pnpm oidc:smoke:phase4` 均通过。真实浏览器完成普通用户错误密码、成功修改、刷新读回；390px 与 1280px 均无横向溢出。
- 弹窗调整后再次运行 `pnpm validate`（64 项通过）及临时独立密钥下 `pnpm build`，均通过。真实浏览器检查显示名、用户名、头像裁剪和邮箱弹窗；390px 用户名弹窗无横向溢出，焦点进入输入框，Esc/取消可返回概览。邮箱弹窗通过本地临时启用邮件入口检查，未发送邮件或执行邮箱验证码确认。
- LiveBoard 本轮同步入口及资料显示改动在另一仓库通过 `pnpm validate`，生产 webhook 投递与跨站真实登录仍待部署后验证。

## 2026-09-26 界面信息层级调整

- 首页改为按会话显示明确入口：访客登录、成员管理资料、管理员进入后台；移除像项目说明的状态面板。登录页保留当前任务所需文案，增加密码显示控制、网络错误反馈与错误焦点定位。
- 管理后台新增应用/成员/操作记录导航，应用列表先于按需展开的创建表单；资料页删去重复的权限说明。设计取舍记录在 [界面信息层级](./reference/interface-ux.md)。
- 错误状态复测发现无效回调地址会触发 500 且创建按钮卡在加载态；已改为 400 校验响应和表单内明确错误。隔离 PostgreSQL 16 的 8 个 migration 从空库部署成功，完整 `pnpm oidc:smoke:phase4` 通过授权码 + PKCE、state、nonce、consent 与 claims。
- 最终 `pnpm validate` 63 项通过；使用临时独立构建 secret 的 `pnpm build` 通过。真实浏览器使用 disposable 管理员检查首页、登录、后台、资料页的桌面/手机布局、登录、密码显示、表单展开与无效地址反馈；手机 390px 页面无横向溢出。改动待 PR 合并与部署。

## 2026-09-26 邀请管理与撤回

- 管理员邀请页现可查看有效邀请和最近 30 条历史记录，按需刷新；待处理邀请支持二次确认撤回，成功后用户名和邮箱立即可再次分配，旧链接失效。列表和撤回 API 均复核活跃管理员权限，撤回 API 检查同源请求。
- 撤回使用条件更新和事务审计，不增加 schema 或 migration。`pnpm validate`、本地隔离 PostgreSQL 的 8 个既有 migration、邀请管理专项 2 项及临时安全配置下的 `pnpm build` 通过。真实浏览器验证撤回状态反馈、键盘提交、错误提示和手机/桌面无横向溢出。
- 本地实现待 PR 合并与部署；生产邀请邮件未在本次验证。

## 2026-09-26 CI 修复

- PR #36 的 `integration` 因 Docker Hub MinIO 镜像不可拉取而失败；Quay 镜像也在 runner 上返回 `unauthorized`。Compose 已改用固定摘要的公开 GHCR MinIO 源码构建镜像，server 和 bucket 初始化共用其中的 `mc`。
- GitHub Actions run `36167920748` 的 `validate-and-build`、`integration`、`container-build` 全部通过；数据库 migration、认证专项与镜像构建均在 disposable runner 完成。生产自部署环境尚未验证新镜像。

## 2026-09-25 后台用户名修改

- 已实现管理员修改登录用户名、格式与大小写重名校验、有效邀请预留检查、Serializable 事务、审计及资料事件。无用户 UUID、OIDC sub 或权限迁移。
- 本地 `pnpm validate` 61 项通过；真实 PostgreSQL 专项 5 项通过；带临时独立安全配置的 `pnpm build`、改名后的完整 `pnpm oidc:smoke` 通过。
- Chromium 桌面 1440×1000、手机 390×844 验证保存、重名错误、格式约束、取消、Tab/Enter、权限与来源拒绝；无页面横向溢出或运行时异常。窄屏表格保持容器内横向滚动。
- 本次保留在本地，尚未提交、部署或验证生产事件投递。现有邮箱修改等未提交工作已保留。

## 阶段总览

| 阶段                       | 状态   | 说明                                                                                                                          |
| -------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Phase 0 基础契约           | 完成   | issuer、claims、scopes、接入边界和部署模式已确认                                                                              |
| Phase 1 工程/OIDC 骨架     | 完成   | 本地、生产构建、真实 PostgreSQL、PKCE 和 Docker 均验证                                                                        |
| Phase 2 安全与领域数据     | 完成   | 领域模型、数据库约束、摘要策略、原子消费/租约和管理员审计                                                                     |
| Phase 3 邀请/邮件/风险登录 | 完成   | 邀请、首次密码、邮件 OTP、恢复、风险规则和 30 天受信设备                                                                      |
| Phase 4 内部应用管理       | 完成   | client 生命周期、Directory API、可靠签名事件与审计控制台                                                                      |
| Phase 5 头像与正式部署     | 完成   | 自部署、恢复、官方 Vercel/Neon/R2/Resend、调度和静态分发均已验收                                                              |
| Phase 6 LiveBoard 后端     | 进行中 | 实现、正式 client、本机 dev OIDC/Directory、真实 Redis 与签名 webhook smoke 通过；尚缺 Vercel 同源回调和生产 webhook 投递证据 |
| Phase 7 LiveBoard 前端     | 完成   | 模式感知登录、冲突/会话关联、统一资料只读与跳转、外部头像优先及桌面/移动验收完成                                              |
| Phase 8 用户迁移           | 未开始 | 邀请、显式关联、hybrid 观察与回滚                                                                                             |
| Phase 9 上线运维           | 未开始 | 安全测试、备份恢复、轮换与事故流程                                                                                            |

## 当前可用能力

- 管理员邮件邀请可指定全局用户名和 2 小时、1 天、7 天或 30 天有效期，成功后显示页面顶部通知；可查看、撤回未接受邀请并立即释放邮箱和用户名，到期后也会自动释放，受邀用户首次设置显示名和密码。
- 用户名或邮箱单输入框登录、可解释风险规则、邮箱 OTP 和 30 天受信设备。
- 统一找回密码、单次 reset token、全会话撤销和安全提醒。
- 禁止公开注册、禁止动态客户端注册。
- OIDC discovery 与 authorization code + PKCE。
- consent 以已审批应用名称和普通用户可理解的数据用途展示，不暴露内部 client ID 或 scope 术语；access/id/refresh token、userinfo、introspection、revocation、end-session 基础端点可用。
- PostgreSQL 持久化限流、会话、JWKS 和 OAuth 数据。
- 根域 issuer 与 EdDSA JWKS 轮换配置。
- 深色基础首页、登录页和 consent 页。
- liveness/readiness、安全响应头和 noindex。
- Vercel 配置、standalone Docker 镜像与 Compose 自动迁移。
- 初始唯一用户命令和 OIDC 端到端 smoke 脚本。
- `/admin` 提供 client 审批/停用/回调与 scope 维护/secret 轮换、用户状态和最近审计。
- Directory API 使用 `client_credentials` 与 `directory:user:read | directory:user:status` 最小 scope。
- 用户状态变化按订阅 client 生成独立 outbox，通过带时间戳 HMAC webhook 可靠投递。
- `/profile` 展示头像、显示名、用户名、邮箱验证和加入时间；普通用户不显示管理字段。头像、用户名和邮箱从当前值直接进入修改，头像在页面内裁切，服务端规范化为 512×512 WebP 并写入 R2/MinIO。
- 首页和登录页读取服务端会话；已登录用户不再看到登录按钮，OIDC 登录请求直接继续授权而不重复要求密码。
- 已审批应用可携带受控 `returnTo` 进入 `/profile`，页头明确显示“完成并返回”及应用产品名，用户完成修改后自行返回；非白名单目标被忽略。
- 头像使用同源版本化 URL，旧版本保留，更新会写审计并生成 `user.profile.changed` outbox。

## 2026-09-25 邮箱自助更改

- 已接续工作区已有模型、摘要、领域函数和插件草稿，补齐 `/profile` 的密码确认、新邮箱 OTP、取消与刷新恢复；验证成功后旧邮箱收到安全提醒。
- 原子消费和邮箱、credential、审计、outbox 更新已放入同一事务；补齐部分唯一索引、失败次数约束与新 migration。旧登录 challenge 和恢复凭据失效，现有会话保留。
- `pnpm validate`（57 项通过）、`pnpm test:email-change`（6 项通过）和 `pnpm build` 通过；完整 OIDC 授权码 + PKCE smoke 通过。
- 隔离 PostgreSQL 16：8 个 migration 从空库部署成功；7 个旧 migration 的已有库应用新增 migration 成功。
- Chromium 1280×900 与 390×844 的真实密码/邮箱 OTP、键盘、错误提示、刷新、确认、取消通过，无横向溢出或页面运行时错误。
- 邮箱功能尚未提交、推送或部署到生产；生产邮件供应商与接入应用实际 webhook 投递未在本次验收。

## 最近验证

- `pnpm validate`：通过。
- `pnpm build`：通过。
- PostgreSQL 17 共 7 个 migration：现有数据库原地应用和空数据库创建均通过。
- `pnpm oidc:smoke`：authorization code + PKCE、state、nonce、consent、token 和 claims 通过。
- Docker app/migrator 镜像：构建通过。
- Compose migrator：退出码 0；app readiness：HTTP 200。
- `pnpm test:phase3`：正常登录、风险 OTP、枚举保护、限流、关闭注册和邀请用户名约束共 6 项通过。
- `pnpm test:phase4`：secret 摘要、consent 应用名、client/scope/redirect 拒绝、Directory 与签名 outbox 共 5 项通过。
- 浏览器 1280×720 与 390×844：管理控制台无页面横向溢出或控制台错误，用户表格在移动端受控横向滚动，错误状态可读。
- `pnpm test:phase5`：真实 PostgreSQL + MinIO 的格式规范化、对象读回、版本替换和资料事件共 2 项通过。
- `pnpm oidc:smoke:phase4`：完整 authorization code + PKCE、consent、token、refresh token 与 claims 回归通过。
- 新 Compose 镜像：migrator/minio-init 退出 0，app readiness 200；浏览器头像真实上传、移动断点、键盘与错误状态通过。
- PostgreSQL custom dump 与 MinIO mirror 已恢复到隔离数据库/bucket，源/恢复计数一致；演练资源已清理。
- GitHub 仓库已初始化并发布到 `HFLive/LiveSSO`；CI、Dependabot、CODEOWNERS、安全策略和 PR 模板已合并到 `main`。
- LiveBoard Phase 6：空库和 baseline 旧库 migration 均在隔离 PostgreSQL 16 实际应用；旧用户保持 `localPasswordEnabled=true`、`sessionVersion=0`。
- LiveBoard Phase 6：真实 PostgreSQL 并发 JIT 与重复 webhook 集成测试通过；同一 subject 仅创建一个用户/映射，重复事件仅递增一次 sessionVersion。
- LiveBoard 仓库级 typecheck、472 项 API 测试、272 项 Web 测试、16 项 shared 测试、发布脚本测试和 production build 通过；本次变更文件格式检查通过。
- 正式 `https://auth.hsfz.live` discovery/readiness 只读探测通过，issuer、code、PKCE S256、授权/token/JWKS 端点和数据库 readiness 符合冻结契约；以编译后 CommonJS 产物实际加载 `openid-client` 并生成 state、nonce、PKCE 授权 URL 成功。
- 正式 HFLive OIDC 与 Directory dev client 已完成管理员审批和 secret 轮换；Directory `client_credentials` 返回 200，OIDC client 对不允许的 grant 返回预期 `unauthorized_client`，未再出现凭据拒绝。
- LiveBoard 本机 `hybrid` 真实浏览器联调通过：authorization code + PKCE、token exchange、claims、Directory 和回调均成功；同名 `super_admin` 未自动合并，经本地会话显式关联后进入 `/app/classrooms`。
- 数据库证据：`admin` 保持 `super_admin`、active、本地密码启用和原 `sessionVersion`；唯一外部映射为 `ACTIVE / LOCAL_SESSION / CURRENT`，认证审计记录 `oidc.link SUCCESS`。
- LiveBoard `pnpm test:phase6` 现默认加载本地环境并验证真实 PostgreSQL 并发 JIT、重复 webhook 事务和 Redis `GETDEL`，3 项通过；OIDC 定向单元测试 10 项、API typecheck、API build 与任务文件格式检查通过。
- LiveBoard Phase 7：登录页按 `local | hybrid | hflive_oidc` 服务端能力显示入口；break-glass 仅在明确启用时折叠展示，OIDC 冲突通过 fragment 单次票据进入旧密码显式关联页。
- LiveBoard Phase 7：个人设置区分 HFLive 权威字段与 LiveBoard 私有字段；外部头像优先、显示名/头像只读及服务端绕过保护通过定向测试，local 回滚仍使用旧本地资料。
- LiveBoard Phase 7 仓库级 typecheck、477 项 API 测试、280 项 Web 测试、16 项 Shared 测试、发布脚本回归和 production build 通过；真实 PostgreSQL/Redis Phase 6 持久化 3 项回归通过。
- 浏览器 1280×720 与 390×844 的真实 `hybrid` 登录、冲突、过期票据和已关联个人设置通过；无横向溢出，移动输入 16px，外部头像/只读字段生效且控制台无错误。

## Phase 2 验收

Phase 2 已冻结并实现下列模型字段、状态机和数据保留期：

1. 管理员权限：平台管理员与普通用户的最小模型。
2. `Invitation`：邀请、过期、消费和撤销。
3. `TrustedDevice`：摘要令牌、30 天到期、撤销和最近使用。
4. `LoginChallenge`：风险原因、OTP 摘要、尝试次数、并发消费。
5. `AuditEvent`：事件类型、actor、subject、应用、请求上下文和保留期。
6. `ProfileAsset`：对象键、版本、生命周期和内容元数据。
7. `OutboxEvent`：可靠投递、重试、幂等和死信处理。

验收结果：

- 4 个 migration 可从空数据库部署，已有 Phase 1 本地数据库原地升级通过。
- 邀请、challenge 并发消费和 outbox 并发认领/确认的真实 PostgreSQL 测试通过。
- 敏感值采用用途隔离 HMAC；生产强制独立摘要 secret；平台角色变更写入追加式审计。
- 数据库 check constraint、pending 邀请唯一约束、审计保留期保护和 outbox 租约已落地。
- `pnpm validate`、`pnpm build` 和 Docker 空库迁移的最终结果见开发日志。

完整字段和保留期见 [Phase 2 安全与领域数据参考](./reference/security-domain-data.md)。

## Phase 3 验收

Phase 3 已完成以下用户路径：

1. 管理员发送 7 天单次邀请，受邀用户首次设置显示名、用户名和密码。
2. 用户名或邮箱单输入框密码登录，受信设备走普通路径。
3. 新设备、近期失败、异常频率或请求上下文变化追加邮件 OTP。
4. OTP 成功后可信任设备 30 天，challenge 并发只能消费一次。
5. 找回密码使用 1 小时单次 token，完成后撤销全部现有会话并发送安全提醒。
6. 登录、OTP、邀请、恢复和错误页覆盖桌面与移动断点。

验收结果：

- 公开注册及原始密码登录端点不可用，不能绕过邀请或风险层。
- 不存在账号、错误密码和停用账号使用相同外部错误；未知账号仍执行密码哈希以收敛时序差异。
- 密码与 OTP 端点使用 PostgreSQL 限流；真实集成测试确认重复尝试返回 429。
- 正常与风险路径均有自动化测试；风险测试实际从 Mailpit 读取 OTP 并完成会话。
- 5 个 migration、生产构建、完整 OIDC smoke、Docker migrator/app 和浏览器验收通过。

完整流程与降级边界见 [Phase 3 认证流程参考](./reference/phase3-auth-flows.md)。

## Phase 4 验收

Phase 4 已完成以下内部应用路径：

1. 平台管理员审批创建 confidential client，维护精确 redirect URI/scope，停用、恢复和轮换 secret。
2. OAuth secret 只在创建/轮换时返回；数据库仅保存不可逆摘要，配置变更撤销旧 token/consent。
3. Directory API 只接受已审批且启用 client 的服务凭据，并区分完整资料与状态最小 scope。
4. 用户停用立即撤销 HFLive Auth session，并为每个活跃订阅生成独立可靠 outbox。
5. worker 使用租约、重试/死信、10 秒超时、禁止重定向和独立 webhook HMAC secret。
6. `/admin` 统一展示 client、用户状态和追加式审计，移动端表格允许受控横向滚动。

验收结果：

- 第 6 个 migration 已在现有 PostgreSQL 原地应用；Phase 4 真实数据库专项 4 项通过。
- 未审批/停用 client、错误 redirect URI、越权 scope 和用户 token 调 Directory 均被拒绝。
- `pnpm validate` 与生产构建通过；既有 Phase 2/3 专项回归通过。
- Docker、OIDC smoke 和浏览器最终验收记录见开发日志。

完整 API、scope、签名和 worker 契约见 [Phase 4 内部应用参考](./reference/phase4-internal-apps.md)。

## Phase 5 完成验收

已完成：

1. JPEG/PNG/WebP 输入校验、8 MiB/8192 像素限制、服务端 512×512 WebP 规范化。
2. `ProfileAsset` 版本状态、私有 S3 兼容对象、同源 immutable URL、OIDC/Directory `picture` 数据源。
3. `user.profile.changed` 审计和按订阅 client 隔离的可靠 outbox。
4. Compose bucket 初始化、MinIO endpoint 隔离、standalone 镜像和重启后持久化读取。
5. PostgreSQL + 对象 bucket 一致备份、隔离恢复与回滚文档及本地演练。

官方生产已完成：

- Vercel Hobby 项目已从个人私有 fork 创建并成功部署，`auth.hsfz.live` 已绑定；health、Neon readiness、`hkg1`、OIDC discovery/issuer 与 Ed25519 JWKS 已通过正式域名只读验收。
- Neon 的 6 个 migration 已成功应用；pooled/direct URL 均显式使用 `sslmode=verify-full`，正式 redeploy 后 readiness 保持数据库 connected。
- 初始管理员已成功 bootstrap；历史无效邮箱已由受限命令修复，旧 challenge 已取消，Resend 新设备 OTP、会话、`ADMIN` 权限和管理控制台均通过真实登录验收。
- 私有 R2 bucket 已通过真实头像上传、应用读取和刷新后持久化验收。
- Cloudflare `hflive-auth-outbox-scheduler` 已部署 `* * * * *` Cron；secret 轮换后版本 `f4053126-4dd4-4c32-a55a-d2d3cf826a3a` 的真实 scheduled invocation 为 `outcome: ok`。
- EdgeOne 可选静态资源分发已在生产启用：Vercel Production 仅上传 `/_next/static/*` 到 `static-auth.hsfz.live`；生产登录页已引用该 origin，CSS/JS/WOFF2 的 HTTP/2、MIME、immutable cache、CORS/CORP 与 EdgeOne cache hit 均通过外部验收。
- API 缓存策略已硬化：JWKS 成功响应短期公开缓存，session/Directory/头像错误保持 `private, no-store`；头像非法 UUID 在查询数据库前返回 400。

转入 Phase 6 的接入验收：

- 以正式接入 client 运行完整 authorization code + PKCE OIDC smoke，并验证 OIDC/Directory `picture`。
- 使用 LiveBoard 订阅 client 验证 `user.profile.changed` webhook 的生产投递状态。

非阻塞运营验收：

- 创建真实成员邀请，验收邀请邮件与接受流程；不在生产创建 disposable 测试账号。
- 分别记录中国大陆与境外真实用户网络的加载时间和失败率；EdgeOne 技术链路通过不等于已经证明大陆访问提速。

## Phase 7 完成验收

已完成：

1. 登录页从 `GET /auth/config` 读取服务端真实能力，完整覆盖 local、hybrid、
   hflive_oidc 与受控 break-glass 展示矩阵。
2. OIDC 冲突 callback 回跳专用页面，单次票据仅放 fragment 并在读取后移除；普通
   成员用旧密码显式关联，管理员不允许自助合并。
3. 已有本地会话可在个人设置以当前密码发起 HFLive 关联；成功后仍创建 LiveBoard
   本地会话，应用角色和权限不改变。
4. 个人设置明确展示统一身份归属；HFLive 用户名、邮箱、显示名和头像只读并跳转
   HFLive 修改，bio、Banner、徽章和偏好继续由 LiveBoard 管理。
5. API 返回当前用户安全身份摘要并使用 `private, no-store`；服务端拒绝绕过 UI 修改
   HFLive 权威显示名或头像，local 回滚恢复旧本地资料。
6. 桌面/移动、键盘焦点、中文错误、过期票据、加载骨架和横向溢出均已验证。

完整契约与证据见 [Phase 7 LiveBoard 前端接入参考](./reference/phase7-liveboard-frontend.md)。

Phase 8 尚未开始：未发送真实成员邀请、未批量关联约 10 个旧用户、未切换官方实例
默认登录模式，也未移除 local 回滚能力。

## 已知限制与注意事项

- HFLive Auth 核心基础设施与 LiveBoard Phase 6 后端代码、migration、正式 dev client 和本机真实 OIDC/Directory/Redis 联调已完成；Vercel Production 稳定同源回调和 HFLive outbox 对 LiveBoard 生产 webhook 的真实投递尚未验收，因此不能表述为生产 LiveBoard 已完成切换。
- LiveBoard Docker PostgreSQL/Redis/MinIO 已运行，真实 Redis `GETDEL` 和 localhost HTTP Cookie 已验证；本轮没有重建 Compose app/migrator 镜像，也没有验证 HTTPS Cookie、Vercel Preview 隔离或 Production 回调。
- LiveBoard 的 `improveteach.md`、`teach.md` 是任务前已有未跟踪文件；`improveteach.md` 的既有 Prettier 风格使全量 `pnpm validate` 在 format 阶段退出。本轮未修改它们，改为对任务文件执行格式检查并独立完成 typecheck、test 和 build。
- Vercel Hobby 不支持每分钟原生 Cron；官方 Hobby 部署必须使用仓库内 Cloudflare Worker Cron，且 Vercel 与 Worker 注入相同的独立 `OUTBOX_WORKER_SECRET`。空闲休眠还需要 Worker KV `OUTBOX_PENDING` 与 Vercel `OUTBOX_WAKE_URL`；未绑定 KV 时分钟 Cron 仍会每次打醒 Neon。
- `hsfz.live` 未备案时 EdgeOne 只能选择 `overseas`，不能使用中国大陆节点；静态分发不承诺中国大陆访问速度。
- 自部署关闭邮件时邀请/恢复不可用，风险登录明确降级为密码登录并记录审计；官方生产禁止关闭邮件。
- 普通登录用户的 OAuth client 管理权限仍默认全部拒绝；所有 client 变更必须走平台管理员控制面。
- 仓库默认分支为 `main`；后续改动使用独立分支和 Draft PR。私有 Free 仓库暂不能启用 branch protection/ruleset，需依赖 CODEOWNERS 与人工评审约定。
- 本地 Docker volume 包含 disposable 测试用户与 client，官方部署必须使用全新数据库和 secret。
