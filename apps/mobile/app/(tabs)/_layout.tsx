import { Tabs } from "expo-router";
import { Text } from "react-native";

function TabIcon({ emoji }: { emoji: string }) {
  return <Text className="text-lg">{emoji}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#4A17D6",
        tabBarInactiveTintColor: "#625D70",
        tabBarStyle: { backgroundColor: "#FFFFFF", borderTopColor: "#E6DDF5" },
        headerStyle: { backgroundColor: "#FFFFFF" },
        headerTitleStyle: { fontWeight: "700", color: "#171321" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Quest Board",
          tabBarIcon: () => <TabIcon emoji="🗺️" />,
        }}
      />
      <Tabs.Screen
        name="post"
        options={{
          title: "Post Quest",
          tabBarIcon: () => <TabIcon emoji="➕" />,
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: "Heroes",
          tabBarIcon: () => <TabIcon emoji="👑" />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: () => <TabIcon emoji="🎒" />,
        }}
      />
    </Tabs>
  );
}
