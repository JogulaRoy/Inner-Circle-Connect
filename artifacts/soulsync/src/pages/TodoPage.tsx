import { useState, useEffect } from "react";
import {
  collection, addDoc, updateDoc, deleteDoc, doc,
  query, where, onSnapshot, serverTimestamp, orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Check, Trash2, ListTodo } from "lucide-react";
import { cn } from "@/lib/utils";

interface Todo {
  id: string;
  userId: string;
  task: string;
  completed: boolean;
}

const TASK_SUGGESTIONS = [
  "Reply to messages 💬",
  "Buy groceries 🛒",
  "Do laundry 👕",
  "Exercise for 30 mins 🏃",
  "Check emails 📧",
  "Water the plants 🌿",
  "Plan the week 📅",
  "Call family ❤️",
];

export default function TodoPage() {
  const { user } = useAuth();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTask, setNewTask] = useState("");
  const [adding, setAdding] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "todos"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "asc")
    );
    return onSnapshot(q, (snap) => {
      setTodos(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Todo)));
    });
  }, [user]);

  const addTodo = async (text?: string) => {
    const task = (text ?? newTask).trim();
    if (!task || !user || adding) return;
    setAdding(true);
    setShowSuggestions(false);
    try {
      await addDoc(collection(db, "todos"), {
        userId: user.uid,
        task,
        completed: false,
        createdAt: serverTimestamp(),
      });
      if (!text) setNewTask("");
    } finally {
      setAdding(false);
    }
  };

  const toggleTodo = async (todo: Todo) => {
    await updateDoc(doc(db, "todos", todo.id), { completed: !todo.completed });
  };

  const deleteTodo = async (id: string) => {
    await deleteDoc(doc(db, "todos", id));
  };

  const completed = todos.filter((t) => t.completed).length;
  const total = todos.length;
  const progress = total > 0 ? (completed / total) * 100 : 0;
  const active = todos.filter((t) => !t.completed);
  const done = todos.filter((t) => t.completed);

  return (
    <div className="space-y-4">
      {/* Progress */}
      {total > 0 && (
        <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-white/10 px-4 py-3 shadow-sm">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">Today's Progress</span>
            <span className="text-xs font-bold text-purple-600 dark:text-purple-300">{completed}/{total} done</span>
          </div>
          <div className="h-2.5 bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-pink-400 to-purple-500 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          {progress === 100 && total > 0 && (
            <p className="text-xs text-center text-purple-500 dark:text-purple-300 mt-2 font-semibold">
              🎉 Everything done! You crushed it today!
            </p>
          )}
        </div>
      )}

      {/* Add Task */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTodo()}
            onFocus={() => setShowSuggestions(true)}
            placeholder="What do you need to do?"
            className="flex-1 px-4 py-3 rounded-2xl bg-white/70 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400/40 shadow-sm transition-all"
          />
          <button
            onClick={() => addTodo()}
            disabled={!newTask.trim() || adding}
            className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 flex-shrink-0"
          >
            <Plus size={20} />
          </button>
        </div>

        {/* Quick suggestions */}
        {showSuggestions && (
          <div className="bg-white/80 dark:bg-white/5 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-white/10 p-3 shadow-sm">
            <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">
              Quick add
            </p>
            <div className="flex flex-wrap gap-2">
              {TASK_SUGGESTIONS.filter((s) => !todos.some((t) => t.task === s)).slice(0, 6).map((s) => (
                <button
                  key={s}
                  onClick={() => { addTodo(s); setShowSuggestions(false); }}
                  className="text-xs px-3 py-1.5 rounded-xl bg-pink-50 dark:bg-pink-900/20 text-pink-600 dark:text-pink-300 border border-pink-100 dark:border-pink-800/30 hover:bg-pink-100 dark:hover:bg-pink-900/40 transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Task List */}
      <div className="space-y-2">
        {active.length === 0 && done.length === 0 ? (
          <div className="text-center py-12 bg-white/40 dark:bg-white/3 rounded-3xl border border-white/60 dark:border-white/10">
            <ListTodo size={36} className="text-purple-200 dark:text-purple-800 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400 dark:text-gray-500">No tasks yet</p>
            <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">Add something you want to accomplish 💪</p>
          </div>
        ) : (
          <>
            {active.map((todo) => (
              <TodoItem key={todo.id} todo={todo} onToggle={toggleTodo} onDelete={deleteTodo} />
            ))}

            {done.length > 0 && (
              <>
                <div className="flex items-center gap-2 py-1">
                  <div className="flex-1 h-px bg-gray-100 dark:bg-white/10" />
                  <span className="text-[10px] text-gray-400 font-medium">Completed ({done.length})</span>
                  <div className="flex-1 h-px bg-gray-100 dark:bg-white/10" />
                </div>
                {done.map((todo) => (
                  <TodoItem key={todo.id} todo={todo} onToggle={toggleTodo} onDelete={deleteTodo} />
                ))}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function TodoItem({ todo, onToggle, onDelete }: {
  todo: Todo; onToggle: (t: Todo) => void; onDelete: (id: string) => void;
}) {
  return (
    <div className={cn(
      "flex items-center gap-3 p-4 rounded-2xl border backdrop-blur-xl transition-all shadow-sm group",
      todo.completed
        ? "bg-purple-50/40 dark:bg-purple-900/10 border-purple-100/60 dark:border-purple-800/20 opacity-65"
        : "bg-white/60 dark:bg-white/5 border-white/60 dark:border-white/10"
    )}>
      <button
        onClick={() => onToggle(todo)}
        className={cn(
          "w-6 h-6 rounded-lg border-2 flex items-center justify-center flex-shrink-0 transition-all",
          todo.completed
            ? "bg-gradient-to-br from-pink-400 to-purple-500 border-transparent"
            : "border-gray-300 dark:border-gray-600 hover:border-purple-400 hover:scale-110"
        )}
      >
        {todo.completed && <Check size={12} className="text-white" strokeWidth={3} />}
      </button>
      <span className={cn(
        "flex-1 text-sm",
        todo.completed ? "line-through text-gray-400 dark:text-gray-500" : "text-gray-700 dark:text-gray-300"
      )}>
        {todo.task}
      </span>
      <button
        onClick={() => onDelete(todo.id)}
        className="text-gray-300 dark:text-gray-600 hover:text-red-400 transition-colors p-1 flex-shrink-0 opacity-0 group-hover:opacity-100"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}
