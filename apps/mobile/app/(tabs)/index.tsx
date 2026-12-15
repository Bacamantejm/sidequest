import React, { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Link } from "expo-router";
import {
  QUEST_CATEGORIES,
  QUEST_CATEGORY_MAP,
  QUEST_STATUS_LABELS,
  REWARD_TYPE_LABELS,
  type Quest,
  type QuestCategoryId,
} from "@sidequest/shared";
import { MOBILE_DEMO_QUESTS } from "@/lib/demo-data";
import { isMobileSupabaseConfigured, supabase } from "@/lib/supabase";

export default function QuestBoardScreen() {
  const [quests, setQuests] = useState<Quest[]>(MOBILE_DEMO_QUESTS);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<QuestCategoryId | "all">("all");
  const [campusOnly, setCampusOnly] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase
      .from("quests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(40)
      .then(({ data }) => {
        if (active && data && data.length > 0) {
          setQuests(data as Quest[]);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quests.filter((quest) => {
      if (selectedCategory !== "all" && quest.category !== selectedCategory) return false;
      if (campusOnly && !quest.is_campus_only) return false;
      if (q && !`${quest.title} ${quest.description}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [quests, search, selectedCategory, campusOnly]);

  return (
    <View className="flex-1 bg-stone-50">
      <View className="border-b border-stone-200 bg-white px-4 pb-3 pt-3">
        {!isMobileSupabaseConfigured() ? (
          <View className="mb-2 rounded-lg bg-amber-100 px-3 py-1.5">
            <Text className="text-xs font-semibold text-amber-900">
              Demo Mode — Set EXPO_PUBLIC_SUPABASE_URL in apps/mobile/.env to connect
            </Text>
          </View>
        ) : null}

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search quests (MLBB, Canva, math, charger...)"
          className="rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm text-slate-900"
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2.5">
          <Pressable
            onPress={() => setSelectedCategory("all")}
            className={`mr-2 rounded-full px-3.5 py-1.5 ${
              selectedCategory === "all" ? "bg-indigo-600" : "bg-stone-200"
            }`}
          >
            <Text
              className={`text-xs font-semibold ${
                selectedCategory === "all" ? "text-white" : "text-slate-700"
              }`}
            >
              All
            </Text>
          </Pressable>
          {QUEST_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                className={`mr-2 rounded-full px-3.5 py-1.5 ${
                  active ? "bg-indigo-600" : "bg-stone-200"
                }`}
              >
                <Text className={`text-xs font-semibold ${active ? "text-white" : "text-slate-700"}`}>
                  {cat.emoji} {cat.shortLabel}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Pressable
          onPress={() => setCampusOnly((v) => !v)}
          className="mt-2.5 self-start rounded-lg border border-stone-300 px-3 py-1.5"
        >
          <Text className="text-xs font-semibold text-slate-700">
            {campusOnly ? "✅ Campus Verified Only" : "🎓 Filter: Campus Verified Only"}
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerClassName="p-4 gap-3"
        renderItem={({ item }) => {
          const cat = QUEST_CATEGORY_MAP[item.category];
          return (
            <Link href={{ pathname: "/quest/[id]", params: { id: item.id } }} asChild>
              <Pressable className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <View className="flex-row items-center justify-between">
                  <Text className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                    {cat.emoji} {cat.shortLabel}
                  </Text>
                  <Text className="text-xs font-semibold text-emerald-700">
                    {QUEST_STATUS_LABELS[item.status]}
                  </Text>
                </View>

                <Text className="mt-2 text-base font-bold text-slate-900">{item.title}</Text>
                <Text className="mt-1 text-sm text-slate-600" numberOfLines={2}>
                  {item.description}
                </Text>

                <View className="mt-3 flex-row flex-wrap gap-2">
                  <Text className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                    {item.reward_type === "credits"
                      ? `🍯 ${item.reward_credits} Credits`
                      : REWARD_TYPE_LABELS[item.reward_type]}
                  </Text>
                  <Text className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    ⏱️ {item.promised_duration_minutes}m
                  </Text>
                  {item.max_helpers > 1 ? (
                    <Text className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      🤝 Team of {item.max_helpers}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            </Link>
          );
        }}
      />
    </View>
  );
}
