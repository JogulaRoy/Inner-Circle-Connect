import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Moon, Sun } from "lucide-react";

// Illustration SVGs
function HeroIllustration() {
  return (
    <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full max-w-xs mx-auto">
      {/* Background circles */}
      <circle cx="160" cy="100" r="90" fill="url(#bg1)" opacity="0.15"/>
      <circle cx="80" cy="140" r="50" fill="url(#bg2)" opacity="0.12"/>
      <circle cx="240" cy="60" r="45" fill="url(#bg3)" opacity="0.12"/>

      {/* Phone 1 */}
      <rect x="60" y="40" width="70" height="120" rx="12" fill="white" opacity="0.9" filter="url(#shadow)"/>
      <rect x="64" y="55" width="62" height="90" rx="6" fill="#f3e8ff"/>
      <rect x="70" y="62" width="48" height="6" rx="3" fill="#c084fc"/>
      <rect x="70" y="73" width="35" height="5" rx="2.5" fill="#e9d5ff"/>
      <rect x="70" y="83" width="42" height="5" rx="2.5" fill="#e9d5ff"/>
      <rect x="70" y="98" width="40" height="22" rx="8" fill="#a855f7" opacity="0.2"/>
      <rect x="76" y="104" width="28" height="4" rx="2" fill="#a855f7"/>
      <rect x="76" y="111" width="20" height="4" rx="2" fill="#c084fc"/>
      {/* Heart on phone */}
      <path d="M108 68 C108 65 106 63 104 63 C102 63 100 65 100 67 C100 70 104 73 104 73 C104 73 108 70 108 68Z" fill="#f472b6"/>

      {/* Phone 2 */}
      <rect x="190" y="50" width="70" height="120" rx="12" fill="white" opacity="0.9" filter="url(#shadow)"/>
      <rect x="194" y="65" width="62" height="90" rx="6" fill="#fce7f3"/>
      <rect x="200" y="72" width="48" height="6" rx="3" fill="#f472b6"/>
      <rect x="200" y="83" width="35" height="5" rx="2.5" fill="#fbcfe8"/>
      <rect x="200" y="93" width="42" height="5" rx="2.5" fill="#fbcfe8"/>
      {/* Chat bubbles */}
      <rect x="200" y="104" width="32" height="16" rx="8" fill="#f472b6" opacity="0.8"/>
      <rect x="200" y="107" width="26" height="4" rx="2" fill="white" opacity="0.8"/>
      <rect x="210" y="124" width="32" height="16" rx="8" fill="#e9d5ff"/>
      <rect x="216" y="127" width="20" height="4" rx="2" fill="#a855f7" opacity="0.7"/>

      {/* Connection line */}
      <path d="M130 100 Q160 80 190 100" stroke="url(#lineGrad)" strokeWidth="2.5" strokeDasharray="5,4" strokeLinecap="round"/>
      <circle cx="160" cy="87" r="8" fill="white" opacity="0.95" filter="url(#shadow)"/>
      <path d="M160 91 C160 91 154 87 154 84 C154 82 156 80 158 80 C159 80 160 81 160 81 C160 81 161 80 162 80 C164 80 166 82 166 84 C166 87 160 91 160 91Z" fill="#f472b6"/>

      <defs>
        <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a855f7"/>
          <stop offset="100%" stopColor="#ec4899"/>
        </linearGradient>
        <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#818cf8"/>
          <stop offset="100%" stopColor="#a855f7"/>
        </linearGradient>
        <linearGradient id="bg3" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f472b6"/>
          <stop offset="100%" stopColor="#fb923c"/>
        </linearGradient>
        <linearGradient id="lineGrad" x1="130" y1="100" x2="190" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a855f7"/>
          <stop offset="100%" stopColor="#ec4899"/>
        </linearGradient>
        <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#a855f7" floodOpacity="0.15"/>
        </filter>
      </defs>
    </svg>
  );
}

export default function AuthPage() {
  const { login, signup } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Pre-fill invite username if coming from invite link
  const params = new URLSearchParams(window.location.search);
  const invitedBy = params.get("invite");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        if (!username.trim()) { setError("Username is required"); setLoading(false); return; }
        if (username.includes(" ")) { setError("Username cannot contain spaces"); setLoading(false); return; }
        await signup(email, password, username.trim().toLowerCase());
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("user-not-found") || msg.includes("wrong-password") || msg.includes("invalid-credential")) {
        setError("Invalid email or password. Try again.");
      } else if (msg.includes("email-already-in-use")) {
        setError("That email is already registered. Sign in instead.");
      } else if (msg.includes("weak-password")) {
        setError("Password must be at least 6 characters.");
      } else if (msg.includes("invalid-email")) {
        setError("Please enter a valid email address.");
      } else {
        setError(msg || "Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row overflow-hidden bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50 dark:from-gray-950 dark:via-purple-950 dark:to-indigo-950 relative">
      {/* Blobs */}
      <div className="absolute top-0 left-0 w-80 h-80 bg-pink-200/40 dark:bg-pink-900/15 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-indigo-200/40 dark:bg-indigo-900/15 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      {/* Theme toggle */}
      <button
        onClick={toggleTheme}
        className="absolute top-4 right-4 z-10 p-2 rounded-full bg-white/60 dark:bg-white/10 backdrop-blur-sm border border-white/50 dark:border-white/20 text-gray-600 dark:text-gray-300 hover:scale-105 transition-all"
      >
        {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      {/* Left / Top — Illustration */}
      <div className="flex flex-col items-center justify-center p-8 md:flex-1">
        <HeroIllustration />
        <div className="text-center mt-4 space-y-1">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent">
            SoulSync
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Your private space with loved ones ❤️
          </p>
          <div className="flex items-center justify-center gap-4 pt-3">
            {["💬 Chat", "🎯 Goals", "📔 Journal", "✅ Tasks"].map((f) => (
              <span key={f} className="text-[10px] font-medium text-gray-400 dark:text-gray-500 bg-white/60 dark:bg-white/5 px-2.5 py-1 rounded-full border border-white/60 dark:border-white/10">
                {f}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Right / Bottom — Auth Card */}
      <div className="flex items-center justify-center p-6 md:flex-1">
        <div className="w-full max-w-sm">
          {invitedBy && mode === "signup" && (
            <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700/50 text-purple-700 dark:text-purple-300 text-xs px-4 py-3 rounded-2xl mb-4 text-center">
              You were invited by <strong>@{invitedBy}</strong> 🎉 Sign up to connect with them!
            </div>
          )}

          <div className="bg-white/75 dark:bg-white/5 backdrop-blur-2xl rounded-3xl shadow-xl border border-white/60 dark:border-white/10 p-7">
            {/* Tabs */}
            <div className="flex bg-gray-100/80 dark:bg-white/5 rounded-2xl p-1 mb-6">
              {(["login", "signup"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => { setMode(m); setError(""); }}
                  className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${
                    mode === m
                      ? "bg-white dark:bg-white/15 text-purple-600 dark:text-purple-300 shadow-sm"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                  }`}
                >
                  {m === "login" ? "Sign In" : "Sign Up"}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <Field label="Username" type="text" value={username} onChange={setUsername} placeholder="yourname (no spaces)" />
              )}
              <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="hello@example.com" />
              <Field label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" />

              {error && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 text-xs px-4 py-3 rounded-xl">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 text-white font-semibold text-sm shadow-lg shadow-purple-200 dark:shadow-purple-900/50 hover:opacity-90 hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 disabled:opacity-60 mt-1"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                    Please wait...
                  </span>
                ) : mode === "login" ? "Welcome back ✨" : "Join SoulSync 💫"}
              </button>
            </form>
          </div>
          <p className="text-center text-xs text-gray-400 dark:text-gray-600 mt-5">You're not alone ❤️</p>
        </div>
      </div>
    </div>
  );
}

function Field({ label, type, value, onChange, placeholder }: {
  label: string; type: string; value: string;
  onChange: (v: string) => void; placeholder: string;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 ml-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={type === "password" ? "current-password" : type === "email" ? "email" : "username"}
        className="w-full px-4 py-3 rounded-xl bg-gray-50/80 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400/50 focus:border-transparent transition-all text-sm"
      />
    </div>
  );
}
