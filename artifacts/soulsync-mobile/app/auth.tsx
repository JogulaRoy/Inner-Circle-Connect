import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Platform,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { firebaseConfigured } from "@/lib/firebase";

type Mode = "login" | "signup";

export default function AuthScreen() {
  const { login, signup } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async () => {
    setError("");
    if (!email.trim() || !password.trim()) { setError("Please fill in all fields"); return; }
    if (mode === "signup" && !username.trim()) { setError("Username is required"); return; }
    if (mode === "signup" && username.includes(" ")) { setError("Username cannot contain spaces"); return; }
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else {
        await signup(email.trim(), password, username.trim());
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (msg.includes("user-not-found") || msg.includes("wrong-password") || msg.includes("invalid-credential")) {
        setError("Invalid email or password");
      } else if (msg.includes("email-already-in-use")) {
        setError("Email already registered. Sign in instead.");
      } else if (msg.includes("weak-password")) {
        setError("Password must be at least 6 characters");
      } else {
        setError(msg || "Something went wrong");
      }
    } finally {
      setLoading(false);
    }
  };

  const s = styles(colors);

  return (
    <LinearGradient colors={["#3D0020", "#1E0030", "#0D0011"]} style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={[s.container, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo */}
          <View style={s.logoArea}>
            <LinearGradient
              colors={["#E91E8C", "#7B52AB"]}
              style={s.logoIcon}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            >
              <Ionicons name="heart" size={32} color="#fff" />
            </LinearGradient>
            <Text style={s.logoTitle}>SoulSync</Text>
            <Text style={s.logoSub}>Your private space with loved ones</Text>
          </View>

          {/* Firebase setup banner */}
          {!firebaseConfigured && (
            <View style={s.setupBanner}>
              <Ionicons name="settings-outline" size={16} color="#F59E0B" />
              <Text style={s.setupText}>
                Add your Firebase credentials as environment secrets:{"\n"}
                EXPO_PUBLIC_FIREBASE_API_KEY{"\n"}
                EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN{"\n"}
                EXPO_PUBLIC_FIREBASE_PROJECT_ID{"\n"}
                EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET{"\n"}
                EXPO_PUBLIC_FIREBASE_APP_ID
              </Text>
            </View>
          )}

          {/* Card */}
          <View style={s.card}>
            {/* Tabs */}
            <View style={s.tabRow}>
              <TouchableOpacity
                style={[s.tab, mode === "login" && s.tabActive]}
                onPress={() => { setMode("login"); setError(""); }}
              >
                <Text style={[s.tabText, mode === "login" && s.tabTextActive]}>Sign In</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.tab, mode === "signup" && s.tabActive]}
                onPress={() => { setMode("signup"); setError(""); }}
              >
                <Text style={[s.tabText, mode === "signup" && s.tabTextActive]}>Sign Up</Text>
              </TouchableOpacity>
            </View>

            {/* Fields */}
            <View style={s.fields}>
              {mode === "signup" && (
                <View style={s.inputWrap}>
                  <Ionicons name="person-outline" size={16} color="#9A7A85" style={s.inputIcon} />
                  <TextInput
                    style={s.input}
                    placeholder="Username (no spaces)"
                    placeholderTextColor="#9A7A85"
                    value={username}
                    onChangeText={setUsername}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                  />
                </View>
              )}
              <View style={s.inputWrap}>
                <Ionicons name="mail-outline" size={16} color="#9A7A85" style={s.inputIcon} />
                <TextInput
                  style={s.input}
                  placeholder="Email address"
                  placeholderTextColor="#9A7A85"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoCorrect={false}
                  returnKeyType="next"
                />
              </View>
              <View style={s.inputWrap}>
                <Ionicons name="lock-closed-outline" size={16} color="#9A7A85" style={s.inputIcon} />
                <TextInput
                  style={[s.input, { flex: 1 }]}
                  placeholder="Password"
                  placeholderTextColor="#9A7A85"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 4 }}>
                  <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={16} color="#9A7A85" />
                </TouchableOpacity>
              </View>
            </View>

            {error ? (
              <View style={s.errorBox}>
                <Ionicons name="alert-circle-outline" size={14} color="#EF4444" />
                <Text style={s.errorText}>{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[s.btn, loading && s.btnDisabled]}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={["#E91E8C", "#7B52AB"]}
                style={s.btnGradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={s.btnText}>{mode === "login" ? "Welcome back" : "Join SoulSync"}</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <Text style={s.footer}>You are not alone</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 28,
  },
  logoArea: {
    alignItems: "center",
    gap: 10,
  },
  logoIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#E91E8C",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  logoTitle: {
    fontSize: 32,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },
  logoSub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.5)",
    textAlign: "center",
  },
  card: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: 24,
    gap: 20,
  },
  tabRow: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  tabActive: {
    backgroundColor: "rgba(233,30,140,0.3)",
    borderWidth: 1,
    borderColor: "rgba(233,30,140,0.4)",
  },
  tabText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.4)",
  },
  tabTextActive: {
    color: "#FFFFFF",
    fontFamily: "Inter_600SemiBold",
  },
  fields: { gap: 12 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  inputIcon: { marginRight: 10 },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#FFFFFF",
    paddingVertical: 14,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(239,68,68,0.15)",
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#EF4444",
    flex: 1,
  },
  btn: {
    borderRadius: 16,
    overflow: "hidden",
  },
  btnDisabled: { opacity: 0.6 },
  btnGradient: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#FFFFFF",
    letterSpacing: 0.2,
  },
  footer: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.25)",
    textAlign: "center",
  },
  setupBanner: {
    width: "100%",
    backgroundColor: "rgba(245,158,11,0.15)",
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.4)",
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
  },
  setupText: {
    flex: 1,
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.7)",
    lineHeight: 17,
  },
});
