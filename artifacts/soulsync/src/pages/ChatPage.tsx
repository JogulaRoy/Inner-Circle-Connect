import { useState, useEffect, useRef } from "react";
import {
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  where,
  or,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Send, MessageCircle } from "lucide-react";
import { formatTime, formatDate, getInitials, cn } from "@/lib/utils";

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  text: string;
  timestamp: Timestamp | null;
}

interface Friend {
  uid: string;
  username: string;
}

export default function ChatPage() {
  const { user, userProfile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userProfile) return;
    const fetchFriends = async () => {
      if (!userProfile.friends || userProfile.friends.length === 0) return;
      const { getDocs, collection: col } = await import("firebase/firestore");
      const friendProfiles: Friend[] = [];
      for (const friendId of userProfile.friends) {
        const snap = await getDocs(query(col(db, "users"), where("uid", "==", friendId)));
        snap.forEach((d) => friendProfiles.push({ uid: d.data().uid, username: d.data().username }));
      }
      setFriends(friendProfiles);
    };
    fetchFriends();
  }, [userProfile]);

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
    const unsub = onSnapshot(q, (snap) => {
      const msgs = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Message))
        .filter(
          (m) =>
            (m.senderId === user.uid && m.receiverId === selectedFriend.uid) ||
            (m.senderId === selectedFriend.uid && m.receiverId === user.uid)
        );
      setMessages(msgs);
    });
    return unsub;
  }, [user, selectedFriend]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !userProfile || !selectedFriend || sending) return;
    setSending(true);
    try {
      await addDoc(collection(db, "messages"), {
        senderId: user.uid,
        senderName: userProfile.username,
        receiverId: selectedFriend.uid,
        text: newMessage.trim(),
        timestamp: serverTimestamp(),
      });
      setNewMessage("");
    } finally {
      setSending(false);
    }
  };

  const groupedMessages = messages.reduce<{ date: string; msgs: Message[] }[]>((acc, msg) => {
    const date = msg.timestamp ? formatDate(msg.timestamp.toDate()) : "Now";
    const last = acc[acc.length - 1];
    if (last && last.date === date) {
      last.msgs.push(msg);
    } else {
      acc.push({ date, msgs: [msg] });
    }
    return acc;
  }, []);

  if (friends.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="text-5xl mb-4">💬</div>
        <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">No conversations yet</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Add friends first to start chatting with them ❤️
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Friend selector */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {friends.map((friend) => (
          <button
            key={friend.uid}
            onClick={() => setSelectedFriend(friend)}
            className={cn(
              "flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all flex-shrink-0 min-w-[72px]",
              selectedFriend?.uid === friend.uid
                ? "bg-gradient-to-br from-pink-100 to-purple-100 dark:from-pink-900/40 dark:to-purple-900/40 border-purple-200 dark:border-purple-700"
                : "bg-white/60 dark:bg-white/5 border-white/60 dark:border-white/10 hover:bg-white/80 dark:hover:bg-white/10"
            )}
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold shadow-sm">
              {getInitials(friend.username)}
            </div>
            <span className="text-[10px] font-medium text-gray-600 dark:text-gray-400 truncate max-w-[60px]">
              {friend.username}
            </span>
          </button>
        ))}
      </div>

      {!selectedFriend ? (
        <div className="flex flex-col items-center py-12 text-center">
          <MessageCircle className="text-purple-300 dark:text-purple-700 mb-3" size={40} />
          <p className="text-sm text-gray-400 dark:text-gray-500">Select a friend to start chatting</p>
        </div>
      ) : (
        <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 overflow-hidden shadow-sm">
          {/* Chat header */}
          <div className="px-4 py-3 border-b border-gray-100/80 dark:border-white/5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
              {getInitials(selectedFriend.username)}
            </div>
            <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">
              {selectedFriend.username}
            </span>
          </div>

          {/* Messages */}
          <div className="h-[400px] overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-8">
                <p className="text-sm text-gray-400 dark:text-gray-500">
                  Start the conversation! Say hi 👋
                </p>
              </div>
            )}

            {groupedMessages.map(({ date, msgs }) => (
              <div key={date}>
                <div className="flex items-center justify-center mb-3">
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-white/5 px-3 py-1 rounded-full">
                    {date}
                  </span>
                </div>
                <div className="space-y-2">
                  {msgs.map((msg) => {
                    const isMe = msg.senderId === user?.uid;
                    return (
                      <div
                        key={msg.id}
                        className={cn("flex gap-2", isMe ? "flex-row-reverse" : "flex-row")}
                      >
                        {!isMe && (
                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 mt-auto">
                            {getInitials(msg.senderName)}
                          </div>
                        )}
                        <div
                          className={cn(
                            "max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed",
                            isMe
                              ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white rounded-br-md shadow-sm"
                              : "bg-white dark:bg-white/10 text-gray-800 dark:text-gray-200 rounded-bl-md border border-gray-100 dark:border-white/10"
                          )}
                        >
                          <p>{msg.text}</p>
                          <p
                            className={cn(
                              "text-[10px] mt-1",
                              isMe ? "text-white/70 text-right" : "text-gray-400 dark:text-gray-500"
                            )}
                          >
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

          {/* Input */}
          <form onSubmit={sendMessage} className="p-3 border-t border-gray-100/80 dark:border-white/5 flex gap-2">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-gray-50/80 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400/40 transition-all"
            />
            <button
              type="submit"
              disabled={!newMessage.trim() || sending}
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
