import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { AlertTriangle, X, ExternalLink } from "lucide-react";

export default function FirestoreStatus() {
  const { user } = useAuth();
  const [offline, setOffline] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!user) return;
    // Try a quick probe read to test connectivity
    const check = async () => {
      try {
        await getDoc(doc(db, "users", user.uid));
        setOffline(false);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "";
        if (msg.includes("offline") || msg.includes("unavailable") || msg.includes("permission")) {
          setOffline(true);
        }
      }
    };
    check();
  }, [user]);

  if (!offline || dismissed) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[100] flex justify-center px-4 pt-3">
      <div className="w-full max-w-lg bg-amber-50 dark:bg-amber-950/90 border border-amber-300 dark:border-amber-700 rounded-2xl shadow-lg p-4 flex gap-3">
        <AlertTriangle size={18} className="text-amber-500 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-amber-800 dark:text-amber-300 mb-1">
            Firestore database rules need updating
          </p>
          <p className="text-[11px] text-amber-700 dark:text-amber-400 leading-relaxed mb-2">
            Your database is blocking reads/writes. Fix it in 30 seconds:
          </p>
          <ol className="text-[11px] text-amber-700 dark:text-amber-400 space-y-0.5 mb-2">
            <li>1. Open <strong>Firebase Console</strong> → your project</li>
            <li>2. Go to <strong>Firestore Database</strong> → <strong>Rules</strong> tab</li>
            <li>3. Replace the rules with:</li>
          </ol>
          <code className="block text-[10px] bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 px-3 py-2 rounded-lg font-mono leading-relaxed mb-2 whitespace-pre-wrap">
            {`rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    match /{document=**} {\n      allow read, write: if request.auth != null;\n    }\n  }\n}`}
          </code>
          <a
            href="https://console.firebase.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 underline"
          >
            Open Firebase Console <ExternalLink size={10} />
          </a>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-amber-400 hover:text-amber-600 flex-shrink-0 p-0.5"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
