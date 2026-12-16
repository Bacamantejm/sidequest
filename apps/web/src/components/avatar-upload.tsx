"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const DEMO_AVATAR_KEY = "sq_demo_avatar";

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ProfileAvatar({
  userId,
  avatarUrl,
  initials,
  isSignedIn,
  frameClass,
}: {
  userId: string;
  avatarUrl: string | null;
  initials: string;
  isSignedIn: boolean;
  frameClass?: string;
}) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(avatarUrl);
  const [uploading, setUploading] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const handleRemovePhoto = async () => {
    setMenuOpen(false);
    setPreviewUrl(null);
    try {
      localStorage.removeItem(DEMO_AVATAR_KEY);
    } catch {
      // ignore storage errors
    }
    const supabase = createClient();
    if (supabase && isSignedIn) {
      await supabase.from("profiles").update({ avatar_url: null }).eq("id", userId);
      router.refresh();
    }
    setStatus("Profile photo removed.");
  };

  React.useEffect(() => {
    if (!isSignedIn) {
      setPreviewUrl(null);
      return;
    }
    if (avatarUrl) {
      setPreviewUrl(avatarUrl);
      return;
    }
    try {
      const saved = localStorage.getItem(DEMO_AVATAR_KEY);
      if (saved) setPreviewUrl(saved);
    } catch {
      // ignore storage errors
    }
  }, [avatarUrl, isSignedIn]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setStatus(null);
    try {
      const supabase = createClient();
      if (!supabase || !isSignedIn) {
        const dataUrl = await fileToDataUrl(file);
        setPreviewUrl(dataUrl);
        try {
          localStorage.setItem(DEMO_AVATAR_KEY, dataUrl);
        } catch {
          // ignore quota errors
        }
        setStatus("Profile photo updated!");
        return;
      }

      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${userId}/avatar.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });
      if (uploadErr) {
        setStatus(uploadErr.message);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(filePath);

      const { error: updateErr } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", userId);
      if (updateErr) {
        setStatus(updateErr.message);
        return;
      }

      setPreviewUrl(publicUrl);
      setStatus("Profile photo updated!");
      router.refresh();
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div ref={menuRef} className="relative flex flex-col items-center gap-2">
      <div className="relative inline-block">
        <div className={frameClass ?? ""}>
          <button
            type="button"
            disabled={uploading || !isSignedIn}
            onClick={() => {
              if (isSignedIn) setMenuOpen((v) => !v);
            }}
            aria-expanded={isSignedIn ? menuOpen : undefined}
            aria-haspopup={isSignedIn ? "menu" : undefined}
            aria-label={
              !isSignedIn
                ? "Guest avatar"
                : previewUrl
                  ? "Change profile picture"
                  : "Choose profile picture"
            }
            className="group relative inline-flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-card bg-muted font-display text-3xl font-bold text-foreground shadow-soft transition hover:border-primary/40 disabled:cursor-default disabled:hover:border-card"
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Profile avatar" className="h-full w-full object-cover" />
            ) : (
              <span>{initials}</span>
            )}
          </button>
        </div>
        {isSignedIn ? (
          <button
            type="button"
            disabled={uploading}
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Profile photo options"
            className="absolute bottom-0 right-0 inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-card bg-foreground/80 text-white shadow-sm transition hover:bg-primary"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {menuOpen ? (
        <div
          role="menu"
          className="animate-in fade-in zoom-in-95 absolute left-0 top-full z-30 mt-2 w-48 rounded-xl border bg-card p-1.5 shadow-soft duration-150"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              inputRef.current?.click();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted"
          >
            <ImagePlus className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{previewUrl ? "Change Profile" : "Choose Profile"}</span>
          </button>
          {previewUrl ? (
            <button
              type="button"
              role="menuitem"
              onClick={handleRemovePhoto}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Remove Photo</span>
            </button>
          ) : null}
        </div>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={uploading}
        onChange={handleAvatarChange}
        className="visually-hidden"
      />
      {status ? (
        <p role="status" aria-live="polite" className="text-xs font-medium text-success">
          {status}
        </p>
      ) : null}
    </div>
  );
}
