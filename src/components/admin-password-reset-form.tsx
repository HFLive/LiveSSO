"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AdminError } from "@/components/admin-feedback";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-length";

const resetErrors: Record<string, string> = {
  INVALID_REQUEST: `新密码需要 ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} 个字符。`,
  UNAUTHORIZED: "请重新登录后再重置密码。",
  FORBIDDEN: "当前账号没有重置密码的权限。",
  USER_NOT_FOUND: "此成员已不存在。",
  CANNOT_RESET_SELF: "请前往个人资料更改自己的密码。",
  RETRY_UPDATE: "账号正在更新，请重试。",
};

export function AdminPasswordResetForm({ userId, name, isSelf }: {
  userId: string;
  name: string;
  isSelf: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      cancelRef.current?.focus();
    } else if (!open && dialog?.open) {
      dialog.close();
    }
  }, [open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(undefined);
    const data = new FormData(event.currentTarget);
    const newPassword = data.get("newPassword");
    if (newPassword !== data.get("confirmPassword")) {
      setError("两次输入的新密码不一致。");
      return;
    }

    setPending(true);
    try {
      const response = await fetch(`/api/admin/users/${userId}/reset-password`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newPassword }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: string } | null;
        setError(resetErrors[result?.error ?? ""] ?? "密码重置失败，请重试。");
        return;
      }
      setOpen(false);
      setDone(true);
    } catch {
      setError("未收到重置结果，请检查网络后重试。");
    } finally {
      setPending(false);
    }
  }

  return <>
    <section className="admin-detail-row">
      <div><h2>登录密码</h2><p className="admin-copy">用于登录 HFLive 账号。</p></div>
      <div>
        {isSelf
          ? <Link className="secondary-button" href="/profile?action=password">更改自己的密码</Link>
          : <Button variant="outline" className="secondary-button" type="button" onClick={() => {
            setDone(false);
            setError(undefined);
            setOpen(true);
          }}>重置密码</Button>}
        {done ? <p className="form-success" role="status">密码已重置，成员的 HFLive Auth 登录会话已退出。</p> : null}
      </div>
    </section>
    {!isSelf ? <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) setOpen(false);
      }}
    >
      <h2 id={`${id}-title`}>重置「{name}」的密码</h2>
      <p id={`${id}-description`}>重置后，该成员的 HFLive Auth 登录会话将退出，受信设备将失效。请通过安全渠道告知成员新密码。</p>
      {open ? <form onSubmit={submit}>
        <div className="field">
          <Label htmlFor={`${id}-password`}>新密码（{MIN_PASSWORD_LENGTH}–{MAX_PASSWORD_LENGTH} 个字符）</Label>
          <Input id={`${id}-password`} name="newPassword" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={MAX_PASSWORD_LENGTH} required disabled={pending} />
        </div>
        <div className="field">
          <Label htmlFor={`${id}-confirmation`}>确认新密码</Label>
          <Input id={`${id}-confirmation`} name="confirmPassword" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={MAX_PASSWORD_LENGTH} required disabled={pending} />
        </div>
        <AdminError message={error} />
        <div className="confirm-actions">
          <Button variant="outline" ref={cancelRef} className="secondary-button" type="button" disabled={pending} onClick={() => setOpen(false)}>取消</Button>
          <Button variant="destructive" className="danger-button" type="submit" disabled={pending}>{pending ? "正在重置…" : "确认重置密码"}</Button>
        </div>
      </form> : null}
    </dialog> : null}
  </>;
}
