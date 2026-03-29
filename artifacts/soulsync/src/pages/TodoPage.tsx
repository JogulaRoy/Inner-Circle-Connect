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
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Check, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Todo {
  id: string;
  userId: string;
  task: string;
  completed: boolean;
}

export default function TodoPage() {
  const { user } = useAuth();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTask, setNewTask] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "todos"), where("userId", "==", user.uid));
    const unsub = onSnapshot(q, (snap) => {
      setTodos(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Todo)));
    });
    return unsub;
  }, [user]);

  const addTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim() || !user || adding) return;
    setAdding(true);
    try {
      await addDoc(collection(db, "todos"), {
        userId: user.uid,
        task: newTask.trim(),
        completed: false,
        createdAt: serverTimestamp(),
      });
      setNewTask("");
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
        <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-white/60 dark:border-white/10 p-4 shadow-sm">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Today's Tasks
            </span>
            <span className="text-sm font-bold text-purple-600 dark:text-purple-300">
              {completed}/{total} completed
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
              Everything done! You crushed it today 🎉
            </p>
          )}
        </div>
      )}

      {/* Add Task */}
      <form onSubmit={addTodo} className="flex gap-2">
        <input
          type="text"
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          placeholder="What do you need to do?"
          className="flex-1 px-4 py-3 rounded-2xl bg-white/70 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400/40 shadow-sm transition-all"
        />
        <button
          type="submit"
          disabled={!newTask.trim() || adding}
          className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-white flex items-center justify-center shadow-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
        >
          <Plus size={20} />
        </button>
      </form>

      {/* Active Tasks */}
      {active.length === 0 && done.length === 0 ? (
        <div className="text-center py-10">
          <div className="text-4xl mb-3">✅</div>
          <p className="text-sm text-gray-400 dark:text-gray-500">No tasks yet</p>
          <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">Add something you want to accomplish 💪</p>
        </div>
      ) : (
        <div className="space-y-2">
          {active.map((todo) => (
            <div
              key={todo.id}
              className="flex items-center gap-3 p-4 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/60 dark:border-white/10 shadow-sm transition-all"
            >
              <button
                onClick={() => toggleTodo(todo)}
                className="w-6 h-6 rounded-lg border-2 border-gray-300 dark:border-gray-600 flex items-center justify-center flex-shrink-0 hover:border-purple-400 transition-all"
              />
              <span className="flex-1 text-sm text-gray-700 dark:text-gray-300">{todo.task}</span>
              <button
                onClick={() => deleteTodo(todo.id)}
                className="text-gray-300 dark:text-gray-600 hover:text-red-400 transition-colors p-1"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}

          {done.length > 0 && (
            <>
              <div className="flex items-center gap-2 py-2">
                <div className="flex-1 h-px bg-gray-100 dark:bg-white/10" />
                <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">
                  Completed ({done.length})
                </span>
                <div className="flex-1 h-px bg-gray-100 dark:bg-white/10" />
              </div>
              {done.map((todo) => (
                <div
                  key={todo.id}
                  className="flex items-center gap-3 p-4 rounded-2xl bg-purple-50/40 dark:bg-purple-900/10 backdrop-blur-xl border border-purple-100/60 dark:border-purple-800/20 shadow-sm transition-all opacity-70"
                >
                  <button
                    onClick={() => toggleTodo(todo)}
                    className="w-6 h-6 rounded-lg bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center flex-shrink-0 transition-all"
                  >
                    <Check size={12} className="text-white" strokeWidth={3} />
                  </button>
                  <span className="flex-1 text-sm text-gray-400 dark:text-gray-500 line-through">
                    {todo.task}
                  </span>
                  <button
                    onClick={() => deleteTodo(todo.id)}
                    className="text-gray-300 dark:text-gray-600 hover:text-red-400 transition-colors p-1"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
