import { useState, useEffect } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  onSnapshot,
  addDoc,
  serverTimestamp,
  Timestamp,
  orderBy,
  getDoc,
  limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Search, UserPlus, UserCheck, UserX, Check, X, Bell, QrCode, Copy, Share2, Users } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { getInitials, cn } from "@/lib/utils";

interface UserResult {
  uid: string;
  username: string;
  email: string;
  friends: string[];
}

interface FriendRequest {
  id: string;
  fromUid: string;
  fromUsername: string;
  toUid: string;
  status: "pending" | "accepted" | "rejected";
  timestamp: Timestamp | null;
}

const AVATAR_COLORS = [
  "from-pink-400 to-rose-500",
  "from-purple-400 to-indigo-500",
  "from-blue-400 to-cyan-500",
  "from-emerald-400 to-teal-500",
  "from-orange-400 to-amber-500",
  "from-fuchsia-400 to-pink-500",
];

function getAvatarColor(uid: string) {
  const idx = uid.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

export default function FriendsPage() {
  const { user, userProfile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserResult[]>([]);
  const [friends, setFriends] = useState<UserResult[]>([]);
  const [pendingRequests, setPendingRequests] = useState<FriendRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<FriendRequest[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [activeTab, setActiveTab] = useState<"friends" | "requests" | "search" | "invite">("friends");
  const [copied, setCopied] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Load friends
  useEffect(() => {
    if (!user || !userProfile?.friends?.length) {
      setFriends([]);
      return;
    }
    const fetchFriends = async () => {
      try {
        const friendProfiles: UserResult[] = [];
        for (const fid of userProfile.friends) {
          const snap = await getDoc(doc(db, "users", fid));
          if (snap.exists()) friendProfiles.push(snap.data() as UserResult);
        }
        setFriends(friendProfiles);
      } catch (err) {
        console.error("Error loading friends:", err);
      }
    };
    fetchFriends();
  }, [user, userProfile?.friends]);

  // Listen to incoming friend requests
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "friendRequests"),
      where("toUid", "==", user.uid),
      where("status", "==", "pending")
    );
    return onSnapshot(q, (snap) => {
      setPendingRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() } as FriendRequest)));
    });
  }, [user]);

  // Listen to sent requests
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "friendRequests"),
      where("fromUid", "==", user.uid),
      where("status", "==", "pending")
    );
    return onSnapshot(q, (snap) => {
      setSentRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() } as FriendRequest)));
    });
  }, [user]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q || !user) return;
    setSearching(true);
    setSearchError("");
    setSearchResults([]);
    setActiveTab("search");

    try {
      // Search by exact username OR username prefix
      const exactQ = query(collection(db, "users"), where("username", "==", q), limit(10));
      const prefixQ = query(
        collection(db, "users"),
        where("username", ">=", q),
        where("username", "<=", q + "\uf8ff"),
        limit(10)
      );

      const [exactSnap, prefixSnap] = await Promise.all([getDocs(exactQ), getDocs(prefixQ)]);
      const seen = new Set<string>();
      const results: UserResult[] = [];

      for (const d of [...exactSnap.docs, ...prefixSnap.docs]) {
        const data = d.data() as UserResult;
        if (!seen.has(data.uid) && data.uid !== user.uid) {
          seen.add(data.uid);
          results.push(data);
        }
      }

      setSearchResults(results);
      if (results.length === 0) setSearchError("No users found with that username.");
    } catch (err: unknown) {
      console.error(err);
      setSearchError("Search failed. Make sure Firestore rules allow reading users.");
    } finally {
      setSearching(false);
    }
  };

  const sendFriendRequest = async (targetUser: UserResult) => {
    if (!user || !userProfile) return;
    setActionLoading(targetUser.uid);
    try {
      // Check if request already exists
      const existing = query(
        collection(db, "friendRequests"),
        where("fromUid", "==", user.uid),
        where("toUid", "==", targetUser.uid)
      );
      const snap = await getDocs(existing);
      if (!snap.empty) return;

      await addDoc(collection(db, "friendRequests"), {
        fromUid: user.uid,
        fromUsername: userProfile.username,
        toUid: targetUser.uid,
        toUsername: targetUser.username,
        status: "pending",
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      console.error("Error sending request:", err);
    } finally {
      setActionLoading(null);
    }
  };

  const acceptRequest = async (req: FriendRequest) => {
    if (!user) return;
    setActionLoading(req.id);
    try {
      await updateDoc(doc(db, "friendRequests", req.id), { status: "accepted" });
      await updateDoc(doc(db, "users", user.uid), { friends: arrayUnion(req.fromUid) });
      await updateDoc(doc(db, "users", req.fromUid), { friends: arrayUnion(user.uid) });
    } finally {
      setActionLoading(null);
    }
  };

  const rejectRequest = async (req: FriendRequest) => {
    setActionLoading(req.id);
    try {
      await updateDoc(doc(db, "friendRequests", req.id), { status: "rejected" });
    } finally {
      setActionLoading(null);
    }
  };

  const removeFriend = async (friendUid: string) => {
    if (!user) return;
    setActionLoading(friendUid);
    try {
      await updateDoc(doc(db, "users", user.uid), { friends: arrayRemove(friendUid) });
      await updateDoc(doc(db, "users", friendUid), { friends: arrayRemove(user.uid) });
      setFriends((prev) => prev.filter((f) => f.uid !== friendUid));
    } finally {
      setActionLoading(null);
    }
  };

  // Invite link based on username
  const inviteLink = `${window.location.origin}?invite=${userProfile?.username}`;

  const copyInvite = async () => {
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareInvite = async () => {
    if (navigator.share) {
      await navigator.share({
        title: "Join me on SoulSync",
        text: `Hey! Join me on SoulSync — my username is @${userProfile?.username}. Let's connect! ❤️`,
        url: inviteLink,
      });
    } else {
      copyInvite();
    }
  };

  const hasSentRequest = (uid: string) => sentRequests.some((r) => r.toUid === uid);
  const isFriend = (uid: string) => userProfile?.friends?.includes(uid) ?? false;

  const tabs = [
    { id: "friends" as const, label: "Friends", count: friends.length },
    { id: "requests" as const, label: "Requests", count: pendingRequests.length },
    { id: "search" as const, label: "Search", count: 0 },
    { id: "invite" as const, label: "Invite", count: 0 },
  ];

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by username..."
            className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/70 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-400/40 shadow-sm transition-all"
          />
        </div>
        <button
          type="submit"
          disabled={searching || !searchQuery.trim()}
          className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
        >
          {searching ? (
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          ) : (
            <Search size={18} />
          )}
        </button>
      </form>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all flex-shrink-0",
              activeTab === tab.id
                ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-sm"
                : "bg-white/60 dark:bg-white/5 border border-white/60 dark:border-white/10 text-gray-500 dark:text-gray-400 hover:bg-white dark:hover:bg-white/10"
            )}
          >
            {tab.id === "invite" && <QrCode size={11} />}
            {tab.id === "requests" && <Bell size={11} />}
            {tab.label}
            {tab.count > 0 && (
              <span className={cn(
                "text-[10px] px-1.5 py-0.5 rounded-full font-bold",
                activeTab === tab.id ? "bg-white/30 text-white" : "bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-300"
              )}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── FRIENDS TAB ── */}
      {activeTab === "friends" && (
        <div className="space-y-2">
          {friends.length === 0 ? (
            <EmptyState
              emoji="👥"
              title="No friends yet"
              subtitle="Search for someone or invite them with your QR code"
              action={<button onClick={() => setActiveTab("invite")} className="mt-3 px-4 py-2 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 text-white text-xs font-semibold shadow-sm">Invite Friends</button>}
            />
          ) : friends.map((friend) => (
            <FriendCard
              key={friend.uid}
              user={friend}
              color={getAvatarColor(friend.uid)}
              action={
                <button
                  onClick={() => removeFriend(friend.uid)}
                  disabled={actionLoading === friend.uid}
                  className="p-2 rounded-xl text-gray-400 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
                >
                  <UserX size={16} />
                </button>
              }
            />
          ))}
        </div>
      )}

      {/* ── REQUESTS TAB ── */}
      {activeTab === "requests" && (
        <div className="space-y-2">
          {pendingRequests.length === 0 ? (
            <EmptyState emoji="🔔" title="No pending requests" subtitle="When someone sends you a friend request, it'll appear here" />
          ) : pendingRequests.map((req) => (
            <div
              key={req.id}
              className="flex items-center gap-3 p-4 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 shadow-sm"
            >
              <div className={cn("w-11 h-11 rounded-2xl bg-gradient-to-br flex items-center justify-center text-white text-sm font-bold shadow-sm flex-shrink-0", getAvatarColor(req.fromUid))}>
                {getInitials(req.fromUsername)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 truncate">{req.fromUsername}</p>
                <p className="text-[10px] text-gray-400 dark:text-gray-500">Wants to connect ❤️</p>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => acceptRequest(req)}
                  disabled={actionLoading === req.id}
                  className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white shadow-sm hover:opacity-90 hover:scale-105 transition-all disabled:opacity-50"
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={() => rejectRequest(req)}
                  disabled={actionLoading === req.id}
                  className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-white/10 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-400 transition-all"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── SEARCH RESULTS TAB ── */}
      {activeTab === "search" && (
        <div className="space-y-2">
          {searchError && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 rounded-2xl p-4 text-sm text-amber-700 dark:text-amber-300 space-y-2">
              <p className="font-medium">⚠️ {searchError}</p>
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Tip: Go to Firebase Console → Firestore → Rules and set:{" "}
                <code className="bg-amber-100 dark:bg-amber-900/40 px-1 rounded">allow read: if request.auth != null;</code>
              </p>
            </div>
          )}
          {!searchError && searchResults.length === 0 && !searching && (
            <EmptyState emoji="🔍" title="Search for friends" subtitle='Type a username above and press search — try partial names too!' />
          )}
          {searchResults.map((result) => {
            const alreadyFriend = isFriend(result.uid);
            const requestSent = hasSentRequest(result.uid);
            return (
              <FriendCard
                key={result.uid}
                user={result}
                color={getAvatarColor(result.uid)}
                action={
                  alreadyFriend ? (
                    <span className="flex items-center gap-1 text-[11px] text-purple-500 dark:text-purple-300 font-medium px-2">
                      <UserCheck size={14} /> Friends
                    </span>
                  ) : requestSent ? (
                    <span className="text-[11px] text-gray-400 dark:text-gray-500 font-medium px-2">Sent ✓</span>
                  ) : (
                    <button
                      onClick={() => sendFriendRequest(result)}
                      disabled={actionLoading === result.uid}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 text-white text-xs font-semibold shadow-sm hover:opacity-90 hover:scale-105 transition-all disabled:opacity-50"
                    >
                      <UserPlus size={12} /> Add
                    </button>
                  )
                }
              />
            );
          })}
        </div>
      )}

      {/* ── INVITE TAB ── */}
      {activeTab === "invite" && (
        <div className="space-y-4">
          {/* QR Card */}
          <div className="bg-white/70 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-6 shadow-sm text-center space-y-4">
            <div>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Your Invite QR Code</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                Friends can scan this to find you on SoulSync
              </p>
            </div>

            <div className="flex justify-center">
              <div className="p-4 bg-white rounded-2xl shadow-sm border border-purple-100 dark:border-purple-800/30">
                <QRCodeSVG
                  value={inviteLink}
                  size={180}
                  bgColor="#ffffff"
                  fgColor="#7c3aed"
                  level="M"
                  includeMargin={false}
                />
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-gray-400 dark:text-gray-500">Your username</p>
              <div className="inline-flex items-center gap-2 bg-purple-50 dark:bg-purple-900/20 px-4 py-2 rounded-xl">
                <span className="text-lg">@</span>
                <span className="text-base font-bold text-purple-700 dark:text-purple-300">
                  {userProfile?.username}
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2">
              <button
                onClick={copyInvite}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-semibold border transition-all",
                  copied
                    ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700/50 text-green-600 dark:text-green-400"
                    : "bg-white/80 dark:bg-white/5 border-white/60 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10"
                )}
              >
                <Copy size={15} />
                {copied ? "Copied!" : "Copy Link"}
              </button>
              <button
                onClick={shareInvite}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-semibold bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-sm hover:opacity-90 transition-all"
              >
                <Share2 size={15} />
                Share
              </button>
            </div>
          </div>

          {/* Instructions */}
          <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-4 shadow-sm space-y-3">
            <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wide">How to add friends</p>
            {[
              { icon: "📱", text: "Share your QR code — they scan it to get your username" },
              { icon: "🔗", text: "Send your invite link via WhatsApp, iMessage, etc." },
              { icon: "🔍", text: "They search your username in the Search tab" },
              { icon: "✅", text: "Accept their request and start connecting!" },
            ].map((step, i) => (
              <div key={i} className="flex items-start gap-3">
                <span className="text-lg flex-shrink-0">{step.icon}</span>
                <p className="text-xs text-gray-500 dark:text-gray-400 pt-0.5">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function FriendCard({ user: u, color, action }: { user: UserResult; color: string; action: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 shadow-sm">
      <div className={cn("w-11 h-11 rounded-2xl bg-gradient-to-br flex items-center justify-center text-white text-sm font-bold shadow-sm flex-shrink-0", color)}>
        {getInitials(u.username)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 truncate">{u.username}</p>
        <p className="text-[11px] text-gray-400 dark:text-gray-500 truncate">{u.email}</p>
      </div>
      {action}
    </div>
  );
}

function EmptyState({ emoji, title, subtitle, action }: { emoji: string; title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="text-center py-12">
      <div className="text-5xl mb-3">{emoji}</div>
      <p className="text-sm font-semibold text-gray-600 dark:text-gray-400">{title}</p>
      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 max-w-[220px] mx-auto">{subtitle}</p>
      {action}
    </div>
  );
}
