"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useState, type FormEvent } from "react";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-length";

export function InvitationAcceptForm({ token, assignedUsername, identityLabel, realName }: { token: string; assignedUsername?: string; identityLabel: string | null; realName: string | null }) {
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, username: assignedUsername ?? data.get("username"), name: data.get("name"), password: data.get("password") }),
      });
      if (!response.ok) {
        setError(assignedUsername ? "邀请链接无效、已过期，或账号信息已被使用。请联系管理员重新邀请。" : "无法创建账号。请尝试其他用户名，并确认邀请链接仍然有效。");
        return;
      }
      setDone(true);
    } catch {
      setError("无法连接邀请服务，请检查网络后重试。");
    } finally {
      setPending(false);
    }
  }

  if (done) return <p className="form-success" role="status">账号已创建。现在可以前往 <a href="/sign-in">登录</a>。</p>;
  return (
    <form onSubmit={submit}>
      <div className="field"><Label htmlFor="name">显示名</Label><Input id="name" name="name" maxLength={80} required /></div>
      <div className="field"><Label htmlFor="username">用户名</Label>{assignedUsername ? <><Input id="username" value={assignedUsername} readOnly aria-describedby="username-help" /><p className="field-help" id="username-help">此用户名由管理员指定。</p></> : <Input id="username" name="username" minLength={3} maxLength={32} pattern="[A-Za-z0-9_]+" autoCapitalize="none" required />}</div>
      {identityLabel || realName ? <div className="field"><span>管理员指定的身份资料</span><p className="field-help">{[identityLabel, realName].filter(Boolean).join(" · ")}</p></div> : null}
      <div className="field"><Label htmlFor="password">设置密码（至少 {MIN_PASSWORD_LENGTH} 个字符）</Label><Input id="password" name="password" type="password" minLength={MIN_PASSWORD_LENGTH} maxLength={MAX_PASSWORD_LENGTH} autoComplete="new-password" required /></div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <Button type="submit" className="primary-button" disabled={pending}>{pending ? "正在创建…" : "创建账号"}</Button>
    </form>
  );
}
