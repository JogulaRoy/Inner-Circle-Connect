import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { QRCodeSVG } from "qrcode.react";
import {
  addDoc, arrayRemove, arrayUnion, collection, doc,
  getDocs, getDoc, limit, onSnapshot, query,
  serverTimestamp, updateDoc, where
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, Modal, Platform,
  Share, StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { db } from "@/lib/firebase";
import { avatarColor, getInitials } from "@/lib/utils";

interface UserResult { uid: string; username: string; email: string; friends: string[]; }
interface FriendRequest {
  id: string; fromUid: string; fromUsername: string; toUid: string; status: string;
}

type Tab = "friends" | "requests" | "search" | "invite";

export default function FriendsScreen() {
  const { user, userProfile } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isDark = colors.background === "#140509";
  const [tab, setTab] = useState<Tab>("friends");
  const [friends, setFriends] = useState<UserResult[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<FriendRequest[]>([]);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<UserResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    if (!userProfile?.friends?.length) { setFriends([]); return; }
    const load = async () => {
      const results: UserResult[] = [];
      for (const fid of userProfile.friends) {
        try {
          const snap = await getDoc(doc(db, "users", fid));
          if (snap.exists()) results.push(snap.data() as UserResult);
        } catch { /* ignore */ }
      }
      setFriends(results);
    };
    load();
  }, [userProfile?.friends]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "friendRequests"), where("toUid", "==", user.uid), where("status", "==", "pending"));
    return onSnapshot(q, (snap) => setRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() } as FriendRequest))));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "friendRequests"), where("fromUid", "==", user.uid), where("status", "==", "pending"));
    return onSnapshot(q, (snap) => setSentRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() } as FriendRequest))));
  }, [user]);

  const handleSearch = async () => {
    const q = search.trim();
    if (!q || !user) return;
    setSearching(true);
    setSearchError("");
    setSearchResults([]);
    setTab("search");
    try {
      const exactQ = query(collection(db, "users"), where("username", "==", q), limit(10));
      const prefixQ = query(collection(db, "users"), where("username", ">=", q), where("username", "<=", q + "\uf8ff"), limit(10));
      const [es, ps] = await Promise.all([getDocs(exactQ), getDocs(prefixQ)]);
      const seen = new Set<string>();
      const results: UserResult[] = [];
      for (const d of [...es.docs, ...ps.docs]) {
        const data = d.data() as UserResult;
        if (!seen.has(data.uid) && data.uid !== user.uid) {
          seen.add(data.uid);
          results.push(data);
        }
      }
      setSearchResults(results);
      if (results.length === 0) setSearchError("No users found with that username.");
    } catch {
      setSearchError("Search failed. Check your Firestore rules.");
    } finally { setSearching(false); }
  };

  const sendRequest = async (target: UserResult) => {
    if (!user || !userProfile) return;
    setActionLoading(target.uid);
    try {
      const existing = query(collection(db, "friendRequests"), where("fromUid", "==", user.uid), where("toUid", "==", target.uid));
      const snap = await getDocs(existing);
      if (!snap.empty) { Alert.alert("Already sent", "You already sent a request to this user."); return; }
      await addDoc(collection(db, "friendRequests"), {
        fromUid: user.uid, fromUsername: userProfile.username,
        toUid: target.uid, toUsername: target.username,
        status: "pending", timestamp: serverTimestamp(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Request sent!", `Friend request sent to @${target.username}`);
    } finally { setActionLoading(null); }
  };

  const acceptRequest = async (req: FriendRequest) => {
    if (!user) return;
    setActionLoading(req.id);
    try {
      await updateDoc(doc(db, "friendRequests", req.id), { status: "accepted" });
      await updateDoc(doc(db, "users", user.uid), { friends: arrayUnion(req.fromUid) });
      await updateDoc(doc(db, "users", req.fromUid), { friends: arrayUnion(user.uid) });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally { setActionLoading(null); }
  };

  const rejectRequest = async (req: FriendRequest) => {
    setActionLoading(req.id);
    try {
      await updateDoc(doc(db, "friendRequests", req.id), { status: "rejected" });
    } finally { setActionLoading(null); }
  };

  const removeFriend = (friendUid: string) => {
    Alert.alert("Remove friend", "Remove this friend?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove", style: "destructive", onPress: async () => {
          if (!user) return;
          await updateDoc(doc(db, "users", user.uid), { friends: arrayRemove(friendUid) });
          await updateDoc(doc(db, "users", friendUid), { friends: arrayRemove(user.uid) });
          setFriends((p) => p.filter((f) => f.uid !== friendUid));
        }
      },
    ]);
  };

  const shareInvite = async () => {
    const link = `Hey, I'm on SoulSync! My username is @${userProfile?.username}. Join me!`;
    try {
      if (Platform.OS !== "web") {
        await Share.share({ message: link });
      } else {
        await navigator.clipboard.writeText(link);
        Alert.alert("Copied!", "Invite message copied to clipboard");
      }
    } catch { /* ignore */ }
  };

  const isFriend = (uid: string) => userProfile?.friends?.includes(uid) ?? false;
  const hasSent = (uid: string) => sentRequests.some((r) => r.toUid === uid);
  const s = makeStyles(colors, insets);

  return (
    <View style={s.container}>
      <View style={[s.header, Platform.OS === "web" && { paddingTop: 67 }]}>
        <Text style={s.headerTitle}>Friends</Text>
        <TouchableOpacity style={s.inviteBtn} onPress={shareInvite}>
          <Ionicons name="share-outline" size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Search bar */}
      <View style={s.searchRow}>
        <TextInput
          style={s.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search by username..."
          placeholderTextColor={colors.mutedForeground}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
          autoCapitalize="none"
        />
        <TouchableOpacity style={s.searchBtn} onPress={handleSearch} disabled={searching || !search.trim()}>
          {searching ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="search" size={18} color="#fff" />}
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={s.tabBar}>
        {([
          { id: "friends" as Tab, label: "Friends", count: friends.length },
          { id: "requests" as Tab, label: "Requests", count: requests.length },
          { id: "search" as Tab, label: "Search" },
          { id: "invite" as Tab, label: "Invite" },
        ] as { id: Tab; label: string; count?: number }[]).map((t) => (
          <TouchableOpacity
            key={t.id}
            style={[s.tabBtn, tab === t.id && s.tabBtnActive]}
            onPress={() => setTab(t.id)}
          >
            <Text style={[s.tabText, tab === t.id && s.tabTextActive]}>{t.label}</Text>
            {!!t.count && t.count > 0 && (
              <View style={[s.badge, tab === t.id && { backgroundColor: "rgba(255,255,255,0.3)" }]}>
                <Text style={s.badgeText}>{t.count}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {tab === "friends" && (
        friends.length === 0 ? (
          <View style={s.empty}>
            <Ionicons name="people-outline" size={48} color={colors.mutedForeground} />
            <Text style={s.emptyTitle}>No friends yet</Text>
            <Text style={s.emptySub}>Search for someone or invite them</Text>
          </View>
        ) : (
          <FlatList
            data={friends}
            keyExtractor={(item) => item.uid}
            renderItem={({ item }) => (
              <UserRow
                user={item} colors={colors} isDark={isDark}
                action={
                  <TouchableOpacity onPress={() => removeFriend(item.uid)} hitSlop={8}>
                    <Ionicons name="person-remove-outline" size={20} color={colors.mutedForeground} />
                  </TouchableOpacity>
                }
              />
            )}
            contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: Platform.OS === "web" ? 34 : 16 }}
            showsVerticalScrollIndicator={false}
          />
        )
      )}

      {tab === "requests" && (
        requests.length === 0 ? (
          <View style={s.empty}>
            <Ionicons name="notifications-outline" size={48} color={colors.mutedForeground} />
            <Text style={s.emptyTitle}>No pending requests</Text>
            <Text style={s.emptySub}>When someone adds you, it shows up here</Text>
          </View>
        ) : (
          <FlatList
            data={requests}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={[s.requestRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[s.reqAvatar, { backgroundColor: avatarColor(item.fromUid, isDark)[0] }]}>
                  <Text style={s.reqAvatarText}>{getInitials(item.fromUsername)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.reqName, { color: colors.foreground }]}>{item.fromUsername}</Text>
                  <Text style={[s.reqSub, { color: colors.mutedForeground }]}>Wants to connect</Text>
                </View>
                <TouchableOpacity
                  style={s.acceptBtn}
                  onPress={() => acceptRequest(item)}
                  disabled={actionLoading === item.id}
                >
                  {actionLoading === item.id ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="checkmark" size={18} color="#fff" />}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.rejectBtn, { backgroundColor: colors.muted }]}
                  onPress={() => rejectRequest(item)}
                  disabled={actionLoading === item.id}
                >
                  <Ionicons name="close" size={18} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>
            )}
            contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: Platform.OS === "web" ? 34 : 16 }}
            showsVerticalScrollIndicator={false}
          />
        )
      )}

      {tab === "search" && (
        <View style={{ flex: 1 }}>
          {searchError ? (
            <View style={s.errorBox}>
              <Ionicons name="warning-outline" size={16} color="#F59E0B" />
              <Text style={[s.errorText, { color: colors.foreground }]}>{searchError}</Text>
            </View>
          ) : searchResults.length === 0 && !searching ? (
            <View style={s.empty}>
              <Ionicons name="search-outline" size={48} color={colors.mutedForeground} />
              <Text style={s.emptyTitle}>Search for friends</Text>
              <Text style={s.emptySub}>Type a username above</Text>
            </View>
          ) : (
            <FlatList
              data={searchResults}
              keyExtractor={(item) => item.uid}
              renderItem={({ item }) => {
                const already = isFriend(item.uid);
                const sent = hasSent(item.uid);
                return (
                  <UserRow
                    user={item} colors={colors} isDark={isDark}
                    action={
                      already ? (
                        <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                      ) : sent ? (
                        <Text style={[s.sentText, { color: colors.mutedForeground }]}>Sent</Text>
                      ) : (
                        <TouchableOpacity
                          style={s.addBtn}
                          onPress={() => sendRequest(item)}
                          disabled={actionLoading === item.uid}
                        >
                          {actionLoading === item.uid
                            ? <ActivityIndicator size="small" color="#fff" />
                            : <Ionicons name="person-add-outline" size={16} color="#fff" />}
                        </TouchableOpacity>
                      )
                    }
                  />
                );
              }}
              contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: Platform.OS === "web" ? 34 : 16 }}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      )}

      {tab === "invite" && (
        <View style={s.inviteContainer}>
          <View style={[s.qrCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[s.qrTitle, { color: colors.foreground }]}>Your invite QR</Text>
            <Text style={[s.qrSub, { color: colors.mutedForeground }]}>Friends scan this to find you</Text>
            <View style={s.qrBox}>
              {Platform.OS === "web" ? (
                <QRCodeSVG value={`soulsync://user/${userProfile?.username}`} size={180} bgColor="#fff" fgColor="#C2185B" />
              ) : (
                <View style={{ width: 180, height: 180, alignItems: "center", justifyContent: "center", backgroundColor: colors.muted, borderRadius: 16 }}>
                  <Ionicons name="qr-code-outline" size={80} color={colors.primary} />
                </View>
              )}
            </View>
            <View style={[s.usernameChip, { backgroundColor: colors.primary + "15" }]}>
              <Text style={[s.usernameAt, { color: colors.primary }]}>@</Text>
              <Text style={[s.usernameText, { color: colors.primary }]}>{userProfile?.username}</Text>
            </View>
          </View>
          <TouchableOpacity style={[s.shareBtn, { backgroundColor: colors.primary }]} onPress={shareInvite}>
            <Ionicons name="share-outline" size={18} color="#fff" />
            <Text style={s.shareBtnText}>Share your username</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function UserRow({ user: u, colors, isDark, action }: {
  user: UserResult; colors: ReturnType<typeof useColors>; isDark: boolean; action: React.ReactNode;
}) {
  const ac = avatarColor(u.uid, isDark);
  return (
    <View style={[ur.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[ur.avatar, { backgroundColor: ac[0] }]}>
        <Text style={ur.avatarText}>{getInitials(u.username)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[ur.name, { color: colors.foreground }]}>{u.username}</Text>
        <Text style={[ur.email, { color: colors.mutedForeground }]} numberOfLines={1}>{u.email}</Text>
      </View>
      {action}
    </View>
  );
}

const ur = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 16, borderWidth: 1, gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  email: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
});

const makeStyles = (colors: ReturnType<typeof useColors>, insets: { top: number }) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 12,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground, letterSpacing: -0.4 },
    inviteBtn: {
      width: 36, height: 36, borderRadius: 11, backgroundColor: colors.muted,
      alignItems: "center", justifyContent: "center",
    },
    searchRow: { flexDirection: "row", margin: 16, marginBottom: 8, gap: 10 },
    searchInput: {
      flex: 1, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1,
      borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 12,
      fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground,
    },
    searchBtn: {
      width: 46, height: 46, borderRadius: 14, backgroundColor: colors.primary,
      alignItems: "center", justifyContent: "center",
    },
    tabBar: { flexDirection: "row", marginHorizontal: 16, marginBottom: 8, gap: 6 },
    tabBtn: {
      flexDirection: "row", alignItems: "center", gap: 4,
      paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12,
      backgroundColor: colors.muted,
    },
    tabBtnActive: { backgroundColor: colors.primary },
    tabText: { fontSize: 12, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    tabTextActive: { color: "#fff", fontFamily: "Inter_600SemiBold" },
    badge: {
      backgroundColor: "rgba(194,24,91,0.2)", borderRadius: 8,
      paddingHorizontal: 5, paddingVertical: 1, minWidth: 18, alignItems: "center",
    },
    badgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#fff" },
    empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 40 },
    emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    emptySub: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" },
    requestRow: { flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 16, borderWidth: 1, gap: 12 },
    reqAvatar: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    reqAvatarText: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" },
    reqName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
    reqSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
    acceptBtn: {
      width: 36, height: 36, borderRadius: 11, backgroundColor: "#C2185B",
      alignItems: "center", justifyContent: "center",
    },
    rejectBtn: {
      width: 36, height: 36, borderRadius: 11,
      alignItems: "center", justifyContent: "center",
    },
    errorBox: {
      flexDirection: "row", alignItems: "flex-start", gap: 10,
      margin: 16, padding: 14, backgroundColor: "#F59E0B22",
      borderRadius: 14, borderWidth: 1, borderColor: "#F59E0B44",
    },
    errorText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
    addBtn: {
      width: 36, height: 36, borderRadius: 11, backgroundColor: "#C2185B",
      alignItems: "center", justifyContent: "center",
    },
    sentText: { fontSize: 12, fontFamily: "Inter_500Medium" },
    inviteContainer: { flex: 1, padding: 16, gap: 16, alignItems: "center" },
    qrCard: {
      width: "100%", borderRadius: 24, borderWidth: 1, padding: 24,
      alignItems: "center", gap: 10,
    },
    qrTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
    qrSub: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
    qrBox: {
      width: 200, height: 200, backgroundColor: "#fff",
      borderRadius: 16, alignItems: "center", justifyContent: "center",
      padding: 10,
    },
    usernameChip: {
      flexDirection: "row", alignItems: "center", gap: 2,
      paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    },
    usernameAt: { fontSize: 18, fontFamily: "Inter_700Bold" },
    usernameText: { fontSize: 18, fontFamily: "Inter_700Bold" },
    shareBtn: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16,
      width: "100%", justifyContent: "center",
    },
    shareBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" },
  });
