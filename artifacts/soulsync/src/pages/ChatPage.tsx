import { useState, useEffect, useRef } from "react";
import {
  collection, addDoc, query, orderBy, onSnapshot,
  serverTimestamp, Timestamp, where, or, getDoc, doc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Send, MessageCircle, Smile } from "lucide-react";
import { formatTime, formatDate, getInitials, cn } from "@/lib/utils";

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  text: string;
  timestamp: Timestamp | null;
}

interface Friend { uid: string; username: string; }

const AVATAR_COLORS = [
  "from-pink-400 to-rose-500",
  "from-purple-400 to-indigo-500",
  "from-blue-400 to-cyan-500",
  "from-emerald-400 to-teal-500",
  "from-orange-400 to-amber-500",
  "from-fuchsia-400 to-pink-500",
];
function avatarColor(uid: string) {
  return AVATAR_COLORS[uid.charCodeAt(0) % AVATAR_COLORS.length];
}

const QUICK_REPLIES = ["❤️", "😊", "👍", "Haha!", "Miss you!", "How are you?", "Same!", "Let's hang soon 🌟"];

export default function ChatPage() {
  const { user, userProfile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [sending, setSending] = useState(false);
  const [showQuick, setShowQuick] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load friends from profile
  useEffect(() => {
    if (!userProfile?.friends?.length) { setFriends([]); return; }
    const load = async () => {
      const results: Friend[] = [];
      for (const fid of userProfile.friends) {
        try {
          const snap = await getDoc(doc(db, "users", fid));
          if (snap.exists()) results.push({ uid: snap.data().uid, username: snap.data().username });
        } catch { /* ignore */ }
      }
      setFriends(results);
    };
    load();
  }, [userProfile]);

  // Listen to messages in selected conversation
  useEffect(() => {
    if (!user || !selectedFriend) return;
    const q = query(
      collection(db, "messages"),
      or(
        where("senderId", "==", user.uid),
        where("receiverId", "==", user.uid)
      ),
      orderBy("timestamp", "asc")
    );
    return onSnapshot(q, (snap) => {
      setMessages(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Message))
          .filter(
            (m) =>
              (m.senderId === user.uid && m.receiverId === selectedFriend.uid) ||
              (m.senderId === selectedFriend.uid && m.receiverId === user.uid)
          )
      );
    });
  }, [user, selectedFriend]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (text?: string) => {
    const msg = (text ?? newMessage).trim();
    if (!msg || !user || !userProfile || !selectedFriend || sending) return;
    setSending(true);
    setShowQuick(false);
    try {
      await addDoc(collection(db, "messages"), {
        senderId: user.uid,
        senderName: userProfile.username,
        receiverId: selectedFriend.uid,
        text: msg,
        timestamp: serverTimestamp(),
      });
      if (!text) setNewMessage("");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  // Group messages by date
  const groupedMessages = messages.reduce<{ date: string; msgs: Message[] }[]>((acc, msg) => {
    const date = msg.timestamp ? formatDate(msg.timestamp.toDate()) : "Now";
    const last = acc[acc.length - 1];
    if (last && last.date === date) last.msgs.push(msg);
    else acc.push({ date, msgs: [msg] });
    return acc;
  }, []);

  if (friends.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center px-4">
        <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-pink-100 to-purple-100 dark:from-pink-900/30 dark:to-purple-900/30 flex items-center justify-center mb-4 shadow-sm">
          <MessageCircle size={40} className="text-purple-400" />
        </div>
        <h3 className="text-base font-bold text-gray-700 dark:text-gray-300 mb-2">No conversations yet</h3>
        <p className="text-sm text-gray-400 dark:text-gray-500 max-w-[240px]">
          Add friends first then come back to start chatting ❤️
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Friends selector */}
      <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1">
        {friends.map((friend) => {
          const isSelected = selectedFriend?.uid === friend.uid;
          return (
            <button
              key={friend.uid}
              onClick={() => setSelectedFriend(friend)}
              className={cn(
                "flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all flex-shrink-0 min-w-[76px]",
                isSelected
                  ? "bg-gradient-to-br from-pink-100 to-purple-100 dark:from-pink-900/40 dark:to-purple-900/40 border-purple-200 dark:border-purple-700 shadow-sm scale-105"
                  : "bg-white/60 dark:bg-white/5 border-white/60 dark:border-white/10 hover:bg-white/80 dark:hover:bg-white/10"
              )}
            >
              <div className={cn("w-11 h-11 rounded-2xl bg-gradient-to-br flex items-center justify-center text-white text-sm font-bold shadow-sm", avatarColor(friend.uid))}>
                {getInitials(friend.username)}
              </div>
              <span className={cn("text-[10px] font-semibold truncate max-w-[64px]", isSelected ? "text-purple-600 dark:text-purple-300" : "text-gray-500 dark:text-gray-400")}>
                {friend.username}
              </span>
            </button>
          );
        })}
      </div>

      {!selectedFriend ? (
        <div className="flex flex-col items-center py-12 text-center bg-white/50 dark:bg-white/5 rounded-3xl border border-white/60 dark:border-white/10">
          <Smile className="text-purple-300 dark:text-purple-700 mb-3" size={36} />
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Select a friend to chat</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Pick someone from above 👆</p>
        </div>
      ) : (
        <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 overflow-hidden shadow-sm flex flex-col">
          {/* Chat header */}
          <div className="px-4 py-3 border-b border-gray-100/80 dark:border-white/5 flex items-center gap-3 bg-white/40 dark:bg-white/5">
            <div className={cn("w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center text-white text-xs font-bold", avatarColor(selectedFriend.uid))}>
              {getInitials(selectedFriend.username)}
            </div>
            <div>
              <p className="text-sm font-bold text-gray-800 dark:text-gray-200">{selectedFriend.username}</p>
              <p className="text-[10px] text-green-500 font-medium">● Online</p>
            </div>
          </div>

          {/* Messages area */}
          <div className="h-[360px] overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-10 space-y-2">
                <div className="text-3xl">👋</div>
                <p className="text-sm text-gray-400 dark:text-gray-500">Say hi to {selectedFriend.username}!</p>
              </div>
            )}

            {groupedMessages.map(({ date, msgs }) => (
              <div key={date}>
                <div className="flex items-center justify-center mb-3">
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-white/5 px-3 py-1 rounded-full border border-gray-100 dark:border-white/5">
                    {date}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {msgs.map((msg) => {
                    const isMe = msg.senderId === user?.uid;
                    return (
                      <div key={msg.id} className={cn("flex gap-2", isMe ? "flex-row-reverse" : "flex-row")}>
                        {!isMe && (
                          <div className={cn("w-7 h-7 rounded-lg bg-gradient-to-br flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 mt-auto", avatarColor(msg.senderId))}>
                            {getInitials(msg.senderName)}
                          </div>
                        )}
                        <div className={cn(
                          "max-w-[72%] px-4 py-2.5 text-sm leading-relaxed",
                          isMe
                            ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white rounded-2xl rounded-br-md shadow-sm"
                            : "bg-white dark:bg-white/10 text-gray-800 dark:text-gray-200 rounded-2xl rounded-bl-md border border-gray-100 dark:border-white/10"
                        )}>
                          <p>{msg.text}</p>
                          <p className={cn("text-[10px] mt-1", isMe ? "text-white/60 text-right" : "text-gray-400 dark:text-gray-500")}>
                            {msg.timestamp ? formatTime(msg.timestamp.toDate()) : "..."}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick replies */}
          {showQuick && (
            <div className="flex gap-2 overflow-x-auto px-3 py-2 border-t border-gray-100/60 dark:border-white/5 scrollbar-hide bg-gray-50/50 dark:bg-white/3">
              {QUICK_REPLIES.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  className="flex-shrink-0 px-3 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-gray-200 dark:border-white/10 text-xs text-gray-700 dark:text-gray-300 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:border-purple-200 transition-all"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="p-3 border-t border-gray-100/80 dark:border-white/5 flex gap-2 bg-white/30 dark:bg-white/3">
            <button
              onClick={() => setShowQuick((s) => !s)}
              className={cn("w-10 h-10 rounded-xl flex items-center justify-center transition-all flex-shrink-0", showQuick ? "bg-purple-100 dark:bg-purple-900/30 text-purple-500" : "bg-gray-100 dark:bg-white/5 text-gray-400 hover:text-purple-400")}
            >
              <Smile size={18} />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), sendMessage())}
              placeholder="Type a message..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-gray-50/80 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400/40 transition-all"
            />
            <button
              onClick={() => sendMessage()}
              disabled={!newMessage.trim() || sending}
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 flex-shrink-0"
            >
              <Send size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
