import React, { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";

export default function MobileAuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!supabase) {
      Alert.alert("Supabase Not Configured", "Set EXPO_PUBLIC_SUPABASE_URL in apps/mobile/.env");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          Alert.alert("Sign In Failed", error.message);
          return;
        }
        router.replace("/(tabs)/profile");
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() || email.split("@")[0] },
          },
        });
        if (error) {
          Alert.alert("Sign Up Failed", error.message);
          return;
        }
        Alert.alert(
          "Account Created!",
          "Check your email to confirm your SideQuest account (+100 starter credits).",
        );
        setMode("signin");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-stone-50 p-4">
      <View className="gap-4 rounded-2xl border border-stone-200 bg-white p-5">
        <Text className="text-xl font-extrabold text-slate-900">
          {mode === "signin" ? "Sign in to SideQuest" : "Join SideQuest"}
        </Text>

        {mode === "signup" ? (
          <View>
            <Text className="mb-1 text-xs font-bold text-slate-700">Display Name</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your friendly display name"
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
          </View>
        ) : null}

        <View>
          <Text className="mb-1 text-xs font-bold text-slate-700">Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@example.com"
            className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </View>

        <View>
          <Text className="mb-1 text-xs font-bold text-slate-700">Password (8+ characters)</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••"
            className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </View>

        <Pressable
          onPress={handleSubmit}
          disabled={loading}
          className="items-center rounded-xl bg-indigo-600 py-3.5"
        >
          <Text className="text-sm font-bold text-white">
            {loading ? "Please wait..." : mode === "signin" ? "Sign In" : "Create Account"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setMode((m) => (m === "signin" ? "signup" : "signin"))}
          className="items-center py-2"
        >
          <Text className="text-xs font-semibold text-indigo-600">
            {mode === "signin"
              ? "New to SideQuest? Create a free account"
              : "Already have an account? Sign in"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
