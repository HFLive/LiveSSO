"use client";

import { Button } from "@/components/ui/button";

import Link from "next/link";
import { ChevronDown, LogOut, UserRound, Users } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { confirmPageLeave, finishPageLeave } from "@/lib/use-leave-guard";

export function AccountMenu({ name, email }: { name: string; email: string }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function leave(switchAccount: boolean) {
    if (pending) return;
    if (!confirmPageLeave()) return;
    setPending(true);
    setError(undefined);
    try {
      const result = await authClient.signOut({ fetchOptions: { signal: AbortSignal.timeout(15_000) } });
      if (result.error) throw new Error();
      finishPageLeave();
      sessionStorage.removeItem("hflive-login-callback");
      window.location.assign(switchAccount ? "/sign-in" : "/");
    } catch {
      setError("退出失败，请检查网络后重试。");
      setPending(false);
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!pending) setOpen(next);
      }}
    >
      <PopoverTrigger className="account-menu" aria-label={`账号菜单：${name}`}>
        <span className="account-menu-avatar" aria-hidden="true">
          {name.slice(0, 1)}
        </span>
        <span className="account-menu-label">账号</span>
        <ChevronDown size={16} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent className="account-menu-panel" aria-label="账号操作">
        <strong>{name}</strong>
        <span>{email}</span>
        <Link href="/profile" onClick={() => setOpen(false)}>
          <UserRound />
          个人资料
        </Link>
        <p>退出统一账号后，各应用的登录状态由各应用管理。</p>
        {error ? (
          <p className="text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <Button variant="ghost" type="button" disabled={pending} onClick={() => void leave(true)}>
          <Users />
          使用其他账号
        </Button>
        <Button variant="ghost" type="button" disabled={pending} onClick={() => void leave(false)}>
          <LogOut />
          {pending ? "正在退出…" : "退出登录"}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
