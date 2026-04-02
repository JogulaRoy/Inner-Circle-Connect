import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { doc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useState } from "react";
import {
  ActivityIndicator, Alert, Image, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { db, storage } from "@/lib/firebase";
import { getInitials } from "@/lib/utils";

export default function ProfileScreen() {
  const { user, userProfile, logout } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(userProfile?.username ?? "");
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(user?.photoURL ?? null);

  const handleSave = async () => {
    if (!user || !displayName.trim()) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "users", user.uid), {
        username: displayName.trim().toLowerCase(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setEditing(false);
    } catch {
      Alert.alert("Error", "Failed to save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const pickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") { Alert.alert("Permission needed", "Allow photo access to set a profile picture."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });
    if (result.canceled || !result.assets[0] || !user) return;
    setUploadingPhoto(true);
    try {
      const asset = result.assets[0];
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const storageRef = ref(storage, `avatars/${user.uid}.jpg`);
      await uploadBytes(storageRef, blob);
      const url = await getDownloadURL(storageRef);
      await updateDoc(doc(db, "users", user.uid), { photoUrl: url });
      setPhotoUrl(url);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Error", "Failed to upload photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out", style: "destructive", onPress: async () => {
          await logout();
          router.replace("/auth");
        }
      },
    ]);
  };

  const stats = [
    { label: "Friends", value: userProfile?.friends?.length ?? 0, icon: "heart" as const },
  ];

  const s = makeStyles(colors, insets);
  const initials = getInitials(userProfile?.username ?? user?.email ?? "?");

  return (
    <View style={s.container}>
      <View style={[s.header, Platform.OS === "web" && { paddingTop: 67 }]}>
        <Text style={s.headerTitle}>Profile</Text>
        <TouchableOpacity
          style={[s.editBtn, editing && { backgroundColor: colors.primary }]}
          onPress={() => { if (editing) handleSave(); else setEditing(true); }}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name={editing ? "checkmark" : "pencil-outline"} size={16} color={editing ? "#fff" : colors.primary} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 : 100 }}>
        {/* Hero */}
        <LinearGradient
          colors={["#3D0020", "#1E0030"]}
          style={s.hero}
        >
          <TouchableOpacity style={s.avatarWrap} onPress={pickPhoto} disabled={uploadingPhoto}>
            {photoUrl ? (
              <Image source={{ uri: photoUrl }} style={s.avatarImg} />
            ) : (
              <LinearGradient colors={["#E91E8C", "#7B52AB"]} style={s.avatarGrad}>
                <Text style={s.avatarText}>{initials}</Text>
              </LinearGradient>
            )}
            <View style={s.avatarEditBadge}>
              {uploadingPhoto ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="camera" size={12} color="#fff" />
              )}
            </View>
          </TouchableOpacity>

          {editing ? (
            <TextInput
              style={s.nameInput}
              value={displayName}
              onChangeText={setDisplayName}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="username"
              placeholderTextColor="rgba(255,255,255,0.3)"
              maxLength={30}
            />
          ) : (
            <Text style={s.heroName}>@{userProfile?.username ?? "—"}</Text>
          )}
          <Text style={s.heroEmail}>{user?.email}</Text>

          {/* Stats row */}
          <View style={s.statsRow}>
            {stats.map((stat) => (
              <View key={stat.label} style={s.stat}>
                <Text style={s.statVal}>{stat.value}</Text>
                <Text style={s.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        {/* Info cards */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>Account</Text>
          <View style={[s.card, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <InfoRow icon="mail-outline" label="Email" value={user?.email ?? "—"} colors={colors} />
            <View style={s.divider} />
            <InfoRow icon="person-outline" label="Username" value={`@${userProfile?.username ?? "—"}`} colors={colors} />
            <View style={s.divider} />
            <InfoRow icon="people-outline" label="Friends" value={String(userProfile?.friends?.length ?? 0)} colors={colors} />
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionLabel}>App</Text>
          <View style={[s.card, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <TouchableOpacity style={s.infoRow} onPress={() => router.push("/(tabs)/friends")}>
              <View style={[s.iconWrap, { backgroundColor: colors.primary + "18" }]}>
                <Ionicons name="person-add-outline" size={16} color={colors.primary} />
              </View>
              <Text style={[s.infoLabel, { color: colors.foreground }]}>Add Friends</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
            <View style={s.divider} />
            <TouchableOpacity style={s.infoRow} onPress={() => router.push("/(tabs)/friends")}>
              <View style={[s.iconWrap, { backgroundColor: colors.secondary + "22" }]}>
                <Ionicons name="qr-code-outline" size={16} color={colors.secondary} />
              </View>
              <Text style={[s.infoLabel, { color: colors.foreground }]}>Share Invite</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Sign out */}
        <View style={[s.section, { marginTop: 8 }]}>
          <TouchableOpacity style={[s.logoutBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={18} color="#EF4444" />
            <Text style={s.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        <Text style={[s.version, { color: colors.mutedForeground }]}>SoulSync v1.0 · Made with love</Text>
      </ScrollView>
    </View>
  );
}

function InfoRow({ icon, label, value, colors }: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={ir.row}>
      <View style={[ir.iconWrap, { backgroundColor: colors.muted }]}>
        <Ionicons name={icon} size={15} color={colors.mutedForeground} />
      </View>
      <Text style={[ir.label, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[ir.value, { color: colors.foreground }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const ir = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 13, paddingHorizontal: 16, gap: 12 },
  iconWrap: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  value: { fontSize: 13, fontFamily: "Inter_500Medium", maxWidth: 180 },
});

const makeStyles = (colors: ReturnType<typeof useColors>, insets: { top: number }) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 12,
      borderBottomWidth: 1, borderBottomColor: colors.border,
      backgroundColor: colors.background,
    },
    headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground, letterSpacing: -0.4 },
    editBtn: {
      width: 36, height: 36, borderRadius: 11,
      borderWidth: 1, borderColor: colors.primary,
      alignItems: "center", justifyContent: "center",
    },
    hero: {
      alignItems: "center",
      paddingTop: 32,
      paddingBottom: 28,
      paddingHorizontal: 24,
      gap: 6,
    },
    avatarWrap: { position: "relative", marginBottom: 4 },
    avatarImg: { width: 88, height: 88, borderRadius: 26, borderWidth: 3, borderColor: "#E91E8C" },
    avatarGrad: {
      width: 88, height: 88, borderRadius: 26,
      alignItems: "center", justifyContent: "center",
      shadowColor: "#E91E8C", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 8,
    },
    avatarText: { fontSize: 30, fontFamily: "Inter_700Bold", color: "#fff" },
    avatarEditBadge: {
      position: "absolute", bottom: 0, right: 0,
      width: 26, height: 26, borderRadius: 9,
      backgroundColor: "#E91E8C",
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, borderColor: "#1E0030",
    },
    heroName: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff", letterSpacing: -0.3 },
    heroEmail: { fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.5)" },
    nameInput: {
      fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff",
      borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.3)",
      paddingVertical: 4, paddingHorizontal: 8, minWidth: 160, textAlign: "center",
    },
    statsRow: { flexDirection: "row", gap: 32, marginTop: 12 },
    stat: { alignItems: "center", gap: 2 },
    statVal: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff" },
    statLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.5)" },
    section: { paddingHorizontal: 16, paddingTop: 20, gap: 8 },
    sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.8, paddingHorizontal: 4 },
    card: { borderRadius: 18, borderWidth: 1, overflow: "hidden" },
    divider: { height: 1, backgroundColor: colors.border, marginLeft: 62 },
    infoRow: { flexDirection: "row", alignItems: "center", paddingVertical: 13, paddingHorizontal: 16, gap: 12 },
    iconWrap: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    infoLabel: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
    logoutBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center",
      gap: 10, padding: 16, borderRadius: 18, borderWidth: 1,
    },
    logoutText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#EF4444" },
    version: { textAlign: "center", fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 20, marginBottom: 8 },
  });
