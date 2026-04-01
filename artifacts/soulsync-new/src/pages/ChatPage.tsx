import { useState, useEffect, useRef } from "react";
import {
  collection, addDoc, query, orderBy, onSnapshot,
  serverTimestamp, Timestamp, where, getDoc, doc, updateDoc, deleteDoc,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Send, MessageCircle, Smile, Image, X, Pencil, Check, Trash2, Heart } from "lucide-react";
import { formatTime, formatDate, getInitials, cn, makeConversationId } from "@/lib/utils";

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  conversationId: string;
  text: string;
  imageUrl?: string;
  edited?: boolean;
  timestamp: Timestamp | null;
}

interface Friend { uid: string; username: string; }

const AVATAR_COLORS = [
  "from-rose-400 to-pink-600",
  "from-violet-500 to-purple-700",
  "from-fuchsia-400 to-rose-600",
  "from-purple-400 to-violet-600",
  "from-pink-500 to-rose-700",
];
function avatarColor(uid: string) {
  return AVATAR_COLORS[uid.charCodeAt(0) % AVATAR_COLORS.length];
}

const QUICK_REPLIES = ["❤️", "😊", "😘", "💕", "Miss you!", "Thinking of you 💭", "How are you? 🌸", "Haha! 😄", "Same! 🥰", "Let's hang! 🌟"];

export default function ChatPage() {
  const { user, userProfile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [sending, setSending] = useState(false);
  const [showQuick, setShowQuick] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load friends from live profile
  useEffect(() => {
    if (!userProfile?.friends?.length) { setFriends([]); return; }
    const load = async () => {
      const results: Friend[] = [];
      for (const fid of userProfile.friends) {
        try {
          const snap = await getDoc(doc(db, "users", fid));
          if (snap.exists()) results.push({ uid: snap.id, username: snap.data().username });
        } catch { /* ignore */ }
      }
      setFriends(results);
    };
    load();
  }, [userProfile?.friends]);

  // Listen to messages via conversationId — no composite index needed
  useEffect(() => {
    if (!user || !selectedFriend) { setMessages([]); return; }
    const convId = makeConversationId(user.uid, selectedFriend.uid);
    const q = query(
      collection(db, "messages"),
      where("conversationId", "==", convId),
      orderBy("timestamp", "asc")
    );
    return onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Message)));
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
        conversationId: makeConversationId(user.uid, selectedFriend.uid),
        text: msg,
        timestamp: serverTimestamp(),
      });
      if (!text) setNewMessage("");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const sendImage = async (file: File) => {
    if (!user || !userProfile || !selectedFriend) return;
    if (file.size > 5 * 1024 * 1024) { alert("Image must be under 5MB"); return; }
    setUploadingImg(true);
    try {
      const storageRef = ref(storage, `chat-images/${makeConversationId(user.uid, selectedFriend.uid)}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const imageUrl = await getDownloadURL(storageRef);
      await addDoc(collection(db, "messages"), {
        senderId: user.uid,
        senderName: userProfile.username,
        receiverId: selectedFriend.uid,
        conversationId: makeConversationId(user.uid, selectedFriend.uid),
        text: "",
        imageUrl,
        timestamp: serverTimestamp(),
      });
    } catch {
      // Fallback: convert to base64 for small images if storage fails
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = e.target?.result as string;
        await addDoc(collection(db, "messages"), {
          senderId: user.uid,
          senderName: userProfile.username,
          receiverId: selectedFriend.uid,
          conversationId: makeConversationId(user.uid, selectedFriend.uid),
          text: "",
          imageUrl: base64,
          timestamp: serverTimestamp(),
        });
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingImg(false);
    }
  };

  const startEdit = (msg: Message) => {
    setEditingId(msg.id);
    setEditText(msg.text);
  };

  const saveEdit = async () => {
    if (!editingId || !editText.trim()) return;
    await updateDoc(doc(db, "messages", editingId), { text: editText.trim(), edited: true });
    setEditingId(null);
    setEditText("");
  };

  const deleteMessage = async (id: string) => {
    await deleteDoc(doc(db, "messages", id));
  };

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
        <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-rose-100 to-violet-100 dark:from-rose-900/30 dark:to-violet-900/30 flex items-center justify-center mb-4 shadow-md">
          <MessageCircle size={40} className="text-rose-400" />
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
                  ? "bg-gradient-to-br from-rose-100 to-violet-100 dark:from-rose-900/50 dark:to-violet-900/50 border-rose-200 dark:border-rose-700/60 shadow-md scale-105"
                  : "bg-white/60 dark:bg-white/5 border-white/60 dark:border-white/10 hover:bg-white/80 dark:hover:bg-white/10"
              )}
            >
              <div className={cn("w-11 h-11 rounded-2xl bg-gradient-to-br flex items-center justify-center text-white text-sm font-bold shadow-sm", avatarColor(friend.uid))}>
                {getInitials(friend.username)}
              </div>
              <span className={cn("text-[10px] font-semibold truncate max-w-[64px]", isSelected ? "text-rose-600 dark:text-rose-300" : "text-gray-500 dark:text-gray-400")}>
                {friend.username}
              </span>
            </button>
          );
        })}
      </div>

      {!selectedFriend ? (
        <div className="flex flex-col items-center py-12 text-center bg-white/50 dark:bg-white/5 rounded-3xl border border-white/60 dark:border-white/10">
          <Heart className="text-rose-300 dark:text-rose-700 mb-3" size={36} fill="currentColor" />
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Select someone to chat with</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Pick a friend from above 👆</p>
        </div>
      ) : (
        <div className="bg-white/70 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-rose-100/60 dark:border-rose-900/30 overflow-hidden shadow-md flex flex-col">
          {/* Chat header */}
          <div className="px-4 py-3 border-b border-rose-100/60 dark:border-rose-900/30 flex items-center gap-3 bg-gradient-to-r from-rose-50/80 to-violet-50/80 dark:from-rose-900/20 dark:to-violet-900/20">
            <div className={cn("w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white text-xs font-bold shadow-sm", avatarColor(selectedFriend.uid))}>
              {getInitials(selectedFriend.username)}
            </div>
            <div>
              <p className="text-sm font-bold text-gray-800 dark:text-gray-200">{selectedFriend.username}</p>
              <p className="text-[10px] text-emerald-500 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                Active
              </p>
            </div>
          </div>

          {/* Messages area */}
          <div className="h-[400px] overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-rose-50/30 to-violet-50/30 dark:from-rose-950/20 dark:to-violet-950/20">
            {messages.length === 0 && (
              <div className="text-center py-10 space-y-2">
                <div className="text-4xl">💕</div>
                <p className="text-sm text-rose-400/70 dark:text-rose-300/50">Say hi to {selectedFriend.username}!</p>
              </div>
            )}

            {groupedMessages.map(({ date, msgs }) => (
              <div key={date}>
                <div className="flex items-center justify-center mb-3">
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 bg-white/80 dark:bg-white/10 px-3 py-1 rounded-full border border-rose-100/60 dark:border-rose-800/30">
                    {date}
                  </span>
                </div>
                <div className="space-y-2">
                  {msgs.map((msg) => {
                    const isMe = msg.senderId === user?.uid;
                    const isEditing = editingId === msg.id;
                    return (
                      <div key={msg.id} className={cn("flex gap-2 group", isMe ? "flex-row-reverse" : "flex-row")}>
                        {!isMe && (
                          <div className={cn("w-8 h-8 rounded-xl bg-gradient-to-br flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 mt-auto shadow-sm", avatarColor(msg.senderId))}>
                            {getInitials(msg.senderName)}
                          </div>
                        )}
                        <div className="max-w-[75%] flex flex-col gap-1">
                          {isEditing ? (
                            <div className="flex gap-2 items-center">
                              <input
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                                className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-white/10 border border-rose-200 dark:border-rose-700/50 text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-rose-400/40"
                                autoFocus
                              />
                              <button onClick={saveEdit} className="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center">
                                <Check size={14} />
                              </button>
                              <button onClick={() => setEditingId(null)} className="w-8 h-8 rounded-xl bg-gray-200 dark:bg-white/10 text-gray-500 flex items-center justify-center">
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <div className={cn(
                              "px-4 py-2.5 text-sm leading-relaxed relative",
                              isMe
                                ? "bg-gradient-to-br from-rose-500 via-fuchsia-500 to-violet-600 text-white rounded-2xl rounded-br-md shadow-md shadow-rose-400/20"
                                : "bg-white dark:bg-white/10 text-gray-800 dark:text-gray-200 rounded-2xl rounded-bl-md border border-rose-100/60 dark:border-rose-800/30 shadow-sm"
                            )}>
                              {msg.imageUrl && (
                                <img
                                  src={msg.imageUrl}
                                  alt="shared"
                                  className="w-full max-w-[240px] rounded-xl mb-2 object-cover cursor-pointer"
                                  onClick={() => window.open(msg.imageUrl, "_blank")}
                                />
                              )}
                              {msg.text && <p>{msg.text}</p>}
                              <div className={cn("flex items-center gap-1 mt-1", isMe ? "justify-end" : "justify-start")}>
                                <p className={cn("text-[10px]", isMe ? "text-white/50" : "text-gray-400 dark:text-gray-500")}>
                                  {msg.timestamp ? formatTime(msg.timestamp.toDate()) : "..."}
                                  {msg.edited && " · edited"}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Action buttons */}
                          {!isEditing && isMe && (
                            <div className="flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                              {msg.text && (
                                <button onClick={() => startEdit(msg)} className="p-1 rounded-lg bg-white/80 dark:bg-white/10 text-gray-400 hover:text-rose-500 transition-colors">
                                  <Pencil size={11} />
                                </button>
                              )}
                              <button onClick={() => deleteMessage(msg.id)} className="p-1 rounded-lg bg-white/80 dark:bg-white/10 text-gray-400 hover:text-red-500 transition-colors">
                                <Trash2 size={11} />
                              </button>
                            </div>
                          )}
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
            <div className="flex gap-2 overflow-x-auto px-3 py-2.5 border-t border-rose-100/60 dark:border-rose-900/30 scrollbar-hide bg-rose-50/50 dark:bg-rose-900/10">
              {QUICK_REPLIES.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  className="flex-shrink-0 px-3 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-rose-200/60 dark:border-rose-800/30 text-xs text-gray-700 dark:text-gray-300 hover:bg-rose-50 dark:hover:bg-rose-900/20 hover:border-rose-300 transition-all"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input area */}
          <div className="p-3 border-t border-rose-100/60 dark:border-rose-900/30 flex gap-2 bg-white/50 dark:bg-white/5">
            <button
              onClick={() => setShowQuick((s) => !s)}
              className={cn("w-10 h-10 rounded-xl flex items-center justify-center transition-all flex-shrink-0", showQuick ? "bg-rose-100 dark:bg-rose-900/30 text-rose-500" : "bg-rose-50 dark:bg-white/5 text-rose-300 hover:text-rose-400")}
            >
              <Smile size={18} />
            </button>

            {/* Image upload */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) sendImage(file);
                e.target.value = "";
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingImg}
              className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-white/5 text-rose-300 hover:text-rose-400 flex items-center justify-center transition-all flex-shrink-0 disabled:opacity-50"
            >
              {uploadingImg ? (
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
              ) : <Image size={18} />}
            </button>

            <input
              ref={inputRef}
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), sendMessage())}
              placeholder="Message..."
              className="flex-1 px-4 py-2.5 rounded-2xl bg-rose-50/80 dark:bg-white/5 border border-rose-100/60 dark:border-rose-800/30 text-sm text-gray-800 dark:text-gray-200 placeholder-rose-300/60 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-rose-400/40 transition-all"
            />
            <button
              onClick={() => sendMessage()}
              disabled={!newMessage.trim() || sending}
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-violet-600 text-white flex items-center justify-center shadow-md shadow-rose-400/30 hover:opacity-90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 flex-shrink-0"
            >
              <Send size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
