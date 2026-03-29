import { useState, useEffect } from "react";
import {
  collection, addDoc, updateDoc, deleteDoc, doc,
  query, where, onSnapshot, serverTimestamp, Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Check, Trash2, Target } from "lucide-react";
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

const GOAL_SUGGESTIONS = [
  "Drink 8 glasses of water 💧",
  "Go for a 20-min walk 🚶",
  "Read for 30 minutes 📚",
  "Call a loved one ❤️",
  "Meditate for 10 mins 🧘",
  "Cook a healthy meal 🥗",
  "Write in my journal ✍️",
  "Get 8 hours of sleep 😴",
];

export default function GoalsPage() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [newGoal, setNewGoal] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [adding, setAdding] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const weekDates = getWeekDates();

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "goals"),
      where("userId", "==", user.uid),
      where("date", "==", selectedDate)
    );
    return onSnapshot(q, (snap) => {
      setGoals(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Goal)));
    });
  }, [user, selectedDate]);

  const addGoal = async (text?: string) => {
    const goalText = (text ?? newGoal).trim();
    if (!goalText || !user || adding) return;
    setAdding(true);
    setShowSuggestions(false);
    try {
      await addDoc(collection(db, "goals"), {
        userId: user.uid,
        goal: goalText,
        date: selectedDate,
        status: "active",
        createdAt: serverTimestamp(),
      });
      if (!text) setNewGoal("");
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

  const isToday = (date: Date) => date.toDateString() === new Date().toDateString();
  const isSelected = (date: Date) => date.toISOString().split("T")[0] === selectedDate;

  return (
    <div className="space-y-4">
      {/* Week Calendar */}
      <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-4 shadow-sm">
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
          This Week
        </p>
        <div className="grid grid-cols-7 gap-1">
          {weekDates.map((date) => {
            const dateStr = date.toISOString().split("T")[0];
            const sel = isSelected(date);
            const today = isToday(date);
            return (
              <button
                key={dateStr}
                onClick={() => setSelectedDate(dateStr)}
                className={cn(
                  "flex flex-col items-center py-2.5 rounded-2xl transition-all text-center",
                  sel
                    ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-md scale-105"
                    : today
                    ? "bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300 ring-1 ring-purple-200 dark:ring-purple-700"
                    : "hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 dark:text-gray-400"
                )}
              >
                <span className="text-[9px] font-semibold uppercase tracking-wide">
                  {today && !sel ? "Today" : DAYS[date.getDay()]}
                </span>
                <span className="text-sm font-bold mt-0.5">{date.getDate()}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Progress bar */}
      {total > 0 && (
        <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-white/10 px-4 py-3 shadow-sm">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">Daily Progress</span>
            <span className="text-xs font-bold text-purple-600 dark:text-purple-300">{completed}/{total} done</span>
          </div>
          <div className="h-2 bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-pink-400 to-purple-500 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          {progress === 100 && (
            <p className="text-xs text-center text-purple-500 dark:text-purple-300 mt-2 font-semibold animate-pulse">
              🎉 All goals crushed! You're amazing!
            </p>
          )}
        </div>
      )}

      {/* Add Goal */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addGoal()}
            onFocus={() => setShowSuggestions(true)}
            placeholder="Add a goal for this day..."
            className="flex-1 px-4 py-3 rounded-2xl bg-white/70 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400/40 shadow-sm transition-all"
          />
          <button
            onClick={() => addGoal()}
            disabled={!newGoal.trim() || adding}
            className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 flex-shrink-0"
          >
            <Plus size={20} />
          </button>
        </div>

        {/* Suggestions */}
        {showSuggestions && (
          <div className="bg-white/80 dark:bg-white/5 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-white/10 p-3 shadow-sm">
            <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">
              Quick suggestions
            </p>
            <div className="flex flex-wrap gap-2">
              {GOAL_SUGGESTIONS.filter((s) => !goals.some((g) => g.goal === s)).slice(0, 6).map((s) => (
                <button
                  key={s}
                  onClick={() => { addGoal(s); setShowSuggestions(false); }}
                  className="text-xs px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300 border border-purple-100 dark:border-purple-800/30 hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Goals List */}
      <div className="space-y-2">
        {goals.length === 0 ? (
          <div className="text-center py-10 bg-white/40 dark:bg-white/3 rounded-3xl border border-white/60 dark:border-white/10">
            <Target size={36} className="text-purple-200 dark:text-purple-800 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400 dark:text-gray-500">No goals for this day</p>
            <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">What do you want to achieve? ✨</p>
          </div>
        ) : (
          <>
            {goals.filter((g) => g.status === "active").map((goal) => (
              <GoalItem key={goal.id} goal={goal} onToggle={toggleGoal} onDelete={deleteGoal} />
            ))}
            {goals.filter((g) => g.status === "completed").length > 0 && (
              <>
                <div className="flex items-center gap-2 py-1">
                  <div className="flex-1 h-px bg-gray-100 dark:bg-white/10" />
                  <span className="text-[10px] text-gray-400 font-medium">Completed ✓</span>
                  <div className="flex-1 h-px bg-gray-100 dark:bg-white/10" />
                </div>
                {goals.filter((g) => g.status === "completed").map((goal) => (
                  <GoalItem key={goal.id} goal={goal} onToggle={toggleGoal} onDelete={deleteGoal} />
                ))}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function GoalItem({ goal, onToggle, onDelete }: { goal: Goal; onToggle: (g: Goal) => void; onDelete: (id: string) => void }) {
  const done = goal.status === "completed";
  return (
    <div className={cn(
      "flex items-center gap-3 p-4 rounded-2xl border backdrop-blur-xl transition-all shadow-sm",
      done
        ? "bg-purple-50/50 dark:bg-purple-900/10 border-purple-100 dark:border-purple-800/20 opacity-70"
        : "bg-white/60 dark:bg-white/5 border-white/60 dark:border-white/10"
    )}>
      <button
        onClick={() => onToggle(goal)}
        className={cn(
          "w-6 h-6 rounded-lg border-2 flex items-center justify-center flex-shrink-0 transition-all",
          done
            ? "bg-gradient-to-br from-pink-400 to-purple-500 border-transparent"
            : "border-gray-300 dark:border-gray-600 hover:border-purple-400"
        )}
      >
        {done && <Check size={12} className="text-white" strokeWidth={3} />}
      </button>
      <span className={cn("flex-1 text-sm", done ? "line-through text-gray-400 dark:text-gray-500" : "text-gray-700 dark:text-gray-300")}>
        {goal.goal}
      </span>
      <button onClick={() => onDelete(goal.id)} className="text-gray-300 dark:text-gray-600 hover:text-red-400 transition-colors p-1 flex-shrink-0">
        <Trash2 size={14} />
      </button>
    </div>
  );
}
