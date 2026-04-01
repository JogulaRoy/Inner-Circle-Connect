import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Timestamp, collection, doc, getDoc, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { db } from "@/lib/firebase";
import { avatarColor, formatRelative, getInitials, makeConversationId } from "@/lib/utils";

interface Friend { uid: string; username: string; }
interface LastMessage { text: string; timestamp: Timestamp | null; senderId: string; }

export default function ChatListScreen() {
  const { user, userProfile } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [lastMessages, setLastMessages] = useState<Record<string, LastMessage>>({});
  const [loading, setLoading] = useState(true);
  const isDark = colors.background === "#140509";

  useEffect(() => {
    if (!userProfile?.friends?.length) { setFriends([]); setLoading(false); return; }
    const load = async () => {
      const results: Friend[] = [];
      for (const fid of userProfile.friends) {
        try {
          const snap = await getDoc(doc(db, "users", fid));
          if (snap.exists()) results.push({ uid: fid, username: snap.data().username });
        } catch { /* ignore */ }
      }
      setFriends(results);
      setLoading(false);
    };
    load();
  }, [userProfile?.friends]);

  useEffect(() => {
    if (!user || friends.length === 0) return;
    const unsubs: (() => void)[] = [];
    for (const friend of friends) {
      const convId = makeConversationId(user.uid, friend.uid);
      const q = query(
        collection(db, "messages"),
        where("conversationId", "==", convId),
        orderBy("timestamp", "desc")
      );
      const unsub = onSnapshot(q, (snap) => {
        if (!snap.empty) {
          const d = snap.docs[0].data();
          setLastMessages((prev) => ({
            ...prev,
            [friend.uid]: { text: d.text || (d.imageUrl ? "Sent a photo" : ""), timestamp: d.timestamp, senderId: d.senderId },
          }));
        }
      });
      unsubs.push(unsub);
    }
    return () => unsubs.forEach((u) => u());
  }, [user, friends]);

  const s = makeStyles(colors, insets);

  return (
    <View style={s.container}>
      <View style={[s.header, Platform.OS === "web" && { paddingTop: 67 }]}>
        <Text style={s.headerTitle}>Messages</Text>
        <TouchableOpacity style={s.headerBtn} onPress={() => router.push("/(tabs)/friends")}>
          <Ionicons name="person-add-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={s.center}><ActivityIndicator color={colors.primary} /></View>
      ) : friends.length === 0 ? (
        <View style={s.emptyState}>
          <Ionicons name="heart-outline" size={52} color={colors.mutedForeground} />
          <Text style={s.emptyTitle}>No conversations yet</Text>
          <Text style={s.emptySub}>Add friends to start chatting</Text>
          <TouchableOpacity style={s.emptyBtn} onPress={() => router.push("/(tabs)/friends")}>
            <Text style={s.emptyBtnText}>Add Friends</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={friends.sort((a, b) => {
            const ta = lastMessages[a.uid]?.timestamp?.seconds ?? 0;
            const tb = lastMessages[b.uid]?.timestamp?.seconds ?? 0;
            return tb - ta;
          })}
          keyExtractor={(item) => item.uid}
          renderItem={({ item }) => {
            const lm = lastMessages[item.uid];
            const colors2 = avatarColor(item.uid, isDark);
            return (
              <Pressable
                style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
                onPress={() => {
                  Haptics.selectionAsync();
                  router.push(`/chat/${item.uid}?name=${encodeURIComponent(item.username)}`);
                }}
              >
                <View style={[s.avatar, { backgroundColor: colors2[0] }]}>
                  <Text style={s.avatarText}>{getInitials(item.username)}</Text>
                </View>
                <View style={s.rowContent}>
                  <View style={s.rowTop}>
                    <Text style={s.rowName}>{item.username}</Text>
                    {lm?.timestamp && (
                      <Text style={s.rowTime}>{formatRelative(lm.timestamp)}</Text>
                    )}
                  </View>
                  {lm ? (
                    <Text style={s.rowLast} numberOfLines={1}>
                      {lm.senderId === user?.uid ? "You: " : ""}{lm.text || "Sent a photo"}
                    </Text>
                  ) : (
                    <Text style={s.rowLast}>Say hi!</Text>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
              </Pressable>
            );
          }}
          ItemSeparatorComponent={() => <View style={s.separator} />}
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 : 0 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>, insets: { top: number; bottom: number }) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: insets.top + 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.background,
    },
    headerTitle: {
      fontSize: 22,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      letterSpacing: -0.4,
    },
    headerBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.muted,
      alignItems: "center",
      justifyContent: "center",
    },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    emptyState: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 40 },
    emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    emptySub: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" },
    emptyBtn: {
      marginTop: 8,
      backgroundColor: colors.primary,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 12,
    },
    emptyBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" },
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: colors.background,
      gap: 12,
    },
    avatar: {
      width: 50,
      height: 50,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    avatarText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
    rowContent: { flex: 1, gap: 3 },
    rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    rowName: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    rowTime: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    rowLast: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    separator: { height: 1, backgroundColor: colors.border, marginLeft: 78 },
  });
