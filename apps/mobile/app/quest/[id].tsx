import React, { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
  HAPPY_HELPER_STICKERS,
  QUEST_CATEGORY_MAP,
  QUEST_STATUS_LABELS,
  formatRemainingTime,
  type Quest,
  type QuestApplication,
  type QuestMessage,
  type QuestParticipant,
  type StickerId,
} from "@sidequest/shared";
import { MOBILE_DEMO_MESSAGES, MOBILE_DEMO_QUESTS } from "@/lib/demo-data";
import { supabase } from "@/lib/supabase";

export default function QuestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [quest, setQuest] = useState<Quest | undefined>(() =>
    MOBILE_DEMO_QUESTS.find((q) => q.id === id) ?? MOBILE_DEMO_QUESTS[0],
  );
  const [applications, setApplications] = useState<QuestApplication[]>([]);
  const [participants, setParticipants] = useState<QuestParticipant[]>([]);
  const [messages, setMessages] = useState<QuestMessage[]>(() =>
    MOBILE_DEMO_MESSAGES.filter((m) => m.quest_id === id),
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [chatText, setChatText] = useState("");
  const [pitch, setPitch] = useState("");
  const [sticker, setSticker] = useState<StickerId>("shiny_star");
  const [reviewComment, setReviewComment] = useState("");
  const [safetyDetails, setSafetyDetails] = useState("");
  const [showSafetyBox, setShowSafetyBox] = useState(false);

  useEffect(() => {
    if (!supabase || !id) return;
    let active = true;

    const loadQuest = async () => {
      const { data: userData } = await supabase!.auth.getUser();
      if (active) setCurrentUserId(userData.user?.id ?? null);

      const { data: q } = await supabase!.from("quests").select("*").eq("id", id).single();
      if (active && q) {
        setQuest(q as Quest);
        const [{ data: apps }, { data: parts }, { data: msgs }] = await Promise.all([
          supabase!
            .from("quest_applications")
            .select(
              "*, applicant:profiles!quest_applications_applicant_id_fkey(id, username, display_name, avatar_url, is_campus_verified, level, xp, quests_completed_count)",
            )
            .eq("quest_id", id)
            .order("created_at", { ascending: false }),
          supabase!.from("quest_participants").select("*").eq("quest_id", id),
          supabase!
            .from("quest_messages")
            .select("*")
            .eq("quest_id", id)
            .order("created_at", { ascending: true }),
        ]);
        if (active) {
          setApplications((apps as QuestApplication[]) ?? []);
          setParticipants((parts as QuestParticipant[]) ?? []);
          setMessages((msgs as QuestMessage[]) ?? []);
        }
      }
    };

    void loadQuest();

    const channel = supabase
      .channel(`mobile-quest-${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "quest_messages", filter: `quest_id=eq.${id}` },
        (payload) => {
          const msg = payload.new as QuestMessage;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase?.removeChannel(channel);
    };
  }, [id]);

  if (!quest) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text className="text-base font-bold">Quest not found</Text>
      </View>
    );
  }

  const cat = QUEST_CATEGORY_MAP[quest.category];
  const isPoster = Boolean(currentUserId && currentUserId === quest.poster_id);
  const isHelper = Boolean(currentUserId && participants.some((p) => p.helper_id === currentUserId));

  const handleApply = async () => {
    if (pitch.trim().length < 5) {
      Alert.alert("Short Pitch", "Write at least 5 characters explaining how you can help.");
      return;
    }
    if (!supabase || !currentUserId) {
      Alert.alert("Pitch Sent (Demo)", "Connect & sign in with Supabase to submit live pitches.");
      setPitch("");
      return;
    }
    const { data, error } = await supabase
      .from("quest_applications")
      .insert({ quest_id: quest.id, applicant_id: currentUserId, pitch: pitch.trim() })
      .select()
      .single();
    if (error) Alert.alert("Error", error.message);
    else {
      if (data) setApplications((prev) => [data as QuestApplication, ...prev]);
      setPitch("");
      Alert.alert("Pitch Sent!", "The quest poster can now review your application.");
    }
  };

  const handleAccept = async (appId: string) => {
    if (!supabase) return;
    const { error } = await supabase.rpc("accept_quest_applicant", { p_application_id: appId });
    if (error) Alert.alert("Error", error.message);
    else {
      setQuest((prev) => (prev ? { ...prev, status: "in_progress" } : prev));
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: "accepted" } : a)),
      );
      Alert.alert("Accepted!", "Safe Talk Box & Promise Timer are now active.");
    }
  };

  const handleSend = async () => {
    const trimmed = chatText.trim();
    if (!trimmed) return;
    if (!supabase || !currentUserId) {
      setMessages((prev) => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          quest_id: quest.id,
          sender_id: "me",
          content: trimmed,
          message_type: "text",
          created_at: new Date().toISOString(),
        },
      ]);
      setChatText("");
      return;
    }
    const { error } = await supabase.from("quest_messages").insert({
      quest_id: quest.id,
      sender_id: currentUserId,
      content: trimmed,
      message_type: "text",
    });
    if (error) Alert.alert("Error", error.message);
    else setChatText("");
  };

  const handleHelpMeNowSubmit = async (attachScreenshot: boolean) => {
    if (safetyDetails.trim().length < 10) {
      Alert.alert("More Details", "Please write at least 10 characters so moderators can help.");
      return;
    }
    if (!supabase || !currentUserId) {
      setQuest((prev) => (prev ? { ...prev, status: "disputed" } : prev));
      setShowSafetyBox(false);
      Alert.alert("Frozen (Demo)", "Quest & escrow frozen for safety review.");
      return;
    }

    let evidencePath: string | null = null;
    if (attachScreenshot) {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
      });
      if (!picked.canceled && picked.assets[0]) {
        const res = await fetch(picked.assets[0].uri);
        const blob = await res.blob();
        const path = `${currentUserId}/${quest.id}-${Date.now()}.jpg`;
        const { error: upErr } = await supabase.storage
          .from("safety-evidence")
          .upload(path, blob);
        if (!upErr) evidencePath = path;
      }
    }

    const { error } = await supabase.rpc("trigger_help_me_now", {
      p_quest_id: quest.id,
      p_reported_user_id: null,
      p_message_id: null,
      p_reason: "other",
      p_details: safetyDetails.trim(),
      p_evidence_url: evidencePath,
    });
    if (error) Alert.alert("Error", error.message);
    else {
      setQuest((prev) => (prev ? { ...prev, status: "disputed" } : prev));
      setShowSafetyBox(false);
      setSafetyDetails("");
      Alert.alert("Safety Alert Sent", "Quest and Treat Jar credits are frozen for review.");
    }
  };

  const handleSubmitSticker = async () => {
    const targetId = isPoster ? participants[0]?.helper_id : quest.poster_id;
    if (!supabase || !currentUserId || !targetId) {
      Alert.alert("Sticker Sent (Demo)", "Happy-Helper Sticker saved!");
      return;
    }
    const { error } = await supabase.from("quest_reviews").insert({
      quest_id: quest.id,
      reviewer_id: currentUserId,
      reviewee_id: targetId,
      rating: 5,
      sticker,
      comment: reviewComment.trim(),
    });
    if (error) Alert.alert("Error", error.message);
    else Alert.alert("Thank you!", "Happy-Helper Sticker sent (+10 bonus XP)!");
  };

  return (
    <ScrollView className="flex-1 bg-stone-50 p-4">
      <View className="gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <View className="flex-row items-center justify-between">
          <Text className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            {cat.emoji} {cat.label}
          </Text>
          <Pressable
            onPress={() => setShowSafetyBox((s) => !s)}
            className="rounded-lg bg-rose-600 px-3 py-1.5"
          >
            <Text className="text-xs font-bold text-white">🚨 Help-Me-Now</Text>
          </Pressable>
        </View>

        <Text className="text-lg font-extrabold text-slate-900">{quest.title}</Text>
        <Text className="text-xs font-semibold text-emerald-700">
          Status: {QUEST_STATUS_LABELS[quest.status]}
        </Text>
        <Text className="text-sm text-slate-700">{quest.description}</Text>

        <Text className="rounded-xl bg-stone-100 p-2.5 text-xs font-semibold text-slate-800">
          ⏱️ Promise Timer:{" "}
          {quest.due_at ? formatRemainingTime(quest.due_at) : `${quest.promised_duration_minutes}m`}
        </Text>

        {showSafetyBox ? (
          <View className="gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <Text className="text-xs font-bold text-rose-900">
              Freeze Quest & Alert Safety Moderators
            </Text>
            <TextInput
              value={safetyDetails}
              onChangeText={setSafetyDetails}
              multiline
              placeholder="Describe what went wrong (min 10 chars)..."
              className="rounded-lg border border-rose-300 bg-white p-2 text-xs"
            />
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => void handleHelpMeNowSubmit(false)}
                className="flex-1 items-center rounded-lg bg-rose-600 py-2"
              >
                <Text className="text-xs font-bold text-white">Freeze & Report</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleHelpMeNowSubmit(true)}
                className="flex-1 items-center rounded-lg bg-rose-800 py-2"
              >
                <Text className="text-xs font-bold text-white">+ Attach Screenshot</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {quest.status === "in_progress" && isHelper ? (
          <Pressable
            onPress={async () => {
              const { error } = await supabase!.rpc("mark_quest_done_by_helper", {
                p_quest_id: quest.id,
              });
              if (error) Alert.alert("Error", error.message);
              else setQuest((prev) => (prev ? { ...prev, status: "pending_confirmation" } : prev));
            }}
            className="items-center rounded-xl bg-amber-500 py-2.5"
          >
            <Text className="text-xs font-bold text-white">Mark Quest Done</Text>
          </Pressable>
        ) : null}

        {(quest.status === "in_progress" || quest.status === "pending_confirmation") && isPoster ? (
          <Pressable
            onPress={async () => {
              const { error } = await supabase!.rpc("confirm_quest_completion", {
                p_quest_id: quest.id,
              });
              if (error) Alert.alert("Error", error.message);
              else setQuest((prev) => (prev ? { ...prev, status: "completed" } : prev));
            }}
            className="items-center rounded-xl bg-emerald-600 py-2.5"
          >
            <Text className="text-xs font-bold text-white">Yay, Quest Finished & Happy!</Text>
          </Pressable>
        ) : null}

        {quest.status === "open" && !isPoster ? (
          <View className="mt-2 gap-2 border-t border-stone-200 pt-3">
            <TextInput
              value={pitch}
              onChangeText={setPitch}
              placeholder="Write a short friendly pitch to help..."
              className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
            <Pressable onPress={handleApply} className="items-center rounded-xl bg-indigo-600 py-2.5">
              <Text className="text-sm font-bold text-white">Raise Hand to Help</Text>
            </Pressable>
          </View>
        ) : null}

        {applications.length > 0 ? (
          <View className="gap-2 border-t border-stone-200 pt-3">
            <Text className="text-xs font-bold text-slate-800">
              Applicants ({applications.length})
            </Text>
            {applications.map((app) => (
              <View key={app.id} className="rounded-xl border border-stone-200 p-2.5">
                <Text className="text-xs font-bold text-slate-900">
                  {app.applicant?.display_name ?? "Helper"} ({app.status})
                </Text>
                <Text className="mt-0.5 text-xs text-slate-600">{app.pitch}</Text>
                {isPoster && app.status === "pending" && quest.status === "open" ? (
                  <Pressable
                    onPress={() => void handleAccept(app.id)}
                    className="mt-2 self-start rounded-lg bg-indigo-600 px-3 py-1"
                  >
                    <Text className="text-xs font-bold text-white">Pick Helper</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {quest.status === "completed" ? (
        <View className="mt-4 gap-2.5 rounded-2xl border border-stone-200 bg-white p-4">
          <Text className="text-sm font-bold text-slate-900">Send Happy-Helper Sticker</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {HAPPY_HELPER_STICKERS.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => setSticker(s.id)}
                className={`mr-2 rounded-full px-3 py-1.5 ${
                  sticker === s.id ? "bg-indigo-600" : "bg-stone-200"
                }`}
              >
                <Text className={sticker === s.id ? "text-xs text-white" : "text-xs text-slate-800"}>
                  {s.emoji} {s.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <TextInput
            value={reviewComment}
            onChangeText={setReviewComment}
            placeholder="Say thanks to your helper!"
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />
          <Pressable
            onPress={handleSubmitSticker}
            className="items-center rounded-xl bg-indigo-600 py-2.5"
          >
            <Text className="text-xs font-bold text-white">Send Sticker (+10 XP)</Text>
          </Pressable>
        </View>
      ) : null}

      <View className="mt-4 gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <Text className="text-base font-bold text-slate-900">🛡️ Safe Talk Box</Text>
        <View className="gap-2">
          {messages.map((m) => (
            <View
              key={m.id}
              className={`rounded-xl p-3 ${
                m.message_type === "safety_alert"
                  ? "bg-rose-50"
                  : m.message_type === "system"
                    ? "bg-stone-100"
                    : "border border-stone-200 bg-white"
              }`}
            >
              <Text className="text-xs text-slate-800">{m.content}</Text>
            </View>
          ))}
        </View>
        <View className="flex-row gap-2">
          <TextInput
            value={chatText}
            onChangeText={setChatText}
            placeholder="Write a safe in-app message..."
            className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
          <Pressable onPress={handleSend} className="justify-center rounded-xl bg-indigo-600 px-4">
            <Text className="text-xs font-bold text-white">Send</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
