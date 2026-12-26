"use client";

import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminError } from "@/components/admin-feedback";

type Invitation = {
  id: string; email: string; username: string | null; identityLabel: string | null; realName: string | null;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  createdAt: string | Date; expiresAt: string | Date;
  acceptedAt: string | Date | null; revokedAt: string | Date | null;
};
const labels = { PENDING: "待接受", ACCEPTED: "已接受", REVOKED: "已撤回", EXPIRED: "已过期" };
const formatter = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

export function InvitationList({ initialInvitations, emptyMessage = "暂无邀请。" }: { initialInvitations: Invitation[]; emptyMessage?: string }) {
  const invitations = initialInvitations;
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [confirming, setConfirming] = useState<string>();
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const messageRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (message) messageRef.current?.focus(); }, [message]);
  function refresh() {
    startTransition(() => router.refresh());
  }
  async function revoke(id: string) {
    setPending(id); setError(undefined); setMessage(undefined);
    try {
      const response = await fetch(`/api/invitations/${encodeURIComponent(id)}`, { method: "DELETE" });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setError(result.error === "INVITATION_NOT_PENDING" ? "该邀请已接受、撤回或过期，列表已更新。" : result.error === "RETRY_UPDATE" ? "邀请状态刚刚变化，请重试。" : "撤回失败，请稍后重试。");
        refresh();
        return;
      }
      refresh();
      setMessage("邀请已撤回，邮箱和用户名现在可以重新用于邀请或分配。");
    } catch { setError("无法连接邀请服务，请检查网络后重试。"); }
    finally { setPending(undefined); setConfirming(undefined); }
  }
  return <section className="invitation-list-panel" aria-label="邀请记录">
    <div className="invitation-list-heading"><Button variant="ghost" type="button" className="admin-text-button" disabled={refreshing} onClick={() => { setError(undefined); refresh(); }}>{refreshing ? "刷新中…" : "刷新记录"}</Button></div>
    <AdminError message={error} />
    {message ? <p className="invitation-success" role="status" tabIndex={-1} ref={messageRef}>{message}</p> : null}
    {invitations.length === 0 ? <p className="admin-copy invitation-empty">{emptyMessage}</p> : <div className="invitation-records">{invitations.map((item) => {
      const active = item.status === "PENDING";
      const status = item.status;
      return <article className="invitation-record" key={item.id}>
        <div className="invitation-record-main"><strong>{item.email}</strong><span className={status === "PENDING" ? "badge" : status === "REVOKED" ? "badge danger" : "badge muted"}>{labels[status]}</span></div>
        <div className="invitation-record-meta"><span>用户名 <code>{item.username ?? "未指定"}</code></span><span>发送 {formatter.format(new Date(item.createdAt))}</span><span>{status === "PENDING" ? "到期" : status === "ACCEPTED" ? "接受" : status === "REVOKED" ? "撤回" : "到期"} {formatter.format(new Date(status === "ACCEPTED" ? item.acceptedAt ?? item.expiresAt : status === "REVOKED" ? item.revokedAt ?? item.expiresAt : item.expiresAt))}</span></div>
        {item.identityLabel || item.realName ? <p className="field-help">身份资料：{[item.identityLabel, item.realName].filter(Boolean).join(" · ")}</p> : null}
        {active ? <div className="invitation-record-actions">{confirming === item.id ? <><span>撤回后链接立即失效，用户名和邮箱释放。</span><Button variant="ghost" type="button" onClick={() => void revoke(item.id)} disabled={pending === item.id || refreshing}>{pending === item.id ? "撤回中…" : "确认撤回"}</Button><Button variant="ghost" type="button" onClick={() => setConfirming(undefined)} disabled={pending === item.id || refreshing}>取消</Button></> : <Button variant="ghost" type="button" onClick={() => setConfirming(item.id)}>撤回邀请</Button>}</div> : null}
      </article>;
    })}</div>}
  </section>;
}
