import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  Timestamp, addDoc, collection, deleteDoc, doc,
  onSnapshot, query, serverTimestamp, updateDoc, where
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, FlatList, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { db } from "@/lib/firebase";

interface Goal {
  id: string;
  userId: string;
  goal: string;
  date: string;
  status: "active" | "completed";
  createdAt: Timestamp | null;
}

const DAYS = ["S", "M", "T", "W", "T", "F", "S"];
const SUGGESTIONS = [
  "Drink 8 glasses of water",
  "Walk 20 minutes",
  "Read for 30 mins",
  "Call a loved one",
  "Meditate 10 mins",
  "Cook a healthy meal",
  "Write in journal",
  "Sleep 8 hours",
];

function getWeekDates() {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - today.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export default function GoalsScreen() {
  const { user } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const todayStr = new Date().toISOString().split("T")[0];
  const [selected, setSelected] = useState(todayStr);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [input, setInput] = useState("");
  const [adding, setAdding] = useState(false);
  const weekDates = getWeekDates();

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "goals"),
      where("userId", "==", user.uid),
      where("date", "==", selected)
    );
    return onSnapshot(q, (snap) => {
      setGoals(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Goal)));
    });
  }, [user, selected]);

  const addGoal = async (text?: string) => {
    const goalText = (text ?? input).trim();
    if (!goalText || !user || adding) return;
    setAdding(true);
    try {
      await addDoc(collection(db, "goals"), {
        userId: user.uid, goal: goalText, date: selected,
        status: "active", createdAt: serverTimestamp(),
      });
      if (!text) setInput("");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } finally { setAdding(false); }
  };

  const toggleGoal = async (goal: Goal) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await updateDoc(doc(db, "goals", goal.id), {
      status: goal.status === "completed" ? "active" : "completed",
    });
  };

  const deleteGoal = (id: string) => deleteDoc(doc(db, "goals", id));

  const completed = goals.filter((g) => g.status === "completed").length;
  const total = goals.length;
  const progress = total > 0 ? completed / total : 0;
  const active = goals.filter((g) => g.status === "active");
  const done = goals.filter((g) => g.status === "completed");
  const s = makeStyles(colors, insets);

  return (
    <View style={s.container}>
      <View style={[s.header, Platform.OS === "web" && { paddingTop: 67 }]}>
        <Text style={s.headerTitle}>Goals</Text>
        {total > 0 && (
          <Text style={s.headerCount}>{completed}/{total}</Text>
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Week calendar */}
        <View style={s.week}>
          {weekDates.map((date) => {
            const str = date.toISOString().split("T")[0];
            const isSel = str === selected;
            const isToday = str === todayStr;
            return (
              <TouchableOpacity
                key={str}
                style={[s.day, isSel && s.daySelected, isToday && !isSel && s.dayToday]}
                onPress={() => setSelected(str)}
              >
                <Text style={[s.dayLabel, isSel && s.dayLabelSelected]}>{DAYS[date.getDay()]}</Text>
                <Text style={[s.dayNum, isSel && s.dayNumSelected]}>{date.getDate()}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Progress */}
        {total > 0 && (
          <View style={s.progressCard}>
            <View style={s.progressRow}>
              <Text style={s.progressLabel}>Daily Progress</Text>
              <Text style={s.progressVal}>{Math.round(progress * 100)}%</Text>
            </View>
            <View style={s.progressTrack}>
              <View style={[s.progressFill, { width: `${progress * 100}%` as `${number}%` }]} />
            </View>
            {progress === 1 && total > 0 && (
              <Text style={s.progressDone}>All goals complete! Great job!</Text>
            )}
          </View>
        )}

        {/* Input */}
        <View style={s.inputRow}>
          <TextInput
            style={s.input}
            value={input}
            onChangeText={setInput}
            placeholder="Add a goal for today..."
            placeholderTextColor={colors.mutedForeground}
            onSubmitEditing={() => addGoal()}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={[s.addBtn, (!input.trim() || adding) && { opacity: 0.5 }]}
            onPress={() => addGoal()}
            disabled={!input.trim() || adding}
          >
            {adding ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="add" size={22} color="#fff" />}
          </TouchableOpacity>
        </View>

        {/* Suggestions */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.suggestions}>
          {SUGGESTIONS.filter((s2) => !goals.some((g) => g.goal === s2)).slice(0, 5).map((sug) => (
            <TouchableOpacity key={sug} style={s.chip} onPress={() => addGoal(sug)}>
              <Text style={s.chipText}>{sug}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Goals */}
        <View style={{ padding: 16, gap: 10, paddingBottom: Platform.OS === "web" ? 34 : 100 }}>
          {goals.length === 0 ? (
            <View style={s.empty}>
              <Ionicons name="flag-outline" size={40} color={colors.mutedForeground} />
              <Text style={s.emptyText}>No goals for this day</Text>
            </View>
          ) : (
            <>
              {active.map((goal) => <GoalRow key={goal.id} goal={goal} colors={colors} onToggle={toggleGoal} onDelete={deleteGoal} />)}
              {done.length > 0 && (
                <>
                  <View style={s.divider}><View style={s.dividerLine} /><Text style={s.dividerText}>Completed</Text><View style={s.dividerLine} /></View>
                  {done.map((goal) => <GoalRow key={goal.id} goal={goal} colors={colors} onToggle={toggleGoal} onDelete={deleteGoal} />)}
                </>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function GoalRow({ goal, colors, onToggle, onDelete }: {
  goal: Goal;
  colors: ReturnType<typeof useColors>;
  onToggle: (g: Goal) => void;
  onDelete: (id: string) => void;
}) {
  const done = goal.status === "completed";
  return (
    <View style={[gr.row, done && { opacity: 0.6 }, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <TouchableOpacity
        style={[gr.check, done && { backgroundColor: colors.primary, borderColor: colors.primary }]}
        onPress={() => onToggle(goal)}
      >
        {done && <Ionicons name="checkmark" size={14} color="#fff" />}
      </TouchableOpacity>
      <Text style={[gr.text, { color: colors.foreground }, done && gr.textDone]}>{goal.goal}</Text>
      <TouchableOpacity onPress={() => onDelete(goal.id)} hitSlop={8}>
        <Ionicons name="close" size={16} color={colors.mutedForeground} />
      </TouchableOpacity>
    </View>
  );
}

const gr = StyleSheet.create({
  row: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 14, borderRadius: 16, borderWidth: 1,
  },
  check: {
    width: 24, height: 24, borderRadius: 8, borderWidth: 2,
    borderColor: "#C2185B", alignItems: "center", justifyContent: "center",
  },
  text: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  textDone: { textDecorationLine: "line-through" },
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
    headerCount: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.primary },
    week: {
      flexDirection: "row", padding: 16, gap: 6,
    },
    day: {
      flex: 1, alignItems: "center", paddingVertical: 10,
      borderRadius: 14, gap: 4,
    },
    daySelected: { backgroundColor: colors.primary },
    dayToday: { backgroundColor: colors.primary + "1A", borderWidth: 1, borderColor: colors.primary + "44" },
    dayLabel: { fontSize: 10, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    dayLabelSelected: { color: "rgba(255,255,255,0.7)" },
    dayNum: { fontSize: 15, fontFamily: "Inter_700Bold", color: colors.foreground },
    dayNumSelected: { color: "#fff" },
    progressCard: {
      marginHorizontal: 16, marginBottom: 12,
      backgroundColor: colors.card, borderRadius: 16,
      borderWidth: 1, borderColor: colors.border, padding: 14, gap: 10,
    },
    progressRow: { flexDirection: "row", justifyContent: "space-between" },
    progressLabel: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.foreground },
    progressVal: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.primary },
    progressTrack: {
      height: 8, backgroundColor: colors.muted, borderRadius: 4, overflow: "hidden",
    },
    progressFill: {
      height: "100%", backgroundColor: colors.primary, borderRadius: 4,
    },
    progressDone: { fontSize: 12, fontFamily: "Inter_500Medium", color: colors.primary, textAlign: "center" },
    inputRow: { flexDirection: "row", marginHorizontal: 16, marginBottom: 10, gap: 10 },
    input: {
      flex: 1, backgroundColor: colors.card, borderRadius: 14,
      borderWidth: 1, borderColor: colors.border,
      paddingHorizontal: 14, paddingVertical: 12,
      fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground,
    },
    addBtn: {
      width: 46, height: 46, borderRadius: 14,
      backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
    },
    suggestions: { paddingHorizontal: 16, gap: 8, paddingBottom: 12 },
    chip: {
      backgroundColor: colors.muted, paddingHorizontal: 12, paddingVertical: 7,
      borderRadius: 20, borderWidth: 1, borderColor: colors.border,
    },
    chipText: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.foreground },
    empty: { alignItems: "center", justifyContent: "center", padding: 40, gap: 10 },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    divider: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 4 },
    dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
    dividerText: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
  });
