"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { ArrowUpRight, AtSign, BadgeCheck, CalendarDays, IdCard, LockKeyhole, Mail, Pencil, ShieldCheck, UserRound } from "lucide-react";
import { IdentityArt, PassSerial } from "@/components/identity-art";
import { Badge } from "@/components/ui/badge";

import { useEffect, useState, type FormEvent } from "react";
import { ProfileAvatarEditor } from "@/components/profile-avatar-editor";
import { ProfileUsernameForm } from "@/components/profile-username-form";
import { ProfileEmailForm } from "@/components/profile-email-form";
import { ProfilePasswordForm } from "@/components/profile-password-form";
import { ProfileEditDialog } from "@/components/profile-edit-dialog";
import { PageBackLink } from "@/components/page-back-link";
import Link from "next/link";
import { AccountMenu } from "@/components/account-menu";

type ProfileDetails = {
  name: string;
  username: string | null;
  identityLabel: string | null;
  realName: string | null;
  email: string;
  emailVerified: boolean;
  platformRole: "USER" | "ADMIN";
  createdAt: string;
};

export function ProfileAvatarForm({
  profile,
  initialPicture,
  storageEnabled,
  returnTo,
  returnAppName,
  mailEnabled,
  pendingEmail,
  initialPasswordOpen,
  activeSection,
}: {
  profile: ProfileDetails;
  initialPicture: string | null;
  storageEnabled: boolean;
  returnTo?: string;
  returnAppName?: string;
  mailEnabled: boolean;
  pendingEmail: { newEmail: string; expiresAt: string } | null;
  initialPasswordOpen: boolean;
  activeSection: "basic" | "security";
}) {
  const [picture, setPicture] = useState(initialPicture);
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [nameOpen, setNameOpen] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [namePending, setNamePending] = useState(false);
  const [nameError, setNameError] = useState<string>();

  function sectionHref(section: "basic" | "security") {
    const query = new URLSearchParams({ tab: section });
    if (returnTo) query.set("returnTo", returnTo);
    return `/profile?${query}`;
  }

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(undefined), 6000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function avatarSaved(url: string) {
    setPicture(url);
    if (returnTo) window.location.assign(returnTo);
    else setNotice("头像已更新。已连接的应用将使用新头像。");
  }

  async function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNamePending(true);
    setNameError(undefined);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: nameDraft }),
      });
      const result = await response.json() as { name?: string; error?: string };
      if (!response.ok || !result.name) {
        throw new Error(result.error || "显示名保存失败，请稍后重试。");
      }
      setName(result.name);
      setNameDraft(result.name);
      setNameOpen(false);
      setNotice("显示名已更新。已连接的应用将自动同步。");
    } catch (cause) {
      setNameError(cause instanceof Error ? cause.message : "显示名保存失败，请稍后重试。");
    } finally {
      setNamePending(false);
    }
  }

  return <section className="profile-page">
    <header className="profile-page-header">
      <div className="page-heading">
        <PageBackLink href={returnTo ?? "/"} label={returnTo ? `返回${returnAppName ?? "已连接的应用"}` : "返回首页"} />
        <h1 className="profile-page-title">个人资料</h1>
      </div>
      <AccountMenu name={name} email={profile.email} />
    </header>

    <div className="profile-ticket">
    <div className="profile-hero">
      <ProfileAvatarEditor name={name} picture={picture} enabled={storageEnabled} onSaved={avatarSaved} />
      <div className="profile-hero-copy">

        <h2 className="profile-title"><span className="profile-title-name">{name}</span>{profile.platformRole === "ADMIN" && (profile.identityLabel || profile.realName) ? <small className="profile-identity-meta">({[profile.identityLabel, profile.realName].filter(Boolean).join(" ")})</small> : null}</h2>
        <p className="profile-handle">@{username ?? "未设置用户名"}</p>
        <p className="profile-hero-note">更新后的资料会同步到已连接的应用。</p>
      </div>
      <IdentityArt /><PassSerial />
    </div>

    {returnTo ? <Link className="profile-return-link" href={returnTo}>返回{returnAppName ?? "已连接的应用"} <ArrowUpRight size={16} /></Link> : null}
    <nav className="profile-section-nav" aria-label="资料设置">{([["basic", "基本资料"], ["security", "登录与安全"]] as const).map(([section, label]) => <Link key={section} href={sectionHref(section)} aria-current={activeSection === section ? "page" : undefined}>{section === "basic" ? <UserRound /> : <ShieldCheck />}{label}</Link>)}</nav>
    <div className="profile-grid">
      <div className="profile-details" id="basic" hidden={activeSection !== "basic"}>
        <div className="section-heading">
          <div><h2>基本资料</h2><p className="section-description">你在 HFLive 应用中展示的个人信息。</p></div>
        </div>
        <dl className="profile-data-list">
          <div className="profile-name-row"><dt><UserRound aria-hidden="true" />显示名</dt><dd><span>{name}</span><Button variant="ghost" className="profile-inline-action" type="button" aria-label="更改显示名" onClick={() => { setNameDraft(name); setNameError(undefined); setNameOpen(true); }}><Pencil aria-hidden="true" />更改</Button></dd></div>
          {profile.platformRole === "ADMIN" ? <div><dt><IdCard aria-hidden="true" />身份资料</dt><dd>{[profile.identityLabel, profile.realName].filter(Boolean).join(" · ") || "管理员尚未设置"}</dd></div> : null}
          {profile.platformRole === "ADMIN" ? <div><dt><BadgeCheck aria-hidden="true" />账号类型</dt><dd>管理员</dd></div> : null}
          <div><dt><CalendarDays aria-hidden="true" />加入时间</dt><dd>{new Intl.DateTimeFormat("zh-CN", { dateStyle: "long", timeZone: "Asia/Shanghai" }).format(new Date(profile.createdAt))}</dd></div>
        </dl>
      </div>
      <div className="profile-details" id="security" hidden={activeSection !== "security"}>
        <div className="section-heading">
          <div><h2>登录与安全</h2><p className="section-description">管理登录方式，保持账号安全。</p></div>
        </div>
        <dl className="profile-data-list">
          <div><dt><AtSign aria-hidden="true" />登录用户名</dt><dd><span>@{username ?? "未设置"}</span><ProfileUsernameForm username={username} onUpdated={setUsername} onNotice={setNotice} /></dd></div>
          <div><dt><Mail aria-hidden="true" />邮箱</dt><dd>
            <span className="profile-email-value">{profile.email}<Badge variant="outline">{profile.emailVerified ? "已验证" : "未验证"}</Badge></span>
            <ProfileEmailForm mailEnabled={mailEnabled} initialPending={pendingEmail} currentEmail={profile.email} onNotice={setNotice} />
          </dd></div>
          <div id="password"><dt><LockKeyhole aria-hidden="true" />密码</dt><dd><span>使用密码登录</span><ProfilePasswordForm initialOpen={initialPasswordOpen} onNotice={setNotice} /></dd></div>
        </dl>
      </div>

    </div>
    </div>
    <ProfileEditDialog open={nameOpen} title="更改显示名" description={`当前显示名：${name}`} busy={namePending} onClose={() => setNameOpen(false)}>
      <form className="profile-dialog-form" onSubmit={submitName}>
        <Label htmlFor="profile-new-name">显示名</Label>
        <Input id="profile-new-name" data-profile-dialog-focus maxLength={80} required value={nameDraft} disabled={namePending} onChange={(event) => { setNameDraft(event.target.value); setNameError(undefined); }} />
        {nameError ? <p className="form-error" role="alert">{nameError}</p> : null}
        <div className="profile-dialog-actions">
          <Button variant="outline" className="secondary-button" type="button" disabled={namePending} onClick={() => setNameOpen(false)}>取消</Button>
          <Button className="primary-button" type="submit" disabled={namePending || nameDraft.trim() === name}>{namePending ? "保存中…" : "保存显示名"}</Button>
        </div>
      </form>
    </ProfileEditDialog>
    {notice ? <div className="profile-toast" role="status"><span>{notice}</span><Button variant="ghost" type="button" aria-label="关闭提示" onClick={() => setNotice(undefined)}>×</Button></div> : null}
  </section>;
}
