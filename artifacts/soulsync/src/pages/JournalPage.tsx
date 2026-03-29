import { useState, useEffect } from "react";
import {
  collection, addDoc, updateDoc, deleteDoc, doc,
  query, where, onSnapshot, orderBy, serverTimestamp, Timestamp,
  arrayUnion, arrayRemove,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Trash2, Globe, Lock, Heart, ThumbsUp, X, BookOpen, Pencil } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { getInitials } from "@/lib/utils";

interface JournalEntry {
  id: string;
  userId: string;
  username: string;
  content: string;
  isPrivate: boolean;
  sharedWith: string[];
  reactions: { heart: string[]; thumbs: string[] };
  timestamp: Timestamp | null;
}

const MOOD_PROMPTS = [
  "What made you smile today? 😊",
  "What are you grateful for? 🙏",
  "How are you feeling right now? 💭",
  "What's on your mind? ✨",
  "What did you learn today? 🌱",
  "What was the highlight of your day? 🌟",
];

const AVATAR_COLORS = [
  "from-pink-400 to-rose-500",
  "from-purple-400 to-indigo-500",
  "from-blue-400 to-cyan-500",
  "from-emerald-400 to-teal-500",
  "from-orange-400 to-amber-500",
];
function avatarColor(uid: string) {
  return AVATAR_COLORS[uid.charCodeAt(0) % AVATAR_COLORS.length];
}

export default function JournalPage() {
  const { user, userProfile } = useAuth();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [sharedEntries, setSharedEntries] = useState<JournalEntry[]>([]);
  const [content, setContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [adding, setAdding] = useState(false);
  const [activeTab, setActiveTab] = useState<"my" | "feed">("my");
  const [randomPrompt] = useState(() => MOOD_PROMPTS[Math.floor(Math.random() * MOOD_PROMPTS.length)]);

  // My entries
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "journal"),
      where("userId", "==", user.uid),
      orderBy("timestamp", "desc")
    );
    return onSnapshot(q, (snap) => {
      setEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() } as JournalEntry)));
    });
  }, [user]);

  // Friends' shared entries
  useEffect(() => {
    if (!user || !userProfile?.friends?.length) return;
    const friendIds = userProfile.friends;
    const q = query(
      collection(db, "journal"),
      where("isPrivate", "==", false),
      orderBy("timestamp", "desc")
    );
    return onSnapshot(q, (snap) => {
      const all = snap.docs.map((d) => ({ id: d.id, ...d.data() } as JournalEntry));
      setSharedEntries(all.filter((e) => friendIds.includes(e.userId)));
    });
  }, [user, userProfile]);

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !user || !userProfile || adding) return;
    setAdding(true);
    try {
      await addDoc(collection(db, "journal"), {
        userId: user.uid,
        username: userProfile.username,
        content: content.trim(),
        isPrivate,
        sharedWith: isPrivate ? [] : userProfile.friends || [],
        reactions: { heart: [], thumbs: [] },
        timestamp: serverTimestamp(),
      });
      setContent("");
      setShowCompose(false);
    } finally {
      setAdding(false);
    }
  };

  const deleteEntry = async (id: string) => {
    await deleteDoc(doc(db, "journal", id));
  };

  const react = async (entry: JournalEntry, type: "heart" | "thumbs") => {
    if (!user) return;
    const arr = entry.reactions[type];
    const hasReacted = arr.includes(user.uid);
    await updateDoc(doc(db, "journal", entry.id), {
      [`reactions.${type}`]: hasReacted ? arrayRemove(user.uid) : arrayUnion(user.uid),
    });
  };

  const displayEntries = activeTab === "my" ? entries : sharedEntries;

  return (
    <div className="space-y-4">
      {/* Tabs + New Entry Button */}
      <div className="flex gap-2 items-center">
        <div className="flex bg-white/60 dark:bg-white/5 rounded-2xl p-1 border border-white/60 dark:border-white/10 backdrop-blur-xl flex-1">
          <button
            onClick={() => setActiveTab("my")}
            className={cn(
              "flex-1 px-3 py-2 text-xs font-semibold rounded-xl transition-all",
              activeTab === "my"
                ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-sm"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            )}
          >
            📔 My Diary
          </button>
          <button
            onClick={() => setActiveTab("feed")}
            className={cn(
              "flex-1 px-3 py-2 text-xs font-semibold rounded-xl transition-all",
              activeTab === "feed"
                ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-sm"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            )}
          >
            🌸 Friends
          </button>
        </div>
        <button
          onClick={() => setShowCompose(!showCompose)}
          className="w-11 h-11 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all flex-shrink-0"
        >
          {showCompose ? <X size={18} /> : <Pencil size={16} />}
        </button>
      </div>

      {/* Compose Form */}
      {showCompose && (
        <form
          onSubmit={addEntry}
          className="bg-white/75 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-5 shadow-sm space-y-4"
        >
          {/* Mood prompt */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white flex-shrink-0">
              <Pencil size={14} />
            </div>
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">{randomPrompt}</p>
          </div>

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write freely... this is your safe space 🌸"
            rows={5}
            className="w-full px-4 py-3 rounded-2xl bg-gray-50/80 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400/40 resize-none transition-all leading-relaxed"
          />

          {/* Character count + controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPrivate(!isPrivate)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all",
                  isPrivate
                    ? "bg-gray-100 dark:bg-white/10 border-gray-200 dark:border-white/10 text-gray-500 dark:text-gray-400"
                    : "bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-700/50 text-purple-600 dark:text-purple-300"
                )}
              >
                {isPrivate ? <Lock size={11} /> : <Globe size={11} />}
                {isPrivate ? "Private" : "Share with friends"}
              </button>
              <span className="text-[10px] text-gray-400 dark:text-gray-500">
                {content.length} chars
              </span>
            </div>
            <button
              type="submit"
              disabled={!content.trim() || adding}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-400 to-purple-500 text-white text-xs font-bold shadow-sm hover:opacity-90 transition-all disabled:opacity-50"
            >
              {adding ? "Saving..." : "Save Entry ✨"}
            </button>
          </div>
        </form>
      )}

      {/* Entries */}
      <div className="space-y-3">
        {displayEntries.length === 0 ? (
          <div className="text-center py-12 bg-white/40 dark:bg-white/3 rounded-3xl border border-white/60 dark:border-white/10">
            <BookOpen size={36} className="text-purple-200 dark:text-purple-800 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400 dark:text-gray-500">
              {activeTab === "my" ? "No entries yet" : "No shared entries from friends"}
            </p>
            {activeTab === "my" && (
              <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">
                Write your first diary entry today 💫
              </p>
            )}
            {activeTab === "my" && (
              <button
                onClick={() => setShowCompose(true)}
                className="mt-4 px-5 py-2.5 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-white text-xs font-bold shadow-sm hover:opacity-90 transition-all"
              >
                Write my first entry ✍️
              </button>
            )}
          </div>
        ) : displayEntries.map((entry) => {
          const isOwn = entry.userId === user?.uid;
          return (
            <div
              key={entry.id}
              className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-5 shadow-sm space-y-3"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className={cn("w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center text-white text-xs font-bold flex-shrink-0", avatarColor(entry.userId))}>
                    {getInitials(entry.username ?? "?")}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-700 dark:text-gray-300">
                      {isOwn ? "You" : entry.username}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="text-[10px] text-gray-400 dark:text-gray-500">
                        {entry.timestamp ? formatDate(entry.timestamp.toDate()) : "Just now"}
                      </p>
                      {isOwn && (
                        <span className={cn(
                          "text-[9px] px-1.5 py-0.5 rounded-full font-semibold",
                          entry.isPrivate
                            ? "bg-gray-100 dark:bg-white/10 text-gray-400"
                            : "bg-purple-50 dark:bg-purple-900/30 text-purple-400 dark:text-purple-300"
                        )}>
                          {entry.isPrivate ? "🔒" : "🌐"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {isOwn && (
                  <button
                    onClick={() => deleteEntry(entry.id)}
                    className="text-gray-300 dark:text-gray-600 hover:text-red-400 transition-colors p-1 flex-shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              {/* Content */}
              <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap pl-0.5">
                {entry.content}
              </p>

              {/* Reactions */}
              <div className="flex items-center gap-2 pt-1 border-t border-gray-100/60 dark:border-white/5">
                <button
                  onClick={() => react(entry, "heart")}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all",
                    entry.reactions.heart.includes(user?.uid ?? "")
                      ? "bg-pink-100 dark:bg-pink-900/30 text-pink-500 scale-105"
                      : "bg-gray-50 dark:bg-white/5 text-gray-400 hover:bg-pink-50 dark:hover:bg-pink-900/20 hover:text-pink-400"
                  )}
                >
                  <Heart size={12} fill={entry.reactions.heart.includes(user?.uid ?? "") ? "currentColor" : "none"} />
                  <span>{entry.reactions.heart.length || ""}</span>
                </button>
                <button
                  onClick={() => react(entry, "thumbs")}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all",
                    entry.reactions.thumbs.includes(user?.uid ?? "")
                      ? "bg-purple-100 dark:bg-purple-900/30 text-purple-500 scale-105"
                      : "bg-gray-50 dark:bg-white/5 text-gray-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:text-purple-400"
                  )}
                >
                  <ThumbsUp size={12} fill={entry.reactions.thumbs.includes(user?.uid ?? "") ? "currentColor" : "none"} />
                  <span>{entry.reactions.thumbs.length || ""}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
