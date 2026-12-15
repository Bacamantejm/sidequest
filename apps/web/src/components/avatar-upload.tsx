"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function ProfileActions({
  userId,
  avatarUrl,
  isSignedIn,
}: {
  userId: string;
  avatarUrl: string | null;
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const supabase = createClient();
    if (!supabase || !isSignedIn) {
      setStatus("Sign in with Supabase configured to upload an avatar.");
      return;
    }

    setUploading(true);
    setStatus(null);
    try {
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

      setStatus("Avatar updated!");
      router.refresh();
    } finally {
      setUploading(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    router.push("/auth/login");
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt="Your profile avatar"
              className="h-12 w-12 rounded-full border object-cover"
            />
          ) : null}
          <label className="text-xs font-semibold">
            <span className="mb-1 block">Update Profile Avatar (PNG/JPG/WEBP)</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              onChange={handleAvatarChange}
              className="text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-xs file:font-semibold"
            />
          </label>
        </div>
        {isSignedIn ? (
          <Button size="sm" variant="outline" onClick={handleSignOut}>
            Sign Out
          </Button>
        ) : null}
      </div>
      {status ? (
        <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
          {status}
        </p>
      ) : null}
    </div>
  );
}
