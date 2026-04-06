"use client";
import { useState, useEffect } from "react";

// ── Config ────────────────────────────────────────────────────────────────────
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY!;

// ── Supabase client minimal ───────────────────────────────────────────────────
const db = {
  async insert(table: string, data: object) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Prefer: "return=representation",
      },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  async select(table: string, params = "") {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${params}`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    });
    return res.json();
  },
};

// ── Types ─────────────────────────────────────────────────────────────────────
interface Location {
  pays: string;
  region: string;
  ville: string;
  lat: number;
  lng: number;
}

interface Stats {
  mondial: number | null;
  local: number | null;
  nb: number;
  region?: string;
}

interface Insight {
  insight: string;
  signal: string;
  question: string;
  options: string[];
}

interface Declaration {
  score: number;
  region: string;
  ville: string;
  created_at: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const sc = (s: number | null): string => {
  if (s === null || s === undefined) return "#ffffff44";
  if (s >= 8) return "#34d399";
  if (s >= 7) return "#a3e635";
  if (s >= 6) return "#facc15";
  if (s >= 4.5) return "#fb923c";
  return "#f87171";
};

const sl = (s: number): string => {
  if (s >= 8) return "Excellent";
  if (s >= 7) return "Heureux";
  if (s >= 6) return "Bien";
  if (s >= 5) return "Moyen";
  if (s >= 4) return "Difficile";
  return "Très difficile";
};

const getTodayKey = () => new Date().toISOString().split("T")[0];

const getSessionId = (): string => {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem("ibb_session");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("ibb_session", id);
  }
  return id;
};

// ── Géolocalisation ───────────────────────────────────────────────────────────
async function getLocation(): Promise<Location> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({ pays: "XX", region: "Inconnue", ville: "Inconnue", lat: 0, lng: 0 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=fr`
          );
          const data = await res.json();
          resolve({
            pays: data.address?.country_code?.toUpperCase() ?? "XX",
            region: data.address?.state ?? data.address?.region ?? "Région inconnue",
            ville: data.address?.city ?? data.address?.town ?? data.address?.village ?? "Ville inconnue",
            lat: parseFloat(lat.toFixed(2)),
            lng: parseFloat(lng.toFixed(2)),
          });
        } catch {
          resolve({ pays: "XX", region: "Inconnue", ville: "Inconnue", lat, lng });
        }
      },
      () => resolve({ pays: "XX", region: "Inconnue", ville: "Inconnue", lat: 0, lng: 0 })
    );
  });
}

// ── Claude insights ───────────────────────────────────────────────────────────
async function getInsightClaude(stats: Stats & { userScore: number }): Promise<Insight> {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [{
          role: "user",
          content: `Tu es le moteur analytique de l'IBB (Index du Bonheur Brut).

Données: score mondial ${stats.mondial?.toFixed(1) ?? "N/A"}, score local ${stats.local?.toFixed(1) ?? "N/A"}, région ${stats.region ?? "inconnue"}, ${stats.nb} déclarations aujourd'hui, score utilisateur ${stats.userScore}.

Génère un JSON:
{
  "insight": "observation courte et précise (max 120 caractères)",
  "signal": "signal faible ou pattern détecté (max 100 caractères)",
  "question": "question philosophique légère (max 80 caractères)",
  "options": ["option1", "option2", "option3", "option4"]
}

Réponds UNIQUEMENT avec le JSON.`,
        }],
      }),
    });
    const data = await res.json();
    const text = data.content?.[0]?.text ?? "{}";
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return {
      insight: "Les données s'accumulent. Chaque déclaration compte.",
      signal: "Phase 1 — collecte en cours.",
      question: "Qu'est-ce qui influence le plus ton humeur aujourd'hui ?",
      options: ["La nature", "Les gens", "Le travail", "Autre chose"],
    };
  }
}

// ── Composants ────────────────────────────────────────────────────────────────
function Ring({ score, size = 120, label = "mondial" }: { score: number | null; size?: number; label?: string }) {
  const r = size / 2 - 8;
  const circ = 2 * Math.PI * r;
  const pct = (score ?? 0) / 10;
  const color = sc(score);
  return (
    <div style={{ position: "relative", width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {[1, 2].map((i) => (
        <div key={i} style={{
          position: "absolute",
          width: size + i * 30, height: size + i * 30,
          borderRadius: "50%",
          border: `1px solid ${color}`,
          opacity: 0.08 / i,
          animation: `pulse ${2 + i}s ease-out infinite`,
          animationDelay: `${i * 0.4}s`,
        }} />
      ))}
      <svg width={size} height={size} style={{ position: "absolute", transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ffffff08" strokeWidth="2" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={color} strokeWidth="2.5"
          strokeDasharray={`${circ * pct} ${circ}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 1s ease", filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div style={{ textAlign: "center", zIndex: 1 }}>
        <div style={{ fontSize: size * 0.28, fontFamily: "'Syne Mono', monospace", color, lineHeight: 1 }}>
          {score?.toFixed(1) ?? "—"}
        </div>
        <div style={{ fontSize: 9, color: "#ffffff33", letterSpacing: 2, textTransform: "uppercase", marginTop: 2 }}>
          {label}
        </div>
      </div>
    </div>
  );
}

function StatBar({ label, score, delta }: { label: string; score: number | null; delta?: number }) {
  const color = sc(score);
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 11, color: "#ffffff55" }}>{label}</span>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {delta !== undefined && (
            <span style={{ fontSize: 10, color: delta >= 0 ? "#34d399" : "#f87171", fontFamily: "'Syne Mono', monospace" }}>
              {delta >= 0 ? "▲" : "▼"}{Math.abs(delta).toFixed(1)}
            </span>
          )}
          <span style={{ fontSize: 13, color, fontFamily: "'Syne Mono', monospace" }}>{score?.toFixed(1) ?? "—"}</span>
        </div>
      </div>
      <div style={{ height: 2, background: "#ffffff0a", borderRadius: 1 }}>
        <div style={{
          height: "100%", width: `${((score ?? 0) / 10) * 100}%`,
          background: `linear-gradient(90deg, ${color}44, ${color})`,
          borderRadius: 1, transition: "width 1s ease",
        }} />
      </div>
    </div>
  );
}

function VoisinDot({ score, region, created_at, index }: Declaration & { index: number }) {
  const color = sc(score);
  const mins = Math.floor((Date.now() - new Date(created_at).getTime()) / 60000);
  const timeStr = mins < 60 ? `il y a ${mins} min` : `il y a ${Math.floor(mins / 60)}h`;
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 12,
      padding: "10px 0", borderBottom: "1px solid #ffffff05",
      animation: `fadeUp 0.3s ease ${index * 0.05}s both`,
    }}>
      <div style={{
        width: 38, height: 38, borderRadius: "50%",
        background: `${color}10`, border: `1.5px solid ${color}35`,
        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
      }}>
        <span style={{ fontSize: 13, color, fontFamily: "'Syne Mono', monospace" }}>{score?.toFixed(1)}</span>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color: "#ffffff55" }}>Anonyme · {region}</div>
        <div style={{ fontSize: 10, color: "#ffffff22", fontFamily: "'Syne Mono', monospace" }}>{timeStr}</div>
      </div>
      <div style={{ width: 50, height: 2, background: "#ffffff08", borderRadius: 1 }}>
        <div style={{ height: "100%", width: `${(score / 10) * 100}%`, background: color, borderRadius: 1 }} />
      </div>
    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function IBBApp() {
  const [step, setStep] = useState<"loading" | "view" | "sliding" | "done">("loading");
  const [sliding, setSliding] = useState(7);
  const [userScore, setUserScore] = useState<number | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [location, setLocation] = useState<Location | null>(null);
  const [stats, setStats] = useState<Stats>({ mondial: null, local: null, nb: 0 });
  const [voisins, setVoisins] = useState<Declaration[]>([]);
  const [insight, setInsight] = useState<Insight | null>(null);
  const [activeTab, setActiveTab] = useState("local");
  const [loadMsg, setLoadMsg] = useState("Localisation…");
  const [now] = useState(new Date());

  useEffect(() => {
    const alreadyDone = localStorage.getItem(`ibb_done_${getTodayKey()}`);
    const savedScore = localStorage.getItem(`ibb_score_${getTodayKey()}`);
    if (alreadyDone && savedScore) {
      setUserScore(parseFloat(savedScore));
      setStep("done");
    }
    init();
  }, []);

  const init = async () => {
    setLoadMsg("Localisation en cours…");
    const loc = await getLocation();
    setLocation(loc);
    setLoadMsg("Chargement des données…");
    await loadStats(loc);
    await loadVoisins();
    const alreadyDone = localStorage.getItem(`ibb_done_${getTodayKey()}`);
    if (!alreadyDone) setStep("view");
    else setStep("done");
  };

  const loadStats = async (loc: Location) => {
    try {
      const since = new Date(Date.now() - 86400000).toISOString();
      const mondial = await db.select("declarations", `select=score&created_at=gte.${since}`);
      const scores = Array.isArray(mondial) ? mondial.map((d: any) => d.score) : [];
      const mondialAvg = scores.length > 0 ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length : null;

      const local = await db.select("declarations",
        `select=score&region=eq.${encodeURIComponent(loc.region)}&created_at=gte.${since}`
      );
      const localScores = Array.isArray(local) ? local.map((d: any) => d.score) : [];
      const localAvg = localScores.length > 0 ? localScores.reduce((a: number, b: number) => a + b, 0) / localScores.length : null;

      setStats({ mondial: mondialAvg, local: localAvg, nb: scores.length, region: loc.region });
    } catch (e) { console.error(e); }
  };

  const loadVoisins = async () => {
    try {
      const since = new Date(Date.now() - 86400000).toISOString();
      const data = await db.select("declarations",
        `select=score,region,ville,created_at&created_at=gte.${since}&order=created_at.desc&limit=12`
      );
      if (Array.isArray(data)) setVoisins(data);
    } catch (e) { console.error(e); }
  };

  const handleSubmit = async () => {
    const loc = location ?? { pays: "XX", region: "Inconnue", ville: "Inconnue", lat: 0, lng: 0 };
    await db.insert("declarations", {
      score: sliding,
      pays: loc.pays,
      region: loc.region,
      ville: loc.ville,
      lat: loc.lat,
      lng: loc.lng,
      session_id: getSessionId(),
    });
    localStorage.setItem(`ibb_done_${getTodayKey()}`, "1");
    localStorage.setItem(`ibb_score_${getTodayKey()}`, sliding.toString());
    setUserScore(sliding);
    setStep("done");
    await loadStats(loc);
    await loadVoisins();
    const insightData = await getInsightClaude({ ...stats, userScore: sliding });
    setInsight(insightData);
  };

  const dateStr = now.toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" });

  if (step === "loading") {
    return (
      <div style={{
        minHeight: "100vh", background: "#05080f",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        fontFamily: "'Syne Mono', monospace", color: "#ffffff44", gap: 20,
      }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Syne+Mono&family=DM+Sans:wght@300;400;500&display=swap');
        @keyframes pulse{0%,100%{opacity:0.2}50%{opacity:0.8}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}`}</style>
        <div style={{ fontSize: 28, color: "#facc15" }}>IBB</div>
        <div style={{ fontSize: 11, letterSpacing: 3 }}>{loadMsg}</div>
        <div style={{ display: "flex", gap: 6 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{
              width: 5, height: 5, borderRadius: "50%",
              background: "#facc15", opacity: 0.4,
              animation: `pulse 1.2s ease ${i * 0.2}s infinite`,
            }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#05080f", color: "#fff", fontFamily: "'DM Sans', sans-serif", overflowX: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500&family=Syne+Mono&display=swap');
        *{box-sizing:border-box;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulse{0%,100%{transform:scale(1);opacity:0.15}100%{transform:scale(1.5);opacity:0}}
        @keyframes glow{0%,100%{opacity:0.4}50%{opacity:1}}
        input[type=range]{-webkit-appearance:none;width:100%;height:3px;border-radius:2px;outline:none;cursor:pointer;}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 0 0 3px #ffffff15,0 2px 12px #00000060;cursor:pointer;}
        ::-webkit-scrollbar{width:0;}
      `}</style>

      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", background: `radial-gradient(ellipse 70% 50% at 50% 0%, ${sc(stats.mondial)}08 0%, transparent 60%)`, transition: "background 2s ease" }} />

      <div style={{ maxWidth: 430, margin: "0 auto", padding: "0 0 80px", position: "relative", zIndex: 1 }}>

        {/* Header */}
        <div style={{ padding: "52px 24px 20px", borderBottom: "1px solid #ffffff08" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: 9, letterSpacing: 4, color: "#ffffff25", textTransform: "uppercase", fontFamily: "'Syne Mono', monospace", marginBottom: 6 }}>
                {dateStr}
              </div>
              <div style={{ fontSize: 24, fontWeight: 300, letterSpacing: -0.8, lineHeight: 1.15 }}>
                Index du<br /><span style={{ fontWeight: 500 }}>Bonheur Brut</span>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 9, color: "#34d39988", display: "flex", alignItems: "center", gap: 4, justifyContent: "flex-end", fontFamily: "'Syne Mono', monospace" }}>
                <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#34d399", display: "inline-block", animation: "glow 2s ease infinite" }} />
                EN DIRECT
              </div>
              {location && <div style={{ fontSize: 9, color: "#ffffff20", marginTop: 6, fontFamily: "'Syne Mono', monospace" }}>📍 {location.ville}</div>}
              <div style={{ fontSize: 10, color: "#ffffff15", marginTop: 4, fontFamily: "'Syne Mono', monospace" }}>{stats.nb} déclarations</div>
            </div>
          </div>
        </div>

        {/* Breadcrumb */}
        {location && (
          <div style={{ padding: "10px 24px", display: "flex", gap: 6, fontSize: 10, color: "#ffffff25", fontFamily: "'Syne Mono', monospace", overflowX: "auto", whiteSpace: "nowrap", borderBottom: "1px solid #ffffff05" }}>
            {[location.ville, location.region, location.pays, "Monde"].map((l, i, arr) => (
              <span key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ color: i === 0 ? sc(stats.local) : "#ffffff25" }}>{l}</span>
                {i < arr.length - 1 && <span style={{ color: "#ffffff10" }}>›</span>}
              </span>
            ))}
          </div>
        )}

        {/* Rings */}
        <div style={{ display: "flex", justifyContent: "center", padding: "32px 24px 16px", gap: 32, alignItems: "center" }}>
          <Ring score={stats.mondial} size={120} label="mondial" />
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Ring score={stats.local} size={80} label={location?.region?.split(" ")[0] ?? "local"} />
            {userScore !== null && <Ring score={userScore} size={80} label="toi" />}
          </div>
        </div>

        {/* Signal */}
        {stats.nb >= 0 && (
          <div style={{ padding: "0 24px 20px" }}>
            <div style={{ background: "#facc1506", border: "1px solid #facc1515", borderRadius: 12, padding: "14px 16px" }}>
              <div style={{ fontSize: 9, letterSpacing: 3, color: "#facc1555", textTransform: "uppercase", fontFamily: "'Syne Mono', monospace", marginBottom: 6 }}>⚡ Signal</div>
              <div style={{ fontSize: 12, color: "#facc15aa", lineHeight: 1.6 }}>
                {insight?.signal ?? (stats.nb === 0
                  ? "Premier utilisateur — tu lances l'IBB."
                  : `${stats.nb} déclaration${stats.nb > 1 ? "s" : ""} aujourd'hui. Les données s'accumulent.`
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div style={{ padding: "0 24px", display: "flex", gap: 4, marginBottom: 20 }}>
          {[{ id: "local", label: "Local" }, { id: "voisins", label: `Voisins (${voisins.length})` }, { id: "stats", label: "Stats" }].map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
              flex: 1, padding: "9px 4px",
              background: activeTab === tab.id ? "#ffffff10" : "transparent",
              border: `1px solid ${activeTab === tab.id ? "#ffffff20" : "#ffffff06"}`,
              borderRadius: 8, color: activeTab === tab.id ? "#ffffffcc" : "#ffffff30",
              fontSize: 10, cursor: "pointer", fontFamily: "'DM Sans', sans-serif", transition: "all 0.2s ease",
            }}>{tab.label}</button>
          ))}
        </div>

        <div style={{ padding: "0 24px", marginBottom: 24 }}>

          {activeTab === "local" && (
            <div style={{ background: "#ffffff04", border: "1px solid #ffffff08", borderRadius: 16, padding: "16px" }}>
              <StatBar label={`📍 ${location?.ville ?? "Ville"}`} score={stats.local} />
              <StatBar label={`🌲 ${location?.region ?? "Région"}`} score={stats.local} />
              <StatBar label="🌍 Monde" score={stats.mondial} />
              {userScore !== null && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #ffffff08" }}>
                  <StatBar label="Toi aujourd'hui" score={userScore} delta={stats.mondial ? userScore - stats.mondial : undefined} />
                </div>
              )}
              {insight?.insight && <div style={{ marginTop: 12, fontSize: 11, color: "#ffffff35", lineHeight: 1.6, fontStyle: "italic" }}>{insight.insight}</div>}
            </div>
          )}

          {activeTab === "voisins" && (
            <div>
              {voisins.length === 0
                ? <div style={{ textAlign: "center", padding: "40px 0", fontSize: 12, color: "#ffffff25", lineHeight: 2 }}>
                    Aucune déclaration dans les dernières 24h.<br />Sois le premier dans ta région.
                  </div>
                : <div style={{ background: "#ffffff04", border: "1px solid #ffffff08", borderRadius: 16, padding: "4px 16px" }}>
                    {voisins.map((v, i) => <VoisinDot key={i} {...v} index={i} />)}
                  </div>
              }
              <div style={{ marginTop: 12, fontSize: 10, color: "#ffffff15", textAlign: "center", fontFamily: "'Syne Mono', monospace", lineHeight: 1.8 }}>
                Données anonymes · 24 dernières heures
              </div>
            </div>
          )}

          {activeTab === "stats" && (
            <div style={{ background: "#ffffff04", border: "1px solid #ffffff08", borderRadius: 16, padding: "20px" }}>
              {[
                { label: "Déclarations aujourd'hui", val: stats.nb },
                { label: "Score mondial moyen", val: stats.mondial ? stats.mondial.toFixed(2) : "—" },
                { label: "Score local moyen", val: stats.local ? stats.local.toFixed(2) : "—" },
                { label: "Ta région", val: location?.region ?? "—" },
                { label: "IBB lancé le", val: "6 avril 2026" },
              ].map((s, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: i < 4 ? "1px solid #ffffff06" : "none" }}>
                  <span style={{ fontSize: 12, color: "#ffffff40" }}>{s.label}</span>
                  <span style={{ fontSize: 12, color: "#ffffffaa", fontFamily: "'Syne Mono', monospace" }}>{s.val}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Déclaration */}
        <div style={{ padding: "0 24px", marginBottom: 24 }}>
          <div style={{
            background: step === "done" ? `${sc(userScore)}08` : "#ffffff05",
            border: `1px solid ${step === "done" ? sc(userScore!) + "25" : "#ffffff0a"}`,
            borderRadius: 20, padding: "24px", transition: "all 0.4s ease",
          }}>
            <div style={{ fontSize: 10, letterSpacing: 3, color: "#ffffff20", textTransform: "uppercase", fontFamily: "'Syne Mono', monospace", marginBottom: 20 }}>
              {step === "done" ? "Ta déclaration du jour ✓" : "Toi — aujourd'hui"}
            </div>

            {step === "view" && (
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 13, color: "#ffffff33", marginBottom: 20, lineHeight: 1.8 }}>
                  Comment tu te sens ce matin ?<br />
                  <span style={{ fontSize: 10, color: "#ffffff20" }}>20 secondes. Une fois par jour.</span>
                </div>
                <button onClick={() => setStep("sliding")} style={{
                  width: "100%", padding: "14px", background: "transparent",
                  border: "1px solid #ffffff15", borderRadius: 12, color: "#ffffff55",
                  fontSize: 12, letterSpacing: 2, textTransform: "uppercase",
                  fontFamily: "'Syne Mono', monospace", cursor: "pointer",
                }}>Déclarer mon score</button>
              </div>
            )}

            {step === "sliding" && (
              <div>
                <div style={{ textAlign: "center", marginBottom: 24 }}>
                  <div style={{ fontSize: 60, fontFamily: "'Syne Mono', monospace", color: sc(sliding), lineHeight: 1, transition: "color 0.2s ease", marginBottom: 4 }}>
                    {sliding.toFixed(1)}
                  </div>
                  <div style={{ fontSize: 13, color: sc(sliding), opacity: 0.7 }}>{sl(sliding)}</div>
                </div>
                <input type="range" min="0" max="10" step="0.5" value={sliding}
                  onChange={(e) => setSliding(parseFloat(e.target.value))}
                  style={{ background: "linear-gradient(90deg,#f87171,#facc15 50%,#34d399)", marginBottom: 8 }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20 }}>
                  <span style={{ fontSize: 10, color: "#f87171aa" }}>Difficile</span>
                  <span style={{ fontSize: 10, color: "#34d399aa" }}>Excellent</span>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={() => setStep("view")} style={{ flex: 1, padding: "12px", background: "transparent", border: "1px solid #ffffff10", borderRadius: 10, color: "#ffffff30", fontSize: 12, cursor: "pointer" }}>Annuler</button>
                  <button onClick={handleSubmit} style={{
                    flex: 2, padding: "12px", background: `${sc(sliding)}18`,
                    border: `1px solid ${sc(sliding)}35`, borderRadius: 10, color: sc(sliding),
                    fontSize: 12, letterSpacing: 1, textTransform: "uppercase",
                    fontFamily: "'Syne Mono', monospace", cursor: "pointer",
                  }}>Confirmer</button>
                </div>
              </div>
            )}

            {step === "done" && (
              <div>
                <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 20 }}>
                  <div style={{ width: 60, height: 60, borderRadius: "50%", background: `${sc(userScore!)}12`, border: `2px solid ${sc(userScore!)}40`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ fontSize: 22, fontFamily: "'Syne Mono', monospace", color: sc(userScore!) }}>{userScore}</span>
                  </div>
                  <div>
                    <div style={{ fontSize: 14, color: "#ffffffaa", marginBottom: 4 }}>{sl(userScore!)}</div>
                    <div style={{ fontSize: 11, color: "#ffffff35", lineHeight: 1.6 }}>
                      {stats.mondial ? `${userScore! >= stats.mondial ? "+" : ""}${(userScore! - stats.mondial).toFixed(1)} vs monde` : "Première déclaration"}
                    </div>
                  </div>
                </div>

                {insight?.question && (
                  <div style={{ borderTop: "1px solid #ffffff08", paddingTop: 16 }}>
                    <div style={{ fontSize: 12, color: "#ffffff44", marginBottom: 12, lineHeight: 1.6 }}>{insight.question}</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {insight.options.map((opt) => (
                        <button key={opt} onClick={() => setAnswer(opt)} style={{
                          padding: "7px 14px",
                          background: answer === opt ? "#ffffff12" : "transparent",
                          border: `1px solid ${answer === opt ? "#ffffff25" : "#ffffff08"}`,
                          borderRadius: 20, color: answer === opt ? "#ffffffaa" : "#ffffff30",
                          fontSize: 11, cursor: "pointer", transition: "all 0.2s ease",
                        }}>{opt}</button>
                      ))}
                    </div>
                  </div>
                )}
                <div style={{ marginTop: 16, fontSize: 11, color: "#ffffff20", fontStyle: "italic" }}>
                  Reviens demain. Chaque jour manqué est perdu à jamais.
                </div>
              </div>
            )}
          </div>
        </div>

        <div style={{ textAlign: "center", padding: "0 24px" }}>
          <div style={{ fontSize: 9, color: "#ffffff0d", fontFamily: "'Syne Mono', monospace", lineHeight: 2, letterSpacing: 1 }}>
            IBB · Index du Bonheur Brut · Phase 1<br />
            <span style={{ color: "#ffffff07" }}>Données anonymes · Pour l'humanité</span>
          </div>
        </div>
      </div>
    </div>
  );
}
