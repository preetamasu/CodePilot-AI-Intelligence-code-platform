import { useEffect, useState } from "react";
import { Code2, Loader2 } from "lucide-react";
import App from "./App";
import Welcome from "./Welcome";
import { getAuthStatus, signOut } from "./api/codepilotApi";

export default function SessionApp() {
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    getAuthStatus(controller.signal)
      .then(status => { if (!controller.signal.aborted) setAuthenticated(status.authenticated); })
      .catch(caught => {
        if (!controller.signal.aborted) {
          setAuthenticated(false);
          setError(caught instanceof Error ? caught.message : "Unable to connect to CodePilot.");
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    function expired() { setAuthenticated(false); setError("Your session expired. Please sign in again."); }
    window.addEventListener("codepilot:session-expired", expired);
    return () => window.removeEventListener("codepilot:session-expired", expired);
  }, []);

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    try { await signOut(); setAuthenticated(false); }
    catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign out.");
      setSigningOut(false);
    }
  }

  if (loading) return <main className="session-loading" role="status"><Code2 size={28} /><Loader2 className="animate-spin" size={20} /><p>Connecting to your workspace…</p></main>;
  if (authenticated) return <><App onSignOut={() => void logout()} signingOut={signingOut} />{error && <div className="session-banner" role="alert">{error}<button onClick={() => setError("")}>Dismiss</button></div>}</>;
  return <>{error && <div className="session-banner" role="alert">{error}<button onClick={() => setAttempt(value => value + 1)}>Retry connection</button></div>}<Welcome /></>;
}
