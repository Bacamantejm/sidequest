import React, { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  QUEST_CATEGORIES,
  REWARD_TYPES,
  REWARD_TYPE_LABELS,
  createQuestSchema,
  type QuestCategoryId,
  type RewardType,
} from "@sidequest/shared";
import { supabase } from "@/lib/supabase";

export default function PostQuestScreen() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<QuestCategoryId>("game_buddies");
  const [rewardType, setRewardType] = useState<RewardType>("skill_swap");
  const [rewardCredits, setRewardCredits] = useState("25");
  const [rewardDetails, setRewardDetails] = useState("");
  const [duration, setDuration] = useState("30");
  const [maxHelpers, setMaxHelpers] = useState(1);

  const handleSubmit = async () => {
    const parsed = createQuestSchema.safeParse({
      title,
      description,
      category,
      reward_type: rewardType,
      reward_credits: rewardType === "credits" ? Number(rewardCredits || 0) : 0,
      reward_details: rewardDetails,
      promised_duration_minutes: Number(duration || 30),
      max_helpers: maxHelpers,
      is_campus_only: false,
    });

    if (!parsed.success) {
      Alert.alert("Check your quest", parsed.error.issues[0]?.message ?? "Invalid inputs");
      return;
    }

    if (!supabase) {
      Alert.alert("Validated!", "Connect Supabase in apps/mobile/.env to publish live quests.");
      return;
    }

    const { error } = await supabase.rpc("create_quest_with_escrow", {
      p_title: parsed.data.title,
      p_description: parsed.data.description,
      p_category: parsed.data.category,
      p_reward_type: parsed.data.reward_type,
      p_reward_credits: parsed.data.reward_credits,
      p_reward_details: parsed.data.reward_details,
      p_promised_duration_minutes: parsed.data.promised_duration_minutes,
      p_max_helpers: parsed.data.max_helpers,
      p_is_campus_only: parsed.data.is_campus_only,
    });

    if (error) Alert.alert("Error", error.message);
    else {
      Alert.alert("Quest Launched!", "Your SideQuest is now live on the board.");
      setTitle("");
      setDescription("");
      setRewardDetails("");
    }
  };

  return (
    <ScrollView className="flex-1 bg-stone-50 p-4">
      <View className="gap-4 rounded-2xl border border-stone-200 bg-white p-4">
        <View>
          <Text className="mb-1 text-sm font-bold text-slate-800">Quest Title</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g., MLBB Duo Push or Quick Math Check"
            className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </View>

        <View>
          <Text className="mb-1 text-sm font-bold text-slate-800">Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {QUEST_CATEGORIES.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setCategory(c.id)}
                className={`mr-2 rounded-full px-3 py-1.5 ${
                  category === c.id ? "bg-indigo-600" : "bg-stone-200"
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    category === c.id ? "text-white" : "text-slate-800"
                  }`}
                >
                  {c.emoji} {c.shortLabel}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View>
          <Text className="mb-1 text-sm font-bold text-slate-800">Description</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            placeholder="Describe what help you need (no passwords or home addresses!)."
            className="min-h-[96px] rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </View>

        <View>
          <Text className="mb-1 text-sm font-bold text-slate-800">Reward Type</Text>
          <View className="flex-row flex-wrap gap-2">
            {REWARD_TYPES.map((rt) => (
              <Pressable
                key={rt}
                onPress={() => setRewardType(rt)}
                className={`rounded-xl border px-3 py-2 ${
                  rewardType === rt ? "border-indigo-600 bg-indigo-50" : "border-stone-300"
                }`}
              >
                <Text className="text-xs font-semibold text-slate-800">
                  {REWARD_TYPE_LABELS[rt]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {rewardType === "credits" ? (
          <View>
            <Text className="mb-1 text-sm font-bold text-slate-800">Treat Jar Credits</Text>
            <TextInput
              value={rewardCredits}
              onChangeText={setRewardCredits}
              keyboardType="numeric"
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
          </View>
        ) : (
          <View>
            <Text className="mb-1 text-sm font-bold text-slate-800">Swap / Reward Details</Text>
            <TextInput
              value={rewardDetails}
              onChangeText={setRewardDetails}
              placeholder="e.g., I'll edit your 30s video or help with homework"
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
          </View>
        )}

        <View className="flex-row gap-3">
          <View className="flex-1">
            <Text className="mb-1 text-sm font-bold text-slate-800">Promise Mins</Text>
            <TextInput
              value={duration}
              onChangeText={setDuration}
              keyboardType="numeric"
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
          </View>
          <View className="flex-1">
            <Text className="mb-1 text-sm font-bold text-slate-800">Team Size (1-5)</Text>
            <View className="flex-row gap-1.5">
              {[1, 2, 3].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setMaxHelpers(n)}
                  className={`flex-1 items-center rounded-xl py-2.5 ${
                    maxHelpers === n ? "bg-indigo-600" : "bg-stone-200"
                  }`}
                >
                  <Text className={maxHelpers === n ? "font-bold text-white" : "text-slate-800"}>
                    {n}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <Pressable onPress={handleSubmit} className="items-center rounded-xl bg-indigo-600 py-3.5">
          <Text className="text-base font-bold text-white">Launch SideQuest</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
