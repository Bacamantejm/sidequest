"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Textarea } from "@/components/ui/textarea";

interface EditProfileButtonProps {
  userId: string;
  initialDisplayName: string;
  initialEmail: string;
  username: string;
  initialPhone: string;
  initialCampusName: string;
  initialAddress: string;
  initialBio: string;
  isSignedIn: boolean;
}

export function EditProfileButton({
  userId,
  initialDisplayName,
  initialEmail,
  username,
  initialPhone,
  initialCampusName,
  initialAddress,
  initialBio,
  isSignedIn,
}: EditProfileButtonProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [displayName, setDisplayName] = React.useState(initialDisplayName);
  const [phone, setPhone] = React.useState(initialPhone);
  const [campusName, setCampusName] = React.useState(initialCampusName);
  const [address, setAddress] = React.useState(initialAddress);
  const [bio, setBio] = React.useState(initialBio);
  const [saving, setSaving] = React.useState(false);
  const [status, setStatus] = React.useState<{ text: string; isError: boolean } | null>(null);

  if (!isSignedIn) {
    return (
      <Link href="/auth/login" tabIndex={-1}>
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign in to edit</span>
        </Button>
      </Link>
    );
  }

  const handleClose = () => {
    setDisplayName(initialDisplayName);
    setPhone(initialPhone);
    setCampusName(initialCampusName);
    setAddress(initialAddress);
    setBio(initialBio);
    setStatus(null);
    setOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSaving(true);
    try {
      const supabase = createClient();
      if (!supabase) {
        const res = await fetch("/api/demo-auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update_profile",
            displayName,
            phone,
            campusName,
            address,
            bio,
          }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setStatus({ text: data.error || "Could not update profile.", isError: true });
          return;
        }
        setOpen(false);
        router.refresh();
        return;
      }

      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: displayName.trim(),
          campus_name: campusName.trim() || null,
          bio: bio.trim() || null,
        })
        .eq("id", userId);

      if (error) {
        setStatus({ text: error.message, isError: true });
        return;
      }
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => {
          setStatus(null);
          setOpen(true);
        }}
        className="gap-1.5 bg-muted text-foreground hover:bg-muted/80"
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Edit profile</span>
      </Button>

      <ModalDialog
        open={open}
        onClose={handleClose}
        title="Edit Profile"
        description="Update your personal and campus quest information."
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-name" className="text-sm font-semibold">
                Full Name <span className="text-destructive">*</span>
              </label>
              <Input
                id="profile-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                minLength={2}
                maxLength={50}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-email" className="text-sm font-semibold">
                Email
              </label>
              <Input
                id="profile-email"
                value={initialEmail}
                readOnly
                className="cursor-not-allowed bg-muted text-muted-foreground"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-username" className="text-sm font-semibold">
                Username
              </label>
              <Input
                id="profile-username"
                value={`@${username}`}
                readOnly
                className="cursor-not-allowed bg-muted text-muted-foreground"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-phone" className="text-sm font-semibold">
                Phone
              </label>
              <Input
                id="profile-phone"
                type="tel"
                placeholder="e.g., 09979878784"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={24}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-campus" className="text-sm font-semibold">
                Campus / School
              </label>
              <Input
                id="profile-campus"
                placeholder="e.g., UP Diliman or Open Community"
                value={campusName}
                onChange={(e) => setCampusName(e.target.value)}
                maxLength={60}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-address" className="text-sm font-semibold">
                Address / Meetup Area
              </label>
              <Input
                id="profile-address"
                placeholder="e.g., Dasma, Bldg B, or Main Library"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                maxLength={80}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-bio" className="text-sm font-semibold">
              Bio &amp; Skills
            </label>
            <Textarea
              id="profile-bio"
              placeholder="Tell peers what quests you love helping with..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={200}
            />
          </div>

          {status ? (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive"
            >
              {status.text}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={handleClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </>
  );
}
