import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  UserRound,
  LockKeyhole,
  ChevronRight,
  Mail,
  X,
  PanelBottomOpen,
  AtSign,
  Users,
  UserRoundPlus,
  BadgeCheck,
  CalendarDays,
  ShieldCheck,
  IdCard,
  Pencil,
  CircleAlert,
  Search,
  CircleCheck,
  Send,
} from "lucide-react";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Label } from "./components/ui/label";
import { Badge } from "./components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./components/ui/tabs";
import {
  Dialog,
  DialogTrigger,
  DialogTitle,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "./components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./components/ui/table";
import { Art, type Design } from "./art";
import orbit from "./orbit.svg?inline";
import isle from "./isle.svg?inline";
import pass from "./pass.svg?inline";
import "./shadcn.css";
import "./styles.css";
import { MotionControls, MotionPreview } from "./motion";
import "./motion.css";

const designs = { orbit: "A 光轨", isle: "B 青屿", pass: "C 票根" };
const pages = { login: "登录", profile: "个人资料", members: "成员管理" };
const marks = { orbit, isle, pass };
type Page = keyof typeof pages;
function locationState() {
  const [style, view, mode] = location.hash.slice(1).split("/");
  return {
    design: Object.hasOwn(designs, style)
      ? (style as Design)
      : ("orbit" as const),
    page: Object.hasOwn(pages, view) ? (view as Page) : ("login" as const),
    clean: mode === "clean",
  };
}
function Brand({ design }: { design: Design }) {
  return (
    <div className="brand">
      <span
        aria-hidden="true"
        className="mark"
        style={{
          backgroundImage: "url(" + JSON.stringify(marks[design]) + ")",
        }}
      />
      <span>
        HFLive <em>Auth</em>
      </span>
    </div>
  );
}
function PassLabel() {
  return (
    <div className="serial" aria-hidden="true">
      <div />
      HF &nbsp; 26 &nbsp; 0018
    </div>
  );
}

function SignIn({ design, enter }: { design: Design; enter: () => void }) {
  const [shown, show] = useState(false);
  const [help, setHelp] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const id = form.querySelector<HTMLInputElement>("#identifier")!;
    const password = form.querySelector<HTMLInputElement>("#password");
    if (!id.value.trim() || !id.validity.valid) {
      setError(help ? "请输入有效的邮箱地址。" : "请输入用户名或邮箱。");
      id.focus();
    } else if (password && !password.value) {
      setError("请输入密码。");
      password.focus();
    } else if (help) {
      setSent(true);
      setError("");
    } else {
      form.reset();
      enter();
    }
  }
  return (
    <main id="main" className="entry">
      {design === "orbit" && <Art design={design} />}
      <section className="entry-body">
        {design !== "orbit" && (
          <aside className="story">
            <Brand design={design} />
            <Art design={design} />
            {design === "isle" ? (
              <div className="motto">
                一个账号，
                <br />
                连接你的 HFLive。
              </div>
            ) : (
              <div className="stub">
                <span>
                  HFLIVE
                  <br />
                  IDENTITY PASS
                </span>
                <PassLabel />
              </div>
            )}
          </aside>
        )}
        <div className="form-wrap">
          <div className="form-inner">
            {design === "orbit" && (
              <span
                aria-hidden="true"
                className="hero-logo mark"
                style={{
                  backgroundImage: "url(" + JSON.stringify(marks[design]) + ")",
                }}
              />
            )}
            {design === "pass" && (
              <span className="kicker">
                <i /> {help ? "ACCOUNT RECOVERY" : "MEMBER ACCESS"}
              </span>
            )}
            <h1>
              {help
                ? "找回密码"
                : design === "orbit"
                  ? "登录 HFLive"
                  : design === "isle"
                    ? "欢迎回来"
                    : "账号登录"}
            </h1>
            <p className="lead">
              {help ? (
                "使用账号绑定的邮箱找回密码。"
              ) : (
                <>
                  登录后，继续前往 <strong>LiveBoard</strong>
                </>
              )}
            </p>
            {sent ? (
              <p className="notice" role="status">
                找回流程预览结束，未实际发送邮件。
              </p>
            ) : (
              <form
                key={String(help)}
                onSubmit={submit}
                autoComplete="off"
                noValidate
                onChange={() => setError("")}
              >
                <Label htmlFor="identifier">
                  {help ? "邮箱" : "用户名或邮箱"}
                </Label>
                <div className="field">
                  {design !== "isle" && (help ? <Mail /> : <UserRound />)}
                  <Input
                    type={help ? "email" : "text"}
                    id="identifier"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={
                      help ? "name@example.com" : "请输入用户名或邮箱"
                    }
                    aria-invalid={!!error}
                    aria-describedby={error ? "error" : undefined}
                  />
                </div>
                {!help && (
                  <>
                    <div className="password-row">
                      <Label htmlFor="password">密码</Label>
                      <Button
                        type="button"
                        variant="link"
                        onClick={() => {
                          setHelp(true);
                          show(false);
                          setError("");
                        }}
                      >
                        忘记密码？
                      </Button>
                    </div>
                    <div className="field">
                      {design !== "isle" && <LockKeyhole />}
                      <Input
                        id="password"
                        type={shown ? "text" : "password"}
                        placeholder="请输入密码"
                        autoComplete="new-password"
                        aria-invalid={!!error}
                        aria-describedby={error ? "error" : undefined}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={shown ? "隐藏密码" : "显示密码"}
                        aria-pressed={shown}
                        onClick={() => show(!shown)}
                      >
                        {shown ? <EyeOff /> : <Eye />}
                      </Button>
                    </div>
                  </>
                )}
                {error && (
                  <p className="error" role="alert" id="error">
                    <CircleAlert />
                    {error}
                  </p>
                )}
                <Button type="submit" className="submit">
                  {help ? "发送重置链接" : "登录"} <ArrowRight />
                </Button>
              </form>
            )}
            {help ? (
              <Button
                className="return"
                variant="link"
                onClick={() => {
                  setHelp(false);
                  setSent(false);
                  setError("");
                }}
              >
                <ArrowLeft />
                返回登录
              </Button>
            ) : (
              <p className="help">首次使用？请通过管理员的邀请链接加入。</p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

const self = {
  name: "林知夏",
  username: "zhixia",
  email: "zhixia@example.com",
};
type Profile = typeof self;
const roster = [
  { name: "陈嘉宁", username: "jianing" },
  { name: "许言", username: "yan.xu" },
  { name: "苏沐", username: "sumu" },
  { name: "李远航", username: "yuanhang" },
  { name: "周清禾", username: "qinghe" },
  { name: "梁启明", username: "qiming" },
];
function PreviewDialog({
  field,
  value,
  save,
}: {
  field: string;
  value: string;
  save: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const invite = field === "邀请成员",
    password = field === "密码";
  const title = invite ? field : "更改" + field;
  const email = invite || field === "邮箱";
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        setError("");
      }}
    >
      <DialogTrigger
        render={
          <Button variant={invite ? "default" : "ghost"} aria-label={title} />
        }
      >
        {invite ? (
          <>
            <UserRoundPlus />
            邀请成员
          </>
        ) : (
          <>
            <Pencil />
            更改
          </>
        )}
      </DialogTrigger>
      <DialogContent initialFocus={inputRef}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {invite
            ? "预览邀请表单，不会发送邮件。"
            : password
              ? "仅预览密码输入，请勿填写真实密码。"
              : "仅更新当前预览，刷新页面后恢复。"}
        </DialogDescription>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.querySelector("input")!;
            if (!input.value.trim() || !input.validity.valid) {
              setError(
                password
                  ? "密码长度应为 8 至 128 个字符。"
                  : "请填写有效的" + (email ? "邮箱地址" : field) + "。",
              );
              input.focus();
              return;
            }
            save(password || invite ? "" : input.value.trim());
            setOpen(false);
          }}
        >
          <Label htmlFor="edit-input">
            {invite ? "邀请邮箱" : "新" + field}
          </Label>
          <Input
            ref={inputRef}
            id="edit-input"
            type={email ? "email" : password ? "password" : "text"}
            autoComplete={password ? "new-password" : "off"}
            minLength={password ? 8 : 1}
            maxLength={password ? 128 : email ? 100 : 24}
            defaultValue={value}
            aria-invalid={!!error}
            onChange={() => setError("")}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              取消
            </DialogClose>
            <Button type="submit">
              {invite ? (
                <>
                  <Send />
                  模拟邀请
                </>
              ) : (
                "保存"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function Settings({
  profile,
  update,
  design,
}: {
  profile: Profile;
  update: (p: Profile) => void;
  design: Design;
}) {
  const [notice, setNotice] = useState("");
  function edit(key: keyof Profile, field: string) {
    return (
      <PreviewDialog
        field={field}
        value={profile[key]}
        save={(v) => {
          update({ ...profile, [key]: v });
          setNotice(field + "已在预览中更新。");
        }}
      />
    );
  }
  return (
    <div className="settings">
      <div className="identity">
        <Art design={design} />
        <div className="avatar">{profile.name.slice(0, 1)}</div>
        <div>
          <h2>{profile.name}</h2>
          <p>@{profile.username}</p>
        </div>
        {design === "pass" && <PassLabel />}
      </div>
      <Tabs defaultValue="basic" onValueChange={() => setNotice("")}>
        <TabsList
          aria-label="个人资料"
          variant={design === "orbit" ? "default" : "line"}
        >
          <TabsTrigger value="basic">
            <UserRound />
            基本资料
          </TabsTrigger>
          <TabsTrigger value="security">
            <ShieldCheck />
            登录与安全
          </TabsTrigger>
        </TabsList>
        <TabsContent value="basic">
          <dl>
            <div>
              <dt>
                <UserRound />
                显示名
              </dt>
              <dd>{profile.name}</dd>
              {edit("name", "显示名")}
            </div>
            <div>
              <dt>
                <IdCard />
                身份资料
              </dt>
              <dd>教师 · 林知夏</dd>
            </div>
            <div>
              <dt>
                <BadgeCheck />
                账号类型
              </dt>
              <dd>管理员</dd>
            </div>
            <div>
              <dt>
                <CalendarDays />
                加入时间
              </dt>
              <dd>2026 年 9 月 1 日</dd>
            </div>
          </dl>
        </TabsContent>
        <TabsContent value="security">
          <dl>
            <div>
              <dt>
                <AtSign />
                登录用户名
              </dt>
              <dd>@{profile.username}</dd>
              {edit("username", "登录用户名")}
            </div>
            <div>
              <dt>
                <Mail />
                邮箱
              </dt>
              <dd>
                {profile.email}{" "}
                <Badge variant="outline">
                  <CircleCheck />
                  已验证
                </Badge>
              </dd>
              {edit("email", "邮箱")}
            </div>
            <div>
              <dt>
                <LockKeyhole />
                密码
              </dt>
              <dd>使用密码登录</dd>
              <PreviewDialog
                field="密码"
                value=""
                save={() => setNotice("预览结束，未保存密码。")}
              />
            </div>
          </dl>
        </TabsContent>
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
      </Tabs>
    </div>
  );
}
function Members({ profile, design }: { profile: Profile; design: Design }) {
  const [q, search] = useState("");
  const [invited, invite] = useState(false);
  const users = [
    profile,
    ...roster.map((u) => ({ ...u, email: u.username + "@example.com" })),
  ]
    .map((u, i) => ({ ...u, role: i < 2 ? "管理员" : "成员", active: i !== 4 }))
    .filter((u) =>
      [u.name, u.username, u.email].some((v) =>
        v.toLowerCase().includes(q.toLowerCase().trim()),
      ),
    );
  return (
    <div className="directory">
      <header className="directory-head">
        <div>
          <Users />
          <h2>成员</h2>
          <Badge variant="secondary">{users.length}</Badge>
        </div>
        {design === "isle" && <Art design="isle" />}
        <PreviewDialog field="邀请成员" value="" save={() => invite(true)} />
      </header>
      {invited && (
        <p className="notice" role="status">
          邀请预览完成，未实际发送邮件。
        </p>
      )}
      <div className="field">
        <Search />
        <Input
          type="search"
          placeholder="搜索姓名、用户名或邮箱"
          aria-label="搜索成员"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <Table aria-label="成员列表" scroll={false}>
        <TableHeader>
          <TableRow>
            {["成员", "用户名", "角色", "状态", ""].map((t) => (
              <TableHead key={t}>{t}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((u, i) => (
            <TableRow key={i}>
              <TableCell>
                <div className="person">
                  <span className="avatar">{u.name.slice(0, 1)}</span>
                  <div>
                    <strong>{u.name}</strong>
                    <small>{u.email}</small>
                  </div>
                </div>
              </TableCell>
              <TableCell>@{u.username}</TableCell>
              <TableCell>{u.role}</TableCell>
              <TableCell>
                <Badge variant={u.active ? "outline" : "destructive"}>
                  <i />
                  {u.active ? "正常" : "已停用"}
                </Badge>
              </TableCell>
              <TableCell>
                <Dialog>
                  <DialogTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={"查看" + u.name}
                      />
                    }
                  >
                    <ChevronRight />
                  </DialogTrigger>
                  <DialogContent>
                    <DialogTitle>{u.name}</DialogTitle>
                    <DialogDescription>
                      @{u.username} · {u.role} · {u.active ? "正常" : "已停用"}
                    </DialogDescription>
                    <p>{u.email}</p>
                  </DialogContent>
                </Dialog>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!users.length && (
        <p className="empty" role="status">
          没有找到匹配的成员。
          <Button variant="link" onClick={() => search("")}>
            清除搜索
          </Button>
        </p>
      )}
    </div>
  );
}

function App() {
  const [{ design, page, clean }, setLocation] = useState(locationState);
  const [profile, update] = useState(self);
  const href = (v: Page, d = design) =>
    "#" + d + "/" + v + (clean ? "/clean" : "");
  useEffect(() => {
    const sync = () => {
      setLocation(locationState());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.design = design;
    document.querySelector<HTMLLinkElement>("#icon")!.href = marks[design];
    document.title =
      designs[design] + " · " + pages[page] + " | HFLive Auth 预览";
  }, [design, page]);
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document
            .querySelector<HTMLElement>("main input,main button")
            ?.focus();
        }}
      >
        跳到主要内容
      </a>
      <MotionPreview active={design !== "isle"}>
        <div className={page === "login" ? "login" : "inside"}>
          {page === "login" ? (
            <SignIn
              key={design}
              design={design}
              enter={() => (location.hash = href("profile"))}
            />
          ) : (
            <main id="main" className={page}>
              <header className="top">
                <a
                  href={href(page === "members" ? "profile" : "login")}
                  title="返回"
                  aria-label="返回"
                >
                  <ArrowLeft />
                </a>
                <h1>{pages[page]}</h1>
                <a href={href(page === "profile" ? "members" : "profile")}>
                  {page === "profile" ? (
                    <>
                      <Users />
                      成员管理
                    </>
                  ) : (
                    <>
                      <UserRound />
                      个人资料
                    </>
                  )}
                </a>
              </header>
              {page === "profile" ? (
                <Settings {...{ design, profile, update }} />
              ) : (
                <Members {...{ design, profile }} />
              )}
            </main>
          )}
        </div>
        {clean ? (
          <a
            className="reveal"
            title="显示预览栏"
            aria-label="显示预览栏"
            href={"#" + design + "/" + page}
          >
            <PanelBottomOpen />
          </a>
        ) : (
          <nav className="dock" aria-label="设计预览">
            <span>本地预览 · 请勿输入真实密码</span>
            <div>
              {Object.entries(designs).map(([id, label]) => (
                <a
                  key={id}
                  aria-current={id === design ? "true" : undefined}
                  href={href(page, id as Design)}
                >
                  {label}
                </a>
              ))}
            </div>
            <div>
              {Object.entries(pages).map(([id, label]) => (
                <a
                  key={id}
                  aria-current={id === page ? "page" : undefined}
                  href={href(id as Page)}
                >
                  {label}
                </a>
              ))}
            </div>
            {design !== "isle" && <MotionControls />}
            <a aria-label="隐藏预览栏" href={href(page) + "/clean"}>
              <X />
            </a>
          </nav>
        )}
      </MotionPreview>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
