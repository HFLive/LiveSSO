"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { resolveLoginCallback } from "@/lib/login-callback";
import { loginChallengeCallbackKey } from "@/lib/login-challenge-status";

function getFriendlyError(status: number, code?: string) {
  if (status === 429) return "尝试次数过多，请稍后再试。";
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_USERNAME_OR_PASSWORD":
    case "INVALID_CREDENTIALS":
      return "用户名、邮箱或密码不正确。";
    case "USER_BANNED":
      return "此账号目前不可用，请联系管理员。";
    case "MAIL_DELIVERY_FAILED":
      return "验证邮件暂时发送失败，请稍后重新登录。";
    default:
      return status === 400 ? "请检查用户名、邮箱或密码的格式。" : "暂时无法登录，请稍后重试。";
  }
}

export function SignInForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);

  function showError(message: string) {
    setError(message);
    window.requestAnimationFrame(() => errorRef.current?.focus());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const normalizedIdentifier = identifier.trim();
    if (!normalizedIdentifier || normalizedIdentifier.length > 254) {
      showError(normalizedIdentifier ? "用户名或邮箱不能超过 254 个字符。" : "请输入用户名或邮箱。");
      return;
    }
    if (password.length > 128) {
      showError("密码不能超过 128 个字符。");
      return;
    }
    setError(undefined);
    setPending(true);

    const callbackURL = resolveLoginCallback(window.location.href);
    try {
      const response = await fetch("/api/auth/hflive/sign-in", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier: normalizedIdentifier, password, callbackURL }),
        signal: AbortSignal.timeout(15_000),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        showError(getFriendlyError(response.status, result.code));
        return;
      }
      if (result.challengeRequired) {
        const callbackKey = loginChallengeCallbackKey(result.challengeId);
        try {
          if (result.url) sessionStorage.setItem(callbackKey, result.url);
          else sessionStorage.removeItem(callbackKey);
        } catch {
          // Verification still works when the browser blocks session storage.
        }
        const query = result.challengeId ? `?challenge=${encodeURIComponent(result.challengeId)}` : "";
        router.push(`/verify-login${query}`);
        return;
      }
      if (result.url) window.location.assign(result.url);
      else router.replace("/");
      router.refresh();
    } catch (cause) {
      showError(
        cause instanceof DOMException && cause.name === "TimeoutError"
          ? "登录请求超时，请稍后重试。"
          : "无法连接登录服务，请检查网络后重试。",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="field">
        <Label htmlFor="identifier">用户名或邮箱</Label>
        <div className="ticket-input">
          <UserRound aria-hidden="true" />
          <Input
            placeholder="请输入用户名或邮箱"
            id="identifier"
            name="identifier"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "sign-in-error" : undefined}
            required
          />
        </div>
      </div>
      <div className="field">
        <div className="field-label-row">
          <Label htmlFor="password">密码</Label>
          <a href="/forgot-password">忘记密码？</a>
        </div>
        <div className="ticket-input password-field">
          <LockKeyhole aria-hidden="true" />
          <Input
            placeholder="请输入密码"
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "sign-in-error" : undefined}
            required
          />
          <Button
            variant="ghost"
            type="button"
            aria-label={showPassword ? "隐藏密码" : "显示密码"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((current) => !current)}
          >
            {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {error ? (
        <p className="form-error" role="alert" id="sign-in-error" ref={errorRef} tabIndex={-1}>
          {error}
        </p>
      ) : null}

      <Button className="primary-button" type="submit" disabled={pending}>
        {pending ? "正在登录…" : "登录"}
        <ArrowRight aria-hidden="true" />
      </Button>
    </form>
  );
}
