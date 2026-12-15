import React, { useEffect, useState } from "react";
import { Alert, Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Link } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { getLevelProgress, isCampusEmailDomain, type Profile } from "@sidequest/shared";
import { MOBILE_DEMO_PROFILE } from "@/lib/demo-data";
import { supabase } from "@/lib/supabase";

export default function ProfileScreen() {
  const [profile, setProfile] = useState<Profile>(MOBILE_DEMO_PROFILE);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [otpStep, setOtpStep] = useState<"request" | "confirm">("request");
  const [schoolEmail, setSchoolEmail] = useState("");
  const [campusName, setCampusName] = useState("");
  const [otpCode, setOtpCode] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const loadProfile = async () => {
      const { data: userData } = await supabase!.auth.getUser();
      if (!active || !userData.user) return;
      setIsSignedIn(true);
      const { data } = await supabase!
        .from("profiles")
        .select("*")
        .eq("id", userData.user.id)
        .single();
      if (active && data) {
        setProfile(data as Profile);
      }
    };

    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const progress = getLevelProgress(profile.xp);

  const handleRequestOtp = async () => {
    if (!isCampusEmailDomain(schoolEmail)) {
      Alert.alert("Invalid School Email", "Please enter a valid .edu or .edu.ph address.");
      return;
    }
    if (!supabase || !isSignedIn) {
      Alert.alert("Sign In Required", "Sign in first to verify your campus email.");
      return;
    }
    const { data, error } = await supabase.functions.invoke("send-campus-otp", {
      body: { school_email: schoolEmail.trim(), campus_name: campusName.trim() || "University" },
    });
    if (error) {
      Alert.alert("Error", error.message);
      return;
    }
    const res = data as { message?: string } | null;
    Alert.alert("Code Requested", res?.message ?? "Check your .edu inbox for the 6-digit code.");
    setOtpStep("confirm");
  };

  const handleConfirmOtp = async () => {
    if (!supabase || !isSignedIn) return;
    const { error } = await supabase.rpc("confirm_campus_otp", {
      p_school_email: schoolEmail.trim(),
      p_code: otpCode.trim(),
    });
    if (error) {
      Alert.alert("Verification Failed", error.message);
      return;
    }
    setProfile((prev) => ({
      ...prev,
      is_campus_verified: true,
      school_email: schoolEmail.trim(),
      campus_name: campusName.trim(),
    }));
    Alert.alert("Unlocked!", "🎓 Campus Verified badge added to your profile.");
  };

  const handlePickAvatar = async () => {
    if (!supabase || !isSignedIn) {
      Alert.alert("Sign In Required", "Sign in to upload a profile avatar.");
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (picked.canceled || !picked.assets[0]) return;

    const asset = picked.assets[0];
    const response = await fetch(asset.uri);
    const blob = await response.blob();
    const ext = asset.uri.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `${profile.id}/avatar.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("avatars")
      .upload(filePath, blob, { upsert: true });
    if (uploadErr) {
      Alert.alert("Upload Error", uploadErr.message);
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("avatars").getPublicUrl(filePath);

    await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("id", profile.id);
    setProfile((prev) => ({ ...prev, avatar_url: publicUrl }));
    Alert.alert("Updated", "Profile avatar saved!");
  };

  return (
    <ScrollView className="flex-1 bg-stone-50 p-4">
      <View className="rounded-2xl border border-stone-200 bg-white p-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            {profile.avatar_url ? (
              <Image
                source={{ uri: profile.avatar_url }}
                className="h-12 w-12 rounded-full bg-stone-200"
              />
            ) : null}
            <View>
              <Text className="text-xl font-extrabold text-slate-900">{profile.display_name}</Text>
              <Text className="text-xs text-slate-500">
                @{profile.username} {profile.is_campus_verified ? "• 🎓 Campus Verified" : ""}
              </Text>
            </View>
          </View>

          {isSignedIn ? (
            <Pressable
              onPress={async () => {
                await supabase?.auth.signOut();
                setIsSignedIn(false);
                setProfile(MOBILE_DEMO_PROFILE);
              }}
              className="rounded-lg border border-stone-300 px-3 py-1.5"
            >
              <Text className="text-xs font-semibold text-slate-700">Sign Out</Text>
            </Pressable>
          ) : (
            <Link href="/auth" asChild>
              <Pressable className="rounded-lg bg-indigo-600 px-3 py-1.5">
                <Text className="text-xs font-bold text-white">Sign In</Text>
              </Pressable>
            </Link>
          )}
        </View>

        <View className="mt-4 flex-row gap-2">
          <View className="flex-1 items-center rounded-xl bg-amber-50 p-3">
            <Text className="text-xs text-amber-800">Treat Jar</Text>
            <Text className="mt-1 text-base font-extrabold text-amber-900">
              🍯 {profile.credits_balance}
            </Text>
          </View>
          <View className="flex-1 items-center rounded-xl bg-indigo-50 p-3">
            <Text className="text-xs text-indigo-800">Level</Text>
            <Text className="mt-1 text-base font-extrabold text-indigo-900">
              Lv. {progress.level}
            </Text>
          </View>
          <View className="flex-1 items-center rounded-xl bg-emerald-50 p-3">
            <Text className="text-xs text-emerald-800">Completed</Text>
            <Text className="mt-1 text-base font-extrabold text-emerald-900">
              {profile.quests_completed_count}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handlePickAvatar}
          className="mt-3 items-center rounded-xl border border-stone-300 py-2"
        >
          <Text className="text-xs font-semibold text-slate-700">Update Profile Avatar</Text>
        </Pressable>
      </View>

      <View className="mt-4 gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <Text className="text-base font-bold text-slate-900">School or Real-Person Pass</Text>
        {profile.is_campus_verified ? (
          <Text className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            🎓 Campus Verified ({profile.campus_name})
          </Text>
        ) : otpStep === "request" ? (
          <>
            <TextInput
              value={schoolEmail}
              onChangeText={setSchoolEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@university.edu.ph"
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
            <TextInput
              value={campusName}
              onChangeText={setCampusName}
              placeholder="Campus / School Name"
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
            <Pressable
              onPress={handleRequestOtp}
              className="items-center rounded-xl bg-indigo-600 py-3"
            >
              <Text className="text-sm font-bold text-white">Send 6-Digit OTP</Text>
            </Pressable>
          </>
        ) : (
          <>
            <TextInput
              value={otpCode}
              onChangeText={(v) => setOtpCode(v.replace(/\D/g, ""))}
              keyboardType="numeric"
              maxLength={6}
              placeholder="6-digit verification code"
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
            <Pressable
              onPress={handleConfirmOtp}
              className="items-center rounded-xl bg-indigo-600 py-3"
            >
              <Text className="text-sm font-bold text-white">Confirm Code</Text>
            </Pressable>
          </>
        )}
      </View>
    </ScrollView>
  );
}
