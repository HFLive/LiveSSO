"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AdminCredentialNotice, AdminError, type AdminCredential } from "@/components/admin-feedback";
import { ClientScopeFields } from "@/components/client-scope-fields";
import { useLeaveGuard } from "@/lib/use-leave-guard";

export function AdminCreateClientForm() {
  const router = useRouter();
  const [credential, setCredential] = useState<AdminCredential>();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const releaseGuard = useLeaveGuard(dirty && !credential);
  async function createClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError(undefined);
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/admin/clients", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: data.get("name"), redirectUris: String(data.get("redirectUris") ?? "").split(/\s+/).filter(Boolean), scopes: data.getAll("scopes").map(String), webhookUrl: String(data.get("webhookUrl") ?? "") || undefined }) });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { details?: { fieldErrors?: Record<string, string[]> } } | null;
        const fields = result?.details?.fieldErrors;
        setError(fields?.redirectUris?.length ? "请输入完整有效的登录回调地址，每行一个且不能包含 #。" : fields?.scopes?.length ? "请至少选择一项应用权限。" : fields?.webhookUrl?.length ? "请输入完整有效的事件接收地址。" : fields?.name?.length ? "应用名称至少需要两个字符。" : "无法创建应用，请检查填写内容后重试。");
        return;
      }
      setCredential(await response.json() as AdminCredential);
      setDirty(false); releaseGuard();
      router.refresh();
    } catch { setError("无法连接管理服务，请检查网络后重试。"); }
    finally { setPending(false); }
  }
  if (credential) return <AdminCredentialNotice credential={credential} onDone={() => router.replace(`/admin/applications/${encodeURIComponent(credential.clientId)}`)} />;
  return <form className="admin-create-form" onSubmit={createClient} onChange={() => setDirty(true)}>
    <div className="field"><Label htmlFor="name">应用名称</Label><Input id="name" name="name" required minLength={2} maxLength={120} disabled={pending} /></div>
    <div className="field"><Label htmlFor="redirectUris">登录回调地址</Label><Textarea id="redirectUris" name="redirectUris" rows={3} placeholder="https://app.example/callback" disabled={pending} /><p className="field-help">每行一个完整地址，登录时必须精确匹配。</p></div>
    <ClientScopeFields disabled={pending} />
    <div className="field"><Label htmlFor="webhookUrl">事件 Webhook（可选）</Label><Input id="webhookUrl" name="webhookUrl" type="url" placeholder="https://app.example/hflive/events" disabled={pending} /></div>
    <AdminError message={error} />
    <Button type="submit" className="primary-button" disabled={pending}>{pending ? "创建中…" : "创建应用"}</Button>
  </form>;
}
