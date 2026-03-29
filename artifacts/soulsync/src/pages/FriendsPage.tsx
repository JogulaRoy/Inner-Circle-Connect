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
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Search, UserPlus, UserCheck, UserX, Check, X, Bell } from "lucide-react";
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

export default function FriendsPage() {
  const { user, userProfile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserResult[]>([]);
  const [friends, setFriends] = useState<UserResult[]>([]);
  const [pendingRequests, setPendingRequests] = useState<FriendRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<FriendRequest[]>([]);
  const [searching, setSearching] = useState(false);
  const [activeTab, setActiveTab] = useState<"friends" | "requests" | "search">("friends");

  useEffect(() => {
    if (!user || !userProfile?.friends?.length) return;
    const fetchFriends = async () => {
      const q = query(collection(db, "users"), where("uid", "in", userProfile.friends));
      const snap = await getDocs(q);
      setFriends(snap.docs.map((d) => d.data() as UserResult));
    };
    fetchFriends();
  }, [user, userProfile]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "friendRequests"),
      where("toUid", "==", user.uid),
      where("status", "==", "pending"),
      orderBy("timestamp", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setPendingRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() } as FriendRequest)));
    });
    return unsub;
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "friendRequests"),
      where("fromUid", "==", user.uid),
      where("status", "==", "pending")
    );
    const unsub = onSnapshot(q, (snap) => {
      setSentRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() } as FriendRequest)));
    });
    return unsub;
  }, [user]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || !user) return;
    setSearching(true);
    setActiveTab("search");
    try {
      const q = query(
        collection(db, "users"),
        where("username", "==", searchQuery.trim())
      );
      const snap = await getDocs(q);
      const results = snap.docs
        .map((d) => d.data() as UserResult)
        .filter((u) => u.uid !== user.uid);
      setSearchResults(results);
    } finally {
      setSearching(false);
    }
  };

  const sendFriendRequest = async (targetUser: UserResult) => {
    if (!user || !userProfile) return;
    await addDoc(collection(db, "friendRequests"), {
      fromUid: user.uid,
      fromUsername: userProfile.username,
      toUid: targetUser.uid,
      toUsername: targetUser.username,
      status: "pending",
      timestamp: serverTimestamp(),
    });
  };

  const acceptRequest = async (req: FriendRequest) => {
    if (!user) return;
    await updateDoc(doc(db, "friendRequests", req.id), { status: "accepted" });
    await updateDoc(doc(db, "users", user.uid), { friends: arrayUnion(req.fromUid) });
    await updateDoc(doc(db, "users", req.fromUid), { friends: arrayUnion(user.uid) });
  };

  const rejectRequest = async (req: FriendRequest) => {
    await updateDoc(doc(db, "friendRequests", req.id), { status: "rejected" });
  };

  const removeFriend = async (friendUid: string) => {
    if (!user) return;
    await updateDoc(doc(db, "users", user.uid), { friends: arrayRemove(friendUid) });
    await updateDoc(doc(db, "users", friendUid), { friends: arrayRemove(user.uid) });
    setFriends((prev) => prev.filter((f) => f.uid !== friendUid));
  };

  const hasSentRequest = (uid: string) => sentRequests.some((r) => r.toUid === uid);
  const isFriend = (uid: string) => userProfile?.friends?.includes(uid) ?? false;

  return (
    <div className="space-y-4">
      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by username..."
          className="flex-1 px-4 py-3 rounded-2xl bg-white/70 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400/40 shadow-sm transition-all"
        />
        <button
          type="submit"
          disabled={searching}
          className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
        >
          <Search size={18} />
        </button>
      </form>

      {/* Tabs */}
      <div className="flex gap-1.5">
        {[
          { id: "friends", label: "Friends", count: friends.length },
          { id: "requests", label: "Requests", count: pendingRequests.length },
          { id: "search", label: "Results", count: searchResults.length },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as "friends" | "requests" | "search")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all",
              activeTab === tab.id
                ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-sm"
                : "bg-white/60 dark:bg-white/5 border border-white/60 dark:border-white/10 text-gray-500 dark:text-gray-400"
            )}
          >
            {tab.id === "requests" && <Bell size={11} />}
            {tab.label}
            {tab.count > 0 && (
              <span className={cn(
                "text-[10px] px-1.5 py-0.5 rounded-full font-bold",
                activeTab === tab.id
                  ? "bg-white/30 text-white"
                  : "bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-300"
              )}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Friends Tab */}
      {activeTab === "friends" && (
        <div className="space-y-2">
          {friends.length === 0 ? (
            <div className="text-center py-10">
              <div className="text-4xl mb-3">👥</div>
              <p className="text-sm text-gray-400 dark:text-gray-500">No friends yet</p>
              <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">Search for people by username to connect</p>
            </div>
          ) : friends.map((friend) => (
            <div
              key={friend.uid}
              className="flex items-center gap-3 p-4 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-sm font-bold shadow-sm">
                {getInitials(friend.username)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 truncate">
                  {friend.username}
                </p>
                <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate">{friend.email}</p>
              </div>
              <button
                onClick={() => removeFriend(friend.uid)}
                className="p-2 rounded-xl text-gray-400 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
              >
                <UserX size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Requests Tab */}
      {activeTab === "requests" && (
        <div className="space-y-2">
          {pendingRequests.length === 0 ? (
            <div className="text-center py-10">
              <div className="text-4xl mb-3">🔔</div>
              <p className="text-sm text-gray-400 dark:text-gray-500">No pending requests</p>
            </div>
          ) : pendingRequests.map((req) => (
            <div
              key={req.id}
              className="flex items-center gap-3 p-4 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-sm font-bold shadow-sm">
                {getInitials(req.fromUsername)}
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                  {req.fromUsername}
                </p>
                <p className="text-[10px] text-gray-400 dark:text-gray-500">Wants to connect ❤️</p>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => acceptRequest(req)}
                  className="w-8 h-8 rounded-lg bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white shadow-sm hover:opacity-90 hover:scale-105 transition-all"
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={() => rejectRequest(req)}
                  className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-white/10 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-400 transition-all"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Search Results Tab */}
      {activeTab === "search" && (
        <div className="space-y-2">
          {searchResults.length === 0 ? (
            <div className="text-center py-10">
              <div className="text-4xl mb-3">🔍</div>
              <p className="text-sm text-gray-400 dark:text-gray-500">
                {searching ? "Searching..." : "No users found"}
              </p>
              <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">Try a different username</p>
            </div>
          ) : searchResults.map((result) => {
            const alreadyFriend = isFriend(result.uid);
            const requestSent = hasSentRequest(result.uid);
            return (
              <div
                key={result.uid}
                className="flex items-center gap-3 p-4 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 shadow-sm"
              >
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-sm font-bold shadow-sm">
                  {getInitials(result.username)}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                    {result.username}
                  </p>
                  <p className="text-[10px] text-gray-400 dark:text-gray-500">{result.email}</p>
                </div>
                {alreadyFriend ? (
                  <span className="flex items-center gap-1 text-[10px] text-purple-500 dark:text-purple-300 font-medium">
                    <UserCheck size={14} />
                    Friends
                  </span>
                ) : requestSent ? (
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">
                    Sent ✓
                  </span>
                ) : (
                  <button
                    onClick={() => sendFriendRequest(result)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 text-white text-xs font-semibold shadow-sm hover:opacity-90 hover:scale-105 transition-all"
                  >
                    <UserPlus size={12} />
                    Add
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
