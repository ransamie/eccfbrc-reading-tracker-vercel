"use client";
import { useState, useEffect } from "react";
import AdminDashboard from "./components/AdminDashboard";
import LeaderDashboard from "./components/LeaderDashboard";
import ActivityTracker from "./components/ActivityTracker";
import { Eye, EyeOff } from "lucide-react";
import { formatTeamName } from "@/lib/teamUtils";

export default function Home() {
  const [isMounted, setIsMounted] = useState(false);
  const [session, setSession] = useState(null); // { role: 'admin' | 'leader', team?: string }
  const [loginType, setLoginType] = useState("Team Leader");
  const [teams, setTeams] = useState([]);
  const [appSettings, setAppSettings] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dbConnected, setDbConnected] = useState(null); // null = unknown, false = unreachable

  const loadDatabase = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/data?type=valid_teams", { cache: "no-store" });
      if (!res.ok) throw new Error(`server responded ${res.status}`);
      const data = await res.json();
      setTeams(Array.isArray(data.validTeams) ? data.validTeams : []);
      if (data.settings) setAppSettings(data.settings);
      setDbConnected(true);
    } catch (err) {
      console.error("Database connection failed:", err);
      setDbConnected(false);
      setError(`Failed to connect to database (${err?.message || "network error"}).`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    try {
      const savedSession = localStorage.getItem("eccf_session");
      if (savedSession) {
        setSession(JSON.parse(savedSession));
      }
    } catch (e) {
      console.error("Failed to parse session", e);
    } finally {
      setIsMounted(true);
    }

    loadDatabase();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loginType,
          teamName: loginType === "Team Leader" ? selectedTeam : undefined,
          pin,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const newSession = { role: data.role, team: data.team };
        setSession(newSession);
        localStorage.setItem("eccf_session", JSON.stringify(newSession));
      } else {
        setError(data.message || "Login failed");
      }
    } catch (err) {
      console.error(err);
      setError("An error occurred during login.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setSession(null);
    setPin("");
    localStorage.removeItem("eccf_session");
  };

  if (!isMounted) {
    return (
      <div className="loader-container" style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1rem" }}>
        <div className="spinner" />
        <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem" }}>Loading ECCFBRC Tracker...</p>
      </div>
    );
  }

  if (session?.role === "admin") {
    return (
      <>
        <ActivityTracker session={session} />
        <AdminDashboard onLogout={handleLogout} />
      </>
    );
  }

  if (session?.role === "leader") {
    return (
      <>
        <ActivityTracker session={session} />
        <LeaderDashboard team={session.team} onLogout={handleLogout} />
      </>
    );
  }

  return (
    <div className="container" style={{ maxWidth: "600px", marginTop: "5vh", padding: "1rem" }}>
      <div className="text-center mb-4">
        <div style={{ 
          width: '80px', height: '80px', backgroundColor: '#000', borderRadius: '15%',
          display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 1.25rem auto',
          overflow: 'hidden'
        }}>
          <img src="/eccfbrclogo.png" alt="ECCF Logo" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.15)' }} />
        </div>
        <h2 style={{ fontSize: "1.75rem", fontWeight: "700", margin: "0", textAlign: "center", lineHeight: "1.3" }}>
          {appSettings?.Challenge_Name || "ECCF Bible Reading Challenge Tracker"}
        </h2>
        {appSettings?.Challenge_Edition ? (
          <p style={{ color: "var(--text-secondary)", fontWeight: 500, marginTop: "10px", textAlign: "center", fontSize: "1.1rem" }}>
            {appSettings.Challenge_Edition}
          </p>
        ) : (
          <div style={{ height: "1.5rem", marginTop: "10px" }} />
        )}
      </div>

      <div style={{ marginTop: "1.5rem" }}>
        {error && <div className="alert alert-error mb-3" style={{ color: 'var(--accent)' }}>{error}</div>}

        {loading && !teams.length ? (
          <div className="text-center">
            <div className="spinner" style={{ margin: "0 auto 1rem auto" }}></div>
            <p>Loading database connection...</p>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <p style={{ fontSize: "0.95rem", fontWeight: "400", marginBottom: "0.75rem", textAlign: "center" }}>Select Login Type:</p>
              <div style={{ display: "flex", gap: "1.5rem", marginBottom: "1rem", justifyContent: "center" }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input 
                  type="radio" 
                  name="loginType" 
                  checked={loginType === "Team Leader"} 
                  onChange={() => { setLoginType("Team Leader"); setError(""); }} 
                  style={{ accentColor: "var(--accent)", width: "18px", height: "18px" }} 
                />
                <span>Team Leader</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input 
                  type="radio" 
                  name="loginType" 
                  checked={loginType === "Super Admin"} 
                  onChange={() => { setLoginType("Super Admin"); setError(""); }} 
                  style={{ accentColor: "var(--accent)", width: "18px", height: "18px" }} 
                />
                <span>Super Admin</span>
              </label>
              </div>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '1.25rem 0' }} />

            <div style={{ 
              border: '1px solid rgba(255, 255, 255, 0.08)', 
              borderRadius: '0.75rem', 
              padding: '2rem',
              backgroundColor: 'rgba(17, 24, 39, 0.4)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.2)'
            }}>
              <form onSubmit={handleLogin}>
                {loginType === "Team Leader" && (
                  <div className="mb-3">
                    <label className="label" style={{ fontWeight: "700", fontSize: "1rem", marginBottom: "0.75rem" }}>Select Your Team:</label>
                    {teams.length === 0 ? (
                      dbConnected === false ? (
                        <div style={{ padding: '0.85rem', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '0.5rem', color: '#FCD34D', fontSize: '0.875rem', lineHeight: '1.5' }}>
                          <strong>Database unreachable.</strong> The tracker could not load teams from the server.
                          Check your connection, then retry.
                          <div style={{ marginTop: '0.6rem' }}>
                            <button
                              type="button"
                              onClick={loadDatabase}
                              disabled={loading}
                              className="btn-primary"
                              style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                            >
                              {loading ? 'Retrying…' : 'Retry connection'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ padding: '0.85rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '0.5rem', color: '#FCA5A5', fontSize: '0.875rem', lineHeight: '1.4' }}>
                          No teams registered yet for this edition. Please have the Super Admin register teams in the Admin Settings or upload a member roster.
                        </div>
                      )
                    ) : (
                      <select
                        className="input-field"
                        value={selectedTeam}
                        onChange={(e) => setSelectedTeam(e.target.value)}
                        required
                        style={{ marginBottom: 0 }}
                      >
                        <option value="" disabled>Tap to select your team...</option>
                        {teams.map((t) => (
                          <option key={t} value={t}>{formatTeamName(t)}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                <div className="mb-4">
                  <label className="label" style={{ fontWeight: "700", fontSize: "1rem", marginBottom: "0.75rem" }}>
                    {loginType === "Super Admin" ? "Enter Super Admin PIN" : "Enter Team PIN"}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPin ? "text" : "password"}
                      className="input-field"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      required
                      placeholder=""
                      style={{ marginBottom: 0, paddingRight: "40px" }}
                    />
                    <button 
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      {showPin ? <Eye size={20} /> : <EyeOff size={20} />}
                    </button>
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={loading || (loginType === "Team Leader" && teams.length === 0)} 
                  style={{ 
                    width: '100%', 
                    padding: '0.85rem', 
                    background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)', 
                    color: '#FFFFFF', 
                    border: 'none', 
                    borderRadius: '0.65rem',
                    fontSize: '1rem',
                    fontWeight: '700',
                    transition: 'all 0.2s ease',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 16px rgba(37, 99, 235, 0.35)',
                    opacity: loading ? 0.6 : 1
                  }}
                  onMouseOver={(e) => { if (!loading) e.currentTarget.style.transform = 'translateY(-1px)'; }}
                  onMouseOut={(e) => { if (!loading) e.currentTarget.style.transform = 'translateY(0)'; }}
                >
                  {loading ? "Verifying..." : "Login"}
                </button>
              </form>
            </div>
            <p style={{ textAlign: "center", marginTop: "1.25rem", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
              New here?{" "}
              <a href="/register" style={{ color: "var(--accent)", fontWeight: 600 }}>Register for the challenge</a>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
