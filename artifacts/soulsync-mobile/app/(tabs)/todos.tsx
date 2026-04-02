import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  Timestamp, addDoc, collection, deleteDoc, doc,
  onSnapshot, orderBy, query, serverTimestamp, updateDoc, where
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, Platform, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { db } from "@/lib/firebase";

interface Todo {
  id: string;
  userId: string;
  task: string;
  completed: boolean;
  createdAt: Timestamp | null;
}

const SUGGESTIONS = [
  "Reply to messages",
  "Buy groceries",
  "Do laundry",
  "Exercise 30 mins",
  "Check emails",
  "Water the plants",
  "Plan the week",
  "Call family",
];

export default function TodoScreen() {
  const { user } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [input, setInput] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "todos"), where("userId", "==", user.uid), orderBy("createdAt", "asc"));
    return onSnapshot(q, (snap) => {
      setTodos(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Todo)));
    });
  }, [user]);

  const addTodo = async (text?: string) => {
    const task = (text ?? input).trim();
    if (!task || !user || adding) return;
    setAdding(true);
    try {
      await addDoc(collection(db, "todos"), {
        userId: user.uid, task, completed: false, createdAt: serverTimestamp(),
      });
      if (!text) setInput("");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } finally { setAdding(false); }
  };

  const toggle = async (todo: Todo) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await updateDoc(doc(db, "todos", todo.id), { completed: !todo.completed });
  };

  const deleteTodo = (id: string) => deleteDoc(doc(db, "todos", id));

  const active = todos.filter((t) => !t.completed);
  const done = todos.filter((t) => t.completed);
  const progress = todos.length > 0 ? done.length / todos.length : 0;
  const s = makeStyles(colors, insets);

  return (
    <View style={s.container}>
      <View style={[s.header, Platform.OS === "web" && { paddingTop: 67 }]}>
        <Text style={s.headerTitle}>To-Do</Text>
        {todos.length > 0 && (
          <Text style={s.headerCount}>{done.length}/{todos.length}</Text>
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {todos.length > 0 && (
          <View style={s.progressCard}>
            <View style={s.progressTrack}>
              <View style={[s.progressFill, { width: `${progress * 100}%` as `${number}%` }]} />
            </View>
            {progress === 1 && <Text style={s.progressDone}>Everything done! Great work!</Text>}
          </View>
        )}

        {/* Input */}
        <View style={s.inputRow}>
          <TextInput
            style={s.input}
            value={input}
            onChangeText={setInput}
            placeholder="What needs doing?"
            placeholderTextColor={colors.mutedForeground}
            onSubmitEditing={() => addTodo()}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={[s.addBtn, (!input.trim() || adding) && { opacity: 0.5 }]}
            onPress={() => addTodo()}
            disabled={!input.trim() || adding}
          >
            {adding ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="add" size={22} color="#fff" />}
          </TouchableOpacity>
        </View>

        {/* Suggestions */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.suggestions}>
          {SUGGESTIONS.filter((s2) => !todos.some((t) => t.task === s2)).slice(0, 5).map((sug) => (
            <TouchableOpacity key={sug} style={s.chip} onPress={() => addTodo(sug)}>
              <Text style={s.chipText}>{sug}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={{ padding: 16, gap: 10, paddingBottom: Platform.OS === "web" ? 34 : 100 }}>
          {todos.length === 0 ? (
            <View style={s.empty}>
              <Ionicons name="checkmark-circle-outline" size={44} color={colors.mutedForeground} />
              <Text style={s.emptyTitle}>No tasks yet</Text>
              <Text style={s.emptySub}>Add something to get started</Text>
            </View>
          ) : (
            <>
              {active.map((todo) => (
                <TodoRow key={todo.id} todo={todo} colors={colors} onToggle={toggle} onDelete={deleteTodo} />
              ))}
              {done.length > 0 && (
                <>
                  <View style={s.divider}>
                    <View style={s.dividerLine} />
                    <Text style={s.dividerText}>Done ({done.length})</Text>
                    <View style={s.dividerLine} />
                  </View>
                  {done.map((todo) => (
                    <TodoRow key={todo.id} todo={todo} colors={colors} onToggle={toggle} onDelete={deleteTodo} />
                  ))}
                </>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function TodoRow({ todo, colors, onToggle, onDelete }: {
  todo: Todo;
  colors: ReturnType<typeof useColors>;
  onToggle: (t: Todo) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <View style={[tr.row, { backgroundColor: colors.card, borderColor: colors.border }, todo.completed && { opacity: 0.6 }]}>
      <TouchableOpacity
        style={[tr.check, todo.completed && { backgroundColor: colors.primary, borderColor: colors.primary }]}
        onPress={() => onToggle(todo)}
      >
        {todo.completed && <Ionicons name="checkmark" size={14} color="#fff" />}
      </TouchableOpacity>
      <Text style={[tr.text, { color: colors.foreground }, todo.completed && tr.textDone]} numberOfLines={2}>
        {todo.task}
      </Text>
      <TouchableOpacity onPress={() => onDelete(todo.id)} hitSlop={8}>
        <Ionicons name="close" size={16} color={colors.mutedForeground} />
      </TouchableOpacity>
    </View>
  );
}

const tr = StyleSheet.create({
  row: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 14, borderRadius: 16, borderWidth: 1,
  },
  check: {
    width: 24, height: 24, borderRadius: 8, borderWidth: 2,
    borderColor: "#C2185B", alignItems: "center", justifyContent: "center", flexShrink: 0,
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
    progressCard: { marginHorizontal: 16, marginTop: 12, marginBottom: 4, gap: 6 },
    progressTrack: { height: 6, backgroundColor: colors.muted, borderRadius: 3, overflow: "hidden" },
    progressFill: { height: "100%", backgroundColor: colors.primary, borderRadius: 3 },
    progressDone: { fontSize: 12, fontFamily: "Inter_500Medium", color: colors.primary, textAlign: "center" },
    inputRow: { flexDirection: "row", margin: 16, gap: 10 },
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
    empty: { alignItems: "center", justifyContent: "center", padding: 40, gap: 8 },
    emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    emptySub: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" },
    divider: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 4 },
    dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
    dividerText: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
  });
