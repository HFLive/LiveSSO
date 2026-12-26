"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { ArrowUpRight, AtSign, BadgeCheck, CalendarDays, IdCard, LockKeyhole, Mail, Pencil, ShieldCheck, UserRound } from "lucide-react";
import { IdentityArt, PassSerial } from "@/components/identity-art";
import { Badge } from "@/components/ui/badge";

import { useEffect, useRef, useState, type FormEvent } from "react";
import NextImage from "next/image";
import { ProfileUsernameForm } from "@/components/profile-username-form";
import { ProfileEmailForm } from "@/components/profile-email-form";
import { ProfilePasswordForm } from "@/components/profile-password-form";
import { ProfileEditDialog } from "@/components/profile-edit-dialog";
import { PageBackLink } from "@/components/page-back-link";
import Link from "next/link";
import { AccountMenu } from "@/components/account-menu";

const OUTPUT_SIZE = 512;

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
  const imageRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [picture, setPicture] = useState(initialPicture);
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [nameOpen, setNameOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [namePending, setNamePending] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  function sectionHref(section: "basic" | "security") {
    const query = new URLSearchParams({ tab: section });
    if (returnTo) query.set("returnTo", returnTo);
    return `/profile?${query}`;
  }

  function draw() {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    if (!image || !canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const baseScale = Math.max(OUTPUT_SIZE / image.naturalWidth, OUTPUT_SIZE / image.naturalHeight);
    const scale = baseScale * zoom;
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const overflowX = Math.max(0, width - OUTPUT_SIZE);
    const overflowY = Math.max(0, height - OUTPUT_SIZE);
    const x = -overflowX / 2 + (offsetX / 100) * (overflowX / 2);
    const y = -overflowY / 2 + (offsetY / 100) * (overflowY / 2);
    context.clearRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    context.drawImage(image, x, y, width, height);
  }

  useEffect(draw, [zoom, offsetX, offsetY, ready]);
  useEffect(() => () => { if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current); }, []);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(undefined), 6000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function closeAvatar() {
    setAvatarOpen(false);
    setReady(false);
    setError(undefined);
    imageRef.current = null;
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
  }

  function selectFile(file?: File) {
    setError(undefined);
    if (!file) return;
    if (file.size > 8 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("请选择小于 8 MiB 的 JPEG、PNG 或 WebP 图片。");
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    const image = new window.Image();
    image.onload = () => {
      if (objectUrlRef.current !== url) return;
      imageRef.current = image;
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setReady(true);
    };
    image.onerror = () => {
      if (objectUrlRef.current === url) setError("无法读取这张图片。");
    };
    image.src = url;
  }

  async function submit() {
    const canvas = canvasRef.current;
    if (!canvas || !ready) return;
    setPending(true);
    setError(undefined);
    try {
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("encode")), "image/webp", 0.9));
      const body = new FormData();
      body.set("avatar", blob, "avatar.webp");
      const response = await fetch("/api/profile/avatar", { method: "POST", body });
      const result = await response.json() as { picture?: string; error?: string };
      if (!response.ok || !result.picture) throw new Error(result.error || "头像保存失败。");
      setPicture(result.picture);
      closeAvatar();
      if (returnTo) {
        window.location.assign(returnTo);
        return;
      }
      setNotice("头像已更新。已连接的应用将使用新头像。");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "头像保存失败。");
    } finally {
      setPending(false);
    }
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
      <div className="profile-avatar-action">
        <div className="avatar-frame">{picture ? <NextImage src={picture} alt="当前头像" width={160} height={160} unoptimized /> : <span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>}</div>
        {storageEnabled ? <Button variant="ghost" className="profile-inline-action" type="button" onClick={() => { setError(undefined); setAvatarOpen(true); }}>更改头像</Button> : null}
      </div>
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
    {storageEnabled ? <ProfileEditDialog open={avatarOpen} title="更改头像" busy={pending} onClose={closeAvatar}>
      <div className="profile-avatar-dialog-body">
        {!ready ? <div className="profile-avatar-pick">
          <div className="avatar-frame">{picture ? <NextImage src={picture} alt="当前头像" width={160} height={160} unoptimized /> : <span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>}</div>
          <p className="fine-print">选择 JPEG、PNG 或 WebP 图片，最大 8 MiB。</p>
        </div> : <>
          <canvas ref={canvasRef} width={OUTPUT_SIZE} height={OUTPUT_SIZE} className="crop-canvas ready" aria-label="头像裁切预览" />
          <div className="crop-controls">
            <label>缩放 <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /></label>
            <label>水平位置 <input type="range" min="-100" max="100" value={offsetX} onChange={(event) => setOffsetX(Number(event.target.value))} /></label>
            <label>垂直位置 <input type="range" min="-100" max="100" value={offsetY} onChange={(event) => setOffsetY(Number(event.target.value))} /></label>
          </div>
        </>}
        <input ref={fileInputRef} className="profile-avatar-file-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择新头像" onChange={(event) => { selectFile(event.target.files?.[0]); event.target.value = ""; }} />
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <div className="profile-dialog-actions">
          <Button variant="outline" className="secondary-button" type="button" disabled={pending} onClick={() => fileInputRef.current?.click()}>{ready ? "重新选择" : "选择图片"}</Button>
          {ready ? <Button className="primary-button" type="button" disabled={pending} onClick={submit}>{pending ? "保存中…" : "保存头像"}</Button> : null}
        </div>
      </div>
    </ProfileEditDialog> : null}
    {notice ? <div className="profile-toast" role="status"><span>{notice}</span><Button variant="ghost" type="button" aria-label="关闭提示" onClick={() => setNotice(undefined)}>×</Button></div> : null}
  </section>;
}
