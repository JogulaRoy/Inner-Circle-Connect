import { useState, useEffect } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Check, Trash2, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

interface Goal {
  id: string;
  userId: string;
  goal: string;
  date: string;
  status: "active" | "completed";
  createdAt: Timestamp | null;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getWeekDates() {
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    return d;
  });
}

export default function GoalsPage() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [newGoal, setNewGoal] = useState("");
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [adding, setAdding] = useState(false);
  const weekDates = getWeekDates();

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "goals"), where("userId", "==", user.uid), where("date", "==", selectedDate));
    const unsub = onSnapshot(q, (snap) => {
      setGoals(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Goal)));
    });
    return unsub;
  }, [user, selectedDate]);

  const addGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoal.trim() || !user || adding) return;
    setAdding(true);
    try {
      await addDoc(collection(db, "goals"), {
        userId: user.uid,
        goal: newGoal.trim(),
        date: selectedDate,
        status: "active",
        createdAt: serverTimestamp(),
      });
      setNewGoal("");
    } finally {
      setAdding(false);
    }
  };

  const toggleGoal = async (goal: Goal) => {
    await updateDoc(doc(db, "goals", goal.id), {
      status: goal.status === "completed" ? "active" : "completed",
    });
  };

  const deleteGoal = async (id: string) => {
    await deleteDoc(doc(db, "goals", id));
  };

  const completed = goals.filter((g) => g.status === "completed").length;
  const total = goals.length;
  const progress = total > 0 ? (completed / total) * 100 : 0;

  const formatDayLabel = (date: Date) => {
    const today = new Date();
    if (date.toDateString() === today.toDateString()) return "Today";
    return DAYS[date.getDay()];
  };

  return (
    <div className="space-y-4">
      {/* Week Calendar */}
      <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Calendar size={16} className="text-purple-400" />
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">This Week</h2>
        </div>
        <div className="flex gap-1.5 justify-between">
          {weekDates.map((date) => {
            const dateStr = date.toISOString().split("T")[0];
            const isSelected = dateStr === selectedDate;
            const isToday = date.toDateString() === new Date().toDateString();
            return (
              <button
                key={dateStr}
                onClick={() => setSelectedDate(dateStr)}
                className={cn(
                  "flex-1 flex flex-col items-center py-2.5 rounded-2xl transition-all text-center",
                  isSelected
                    ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-sm"
                    : isToday
                    ? "bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300"
                    : "hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 dark:text-gray-400"
                )}
              >
                <span className="text-[9px] font-medium uppercase tracking-wide">{formatDayLabel(date)}</span>
                <span className={cn("text-sm font-bold mt-0.5", isSelected ? "text-white" : "")}>
                  {date.getDate()}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Progress */}
      {total > 0 && (
        <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-4 shadow-sm">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Daily Progress
            </span>
            <span className="text-sm font-bold text-purple-600 dark:text-purple-300">
              {completed}/{total} done
            </span>
          </div>
          <div className="h-2.5 bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-pink-400 to-purple-500 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          {completed === total && total > 0 && (
            <p className="text-xs text-center text-purple-500 dark:text-purple-300 mt-2 font-medium">
              All done! You're amazing 🎉
            </p>
          )}
        </div>
      )}

      {/* Add Goal */}
      <form onSubmit={addGoal} className="flex gap-2">
        <input
          type="text"
          value={newGoal}
          onChange={(e) => setNewGoal(e.target.value)}
          placeholder="Add a goal for this day..."
          className="flex-1 px-4 py-3 rounded-2xl bg-white/70 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400/40 shadow-sm transition-all"
        />
        <button
          type="submit"
          disabled={!newGoal.trim() || adding}
          className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
        >
          <Plus size={20} />
        </button>
      </form>

      {/* Goals List */}
      <div className="space-y-2">
        {goals.length === 0 && (
          <div className="text-center py-10">
            <div className="text-4xl mb-3">🎯</div>
            <p className="text-sm text-gray-400 dark:text-gray-500">No goals for this day yet</p>
            <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">What do you want to achieve?</p>
          </div>
        )}
        {goals.map((goal) => (
          <div
            key={goal.id}
            className={cn(
              "flex items-center gap-3 p-4 rounded-2xl border backdrop-blur-xl transition-all shadow-sm",
              goal.status === "completed"
                ? "bg-purple-50/60 dark:bg-purple-900/20 border-purple-100 dark:border-purple-800/30"
                : "bg-white/60 dark:bg-white/5 border-white/60 dark:border-white/10"
            )}
          >
            <button
              onClick={() => toggleGoal(goal)}
              className={cn(
                "w-6 h-6 rounded-lg border-2 flex items-center justify-center flex-shrink-0 transition-all",
                goal.status === "completed"
                  ? "bg-gradient-to-br from-pink-400 to-purple-500 border-transparent"
                  : "border-gray-300 dark:border-gray-600 hover:border-purple-400"
              )}
            >
              {goal.status === "completed" && <Check size={12} className="text-white" strokeWidth={3} />}
            </button>
            <span
              className={cn(
                "flex-1 text-sm",
                goal.status === "completed"
                  ? "line-through text-gray-400 dark:text-gray-500"
                  : "text-gray-700 dark:text-gray-300"
              )}
            >
              {goal.goal}
            </span>
            <button
              onClick={() => deleteGoal(goal.id)}
              className="text-gray-300 dark:text-gray-600 hover:text-red-400 dark:hover:text-red-400 transition-colors p-1"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
