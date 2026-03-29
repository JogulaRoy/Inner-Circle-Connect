import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import ChatPage from "@/pages/ChatPage";
import GoalsPage from "@/pages/GoalsPage";
import JournalPage from "@/pages/JournalPage";
import TodoPage from "@/pages/TodoPage";
import FriendsPage from "@/pages/FriendsPage";
import { MessageCircle, Target, BookOpen, CheckSquare, Users, LogOut, Moon, Sun, Heart } from "lucide-react";
import { getInitials } from "@/lib/utils";

type Tab = "chat" | "goals" | "journal" | "todos" | "friends";

const tabs = [
  { id: "chat" as Tab, label: "Chat", icon: MessageCircle, emoji: "💬" },
  { id: "goals" as Tab, label: "Goals", icon: Target, emoji: "🎯" },
  { id: "journal" as Tab, label: "Journal", icon: BookOpen, emoji: "📔" },
  { id: "todos" as Tab, label: "To-Do", icon: CheckSquare, emoji: "✅" },
  { id: "friends" as Tab, label: "Friends", icon: Users, emoji: "👥" },
];

export default function Dashboard() {
  const { userProfile, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<Tab>("chat");

  const renderPage = () => {
    switch (activeTab) {
      case "chat": return <ChatPage />;
      case "goals": return <GoalsPage />;
      case "journal": return <JournalPage />;
      case "todos": return <TodoPage />;
      case "friends": return <FriendsPage />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50 dark:from-gray-950 dark:via-purple-950 dark:to-indigo-950 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/70 dark:bg-gray-900/70 backdrop-blur-xl border-b border-white/60 dark:border-white/10 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center shadow-sm">
              <Heart className="text-white" size={14} fill="white" />
            </div>
            <div>
              <h1 className="text-sm font-bold bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent leading-none">
                SoulSync
              </h1>
              <p className="text-[10px] text-gray-400 dark:text-gray-500 leading-none mt-0.5">
                How was your day today? ✨
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-gray-100/80 dark:bg-white/10 text-gray-500 dark:text-gray-400 hover:scale-105 transition-all"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <div className="flex items-center gap-2 bg-gray-100/80 dark:bg-white/10 rounded-xl px-2.5 py-1.5">
              <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-[10px] font-bold">
                {userProfile ? getInitials(userProfile.username) : "?"}
              </div>
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300 max-w-[80px] truncate">
                {userProfile?.username}
              </span>
            </div>

            <button
              onClick={logout}
              className="p-2 rounded-xl bg-gray-100/80 dark:bg-white/10 text-gray-500 dark:text-gray-400 hover:text-red-400 hover:scale-105 transition-all"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-4 pb-24">
        {renderPage()}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl border-t border-white/60 dark:border-white/10 safe-area-inset-bottom">
        <div className="max-w-2xl mx-auto px-2 py-2">
          <div className="flex items-center justify-around">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center gap-1 px-3 py-2 rounded-2xl transition-all duration-200 min-w-[60px] ${
                    isActive
                      ? "bg-gradient-to-br from-pink-100 to-purple-100 dark:from-pink-900/40 dark:to-purple-900/40 scale-105"
                      : "hover:bg-gray-100 dark:hover:bg-white/5"
                  }`}
                >
                  <span className="text-lg leading-none">{tab.emoji}</span>
                  <span
                    className={`text-[10px] font-medium ${
                      isActive
                        ? "text-purple-600 dark:text-purple-300"
                        : "text-gray-400 dark:text-gray-500"
                    }`}
                  >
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
