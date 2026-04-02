import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  Timestamp, addDoc, collection, deleteDoc, doc,
  onSnapshot, orderBy, query, serverTimestamp, updateDoc,
  where, arrayUnion, arrayRemove
} from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { db } from "@/lib/firebase";
import { avatarColor, formatDate, getInitials } from "@/lib/utils";

interface Entry {
  id: string;
  userId: string;
  username: string;
  content: string;
  isPrivate: boolean;
  sharedWith: string[];
  reactions: { heart: string[]; thumbs: string[] };
  timestamp: Timestamp | null;
}

type Tab = "my" | "feed";

const PROMPTS = [
  "What made you smile today?",
  "What are you grateful for?",
  "How are you feeling right now?",
  "What's been on your mind?",
  "What did you learn today?",
  "Write a note to someone you love",
];

export default function JournalScreen() {
  const { user, userProfile } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isDark = colors.background === "#140509";
  const [tab, setTab] = useState<Tab>("my");
  const [myEntries, setMyEntries] = useState<Entry[]>([]);
  const [sharedEntries, setSharedEntries] = useState<Entry[]>([]);
  const [composing, setComposing] = useState(false);
  const [content, setContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [adding, setAdding] = useState(false);
  const promptRef = useRef(PROMPTS[Math.floor(Math.random() * PROMPTS.length)]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "journal"), where("userId", "==", user.uid), orderBy("timestamp", "desc"));
    return onSnapshot(q, (snap) => {
      setMyEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Entry)));
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "journal"), where("sharedWith", "array-contains", user.uid), orderBy("timestamp", "desc"));
    return onSnapshot(q, (snap) => {
      setSharedEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Entry)));
    });
  }, [user]);

  const addEntry = async () => {
    if (!content.trim() || !user || !userProfile || adding) return;
    setAdding(true);
    try {
      const friendIds = isPrivate ? [] : (userProfile.friends ?? []);
      await addDoc(collection(db, "journal"), {
        userId: user.uid,
        username: userProfile.username,
        content: content.trim(),
        isPrivate,
        sharedWith: friendIds,
        reactions: { heart: [], thumbs: [] },
        timestamp: serverTimestamp(),
      });
      setContent("");
      setComposing(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setAdding(false);
    }
  };

  const deleteEntry = (id: string) => {
    Alert.alert("Delete entry", "Remove this diary entry?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteDoc(doc(db, "journal", id)) },
    ]);
  };

  const react = async (entry: Entry, type: "heart" | "thumbs") => {
    if (!user) return;
    const arr = entry.reactions[type];
    const hasReacted = arr.includes(user.uid);
    await updateDoc(doc(db, "journal", entry.id), {
      [`reactions.${type}`]: hasReacted ? arrayRemove(user.uid) : arrayUnion(user.uid),
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const s = makeStyles(colors, insets);
  const entries = tab === "my" ? myEntries : sharedEntries;

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={[s.header, Platform.OS === "web" && { paddingTop: 67 }]}>
        <Text style={s.headerTitle}>Journal</Text>
        <TouchableOpacity style={[s.composeBtn, composing && { backgroundColor: colors.muted }]} onPress={() => setComposing(!composing)}>
          <Ionicons name={composing ? "close" : "pencil"} size={18} color={composing ? colors.foreground : "#fff"} />
        </TouchableOpacity>
      </View>

      {/* Compose */}
      {composing && (
        <View style={s.compose}>
          <Text style={s.composePrompt}>{promptRef.current}</Text>
          <TextInput
            style={s.composeInput}
            value={content}
            onChangeText={setContent}
            placeholder="Write freely..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            autoFocus
            numberOfLines={5}
          />
          <View style={s.composeActions}>
            <TouchableOpacity
              style={[s.privacyBtn, !isPrivate && s.privacyBtnActive]}
              onPress={() => setIsPrivate(!isPrivate)}
            >
              <Ionicons name={isPrivate ? "lock-closed" : "earth"} size={13} color={isPrivate ? colors.mutedForeground : colors.primary} />
              <Text style={[s.privacyText, !isPrivate && { color: colors.primary }]}>
                {isPrivate ? "Private" : "Share"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.saveBtn, (!content.trim() || adding) && { opacity: 0.5 }]}
              onPress={addEntry}
              disabled={!content.trim() || adding}
            >
              {adding ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.saveBtnText}>Save</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Tabs */}
      <View style={s.tabs}>
        <TouchableOpacity style={[s.tabBtn, tab === "my" && s.tabBtnActive]} onPress={() => setTab("my")}>
          <Text style={[s.tabText, tab === "my" && s.tabTextActive]}>My Diary</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.tabBtn, tab === "feed" && s.tabBtnActive]} onPress={() => setTab("feed")}>
          <Text style={[s.tabText, tab === "feed" && s.tabTextActive]}>
            Friends {sharedEntries.length > 0 ? `(${sharedEntries.length})` : ""}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Entries */}
      {entries.length === 0 ? (
        <View style={s.empty}>
          <Ionicons name="book-outline" size={48} color={colors.mutedForeground} />
          <Text style={s.emptyTitle}>{tab === "my" ? "No entries yet" : "Nothing shared yet"}</Text>
          <Text style={s.emptySub}>{tab === "my" ? "Tap the pencil to write" : "Add friends to see their journals"}</Text>
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => {
            const isOwn = item.userId === user?.uid;
            const colors2 = avatarColor(item.userId, isDark);
            const heartReacted = item.reactions.heart.includes(user?.uid ?? "");
            const thumbReacted = item.reactions.thumbs.includes(user?.uid ?? "");
            return (
              <View style={s.card}>
                <View style={s.cardHeader}>
                  <View style={[s.cardAvatar, { backgroundColor: colors2[0] }]}>
                    <Text style={s.cardAvatarText}>{getInitials(item.username ?? "?")}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardUser}>{isOwn ? "You" : item.username}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Text style={s.cardDate}>{item.timestamp ? formatDate(item.timestamp.toDate()) : "Just now"}</Text>
                      {isOwn && (
                        <View style={[s.badge, item.isPrivate && s.badgePrivate]}>
                          <Ionicons name={item.isPrivate ? "lock-closed" : "earth"} size={9} color={item.isPrivate ? colors.mutedForeground : colors.primary} />
                          <Text style={[s.badgeText, item.isPrivate && { color: colors.mutedForeground }]}>
                            {item.isPrivate ? "Private" : "Shared"}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                  {isOwn && (
                    <TouchableOpacity onPress={() => deleteEntry(item.id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={16} color={colors.mutedForeground} />
                    </TouchableOpacity>
                  )}
                </View>
                <Text style={s.cardContent}>{item.content}</Text>
                <View style={s.cardFooter}>
                  <TouchableOpacity style={s.reactionBtn} onPress={() => react(item, "heart")}>
                    <Ionicons name={heartReacted ? "heart" : "heart-outline"} size={18} color={heartReacted ? "#E91E8C" : colors.mutedForeground} />
                    {item.reactions.heart.length > 0 && (
                      <Text style={[s.reactionCount, heartReacted && { color: "#E91E8C" }]}>{item.reactions.heart.length}</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity style={s.reactionBtn} onPress={() => react(item, "thumbs")}>
                    <Ionicons name={thumbReacted ? "thumbs-up" : "thumbs-up-outline"} size={18} color={thumbReacted ? colors.secondary : colors.mutedForeground} />
                    {item.reactions.thumbs.length > 0 && (
                      <Text style={[s.reactionCount, thumbReacted && { color: colors.secondary }]}>{item.reactions.thumbs.length}</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: Platform.OS === "web" ? 34 : 16 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>, insets: { top: number }) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 12,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground, letterSpacing: -0.4 },
    composeBtn: {
      width: 36, height: 36, borderRadius: 11, backgroundColor: colors.primary,
      alignItems: "center", justifyContent: "center",
    },
    compose: {
      margin: 16, padding: 16, backgroundColor: colors.card,
      borderRadius: 20, borderWidth: 1, borderColor: colors.border, gap: 12,
    },
    composePrompt: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.primary },
    composeInput: {
      fontSize: 15, fontFamily: "Inter_400Regular", color: colors.foreground,
      minHeight: 100, textAlignVertical: "top", lineHeight: 22,
    },
    composeActions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    privacyBtn: {
      flexDirection: "row", alignItems: "center", gap: 5,
      paddingHorizontal: 12, paddingVertical: 7,
      borderRadius: 10, backgroundColor: colors.muted,
      borderWidth: 1, borderColor: colors.border,
    },
    privacyBtnActive: { borderColor: colors.primary + "44", backgroundColor: colors.primary + "11" },
    privacyText: { fontSize: 12, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    saveBtn: {
      backgroundColor: colors.primary, paddingHorizontal: 20,
      paddingVertical: 9, borderRadius: 10,
    },
    saveBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" },
    tabs: {
      flexDirection: "row", margin: 16, marginBottom: 0,
      backgroundColor: colors.muted, borderRadius: 14, padding: 3, gap: 3,
    },
    tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: "center" },
    tabBtnActive: { backgroundColor: colors.primary },
    tabText: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    tabTextActive: { color: "#fff", fontFamily: "Inter_600SemiBold" },
    empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 40 },
    emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    emptySub: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" },
    card: {
      backgroundColor: colors.card, borderRadius: 20,
      borderWidth: 1, borderColor: colors.border, padding: 16, gap: 12,
    },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
    cardAvatar: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    cardAvatarText: { fontSize: 13, fontFamily: "Inter_700Bold", color: "#fff" },
    cardUser: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    cardDate: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    badge: {
      flexDirection: "row", alignItems: "center", gap: 3,
      backgroundColor: colors.primary + "15", paddingHorizontal: 6,
      paddingVertical: 2, borderRadius: 6,
    },
    badgePrivate: { backgroundColor: colors.muted },
    badgeText: { fontSize: 10, fontFamily: "Inter_500Medium", color: colors.primary },
    cardContent: { fontSize: 15, fontFamily: "Inter_400Regular", color: colors.foreground, lineHeight: 22 },
    cardFooter: { flexDirection: "row", gap: 16, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
    reactionBtn: { flexDirection: "row", alignItems: "center", gap: 5 },
    reactionCount: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
  });
