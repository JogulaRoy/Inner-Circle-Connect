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
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50 dark:from-gray-950 dark:via-purple-950 dark:to-indigo-950 flex flex-col">

      {/* Firestore connectivity banner */}
      <FirestoreStatus />

      {/* Decorative blobs */}
      <div className="fixed top-0 left-0 w-72 h-72 bg-pink-200/30 dark:bg-pink-900/10 rounded-full blur-3xl -translate-x-1/3 -translate-y-1/3 pointer-events-none" />
      <div className="fixed bottom-20 right-0 w-72 h-72 bg-indigo-200/30 dark:bg-indigo-900/10 rounded-full blur-3xl translate-x-1/3 translate-y-1/3 pointer-events-none" />

      {/* ── HEADER ── */}
      <header className="sticky top-0 z-50 bg-white/70 dark:bg-gray-900/70 backdrop-blur-xl border-b border-white/60 dark:border-white/10">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">

          {/* Logo + greeting */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center shadow-sm flex-shrink-0">
              <Heart className="text-white" size={16} fill="white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent leading-none">
                SoulSync
              </h1>
              <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate mt-0.5">{getGreeting()}</p>
            </div>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-gray-100/80 dark:bg-white/10 text-gray-500 dark:text-gray-400 hover:scale-105 transition-all"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <div className="flex items-center gap-2 bg-gray-100/80 dark:bg-white/10 rounded-xl px-2.5 py-1.5">
              <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0">
                {userProfile ? getInitials(userProfile.username) : "?"}
              </div>
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300 max-w-[72px] truncate">
                {userProfile?.username}
              </span>
            </div>

            <button
              onClick={logout}
              className="p-2 rounded-xl bg-gray-100/80 dark:bg-white/10 text-gray-500 dark:text-gray-400 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:scale-105 transition-all"
              aria-label="Logout"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* ── PAGE TITLE BAR ── */}
      <div className="max-w-2xl mx-auto w-full px-4 pt-4">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="text-2xl">{tabs.find((t) => t.id === activeTab)?.emoji}</span>
          <div>
            <h2 className="text-base font-bold text-gray-800 dark:text-gray-200 leading-none">
              {tabs.find((t) => t.id === activeTab)?.label}
            </h2>
            <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">{subtitle}</p>
          </div>
        </div>
      </div>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 pb-28">
        {renderPage()}
      </main>

      {/* ── BOTTOM NAV ── */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white/85 dark:bg-gray-900/85 backdrop-blur-2xl border-t border-white/60 dark:border-white/10 safe-area-inset-bottom">
        <div className="max-w-2xl mx-auto px-3 pt-2 pb-3">
          <div className="flex items-center justify-around">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center gap-1 px-3 py-2 rounded-2xl transition-all duration-200 min-w-[56px] ${
                    isActive
                      ? "bg-gradient-to-br from-pink-100 to-purple-100 dark:from-pink-900/40 dark:to-purple-900/40 scale-110 shadow-sm"
                      : "hover:bg-gray-100 dark:hover:bg-white/5 active:scale-95"
                  }`}
                >
                  <span className="text-xl leading-none">{tab.emoji}</span>
                  <span className={`text-[10px] font-semibold ${isActive ? "text-purple-600 dark:text-purple-300" : "text-gray-400 dark:text-gray-500"}`}>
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
