import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Moon, Sun, ArrowLeft, Mail, CheckCircle2, Heart } from "lucide-react";

type Screen = "login" | "signup" | "forgot" | "forgot-sent";

export default function AuthPage() {
  const { login, signup } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [screen, setScreen] = useState<Screen>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const invitedBy = params.get("invite");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (screen === "login") {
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

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!resetEmail.trim()) { setError("Please enter your email address."); return; }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, resetEmail.trim());
      setScreen("forgot-sent");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("user-not-found") || msg.includes("invalid-email")) {
        setError("No account found with that email address.");
      } else {
        setError("Failed to send reset email. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-rose-950 via-purple-950 to-violet-950 relative px-4 py-10">
      {/* Decorative blobs */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-rose-700/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-violet-700/20 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-fuchsia-700/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />

      {/* Theme toggle */}
      <button
        onClick={toggleTheme}
        className="absolute top-4 right-4 z-10 p-2.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-white hover:bg-white/20 transition-all"
      >
        {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      {/* Logo */}
      <div className="flex flex-col items-center mb-8 text-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-400 via-fuchsia-500 to-violet-600 flex items-center justify-center shadow-2xl shadow-rose-500/40 mb-4">
          <Heart className="text-white" size={28} fill="white" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-1">SoulSync</h1>
        <p className="text-rose-200/70 text-sm">Your private space with loved ones ❤️</p>
        <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
          {["💬 Chat", "🎯 Goals", "📔 Journal", "✅ Tasks"].map((f) => (
            <span key={f} className="text-[10px] font-medium text-rose-100/60 bg-white/10 px-2.5 py-1 rounded-full border border-white/10">
              {f}
            </span>
          ))}
        </div>
      </div>

      {/* Card */}
      <div className="w-full max-w-sm">
        {/* Forgot sent */}
        {screen === "forgot-sent" && (
          <div className="bg-white/10 backdrop-blur-2xl rounded-3xl border border-white/20 p-8 text-center space-y-5 shadow-2xl">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
                <CheckCircle2 size={32} className="text-emerald-400" />
              </div>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-white">Check your inbox!</h2>
              <p className="text-sm text-rose-100/70">Reset link sent to</p>
              <p className="text-sm font-semibold text-rose-300 break-all">{resetEmail}</p>
            </div>
            <button
              onClick={() => { setScreen("login"); setError(""); setResetEmail(""); }}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-violet-600 text-white font-semibold text-sm shadow-lg hover:opacity-90 transition-all"
            >
              Back to Sign In ✨
            </button>
          </div>
        )}

        {/* Forgot password form */}
        {screen === "forgot" && (
          <div className="bg-white/10 backdrop-blur-2xl rounded-3xl border border-white/20 p-7 space-y-5 shadow-2xl">
            <button onClick={() => { setScreen("login"); setError(""); }} className="flex items-center gap-1.5 text-xs font-semibold text-rose-200/70 hover:text-white transition-colors">
              <ArrowLeft size={14} /> Back to Sign In
            </button>
            <div className="text-center space-y-2">
              <div className="flex justify-center">
                <div className="w-14 h-14 rounded-2xl bg-violet-500/20 border border-violet-400/30 flex items-center justify-center">
                  <Mail size={26} className="text-violet-300" />
                </div>
              </div>
              <h2 className="text-lg font-bold text-white">Forgot your password?</h2>
              <p className="text-xs text-rose-100/60 leading-relaxed max-w-[260px] mx-auto">
                Enter your email and we'll send a reset link right away.
              </p>
            </div>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <AuthField label="Email address" type="email" value={resetEmail} onChange={setResetEmail} placeholder="hello@example.com" />
              {error && <div className="bg-red-500/20 border border-red-400/40 text-red-300 text-xs px-4 py-3 rounded-xl">{error}</div>}
              <button type="submit" disabled={loading || !resetEmail.trim()} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-violet-600 text-white font-semibold text-sm shadow-lg hover:opacity-90 transition-all disabled:opacity-60">
                {loading ? "Sending..." : "Send Reset Link 📬"}
              </button>
            </form>
          </div>
        )}

        {/* Login / Signup */}
        {(screen === "login" || screen === "signup") && (
          <>
            {invitedBy && screen === "signup" && (
              <div className="bg-violet-500/20 border border-violet-400/30 text-violet-200 text-xs px-4 py-3 rounded-2xl mb-4 text-center">
                You were invited by <strong>@{invitedBy}</strong> 🎉 Sign up to connect!
              </div>
            )}
            <div className="bg-white/10 backdrop-blur-2xl rounded-3xl border border-white/20 p-7 shadow-2xl">
              {/* Tabs */}
              <div className="flex bg-white/10 rounded-2xl p-1 mb-6">
                {(["login", "signup"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => { setScreen(m); setError(""); }}
                    className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${
                      screen === m
                        ? "bg-gradient-to-r from-rose-500 to-violet-600 text-white shadow-md"
                        : "text-rose-100/60 hover:text-white"
                    }`}
                  >
                    {m === "login" ? "Sign In" : "Sign Up"}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {screen === "signup" && (
                  <AuthField label="Username" type="text" value={username} onChange={setUsername} placeholder="yourname (no spaces)" />
                )}
                <AuthField label="Email" type="email" value={email} onChange={setEmail} placeholder="hello@example.com" />
                <AuthField label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" />

                {screen === "login" && (
                  <div className="flex justify-end -mt-1">
                    <button type="button" onClick={() => { setScreen("forgot"); setResetEmail(email); setError(""); }} className="text-xs font-semibold text-rose-300 hover:text-white transition-colors">
                      Forgot password?
                    </button>
                  </div>
                )}

                {error && <div className="bg-red-500/20 border border-red-400/40 text-red-300 text-xs px-4 py-3 rounded-xl">{error}</div>}

                <button type="submit" disabled={loading} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 text-white font-semibold text-sm shadow-lg shadow-rose-500/30 hover:opacity-90 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60 mt-1">
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                      </svg>
                      Please wait...
                    </span>
                  ) : screen === "login" ? "Welcome back ✨" : "Join SoulSync 💫"}
                </button>
              </form>
            </div>
            <p className="text-center text-xs text-rose-200/40 mt-5">You're not alone ❤️</p>
          </>
        )}
      </div>
    </div>
  );
}

function AuthField({ label, type, value, onChange, placeholder }: {
  label: string; type: string; value: string;
  onChange: (v: string) => void; placeholder: string;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-rose-100/70 mb-1.5 ml-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={type === "password" ? "current-password" : type === "email" ? "email" : "username"}
        className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-rose-400/50 focus:border-transparent transition-all text-sm"
      />
    </div>
  );
}
