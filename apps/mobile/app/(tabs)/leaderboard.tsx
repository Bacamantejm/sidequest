import React, { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { BADGE_DEFINITIONS, type LeaderboardEntry } from "@sidequest/shared";
import { MOBILE_DEMO_LEADERBOARD } from "@/lib/demo-data";
import { supabase } from "@/lib/supabase";

export default function LeaderboardScreen() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>(MOBILE_DEMO_LEADERBOARD);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.rpc("get_weekly_neighbor_leaderboard", { p_limit: 20 }).then(({ data }) => {
      if (active && Array.isArray(data) && data.length > 0) {
        setEntries(data as LeaderboardEntry[]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <ScrollView className="flex-1 bg-stone-50 p-4">
      <Text className="text-xl font-extrabold text-slate-900">Neighbor Hero of the Week</Text>
      <Text className="mt-1 text-xs text-slate-600">
        Top campus & community helpers from the past 7 days.
      </Text>

      <View className="mt-4 gap-2.5">
        {entries.map((entry, idx) => (
          <View
            key={entry.id}
            className="flex-row items-center justify-between rounded-2xl border border-stone-200 bg-white p-4"
          >
            <View>
              <Text className="text-sm font-bold text-slate-900">
                {idx === 0 ? "👑 #1" : `#${idx + 1}`} {entry.display_name}{" "}
                {entry.is_campus_verified ? "🎓" : ""}
              </Text>
              <Text className="text-xs text-slate-500">
                Lv. {entry.level} • {entry.weekly_quests_completed} quests • 🌟{" "}
                {entry.stickers_count}
              </Text>
            </View>
            <Text className="text-sm font-extrabold text-indigo-600">{entry.weekly_xp} XP</Text>
          </View>
        ))}
      </View>

      <Text className="mt-6 text-lg font-extrabold text-slate-900">Level-Up Badges</Text>
      <View className="mt-3 gap-2.5">
        {BADGE_DEFINITIONS.map((b) => (
          <View key={b.id} className="rounded-2xl border border-stone-200 bg-white p-3.5">
            <Text className="text-sm font-bold text-slate-900">
              {b.icon} {b.name}
            </Text>
            <Text className="mt-0.5 text-xs text-slate-600">{b.description}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
