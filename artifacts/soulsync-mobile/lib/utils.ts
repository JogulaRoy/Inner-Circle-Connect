import { Timestamp } from "firebase/firestore";

export function makeConversationId(uid1: string, uid2: string): string {
  return [uid1, uid2].sort().join("_");
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatDate(date: Date): string {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function formatRelative(ts: Timestamp | null): string {
  if (!ts) return "";
  const date = ts.toDate();
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return formatTime(date);
  return formatDate(date);
}

export function avatarColor(uid: string, isDark: boolean): string[] {
  const palettes = [
    ["#C2185B", "#7B52AB"],
    ["#7B52AB", "#C2185B"],
    ["#D946AA", "#7B52AB"],
    ["#9B4DCA", "#C2185B"],
    ["#C2185B", "#D946AA"],
  ];
  const p = palettes[uid.charCodeAt(0) % palettes.length];
  if (isDark) return [p[0] + "CC", p[1] + "CC"];
  return p;
}
