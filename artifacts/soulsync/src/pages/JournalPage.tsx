import { useState, useEffect } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  onSnapshot,
  orderBy,
  serverTimestamp,
  Timestamp,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Trash2, Globe, Lock, Heart, ThumbsUp, X } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";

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

export default function JournalPage() {
  const { user, userProfile } = useAuth();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [sharedEntries, setSharedEntries] = useState<JournalEntry[]>([]);
  const [content, setContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [adding, setAdding] = useState(false);
  const [activeTab, setActiveTab] = useState<"my" | "feed">("my");

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "journal"),
      where("userId", "==", user.uid),
      orderBy("timestamp", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() } as JournalEntry)));
    });
    return unsub;
  }, [user]);

  useEffect(() => {
    if (!user || !userProfile) return;
    const friendIds = userProfile.friends || [];
    if (friendIds.length === 0) return;
    const q = query(
      collection(db, "journal"),
      where("isPrivate", "==", false),
      orderBy("timestamp", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      const all = snap.docs.map((d) => ({ id: d.id, ...d.data() } as JournalEntry));
      setSharedEntries(all.filter((e) => friendIds.includes(e.userId)));
    });
    return unsub;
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
      [`reactions.${type}`]: hasReacted
        ? arrayRemove(user.uid)
        : arrayUnion(user.uid),
    });
  };

  const displayEntries = activeTab === "my" ? entries : sharedEntries;

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-2 items-center">
        <div className="flex bg-white/60 dark:bg-white/5 rounded-2xl p-1 border border-white/60 dark:border-white/10 backdrop-blur-xl">
          <button
            onClick={() => setActiveTab("my")}
            className={cn(
              "px-4 py-2 text-xs font-medium rounded-xl transition-all",
              activeTab === "my"
                ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-sm"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-700"
            )}
          >
            My Diary
          </button>
          <button
            onClick={() => setActiveTab("feed")}
            className={cn(
              "px-4 py-2 text-xs font-medium rounded-xl transition-all",
              activeTab === "feed"
                ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-sm"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-700"
            )}
          >
            Friends' Feed
          </button>
        </div>
        <button
          onClick={() => setShowCompose(!showCompose)}
          className="ml-auto w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all"
        >
          {showCompose ? <X size={18} /> : <Plus size={18} />}
        </button>
      </div>

      {/* Compose */}
      {showCompose && (
        <form
          onSubmit={addEntry}
          className="bg-white/70 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-4 shadow-sm space-y-3"
        >
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
            How was your day today? ✨
          </p>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your thoughts, feelings, memories..."
            rows={4}
            className="w-full px-4 py-3 rounded-2xl bg-gray-50/80 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400/40 resize-none transition-all"
          />
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setIsPrivate(!isPrivate)}
              className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-all",
                isPrivate
                  ? "bg-gray-100 dark:bg-white/10 border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-400"
                  : "bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-700/50 text-purple-600 dark:text-purple-300"
              )}
            >
              {isPrivate ? <Lock size={12} /> : <Globe size={12} />}
              {isPrivate ? "Private" : "Share with friends"}
            </button>
            <button
              type="submit"
              disabled={!content.trim() || adding}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-400 to-purple-500 text-white text-xs font-semibold shadow-sm hover:opacity-90 transition-all disabled:opacity-50"
            >
              {adding ? "Saving..." : "Save Entry"}
            </button>
          </div>
        </form>
      )}

      {/* Entries */}
      <div className="space-y-3">
        {displayEntries.length === 0 && (
          <div className="text-center py-10">
            <div className="text-4xl mb-3">📔</div>
            <p className="text-sm text-gray-400 dark:text-gray-500">
              {activeTab === "my" ? "No diary entries yet" : "No shared entries from friends"}
            </p>
            {activeTab === "my" && (
              <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">
                Write your first entry today 💫
              </p>
            )}
          </div>
        )}

        {displayEntries.map((entry) => {
          const isOwn = entry.userId === user?.uid;
          return (
            <div
              key={entry.id}
              className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                    {entry.username?.[0]?.toUpperCase() ?? "?"}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                      {isOwn ? "You" : entry.username}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <p className="text-[10px] text-gray-400 dark:text-gray-500">
                        {entry.timestamp ? formatDate(entry.timestamp.toDate()) : "Just now"}
                      </p>
                      {isOwn && (
                        <span className={cn(
                          "text-[9px] px-1.5 py-0.5 rounded-full font-medium",
                          entry.isPrivate
                            ? "bg-gray-100 dark:bg-white/10 text-gray-400"
                            : "bg-purple-50 dark:bg-purple-900/30 text-purple-400 dark:text-purple-300"
                        )}>
                          {entry.isPrivate ? "🔒 Private" : "🌐 Shared"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {isOwn && (
                  <button
                    onClick={() => deleteEntry(entry.id)}
                    className="text-gray-300 dark:text-gray-600 hover:text-red-400 transition-colors p-1"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                {entry.content}
              </p>

              <div className="flex items-center gap-2 pt-1 border-t border-gray-100/60 dark:border-white/5">
                <button
                  onClick={() => react(entry, "heart")}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all",
                    entry.reactions.heart.includes(user?.uid ?? "")
                      ? "bg-pink-100 dark:bg-pink-900/30 text-pink-500"
                      : "bg-gray-50 dark:bg-white/5 text-gray-400 hover:bg-pink-50 dark:hover:bg-pink-900/20 hover:text-pink-400"
                  )}
                >
                  <Heart size={12} fill={entry.reactions.heart.includes(user?.uid ?? "") ? "currentColor" : "none"} />
                  {entry.reactions.heart.length > 0 && entry.reactions.heart.length}
                </button>
                <button
                  onClick={() => react(entry, "thumbs")}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all",
                    entry.reactions.thumbs.includes(user?.uid ?? "")
                      ? "bg-purple-100 dark:bg-purple-900/30 text-purple-500"
                      : "bg-gray-50 dark:bg-white/5 text-gray-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:text-purple-400"
                  )}
                >
                  <ThumbsUp size={12} fill={entry.reactions.thumbs.includes(user?.uid ?? "") ? "currentColor" : "none"} />
                  {entry.reactions.thumbs.length > 0 && entry.reactions.thumbs.length}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
