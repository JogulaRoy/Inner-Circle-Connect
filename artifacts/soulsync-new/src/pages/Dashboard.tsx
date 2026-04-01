import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import ChatPage from "@/pages/ChatPage";
import GoalsPage from "@/pages/GoalsPage";
import JournalPage from "@/pages/JournalPage";
import TodoPage from "@/pages/TodoPage";
import FriendsPage from "@/pages/FriendsPage";
import FirestoreStatus from "@/components/FirestoreStatus";
import { Heart, Moon, Sun, LogOut } from "lucide-react";
import { getInitials } from "@/lib/utils";

type Tab = "chat" | "goals" | "journal" | "todos" | "friends";

const tabs: { id: Tab; emoji: string; label: string }[] = [
  { id: "chat",    emoji: "💬", label: "Chat" },
  { id: "goals",   emoji: "🎯", label: "Goals" },
  { id: "journal", emoji: "📔", label: "Journal" },
  { id: "todos",   emoji: "✅", label: "To-Do" },
  { id: "friends", emoji: "👥", label: "Friends" },
];

const greetings = [
  "How was your day today? ✨",
  "You're doing amazing 💫",
  "So glad you're here ❤️",
  "You're not alone 🌸",
  "Share something beautiful today 🌟",
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning ☀️";
  if (hour < 17) return "Good afternoon 🌤️";
  return "Good evening 🌙";
}

export default function Dashboard() {
  const { userProfile, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<Tab>("chat");
  const subtitle = greetings[Math.floor(Math.random() * greetings.length)];

  const renderPage = () => {
    switch (activeTab) {
      case "chat":    return <ChatPage />;
      case "goals":   return <GoalsPage />;
      case "journal": return <JournalPage />;
      case "todos":   return <TodoPage />;
      case "friends": return <FriendsPage />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-fuchsia-50 to-violet-100 dark:from-rose-950 dark:via-purple-950 dark:to-violet-950 flex flex-col">
      <FirestoreStatus />

      {/* Decorative blobs */}
      <div className="fixed top-0 left-0 w-80 h-80 bg-rose-300/20 dark:bg-rose-900/15 rounded-full blur-3xl -translate-x-1/3 -translate-y-1/3 pointer-events-none" />
      <div className="fixed bottom-20 right-0 w-80 h-80 bg-violet-300/20 dark:bg-violet-900/15 rounded-full blur-3xl translate-x-1/3 pointer-events-none" />
      <div className="fixed top-1/2 right-0 w-48 h-48 bg-fuchsia-300/10 dark:bg-fuchsia-900/10 rounded-full blur-3xl pointer-events-none" />

      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-white/80 dark:bg-rose-950/80 backdrop-blur-xl border-b border-rose-100/60 dark:border-rose-900/40">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-400 via-fuchsia-500 to-violet-600 flex items-center justify-center shadow-md shadow-rose-300/30 flex-shrink-0">
              <Heart className="text-white" size={16} fill="white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold bg-gradient-to-r from-rose-600 via-fuchsia-600 to-violet-600 bg-clip-text text-transparent leading-none">
                SoulSync
              </h1>
              <p className="text-[10px] text-rose-400/70 dark:text-rose-300/50 truncate mt-0.5">{getGreeting()}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button onClick={toggleTheme} className="p-2 rounded-xl bg-rose-50 dark:bg-white/10 text-rose-400 dark:text-rose-300 hover:scale-105 transition-all" aria-label="Toggle theme">
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <div className="flex items-center gap-2 bg-rose-50 dark:bg-white/10 rounded-xl px-2.5 py-1.5">
              <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-rose-400 to-violet-500 flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0">
                {userProfile ? getInitials(userProfile.username) : "?"}
              </div>
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300 max-w-[72px] truncate">
                {userProfile?.username}
              </span>
            </div>
            <button onClick={logout} className="p-2 rounded-xl bg-rose-50 dark:bg-white/10 text-rose-400 dark:text-rose-300 hover:text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/30 hover:scale-105 transition-all" aria-label="Logout">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* PAGE TITLE */}
      <div className="max-w-2xl mx-auto w-full px-4 pt-4">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="text-2xl">{tabs.find((t) => t.id === activeTab)?.emoji}</span>
          <div>
            <h2 className="text-base font-bold text-gray-800 dark:text-gray-100 leading-none">
              {tabs.find((t) => t.id === activeTab)?.label}
            </h2>
            <p className="text-[11px] text-rose-400/70 dark:text-rose-300/50 mt-0.5">{subtitle}</p>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 pb-28">
        {renderPage()}
      </main>

      {/* BOTTOM NAV */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white/90 dark:bg-rose-950/90 backdrop-blur-2xl border-t border-rose-100/60 dark:border-rose-900/40">
        <div className="max-w-2xl mx-auto px-3 pt-2 pb-safe-bottom pb-3">
          <div className="flex items-center justify-around">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center gap-1 px-3 py-2 rounded-2xl transition-all duration-200 min-w-[56px] ${
                    isActive
                      ? "bg-gradient-to-br from-rose-100 to-violet-100 dark:from-rose-900/50 dark:to-violet-900/50 scale-110 shadow-sm"
                      : "hover:bg-rose-50 dark:hover:bg-white/5 active:scale-95"
                  }`}
                >
                  <span className="text-xl leading-none">{tab.emoji}</span>
                  <span className={`text-[10px] font-semibold ${isActive ? "text-rose-600 dark:text-rose-300" : "text-gray-400 dark:text-gray-500"}`}>
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}
