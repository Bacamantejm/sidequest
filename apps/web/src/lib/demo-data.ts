import type {
  LeaderboardEntry,
  Profile,
  Quest,
  QuestApplication,
  QuestMessage,
  SafetyReport,
} from "@sidequest/shared";

export const DEMO_PROFILES: Profile[] = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    username: "kai_roamer",
    display_name: "Kai Santos",
    avatar_url: null,
    bio: "Mythic roam main & React/Tailwind bug fixer.",
    role: "user",
    is_campus_verified: true,
    campus_name: "UP Diliman",
    school_email: "ksantos@up.edu.ph",
    credits_balance: 145,
    xp: 340,
    level: 3,
    quests_completed_count: 11,
    is_suspended: false,
    created_at: "2026-12-01T08:00:00.000Z",
    updated_at: "2026-12-15T08:00:00.000Z",
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    username: "mika_draws",
    display_name: "Mikaela Tan",
    avatar_url: null,
    bio: "Chibi artist, Canva deck wizard, and friendly math tutor.",
    role: "user",
    is_campus_verified: true,
    campus_name: "Ateneo de Manila",
    school_email: "mtan@ateneo.edu",
    credits_balance: 210,
    xp: 480,
    level: 4,
    quests_completed_count: 16,
    is_suspended: false,
    created_at: "2026-12-01T08:00:00.000Z",
    updated_at: "2026-12-15T08:00:00.000Z",
  },
  {
    id: "33333333-3333-3333-3333-333333333333",
    username: "jules_fixit",
    display_name: "Jules Reyes",
    avatar_url: null,
    bio: "Always down for 15-min favors & carrying heavy dorm boxes.",
    role: "moderator",
    is_campus_verified: false,
    campus_name: null,
    school_email: null,
    credits_balance: 120,
    xp: 220,
    level: 2,
    quests_completed_count: 7,
    is_suspended: false,
    created_at: "2026-12-02T08:00:00.000Z",
    updated_at: "2026-12-15T08:00:00.000Z",
  },
];

export const DEMO_QUESTS: Quest[] = [
  {
    id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    poster_id: DEMO_PROFILES[0]!.id,
    title: "MLBB Mythic Duo — Need Tank/Support for 2 Stars",
    description:
      "Stuck at Legend I 4 stars! Looking for a chill, non-toxic roam/tank buddy for 2-3 ranked matches tonight. Voice chat optional.",
    category: "game_buddies",
    reward_type: "skill_swap",
    reward_credits: 0,
    reward_details: "I'll polish your Canva slides or edit a 30s Reels clip in return!",
    promised_duration_minutes: 45,
    max_helpers: 1,
    is_campus_only: false,
    status: "open",
    started_at: null,
    due_at: null,
    completed_at: null,
    created_at: "2026-12-15T09:15:00.000Z",
    updated_at: "2026-12-15T09:15:00.000Z",
    poster: {
      id: DEMO_PROFILES[0]!.id,
      username: DEMO_PROFILES[0]!.username,
      display_name: DEMO_PROFILES[0]!.display_name,
      avatar_url: null,
      is_campus_verified: true,
      level: 3,
    },
  },
  {
    id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    poster_id: DEMO_PROFILES[1]!.id,
    title: "Team-Up: Help Move 4 Dorm Boxes + Organize Study Desk",
    description:
      "Moving rooms in Bldg B (3rd floor, has elevator). Need 2 friendly campus helpers for ~30 minutes so we finish super fast!",
    category: "fix_it_everyday",
    reward_type: "credits",
    reward_credits: 60,
    reward_details: "60 Treat Jar credits split between 2 helpers (30 each)",
    promised_duration_minutes: 30,
    max_helpers: 2,
    is_campus_only: true,
    status: "open",
    started_at: null,
    due_at: null,
    completed_at: null,
    created_at: "2026-12-15T08:45:00.000Z",
    updated_at: "2026-12-15T08:45:00.000Z",
    poster: {
      id: DEMO_PROFILES[1]!.id,
      username: DEMO_PROFILES[1]!.username,
      display_name: DEMO_PROFILES[1]!.display_name,
      avatar_url: null,
      is_campus_verified: true,
      level: 4,
    },
  },
  {
    id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
    poster_id: DEMO_PROFILES[2]!.id,
    title: "Quick 15-Min Feedback on My Portfolio Hero Layout",
    description:
      "Need fresh eyes on my Next.js portfolio before sending it for internships. Just tell me 3 things that feel confusing or cluttered!",
    category: "tiny_15min_jobs",
    reward_type: "credits",
    reward_credits: 20,
    reward_details: "20 Treat Jar credits",
    promised_duration_minutes: 15,
    max_helpers: 1,
    is_campus_only: false,
    status: "in_progress",
    started_at: "2026-12-15T10:30:00.000Z",
    due_at: "2026-12-15T10:45:00.000Z",
    completed_at: null,
    created_at: "2026-12-15T07:30:00.000Z",
    updated_at: "2026-12-15T10:30:00.000Z",
    poster: {
      id: DEMO_PROFILES[2]!.id,
      username: DEMO_PROFILES[2]!.username,
      display_name: DEMO_PROFILES[2]!.display_name,
      avatar_url: null,
      is_campus_verified: false,
      level: 2,
    },
  },
  {
    id: "dddddddd-dddd-dddd-dddd-dddddddddddd",
    poster_id: DEMO_PROFILES[0]!.id,
    title: "Help-a-Friend: Borrow a USB-C Laptop Charger Near Library?",
    description:
      "Battery at 6% and forgot my brick at home! If anyone at Main Library 2F has a spare 65W USB-C charger for 45 mins, you're a lifesaver.",
    category: "help_a_friend_wall",
    reward_type: "free_favor",
    reward_credits: 0,
    reward_details: "Community kindness favor (+bonus XP!)",
    promised_duration_minutes: 45,
    max_helpers: 1,
    is_campus_only: true,
    status: "open",
    started_at: null,
    due_at: null,
    completed_at: null,
    created_at: "2026-12-15T06:20:00.000Z",
    updated_at: "2026-12-15T06:20:00.000Z",
    poster: {
      id: DEMO_PROFILES[0]!.id,
      username: DEMO_PROFILES[0]!.username,
      display_name: DEMO_PROFILES[0]!.display_name,
      avatar_url: null,
      is_campus_verified: true,
      level: 3,
    },
  },
  {
    id: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
    poster_id: DEMO_PROFILES[1]!.id,
    title: "Hype Me Up Before My Thesis Defense + Pick Victory Snack",
    description:
      "Super nervous for my 2PM defense! Need a cheerleader in Safe Talk Box for 10 mins and help choosing between matcha or iced Spanish latte after.",
    category: "silly_random",
    reward_type: "free_favor",
    reward_credits: 0,
    reward_details: "Wholesome vibes + Happy-Helper Sticker guaranteed!",
    promised_duration_minutes: 15,
    max_helpers: 3,
    is_campus_only: false,
    status: "open",
    started_at: null,
    due_at: null,
    completed_at: null,
    created_at: "2026-12-15T05:10:00.000Z",
    updated_at: "2026-12-15T05:10:00.000Z",
    poster: {
      id: DEMO_PROFILES[1]!.id,
      username: DEMO_PROFILES[1]!.username,
      display_name: DEMO_PROFILES[1]!.display_name,
      avatar_url: null,
      is_campus_verified: true,
      level: 4,
    },
  },
];

export const DEMO_APPLICATIONS: QuestApplication[] = [
  {
    id: "app-1111",
    quest_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    applicant_id: DEMO_PROFILES[1]!.id,
    pitch: "Tigreal / Angela main with 64% WR this season! Down to duo right now.",
    status: "pending",
    created_at: "2026-12-15T09:20:00.000Z",
    applicant: {
      id: DEMO_PROFILES[1]!.id,
      username: DEMO_PROFILES[1]!.username,
      display_name: DEMO_PROFILES[1]!.display_name,
      avatar_url: null,
      is_campus_verified: true,
      level: 4,
      xp: 480,
      quests_completed_count: 16,
    },
  },
];

export const DEMO_MESSAGES: QuestMessage[] = [
  {
    id: "msg-1",
    quest_id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
    sender_id: DEMO_PROFILES[2]!.id,
    content: "Safe Talk Box opened! Remember: never share passwords, OTPs, or private home addresses.",
    message_type: "system",
    created_at: "2026-12-15T10:30:00.000Z",
  },
  {
    id: "msg-2",
    quest_id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
    sender_id: DEMO_PROFILES[2]!.id,
    content: "Hey! Here's the preview link for my portfolio hero section—let me know what stands out.",
    message_type: "text",
    created_at: "2026-12-15T10:31:00.000Z",
    sender: {
      id: DEMO_PROFILES[2]!.id,
      username: DEMO_PROFILES[2]!.username,
      display_name: DEMO_PROFILES[2]!.display_name,
      avatar_url: null,
    },
  },
  {
    id: "msg-3",
    quest_id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
    sender_id: DEMO_PROFILES[0]!.id,
    content: "Checking it now! Love the typography—maybe make the primary CTA button higher contrast.",
    message_type: "text",
    created_at: "2026-12-15T10:33:00.000Z",
    sender: {
      id: DEMO_PROFILES[0]!.id,
      username: DEMO_PROFILES[0]!.username,
      display_name: DEMO_PROFILES[0]!.display_name,
      avatar_url: null,
    },
  },
];

export const DEMO_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: DEMO_PROFILES[1]!.id,
    username: DEMO_PROFILES[1]!.username,
    display_name: DEMO_PROFILES[1]!.display_name,
    avatar_url: null,
    is_campus_verified: true,
    level: 4,
    weekly_xp: 215,
    weekly_quests_completed: 6,
    stickers_count: 5,
  },
  {
    id: DEMO_PROFILES[0]!.id,
    username: DEMO_PROFILES[0]!.username,
    display_name: DEMO_PROFILES[0]!.display_name,
    avatar_url: null,
    is_campus_verified: true,
    level: 3,
    weekly_xp: 165,
    weekly_quests_completed: 4,
    stickers_count: 4,
  },
  {
    id: DEMO_PROFILES[2]!.id,
    username: DEMO_PROFILES[2]!.username,
    display_name: DEMO_PROFILES[2]!.display_name,
    avatar_url: null,
    is_campus_verified: false,
    level: 2,
    weekly_xp: 110,
    weekly_quests_completed: 3,
    stickers_count: 3,
  },
];

export interface HeroReviewItem {
  id: string;
  reviewerName: string;
  questTitle: string;
  rating: number;
  sticker: string;
  comment: string;
  createdAt: string;
}

export interface HeroSpotlight {
  bio: string;
  campusName: string | null;
  avgRating: number;
  specialty: string;
  rankReason: string;
  badges: string[];
  reviews: HeroReviewItem[];
}

export const DEMO_HERO_SPOTLIGHTS: Record<string, HeroSpotlight> = {
  [DEMO_PROFILES[1]!.id]: {
    bio: DEMO_PROFILES[1]!.bio,
    campusName: DEMO_PROFILES[1]!.campus_name,
    avgRating: 4.95,
    specialty: "Art, Design & Math Tutoring",
    rankReason:
      "6 quests completed this week with 5 Happy-Helper Stickers and zero missed Promise Timers.",
    badges: ["Campus Verified", "Neighbor Hero", "Super Kind Friend"],
    reviews: [
      {
        id: "rev-mika-1",
        reviewerName: "Kai Santos",
        questTitle: "Canva Pitch Deck Cleanup (12 Slides)",
        rating: 5,
        sticker: "Wholesome Vibes",
        comment:
          "Turned our messy group slides into a clean, cohesive presentation in under 25 minutes!",
        createdAt: "2 days ago",
      },
      {
        id: "rev-mika-2",
        reviewerName: "Jules Reyes",
        questTitle: "Calculus II Integration Review",
        rating: 5,
        sticker: "Big Brain",
        comment:
          "Explained every step patiently without making me feel dumb. Lifesaver before finals.",
        createdAt: "4 days ago",
      },
      {
        id: "rev-mika-3",
        reviewerName: "Paolo Cruz",
        questTitle: "Org Event Poster & Chibi Sticker",
        rating: 5,
        sticker: "Shiny Star",
        comment: "Super responsive in Safe Talk Box and delivered two extra color variants.",
        createdAt: "6 days ago",
      },
    ],
  },
  [DEMO_PROFILES[0]!.id]: {
    bio: DEMO_PROFILES[0]!.bio,
    campusName: DEMO_PROFILES[0]!.campus_name,
    avgRating: 4.9,
    specialty: "MLBB Duo Carry & Frontend Fixes",
    rankReason:
      "4 quests completed this week including a 2-star ranked duo carry and quick React layout reviews.",
    badges: ["Campus Verified", "Game Wizard", "Fast Helper"],
    reviews: [
      {
        id: "rev-kai-1",
        reviewerName: "Mikaela Tan",
        questTitle: "Quick 15-Min Feedback on Portfolio Hero",
        rating: 5,
        sticker: "Fast Hands",
        comment: "Spotted mobile overflow issues immediately and gave exact Tailwind fixes.",
        createdAt: "1 day ago",
      },
      {
        id: "rev-kai-2",
        reviewerName: "Liam Bautista",
        questTitle: "MLBB Mythic Duo — Tank/Roam Support",
        rating: 5,
        sticker: "MVP Carry",
        comment: "Chill comms, zero toxicity, 3-game winstreak straight to Mythic!",
        createdAt: "3 days ago",
      },
    ],
  },
  [DEMO_PROFILES[2]!.id]: {
    bio: DEMO_PROFILES[2]!.bio,
    campusName: null,
    avgRating: 4.8,
    specialty: "Everyday Errands & Team-Up Quests",
    rankReason:
      "3 quests completed this week with strong Team-Up collaboration and fast check-ins.",
    badges: ["Team Player", "Fast Helper"],
    reviews: [
      {
        id: "rev-jules-1",
        reviewerName: "Mikaela Tan",
        questTitle: "Team-Up: Move 4 Dorm Boxes + Study Desk",
        rating: 5,
        sticker: "MVP Carry",
        comment: "Showed up right on time, brought extra tape, and finished 10 mins early.",
        createdAt: "3 days ago",
      },
      {
        id: "rev-jules-2",
        reviewerName: "Bea Navarro",
        questTitle: "15-Min Laptop Audio Troubleshooting",
        rating: 4,
        sticker: "Fast Hands",
        comment: "Walked me through the driver reset cleanly in Safe Talk Box.",
        createdAt: "5 days ago",
      },
    ],
  },
};

export const DEMO_REPORTS: SafetyReport[] = [
  {
    id: "rep-1",
    reporter_id: DEMO_PROFILES[1]!.id,
    reported_user_id: null,
    quest_id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
    message_id: null,
    reason: "scam_or_off_platform_payment",
    details: "Sample moderation ticket showing how Help-Me-Now freezes escrow for review.",
    evidence_url: null,
    status: "open",
    moderator_notes: null,
    created_at: "2026-12-15T09:00:00.000Z",
    resolved_at: null,
  },
];
