import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { DemoUser } from "@/lib/demo-auth";

interface StoredDemoAccount extends DemoUser {
  passwordHash: string;
  createdAt: string;
}

const DB_PATH = path.join(process.cwd(), ".demo-users.json");

function hashPassword(password: string, salt = crypto.randomBytes(16).toString("hex")): string {
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(key, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function toPublicUser(acc: StoredDemoAccount): DemoUser {
  return {
    id: acc.id,
    email: acc.email,
    username: acc.username,
    displayName: acc.displayName,
    campusName: acc.campusName,
    address: acc.address ?? null,
    phone: acc.phone ?? null,
    bio: acc.bio,
    creditsBalance: acc.creditsBalance,
    xp: acc.xp,
    level: acc.level,
    questsCompletedCount: acc.questsCompletedCount,
    role: acc.role ?? "user",
    provider: acc.provider,
  };
}

const SEEDED_ACCOUNTS: Array<{
  id: string;
  email: string;
  username: string;
  displayName: string;
  campusName: string | null;
  address: string | null;
  phone: string | null;
  bio: string;
  creditsBalance: number;
  xp: number;
  level: number;
  questsCompletedCount: number;
  role: "user" | "moderator" | "admin";
  password: string;
}> = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    email: "admin@sidequest.local",
    username: "super_admin",
    displayName: "Super Admin",
    campusName: "SideQuest HQ",
    address: "Admin Console",
    phone: "09170000001",
    bio: "Platform Super Admin & Trust/Safety Lead.",
    creditsBalance: 999,
    xp: 2500,
    level: 10,
    questsCompletedCount: 42,
    role: "admin",
    password: "SideQuestAdmin123!",
  },
  {
    id: "11111111-1111-1111-1111-111111111111",
    email: "kai@campus.edu",
    username: "kai_roamer",
    displayName: "Kai Santos",
    campusName: "UP Diliman",
    address: "Bldg B / Main Library",
    phone: "09171111111",
    bio: "Mythic roam main & React/Tailwind bug fixer.",
    creditsBalance: 145,
    xp: 340,
    level: 3,
    questsCompletedCount: 11,
    role: "user",
    password: "SideQuest123!",
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    email: "mikaela@campus.edu",
    username: "mika_draws",
    displayName: "Mikaela Tan",
    campusName: "Ateneo de Manila",
    address: "Gonzaga Hall",
    phone: "09172222222",
    bio: "Chibi artist, Canva deck wizard, and friendly math tutor.",
    creditsBalance: 210,
    xp: 480,
    level: 4,
    questsCompletedCount: 16,
    role: "user",
    password: "SideQuest123!",
  },
  {
    id: "33333333-3333-3333-3333-333333333333",
    email: "jules@campus.edu",
    username: "jules_fixit",
    displayName: "Jules Reyes",
    campusName: "Open Community",
    address: "Dasma / Dorm Zone",
    phone: "09173333333",
    bio: "Always down for 15-min favors & carrying heavy dorm boxes.",
    creditsBalance: 120,
    xp: 220,
    level: 2,
    questsCompletedCount: 7,
    role: "moderator",
    password: "SideQuest123!",
  },
];

function ensureSeeded(accounts: StoredDemoAccount[]): StoredDemoAccount[] {
  let changed = false;
  for (const seed of SEEDED_ACCOUNTS) {
    if (!accounts.some((a) => a.email.toLowerCase() === seed.email)) {
      accounts.push({
        id: seed.id,
        email: seed.email,
        username: seed.username,
        displayName: seed.displayName,
        campusName: seed.campusName,
        address: seed.address,
        phone: seed.phone,
        bio: seed.bio,
        creditsBalance: seed.creditsBalance,
        xp: seed.xp,
        level: seed.level,
        questsCompletedCount: seed.questsCompletedCount,
        role: seed.role,
        provider: "email",
        passwordHash: hashPassword(seed.password),
        createdAt: "2026-12-01T08:00:00.000Z",
      });
      changed = true;
    }
  }
  if (changed) writeAccounts(accounts);
  return accounts;
}

function readAccounts(): StoredDemoAccount[] {
  if (!fs.existsSync(DB_PATH)) {
    return ensureSeeded([]);
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return ensureSeeded(Array.isArray(parsed) ? (parsed as StoredDemoAccount[]) : []);
  } catch {
    return ensureSeeded([]);
  }
}

function writeAccounts(accounts: StoredDemoAccount[]): void {
  fs.writeFileSync(DB_PATH, JSON.stringify(accounts, null, 2), "utf8");
}

export function registerDemoAccount(input: {
  email: string;
  password: string;
  displayName: string;
  username: string;
  campusName?: string;
  bio?: string;
}): { user?: DemoUser; error?: string } {
  const email = input.email.trim().toLowerCase();
  const username = input.username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");

  if (username.length < 3) {
    return { error: "Username must be at least 3 characters (letters, numbers, underscores)." };
  }

  const accounts = readAccounts();
  if (accounts.some((a) => a.email.toLowerCase() === email)) {
    return { error: "An account with this email already exists. Please sign in instead." };
  }
  if (accounts.some((a) => a.username.toLowerCase() === username)) {
    return { error: "That username is already taken. Please choose another one." };
  }

  const newAccount: StoredDemoAccount = {
    id: `demo-${crypto.randomUUID()}`,
    email,
    username,
    displayName: input.displayName.trim(),
    campusName: input.campusName?.trim() || null,
    address: null,
    phone: null,
    bio: input.bio?.trim() || null,
    creditsBalance: 100,
    xp: 0,
    level: 1,
    questsCompletedCount: 0,
    role: "user",
    provider: "email",
    passwordHash: hashPassword(input.password),
    createdAt: new Date().toISOString(),
  };

  accounts.push(newAccount);
  writeAccounts(accounts);
  return { user: toPublicUser(newAccount) };
}

export function authenticateDemoAccount(input: {
  email: string;
  password: string;
}): { user?: DemoUser; error?: string } {
  const email = input.email.trim().toLowerCase();
  const accounts = readAccounts();
  const found = accounts.find((a) => a.email.toLowerCase() === email);

  if (!found) {
    return {
      error: "No account found with this email. Please create an account first.",
    };
  }

  if (!verifyPassword(input.password, found.passwordHash)) {
    return { error: "Incorrect password. Please check your password and try again." };
  }

  return { user: toPublicUser(found) };
}

export function authenticateDemoOAuth(provider: string): DemoUser {
  const cleanProvider = provider.toLowerCase();
  const email = `demo.${cleanProvider}@sidequest.local`;
  const accounts = readAccounts();
  const existing = accounts.find((a) => a.email === email);
  if (existing) {
    return toPublicUser(existing);
  }

  const label = cleanProvider.charAt(0).toUpperCase() + cleanProvider.slice(1);
  const created: StoredDemoAccount = {
    id: `demo-${cleanProvider}`,
    email,
    username: `${cleanProvider}_hero`,
    displayName: `${label} Hero`,
    campusName: "Campus Community",
    address: null,
    phone: null,
    bio: `Signed in with ${label}. Ready for SideQuests!`,
    creditsBalance: 100,
    xp: 0,
    level: 1,
    questsCompletedCount: 0,
    role: "user",
    provider: cleanProvider,
    passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
    createdAt: new Date().toISOString(),
  };
  accounts.push(created);
  writeAccounts(accounts);
  return toPublicUser(created);
}

export function updateDemoAccount(input: {
  id: string;
  email: string;
  displayName: string;
  campusName?: string | null;
  address?: string | null;
  phone?: string | null;
  bio?: string | null;
}): { user?: DemoUser; error?: string } {
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === input.id || a.email === input.email);
  const cleanName = input.displayName.trim();
  if (cleanName.length < 2) {
    return { error: "Full name must be at least 2 characters." };
  }

  if (idx === -1) {
    return { error: "Account not found. Please sign in again." };
  }

  const existing = accounts[idx]!;
  const updated: StoredDemoAccount = {
    ...existing,
    displayName: cleanName,
    campusName: input.campusName?.trim() || null,
    address: input.address?.trim() || null,
    phone: input.phone?.trim() || null,
    bio: input.bio?.trim() || null,
  };
  accounts[idx] = updated;
  writeAccounts(accounts);
  return { user: toPublicUser(updated) };
}

export function setDemoAccountCredits(userId: string, creditsBalance: number): DemoUser | null {
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) return null;
  const updated: StoredDemoAccount = {
    ...accounts[idx]!,
    creditsBalance: Math.max(0, creditsBalance),
  };
  accounts[idx] = updated;
  writeAccounts(accounts);
  return toPublicUser(updated);
}

export function findDemoAccountByUsername(username: string): DemoUser | null {
  const clean = username.trim().toLowerCase().replace(/^@/, "");
  const accounts = readAccounts();
  const found = accounts.find((a) => a.username.toLowerCase() === clean);
  return found ? toPublicUser(found) : null;
}

export function getDemoAccountById(id: string): DemoUser | null {
  const accounts = readAccounts();
  const found = accounts.find((a) => a.id === id);
  return found ? toPublicUser(found) : null;
}
