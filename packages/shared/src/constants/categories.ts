export const QUEST_CATEGORY_IDS = [
  "game_buddies",
  "homework_helpers",
  "fix_it_everyday",
  "art_music_craft",
  "tech_computer",
  "tiny_15min_jobs",
  "help_a_friend_wall",
  "silly_random",
] as const;

export type QuestCategoryId = (typeof QUEST_CATEGORY_IDS)[number];

export interface QuestCategoryMeta {
  id: QuestCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  emoji: string;
  badgeColor: string;
  examples: string[];
}

export const QUEST_CATEGORIES: readonly QuestCategoryMeta[] = [
  {
    id: "game_buddies",
    label: "Game Buddies",
    shortLabel: "Gaming",
    description: "Duo partners, Mobile Legends rank boosting, squad fills, and friendly coaching.",
    emoji: "🎮",
    badgeColor: "violet",
    examples: ["2 MLBB Mythic stars duo", "Valorant unrated chill squad", "Boss fight co-op carry"],
  },
  {
    id: "homework_helpers",
    label: "Homework & Brain Helpers",
    shortLabel: "Study",
    description: "Math walkthroughs, slide cleanup, proofreading, and exam study buddies.",
    emoji: "📚",
    badgeColor: "blue",
    examples: ["Check my calculus solution", "Polish 10 Canva deck slides", "30-min English essay review"],
  },
  {
    id: "fix_it_everyday",
    label: "Fix-It & Everyday Helpers",
    shortLabel: "Everyday",
    description: "Carrying heavy boxes, organizing desks, basic bike/room fixes, and campus errands.",
    emoji: "🛠️",
    badgeColor: "amber",
    examples: ["Help carry dorm boxes upstairs", "Fix loose chair screw", "Water plants while away"],
  },
  {
    id: "art_music_craft",
    label: "Art, Music & Make-Stuff Friends",
    shortLabel: "Creative",
    description: "Quick doodles, club posters, TikTok/Reels edits, voiceovers, and music jams.",
    emoji: "🎨",
    badgeColor: "pink",
    examples: ["Draw chibi profile icon", "Edit 45-sec org teaser reel", "Guitar chord backing track"],
  },
  {
    id: "tech_computer",
    label: "Tech & Computer Helpers",
    shortLabel: "Tech",
    description: "Phone storage cleanup, software setup, bug hunting, and quick coding tips.",
    emoji: "💻",
    badgeColor: "cyan",
    examples: ["Debug React Tailwind layout", "Set up Notion study tracker", "Fix slow laptop startup"],
  },
  {
    id: "tiny_15min_jobs",
    label: "Tiny 15-Minute Jobs",
    shortLabel: "15-Min",
    description: "Lightning-fast favors, quick advice, fast feedback, and micro-fixes.",
    emoji: "⚡",
    badgeColor: "yellow",
    examples: ["Pick best 3 photos for IG", "Test my signup form flow", "Quick resume headline check"],
  },
  {
    id: "help_a_friend_wall",
    label: "Help-a-Friend Wall",
    shortLabel: "Kindness",
    description: "Free or low-cost community favors for anyone who is stuck and needs a hand.",
    emoji: "💛",
    badgeColor: "emerald",
    examples: ["Lost my charger—borrow USB-C for 1hr", "Need encouragement before defense", "Share spare graphing paper"],
  },
  {
    id: "silly_random",
    label: "Silly & Super-Random Gigs",
    shortLabel: "Random",
    description: "Wake-up hype calls, picking tonight's movie, pep talks, and fun harmless dares.",
    emoji: "🎲",
    badgeColor: "orange",
    examples: ["Hype me up before my presentation", "Pick a horror movie for tonight", "Morning 7AM wake-up ping"],
  },
] as const;

export const QUEST_CATEGORY_MAP: Record<QuestCategoryId, QuestCategoryMeta> =
  QUEST_CATEGORIES.reduce(
    (acc, category) => {
      acc[category.id] = category;
      return acc;
    },
    {} as Record<QuestCategoryId, QuestCategoryMeta>,
  );
