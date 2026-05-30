import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  FileText,
  Filter,
  Globe2,
  Link2,
  Loader2,
  LogOut,
  MapPin,
  Newspaper,
  RefreshCcw,
  Search,
  Send,
  ShieldAlert,
  Siren,
  UserRound,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "./lib/supabase";

const SOURCE_LABELS = {
  news: "Kompas / News",
  inaproc_tender: "Inaproc Tender",
  inaproc_nontender: "Inaproc Non-Tender",
  social: "Social Media",
};

const SOURCE_BADGES = {
  news: "NEWS",
  inaproc_tender: "TENDER",
  inaproc_nontender: "NON-TENDER",
  social: "SOCIAL",
};

const SOURCE_ORDER = [
  "all",
  "news",
  "inaproc_tender",
  "inaproc_nontender",
  "social",
];

const STATUS_OPTIONS = [
  "new",
  "need_review",
  "in_progress",
  "surveyed",
  "mitigated",
  "closed",
  "ignored",
];

const PRIORITY_OPTIONS = ["low", "normal", "medium", "high", "critical"];

function normalizeText(value) {
  return String(value || "").toLowerCase();
}

function isValidUrl(value) {
  try {
    if (!value) return false;
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function riskClass(level) {
  const value = normalizeText(level);

  if (value === "high") return "risk-high";
  if (value === "medium") return "risk-medium";
  if (value === "low") return "risk-low";

  return "risk-unknown";
}

function statusClass(status) {
  const value = normalizeText(status);

  if (value === "need_review") return "status-review";
  if (value === "in_progress") return "status-progress";
  if (value === "surveyed") return "status-surveyed";
  if (value === "mitigated") return "status-mitigated";
  if (value === "closed") return "status-closed";
  if (value === "ignored") return "status-ignored";

  return "status-new";
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function relativeDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return formatDistanceToNow(date, { addSuffix: true });
}

function getLocationText(item) {
  return (
    [item.area_text, item.road_name, item.district, item.city]
      .filter(Boolean)
      .join(", ") || "-"
  );
}

function getSortPriority(item) {
  const risk = normalizeText(item.ai_risk_level);
  const survey = item.need_survey === true;

  if (risk === "high" && survey) return 1;
  if (risk === "high") return 2;
  if (risk === "medium" && survey) return 3;
  if (risk === "medium") return 4;
  if (risk === "low") return 5;

  return 6;
}

function sortAlerts(items) {
  return [...items].sort((a, b) => {
    const priorityA = getSortPriority(a);
    const priorityB = getSortPriority(b);

    if (priorityA !== priorityB) return priorityA - priorityB;

    const scoreA = Number(a.ai_risk_score || 0);
    const scoreB = Number(b.ai_risk_score || 0);

    if (scoreA !== scoreB) return scoreB - scoreA;

    const timeA = new Date(a.event_time || 0).getTime();
    const timeB = new Date(b.event_time || 0).getTime();

    return timeB - timeA;
  });
}

function getSourceIcon(sourceGroup) {
  if (sourceGroup === "news") return <Newspaper size={20} />;
  if (sourceGroup === "inaproc_tender") return <FileText size={20} />;
  if (sourceGroup === "inaproc_nontender") return <Globe2 size={20} />;
  if (sourceGroup === "social") return <Send size={20} />;

  return <BellRing size={20} />;
}

function LoginScreen({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(event) {
    event.preventDefault();

    setBusy(true);
    setError("");

    const { error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (loginError) {
      setError(loginError.message);
      setBusy(false);
      return;
    }

    setBusy(false);
    onLogin();
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-icon">
          <ShieldAlert size={34} />
        </div>

        <h1>SenTinel</h1>

        <p>
          Dashboard pemantauan potensi gangguan jaringan dari Kompas, Inaproc,
          Instagram, dan X.
        </p>

        <form onSubmit={handleLogin} className="login-form">
          <label>Email</label>
          <input
            type="email"
            placeholder="nama@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error ? <div className="error-box">{error}</div> : null}

          <button type="submit" disabled={busy}>
            {busy ? "Signing in..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loadingSession, setLoadingSession] = useState(true);

  const [alerts, setAlerts] = useState([]);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [loading, setLoading] = useState(false);

  const [activeSource, setActiveSource] = useState("all");
  const [riskFilter, setRiskFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [needSurveyOnly, setNeedSurveyOnly] = useState(false);
  const [actionOnly, setActionOnly] = useState(false);
  const [telegramPendingOnly, setTelegramPendingOnly] = useState(false);
  const [search, setSearch] = useState("");

  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    followup_status: "new",
    priority: "normal",
    assigned_to: "",
    assigned_team: "",
    due_date: "",
    action_note: "",
    review_notes: "",
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoadingSession(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        setSession(currentSession);
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session) {
      fetchAlerts();
    }
  }, [session]);

  useEffect(() => {
    if (!selectedAlert) return;

    setForm({
      followup_status: selectedAlert.followup_status || "new",
      priority: selectedAlert.priority || "normal",
      assigned_to: selectedAlert.assigned_to || "",
      assigned_team: selectedAlert.assigned_team || "",
      due_date: selectedAlert.due_date || "",
      action_note: selectedAlert.action_note || "",
      review_notes: selectedAlert.review_notes || "",
    });
  }, [selectedAlert]);

  async function fetchAlerts() {
    setLoading(true);

    const { data, error } = await supabase
      .from("v_sentinel_monitoring_dashboard")
      .select("*")
      .order("event_time", { ascending: false, nullsFirst: false })
      .limit(500);

    if (error) {
      console.error(error);
      alert(`Gagal memuat dashboard: ${error.message}`);
      setLoading(false);
      return;
    }

    const sorted = sortAlerts(data || []);

    setAlerts(sorted);

    if (!selectedAlert && sorted.length > 0) {
      setSelectedAlert(sorted[0]);
    }

    setLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setSession(null);
  }

  const filteredAlerts = useMemo(() => {
    return alerts.filter((item) => {
      const matchesSource =
        activeSource === "all" || item.source_group === activeSource;

      const matchesRisk =
        riskFilter === "all" ||
        normalizeText(item.ai_risk_level) === riskFilter;

      const matchesStatus =
        statusFilter === "all" ||
        normalizeText(item.followup_status) === statusFilter;

      const matchesSurvey = !needSurveyOnly || item.need_survey === true;

      const matchesAction = !actionOnly || item.action_required === true;

      const matchesTelegram =
        !telegramPendingOnly || item.telegram_sent === false;

      const haystack = normalizeText(
        [
          item.source_group,
          item.source_type,
          item.source_name,
          item.title,
          item.summary,
          item.category,
          item.area_text,
          item.city,
          item.district,
          item.road_name,
          item.potential_impact,
          item.recommended_action,
        ].join(" ")
      );

      const matchesSearch = !search || haystack.includes(normalizeText(search));

      return (
        matchesSource &&
        matchesRisk &&
        matchesStatus &&
        matchesSurvey &&
        matchesAction &&
        matchesTelegram &&
        matchesSearch
      );
    });
  }, [
    alerts,
    activeSource,
    riskFilter,
    statusFilter,
    needSurveyOnly,
    actionOnly,
    telegramPendingOnly,
    search,
  ]);

  const stats = useMemo(() => {
    return {
      total: alerts.length,
      high: alerts.filter(
        (item) => normalizeText(item.ai_risk_level) === "high"
      ).length,
      medium: alerts.filter(
        (item) => normalizeText(item.ai_risk_level) === "medium"
      ).length,
      needSurvey: alerts.filter((item) => item.need_survey === true).length,
      telegramPending: alerts.filter(
        (item) => item.action_required === true && item.telegram_sent === false
      ).length,
      actionRequired: alerts.filter((item) => item.action_required === true)
        .length,
    };
  }, [alerts]);

  const sourceStats = useMemo(() => {
    const groups = ["news", "inaproc_tender", "inaproc_nontender", "social"];

    return groups.map((group) => {
      const items = alerts.filter((item) => item.source_group === group);

      const high = items.filter(
        (item) => normalizeText(item.ai_risk_level) === "high"
      ).length;

      const medium = items.filter(
        (item) => normalizeText(item.ai_risk_level) === "medium"
      ).length;

      const needSurvey = items.filter((item) => item.need_survey === true)
        .length;

      const telegramPending = items.filter(
        (item) => item.action_required === true && item.telegram_sent === false
      ).length;

      const latest = items
        .map((item) => item.event_time)
        .filter(Boolean)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

      return {
        group,
        label: SOURCE_LABELS[group],
        total: items.length,
        high,
        medium,
        needSurvey,
        telegramPending,
        latest,
      };
    });
  }, [alerts]);

  async function saveFollowup() {
    if (!selectedAlert) return;

    setSaving(true);

    const payload = {
      alert_key: selectedAlert.alert_key,
      source_group: selectedAlert.source_group,
      source_type: selectedAlert.source_type,
      source_name: selectedAlert.source_name,
      source_item_id: selectedAlert.source_item_id,

      followup_status: form.followup_status,
      priority: form.priority,

      assigned_to: form.assigned_to || null,
      assigned_team: form.assigned_team || null,
      due_date: form.due_date || null,
      action_note: form.action_note || null,
      review_notes: form.review_notes || null,

      last_action_at: new Date().toISOString(),
      closed_at:
        form.followup_status === "closed" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
      updated_by: session?.user?.email || null,
      created_by: session?.user?.email || null,
    };

    const { error } = await supabase
      .from("sentinel_followups")
      .upsert(payload, { onConflict: "alert_key" });

    if (error) {
      console.error(error);
      alert(`Gagal menyimpan follow-up: ${error.message}`);
      setSaving(false);
      return;
    }

    await fetchAlerts();

    setSaving(false);

    alert("Follow-up berhasil disimpan.");
  }

  if (loadingSession) {
    return (
      <div className="loading-screen">
        <Loader2 className="spin" />
        <span>Loading session...</span>
      </div>
    );
  }

  if (!session) {
    return <LoginScreen onLogin={fetchAlerts} />;
  }

  return (
    <div className="app-shell white-theme">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldAlert size={25} />
          </div>

          <div>
            <h1>SenTinel</h1>
            <p>Early Gamas Intelligence</p>
          </div>
        </div>

        <div className="side-card">
          <label>Risk Level</label>
          <select
            value={riskFilter}
            onChange={(event) => setRiskFilter(event.target.value)}
          >
            <option value="all">All Risk</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div className="side-card">
          <label>Status Follow-up</label>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All Status</option>
            {STATUS_OPTIONS.map((status) => (
              <option value={status} key={status}>
                {status.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>

        <label className="check-row">
          <input
            type="checkbox"
            checked={needSurveyOnly}
            onChange={(event) => setNeedSurveyOnly(event.target.checked)}
          />
          <span>Need Survey Only</span>
        </label>

        <label className="check-row">
          <input
            type="checkbox"
            checked={actionOnly}
            onChange={(event) => setActionOnly(event.target.checked)}
          />
          <span>Action Required Only</span>
        </label>

        <label className="check-row">
          <input
            type="checkbox"
            checked={telegramPendingOnly}
            onChange={(event) => setTelegramPendingOnly(event.target.checked)}
          />
          <span>Telegram Pending</span>
        </label>

        <button className="side-button" onClick={fetchAlerts}>
          <RefreshCcw size={16} />
          Refresh Data
        </button>

        <button className="logout-button" onClick={handleLogout}>
          <LogOut size={16} />
          Logout
        </button>
      </aside>

      <main className="main">
        <header className="header">
          <div>
            <div className="eyebrow">Unified Monitoring Dashboard</div>

            <h2>SenTinel Alert Center</h2>

            <p>
              Dashboard pemantauan potensi gangguan jaringan berbasis berita,
              proyek Inaproc/SPSE, dan social media.
            </p>
          </div>

          <div className="header-actions">
            <button className="header-button" onClick={fetchAlerts}>
              <RefreshCcw size={16} />
              Refresh
            </button>

            <div className="user-pill">
              <UserRound size={16} />
              {session.user.email}
            </div>
          </div>
        </header>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon blue">
              <BarChart3 size={20} />
            </div>
            <p>Total Alert</p>
            <h3>{stats.total}</h3>
          </div>

          <div className="stat-card">
            <div className="stat-icon red">
              <Siren size={20} />
            </div>
            <p>High Risk</p>
            <h3>{stats.high}</h3>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange">
              <AlertTriangle size={20} />
            </div>
            <p>Medium Risk</p>
            <h3>{stats.medium}</h3>
          </div>

          <div className="stat-card">
            <div className="stat-icon purple">
              <MapPin size={20} />
            </div>
            <p>Need Survey</p>
            <h3>{stats.needSurvey}</h3>
          </div>

          <div className="stat-card">
            <div className="stat-icon amber">
              <Clock3 size={20} />
            </div>
            <p>Telegram Pending</p>
            <h3>{stats.telegramPending}</h3>
          </div>

          <div className="stat-card">
            <div className="stat-icon green">
              <CheckCircle2 size={20} />
            </div>
            <p>Action Required</p>
            <h3>{stats.actionRequired}</h3>
          </div>
        </section>

        <section className="source-overview">
          {sourceStats.map((source) => (
            <button
              key={source.group}
              className={
                activeSource === source.group
                  ? `source-card ${source.group} active`
                  : `source-card ${source.group}`
              }
              onClick={() => setActiveSource(source.group)}
            >
              <div className="source-card-header">
                <div className="source-card-icon">
                  {getSourceIcon(source.group)}
                </div>

                <div>
                  <h4>{source.label}</h4>
                  <p>
                    Last update:{" "}
                    {source.latest ? relativeDate(source.latest) : "-"}
                  </p>
                </div>
              </div>

              <div className="source-card-metrics">
                <div>
                  <strong>{source.total}</strong>
                  <span>Total</span>
                </div>

                <div>
                  <strong>{source.high}</strong>
                  <span>High</span>
                </div>

                <div>
                  <strong>{source.needSurvey}</strong>
                  <span>Survey</span>
                </div>

                <div>
                  <strong>{source.telegramPending}</strong>
                  <span>Pending</span>
                </div>
              </div>

              <div className="source-card-footer">
                <span>Lihat alert</span>
                <ArrowUpRight size={15} />
              </div>
            </button>
          ))}
        </section>

        <section className="source-tabs">
          {SOURCE_ORDER.map((source) => (
            <button
              key={source}
              className={activeSource === source ? "tab active" : "tab"}
              onClick={() => setActiveSource(source)}
            >
              {source === "all" ? "All Sources" : SOURCE_LABELS[source]}
            </button>
          ))}
        </section>

        <section className="content-grid">
          <div className="list-panel">
            <div className="panel-toolbar">
              <div className="search-box">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari lokasi, judul, kategori, summary, rekomendasi..."
                />
              </div>

              <div className="count-pill">
                <Filter size={15} />
                {filteredAlerts.length} alert
              </div>
            </div>

            <div className="alert-list">
              {loading ? (
                <div className="empty-state">
                  <Loader2 className="spin" />
                  Loading dashboard...
                </div>
              ) : filteredAlerts.length === 0 ? (
                <div className="empty-state">
                  Tidak ada alert sesuai filter.
                </div>
              ) : (
                filteredAlerts.map((item) => (
                  <button
                    key={item.alert_key}
                    className={
                      selectedAlert?.alert_key === item.alert_key
                        ? "alert-row selected"
                        : "alert-row"
                    }
                    onClick={() => setSelectedAlert(item)}
                  >
                    <div className="alert-main">
                      <div className="alert-top">
                        <span className={`source-badge ${item.source_group}`}>
                          {SOURCE_BADGES[item.source_group] ||
                            item.source_group}
                        </span>

                        <span
                          className={`risk-pill ${riskClass(
                            item.ai_risk_level
                          )}`}
                        >
                          {String(item.ai_risk_level || "-").toUpperCase()} /{" "}
                          {item.ai_risk_score ?? "-"}
                        </span>
                      </div>

                      <h4>{item.title || "-"}</h4>

                      <p className="summary-line">
                        {item.summary || item.category || "-"}
                      </p>

                      <div className="meta-row">
                        <span>
                          <MapPin size={13} />
                          {getLocationText(item)}
                        </span>

                        <span>
                          <Clock3 size={13} />
                          {relativeDate(item.event_time)}
                        </span>
                      </div>
                    </div>

                    <div className="alert-side">
                      {item.need_survey ? (
                        <span className="survey-pill">Need Survey</span>
                      ) : (
                        <span className="no-survey-pill">No Survey</span>
                      )}

                      <span
                        className={`status-pill ${statusClass(
                          item.followup_status
                        )}`}
                      >
                        {String(item.followup_status || "new").replaceAll(
                          "_",
                          " "
                        )}
                      </span>

                      <ChevronRight size={18} />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <aside className="detail-panel">
            {!selectedAlert ? (
              <div className="empty-detail">
                Pilih alert untuk melihat detail.
              </div>
            ) : (
              <>
                <div className="detail-header">
                  <div>
                    <span
                      className={`source-badge ${selectedAlert.source_group}`}
                    >
                      {SOURCE_LABELS[selectedAlert.source_group] ||
                        selectedAlert.source_group}
                    </span>

                    <h3>{selectedAlert.title}</h3>

                    <p>
                      {selectedAlert.source_name} •{" "}
                      {formatDate(selectedAlert.event_time)}
                    </p>
                  </div>

                  <div className="link-actions">
                    {isValidUrl(selectedAlert.source_url) ? (
                      <a
                        href={selectedAlert.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="open-link"
                      >
                        Source
                        <ExternalLink size={14} />
                      </a>
                    ) : null}

                    {isValidUrl(selectedAlert.detail_url) ? (
                      <a
                        href={selectedAlert.detail_url}
                        target="_blank"
                        rel="noreferrer"
                        className="open-link primary"
                      >
                        Detail
                        <ExternalLink size={14} />
                      </a>
                    ) : null}
                  </div>
                </div>

                <div className="risk-strip">
                  <div>
                    <label>Risk Level</label>
                    <span
                      className={`risk-pill ${riskClass(
                        selectedAlert.ai_risk_level
                      )}`}
                    >
                      {String(selectedAlert.ai_risk_level || "-").toUpperCase()}{" "}
                      / {selectedAlert.ai_risk_score ?? "-"}
                    </span>
                  </div>

                  <div>
                    <label>Need Survey</label>
                    <strong>{selectedAlert.need_survey ? "Yes" : "No"}</strong>
                  </div>

                  <div>
                    <label>Telegram</label>
                    <strong>
                      {selectedAlert.telegram_sent ? "Sent" : "Pending"}
                    </strong>
                  </div>

                  <div>
                    <label>Priority</label>
                    <strong>{selectedAlert.priority || "-"}</strong>
                  </div>
                </div>

                <div className="info-card">
                  <label>Prediksi Lokasi</label>
                  <p>{getLocationText(selectedAlert)}</p>
                </div>

                <div className="info-card">
                  <label>Kategori</label>
                  <p>{selectedAlert.category || "-"}</p>
                </div>

                <div className="info-card highlight">
                  <label>Summary AI</label>
                  <p>{selectedAlert.summary || "-"}</p>
                </div>

                <div className="info-card danger-card">
                  <label>Potential Impact</label>
                  <p>{selectedAlert.potential_impact || "-"}</p>
                </div>

                <div className="info-card action-card">
                  <label>Recommended Action</label>
                  <p>{selectedAlert.recommended_action || "-"}</p>
                </div>

                <div className="info-card">
                  <label>Source URL</label>
                  <p className="url-text">
                    {isValidUrl(selectedAlert.source_url) ? (
                      <a
                        href={selectedAlert.source_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {selectedAlert.source_url}
                      </a>
                    ) : (
                      selectedAlert.source_url || "-"
                    )}
                  </p>
                </div>

                <div className="info-card">
                  <label>Detail URL</label>
                  <p className="url-text">
                    {isValidUrl(selectedAlert.detail_url) ? (
                      <a
                        href={selectedAlert.detail_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {selectedAlert.detail_url}
                      </a>
                    ) : (
                      selectedAlert.detail_url || "-"
                    )}
                  </p>
                </div>

                <div className="followup-card">
                  <div className="followup-title">
                    <div>
                      <h4>Tindak Lanjut</h4>
                      <p>Update status operasional alert ini.</p>
                    </div>

                    <Link2 size={18} />
                  </div>

                  <div className="form-grid">
                    <div>
                      <label>Status</label>
                      <select
                        value={form.followup_status}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            followup_status: event.target.value,
                          })
                        }
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status.replaceAll("_", " ")}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label>Priority</label>
                      <select
                        value={form.priority}
                        onChange={(event) =>
                          setForm({ ...form, priority: event.target.value })
                        }
                      >
                        {PRIORITY_OPTIONS.map((priority) => (
                          <option key={priority} value={priority}>
                            {priority}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label>PIC</label>
                      <input
                        value={form.assigned_to}
                        onChange={(event) =>
                          setForm({ ...form, assigned_to: event.target.value })
                        }
                        placeholder="Nama PIC"
                      />
                    </div>

                    <div>
                      <label>Team</label>
                      <input
                        value={form.assigned_team}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            assigned_team: event.target.value,
                          })
                        }
                        placeholder="Team / Area / Regional"
                      />
                    </div>

                    <div>
                      <label>Due Date</label>
                      <input
                        type="date"
                        value={form.due_date || ""}
                        onChange={(event) =>
                          setForm({ ...form, due_date: event.target.value })
                        }
                      />
                    </div>
                  </div>

                  <label>Action Note</label>
                  <textarea
                    value={form.action_note}
                    onChange={(event) =>
                      setForm({ ...form, action_note: event.target.value })
                    }
                    placeholder="Contoh: koordinasi ke teknisi area, survey lokasi, validasi jalur FO..."
                  />

                  <label>Review Notes</label>
                  <textarea
                    value={form.review_notes}
                    onChange={(event) =>
                      setForm({ ...form, review_notes: event.target.value })
                    }
                    placeholder="Catatan review tambahan..."
                  />

                  <button
                    className="save-button"
                    onClick={saveFollowup}
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="spin" size={16} />
                        Saving...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} />
                        Save Follow-up
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </aside>
        </section>
      </main>
    </div>
  );
}