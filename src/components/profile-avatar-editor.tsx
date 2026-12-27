"use client";

import NextImage from "next/image";
import { Camera, Crop, ImagePlus } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { AvatarCropper } from "@/components/avatar-cropper";
import { ProfileEditDialog } from "@/components/profile-edit-dialog";
import { Button } from "@/components/ui/button";

const formats = ["image/jpeg", "image/png", "image/webp"];

export function ProfileAvatarEditor({ picture, name, enabled, onSaved }: {
  picture: string | null;
  name: string;
  enabled: boolean;
  onSaved: (picture: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const output = useRef<HTMLCanvasElement>(null);
  const request = useRef(0);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ image: ImageBitmap; id: number }>();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const busy = loading || saving;

  useEffect(() => () => { request.current++; }, []);
  useEffect(() => () => draft?.image.close(), [draft]);

  function close() {
    request.current++;
    setOpen(false);
    setDraft(undefined);
    setLoading(false);
    setDragging(false);
    setError("");
  }

  async function select(file: File | string) {
    if (busy) return;
    const id = ++request.current;
    setOpen(true);
    setError("");
    setLoading(true);
    try {
      const source = typeof file === "string"
        ? await fetch(file, { mode: "same-origin", signal: AbortSignal.timeout(15000) }).then((response) => {
            if (!response.ok) throw new Error();
            return response.blob();
          })
        : file;
      if (request.current !== id) return;
      if (!formats.includes(source.type)) return setError("请选择 JPEG、PNG 或 WebP 图片。");
      if (source.size > 8 * 1024 * 1024) return setError("图片超过 8 MiB，请选择较小的图片。");
      const image = await createImageBitmap(source);
      if (request.current !== id) return image.close();
      if (Math.max(image.width, image.height) > 8192) {
        image.close();
        return setError("图片的宽和高都不能超过 8192 像素。");
      }
      setDraft({ image, id });
    } catch {
      if (request.current === id) setError("无法读取图片，请重新选择。");
    } finally {
      if (request.current === id) setLoading(false);
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void select(file);
  }

  async function save() {
    const canvas = output.current;
    if (!canvas || busy) return;
    setSaving(true);
    setError("");
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
      if (!blob) return setError("无法生成头像，请换一张图片。");
      const body = new FormData();
      body.set("avatar", blob, blob.type === "image/webp" ? "avatar.webp" : "avatar.png");
      const response = await fetch("/api/profile/avatar", { method: "POST", body, signal: AbortSignal.timeout(30000) });
      if (response.status === 401) return setError("登录已失效，请重新登录。");
      if (response.status === 403) return setError("当前账号无法更改头像。");
      if (response.status === 503) return setError("头像存储暂不可用，请稍后重试。");
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.picture) return setError("头像保存失败，请稍后重试。");
      close();
      onSaved(result.picture);
    } catch {
      setError("无法确认是否保存成功，请检查网络后重试。");
    } finally {
      setSaving(false);
    }
  }

  const avatar = <span className="avatar-frame">
    {picture ? <NextImage src={picture} alt="当前头像" width={160} height={160} unoptimized draggable={false} />
      : <span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>}
  </span>;
  if (!enabled) return avatar;

  return <>
    <Button variant="ghost" type="button" aria-label="更改头像" aria-haspopup="dialog"
      className="profile-avatar-action" onClick={() => setOpen(true)}
      onDragOver={(event) => event.preventDefault()} onDrop={drop}>
      {avatar}
      <span><Camera aria-hidden="true" />更改头像</span>
    </Button>
    <ProfileEditDialog open={open} title={draft ? "裁切头像" : "更改头像"} busy={saving} onClose={close}>
      <div className="profile-avatar-dialog-body" data-dragging={dragging} aria-busy={busy}
        onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
        onDrop={drop}>
        <input hidden ref={input} type="file" accept={formats.join(",")} aria-label="选择新头像" disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void select(file);
          }} />
        {draft ? <AvatarCropper key={draft.id} image={draft.image} output={output} disabled={busy} /> :
          <div className="profile-avatar-pick">
            {avatar}
            <Button className="primary-button" type="button" data-profile-dialog-focus disabled={busy} onClick={() => input.current?.click()}>
              <ImagePlus aria-hidden="true" />选择图片
            </Button>
            <p className="fine-print">也可以把图片拖到这里<br />JPEG、PNG 或 WebP，最大 8 MiB</p>
            {picture ? <Button variant="ghost" type="button" className="profile-inline-action" disabled={busy} onClick={() => select(picture)}>
              <Crop aria-hidden="true" />裁切当前头像
            </Button> : null}
          </div>}
        {loading ? <p className="fine-print" role="status">正在读取图片…</p> : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {draft ? <div className="profile-dialog-actions">
          <Button variant="outline" className="secondary-button" type="button" disabled={busy} onClick={() => input.current?.click()}>重新选择</Button>
          <Button className="primary-button" type="button" disabled={busy} onClick={save}>{saving ? "保存中…" : "保存头像"}</Button>
        </div> : null}
      </div>
    </ProfileEditDialog>
  </>;
}
