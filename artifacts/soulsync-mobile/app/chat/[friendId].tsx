import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import {
  Timestamp, addDoc, collection, deleteDoc, doc,
  onSnapshot, orderBy, query, serverTimestamp, updateDoc, where
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, Image, Platform,
  Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { db, storage } from "@/lib/firebase";
import { avatarColor, formatTime, getInitials, makeConversationId } from "@/lib/utils";

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  imageUrl?: string;
  edited?: boolean;
  timestamp: Timestamp | null;
  conversationId: string;
}

const QUICK_REPLIES = ["Miss you!", "Thinking of you", "How are you?", "Love you!", "On my way!", "Talk later?", "Haha!", "Same!"];

export default function ChatScreen() {
  const { friendId } = useLocalSearchParams<{ friendId: string }>();
  const params = useLocalSearchParams<{ name: string }>();
  const friendName = decodeURIComponent(params.name ?? "");
  const { user, userProfile } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isDark = colors.background === "#140509";
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [showQuick, setShowQuick] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const convId = user && friendId ? makeConversationId(user.uid, friendId) : "";

  useEffect(() => {
    if (!convId) return;
    const q = query(
      collection(db, "messages"),
      where("conversationId", "==", convId),
      orderBy("timestamp", "desc")
    );
    return onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Message)));
    });
  }, [convId]);

  const sendMsg = async (override?: string) => {
    const msg = (override ?? text).trim();
    if (!msg || !user || !userProfile || !friendId || sending) return;
    setSending(true);
    setShowQuick(false);
    try {
      await addDoc(collection(db, "messages"), {
        senderId: user.uid,
        senderName: userProfile.username,
        receiverId: friendId,
        conversationId: convId,
        text: msg,
        timestamp: serverTimestamp(),
      });
      if (!override) setText("");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } finally {
      setSending(false);
    }
  };

  const pickAndSendImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") { Alert.alert("Permission needed", "Allow photo access to share images."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: false,
    });
    if (result.canceled || !result.assets[0] || !user || !userProfile) return;
    setUploading(true);
    try {
      const asset = result.assets[0];
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const storageRef = ref(storage, `chat-images/${convId}/${Date.now()}.jpg`);
      await uploadBytes(storageRef, blob);
      const imageUrl = await getDownloadURL(storageRef);
      await addDoc(collection(db, "messages"), {
        senderId: user.uid,
        senderName: userProfile.username,
        receiverId: friendId,
        conversationId: convId,
        text: "",
        imageUrl,
        timestamp: serverTimestamp(),
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } finally {
      setUploading(false);
    }
  };

  const startEdit = (msg: Message) => {
    setEditingId(msg.id);
    setEditText(msg.text);
    inputRef.current?.focus();
  };

  const saveEdit = async () => {
    if (!editingId || !editText.trim()) return;
    await updateDoc(doc(db, "messages", editingId), { text: editText.trim(), edited: true });
    setEditingId(null);
    setEditText("");
  };

  const deleteMsg = (id: string) => {
    Alert.alert("Delete message", "Remove this message?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteDoc(doc(db, "messages", id)) },
    ]);
  };

  const friendColors = avatarColor(friendId ?? "", isDark);
  const s = makeStyles(colors, insets);

  const renderMessage = ({ item }: { item: Message }) => {
    const isMe = item.senderId === user?.uid;
    return (
      <Pressable
        onLongPress={() => {
          if (!isMe) return;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          Alert.alert("Message options", item.text, [
            item.text ? { text: "Edit", onPress: () => startEdit(item) } : { text: "Edit", style: "destructive" as const },
            { text: "Delete", style: "destructive", onPress: () => deleteMsg(item.id) },
            { text: "Cancel", style: "cancel" },
          ].filter((a) => !(a.text === "Edit" && !item.text)));
        }}
        style={[s.msgRow, isMe ? s.msgRowMe : s.msgRowThem]}
      >
        {!isMe && (
          <View style={[s.avatar, { backgroundColor: friendColors[0] }]}>
            <Text style={s.avatarText}>{getInitials(friendName)}</Text>
          </View>
        )}
        <View style={[s.bubble, isMe ? s.bubbleMe : s.bubbleThem]}>
          {item.imageUrl && (
            <Image source={{ uri: item.imageUrl }} style={s.bubbleImage} resizeMode="cover" />
          )}
          {item.text ? (
            <Text style={[s.bubbleText, isMe ? s.bubbleTextMe : s.bubbleTextThem]}>{item.text}</Text>
          ) : null}
          <View style={s.bubbleMeta}>
            <Text style={[s.bubbleTime, isMe ? { color: "rgba(255,255,255,0.5)" } : { color: colors.mutedForeground }]}>
              {item.timestamp ? formatTime(item.timestamp.toDate()) : "..."}
              {item.edited ? " · edited" : ""}
            </Text>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={[s.header, Platform.OS === "web" && { paddingTop: 67 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <View style={[s.headerAvatar, { backgroundColor: friendColors[0] }]}>
          <Text style={s.headerAvatarText}>{getInitials(friendName)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.headerName}>{friendName}</Text>
          <Text style={s.headerStatus}>Active</Text>
        </View>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          inverted
          contentContainerStyle={[s.list, Platform.OS === "web" && { paddingTop: 12 }]}
          showsVerticalScrollIndicator={false}
          scrollEnabled={messages.length > 0}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={s.emptyChat}>
              <Text style={s.emptyChatText}>Say hi to {friendName}!</Text>
            </View>
          }
        />

        {/* Quick replies */}
        {showQuick && (
          <FlatList
            horizontal
            data={QUICK_REPLIES}
            keyExtractor={(item) => item}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.quickList}
            renderItem={({ item }) => (
              <TouchableOpacity style={s.quickChip} onPress={() => sendMsg(item)}>
                <Text style={s.quickChipText}>{item}</Text>
              </TouchableOpacity>
            )}
          />
        )}

        {/* Input */}
        <View style={[s.inputArea, { paddingBottom: insets.bottom + 8 }, Platform.OS === "web" && { paddingBottom: 34 }]}>
          {editingId ? (
            <>
              <TextInput
                ref={inputRef}
                style={s.textInput}
                value={editText}
                onChangeText={setEditText}
                placeholder="Edit message..."
                placeholderTextColor={colors.mutedForeground}
                multiline
              />
              <TouchableOpacity onPress={saveEdit} style={s.sendBtn}>
                <Ionicons name="checkmark" size={20} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setEditingId(null); setEditText(""); }} style={[s.sendBtn, { backgroundColor: colors.muted }]}>
                <Ionicons name="close" size={20} color={colors.foreground} />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                style={[s.iconBtn, showQuick && { backgroundColor: colors.primary + "22" }]}
                onPress={() => setShowQuick(!showQuick)}
              >
                <Ionicons name="happy-outline" size={22} color={showQuick ? colors.primary : colors.mutedForeground} />
              </TouchableOpacity>
              <TouchableOpacity style={s.iconBtn} onPress={pickAndSendImage} disabled={uploading}>
                {uploading ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons name="image-outline" size={22} color={colors.mutedForeground} />
                )}
              </TouchableOpacity>
              <TextInput
                ref={inputRef}
                style={s.textInput}
                value={text}
                onChangeText={setText}
                placeholder="Message..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                maxLength={1000}
              />
              <TouchableOpacity
                style={[s.sendBtn, (!text.trim() || sending) && { opacity: 0.5 }]}
                onPress={() => sendMsg()}
                disabled={!text.trim() || sending}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="send" size={16} color="#fff" />
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>, insets: { top: number }) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingTop: insets.top + 10,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 10,
    },
    backBtn: { padding: 4 },
    headerAvatar: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    headerAvatarText: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#fff" },
    headerName: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    headerStatus: { fontSize: 11, fontFamily: "Inter_400Regular", color: "#22C55E" },
    list: {
      padding: 12,
      gap: 8,
      flexGrow: 1,
      justifyContent: "flex-end",
    },
    msgRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginBottom: 4 },
    msgRowMe: { justifyContent: "flex-end" },
    msgRowThem: { justifyContent: "flex-start" },
    avatar: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    avatarText: { fontSize: 11, fontFamily: "Inter_700Bold", color: "#fff" },
    bubble: {
      maxWidth: "75%",
      borderRadius: 18,
      padding: 12,
      gap: 4,
    },
    bubbleMe: {
      backgroundColor: colors.bubbleMine,
      borderBottomRightRadius: 4,
    },
    bubbleThem: {
      backgroundColor: colors.card,
      borderBottomLeftRadius: 4,
      borderWidth: 1,
      borderColor: colors.border,
    },
    bubbleText: { fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 21 },
    bubbleTextMe: { color: colors.bubbleMineForeground },
    bubbleTextThem: { color: colors.bubbleTheirsForeground },
    bubbleImage: { width: 200, height: 200, borderRadius: 10, marginBottom: 4 },
    bubbleMeta: { flexDirection: "row", justifyContent: "flex-end" },
    bubbleTime: { fontSize: 10, fontFamily: "Inter_400Regular" },
    emptyChat: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
    emptyChatText: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" },
    quickList: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
    quickChip: {
      backgroundColor: colors.muted,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    quickChipText: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.foreground },
    inputArea: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
      gap: 8,
    },
    iconBtn: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 12 },
    textInput: {
      flex: 1,
      minHeight: 38,
      maxHeight: 120,
      backgroundColor: colors.muted,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 8,
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: colors.foreground,
    },
    sendBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
  });
