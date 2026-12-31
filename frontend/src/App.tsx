import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowDownToLine, ArrowLeft, ArrowRight, BadgeCheck, Camera, Check, CheckCircle2,
  ChevronDown, CircleHelp, Clock3, Eye, EyeOff, FileBadge2, Flag, LayoutDashboard, LogOut, Mail,
  Menu, Search, ShieldCheck, Sparkles, TicketCheck, Users, X,
} from "lucide-react";
import { api, type Category, type Overview, type Participant, type Role } from "./api";
import { Html5Qrcode } from "html5-qrcode";

type LoginResult = { access_token: string; role: Role; username: string };
type ScanResult = { message: string; participant: Participant };
type ScanStage = "checkin" | "finish";

const categories: Category[] = ["3M", "5KM", "10KM"];
const fmt = new Intl.NumberFormat("en-US");

function App() {
  const [role, setRole] = useState<Role | null>(() => localStorage.getItem("marathon_role") as Role | null);
  const [username, setUsername] = useState(() => localStorage.getItem("marathon_user") ?? "");
  const [activeView, setActiveView] = useState("Overview");
  const [mobileMenu, setMobileMenu] = useState(false);

  const signOut = () => {
    localStorage.removeItem("marathon_token");
    localStorage.removeItem("marathon_role");
    localStorage.removeItem("marathon_user");
    setRole(null);
  };

  if (!role) {
    return <LoginScreen onLogin={(result) => {
      localStorage.setItem("marathon_token", result.access_token);
      localStorage.setItem("marathon_role", result.role);
      localStorage.setItem("marathon_user", result.username);
      setRole(result.role);
      setUsername(result.username);
    }} />;
  }
  if (role === "volunteer") return <VolunteerScreen username={username} onSignOut={signOut} />;

  return (
    <div className="portal-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><Activity size={20} strokeWidth={2.5} /></div><span>stride<span className="brand-dot">.</span></span></div>
        <div className="event-chip"><span className="live-dot" /> EVENT DAY <span className="event-year">2025</span></div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="side-nav">
          <button className={`nav-item ${activeView === "Overview" ? "selected" : ""}`} onClick={() => { setActiveView("Overview"); setMobileMenu(false); }}><LayoutDashboard size={18} />Overview</button>
          <button className={`nav-item ${activeView === "Participants" ? "selected" : ""}`} onClick={() => { setActiveView("Participants"); setMobileMenu(false); }}><Users size={18} />Participants</button>
          <button className={`nav-item ${activeView === "Certificates" ? "selected" : ""}`} onClick={() => { setActiveView("Certificates"); setMobileMenu(false); }}><FileBadge2 size={18} />Certificates</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="support-card"><div className="support-icon"><CircleHelp size={17} /></div><strong>Need a hand?</strong><span>Event operations support</span><a href="mailto:operations@stride.run">Contact support <ArrowRight size={13} /></a></div>
          <div className="profile-row"><div className="avatar">A</div><div className="profile-copy"><strong>{username}</strong><span>Event administrator</span></div><button className="icon-btn logout-btn" onClick={signOut} title="Sign out"><LogOut size={17} /></button></div>
        </div>
      </aside>
      {mobileMenu && <button className="scrim" onClick={() => setMobileMenu(false)} aria-label="Close menu" />}
      <main className="main-area">
        <header className="topbar"><button className="icon-btn menu-toggle" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={19} /></button><div className="breadcrumb">Event operations <span>/</span> <strong>{activeView}</strong></div><div className="topbar-right"><div className="sync-status"><span className="live-dot" /> Live updates</div><div className="top-avatar">A</div></div></header>
        {activeView === "Overview" && <OverviewPage />}
        {activeView === "Participants" && <ParticipantsPage />}
        {activeView === "Certificates" && <CertificatesPage />}
      </main>
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: (result: LoginResult) => void }) {
  const [role, setRole] = useState<Role>("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onLogin(await api<LoginResult>("/api/auth/login", { method: "POST", body: JSON.stringify({ username, password, role }) }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  };

  return <div className="login-page">
    <div className="login-art">    <div className="login-art-top"><div className="brand brand-light"><div className="brand-mark"><Activity size={20} strokeWidth={2.5} /></div><span>stride<span className="brand-dot">.</span></span></div><span className="edition-tag">RACE DAY · OPERATIONS</span></div>
      <div className="art-copy"><div className="eyebrow"><span className="live-dot" /> YOUR START LINE</div><h1>Every mile<br />has a <em>story.</em></h1><p>One day. Thousands of strides.<br />Everything you need to keep it moving.</p></div>
      <div className="art-route"><div className="route-stats"><div><strong>15K</strong><span>RUNNERS</span></div><i /><div><strong>3</strong><span>DISTANCES</span></div><i /><div><strong>1</strong><span>UNFORGETTABLE DAY</span></div></div><svg viewBox="0 0 640 174" preserveAspectRatio="none" aria-hidden="true"><path d="M-25 127 C65 127 48 34 145 53 S225 152 310 113 351 34 420 55 490 157 555 111 594 65 668 81" fill="none" stroke="rgba(217,255,170,.5)" strokeWidth="2" strokeDasharray="5 7"/><circle cx="145" cy="53" r="4" fill="#d9ffaa"/><circle cx="420" cy="55" r="4" fill="#d9ffaa"/><circle cx="555" cy="111" r="4" fill="#d9ffaa"/></svg><div className="route-finish"><Flag size={14} /> FINISH LINE</div></div>
      <span className="copyright">MADE FOR THE MOMENT · STRIDE RUN CLUB</span>
    </div>
    <div className="login-panel"><div className="login-panel-inner"><div className="mobile-brand brand"><div className="brand-mark"><Activity size={20} /></div><span>stride<span className="brand-dot">.</span></span></div><div className="login-heading"><span className="eyebrow dark-eyebrow">WELCOME TO EVENT DAY</span><h2>Sign in to your<br />workspace<span className="brand-dot">.</span></h2><p>Choose your access to get started.</p></div>
      <div className="role-picker"><button className={role === "admin" ? "role-option role-active" : "role-option"} onClick={() => { setRole("admin"); setError(""); }}><ShieldCheck size={17} />Admin</button><button className={role === "volunteer" ? "role-option role-active" : "role-option"} onClick={() => { setRole("volunteer"); setError(""); }}><TicketCheck size={17} />Volunteer</button></div>
      <form className="login-form" onSubmit={submit}><label>{role === "admin" ? "Admin username" : "Volunteer username"}<div className="input-wrap"><Users size={17} /><input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Enter your username" required /></div></label>
        <label>Password<div className="input-wrap"><span className="lock-symbol">●</span><input type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" required /><button type="button" className="password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} title={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
        {error && <div className="form-error">{error}</div>}<button className="primary-button login-submit" disabled={busy}>{busy ? "Signing in..." : "Continue"}<ArrowRight size={17} /></button>
      </form><div className="login-foot"><span><ShieldCheck size={14} />Secure event access</span><span>Need help? <a href="mailto:operations@stride.run">Contact support</a></span></div>
    </div></div>
  </div>;
}

function OverviewPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { setData(await api<Overview>("/api/dashboard/overview")); setError(""); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load event overview."); }
  }, []);
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 15000); return () => window.clearInterval(timer); }, [load]);
  const rate = data && data.total_participants ? Math.round((data.checked_in / data.total_participants) * 100) : 0;
  return <section className="page-content">
    <div className="page-heading"><div><div className="eyebrow dark-eyebrow">EVENT DAY <span className="heading-sep">·</span> {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase()}</div><h1>Good morning<span className="brand-dot">,</span> team</h1><p>Here's what's happening on the course today.</p></div><button className="outline-button" onClick={() => void load()}><Activity size={15} /> Refresh data</button></div>
    {error && <div className="notice-error">{error}</div>}
    <div className="stat-grid">
      <StatCard icon={<Users size={17} />} label="Registered runners" value={data ? fmt.format(data.total_participants) : "—"} meta="Across all distances" tone="lime" />
      <StatCard icon={<TicketCheck size={17} />} label="Checked in" value={data ? fmt.format(data.checked_in) : "—"} meta={data ? `${rate}% of registered runners` : "Live attendance"} tone="green" />
      <StatCard icon={<Flag size={17} />} label="Reached the finish" value={data ? fmt.format(data.finished) : "—"} meta="Finish line scans" tone="orange" />
      <StatCard icon={<Clock3 size={17} />} label="Yet to arrive" value={data ? fmt.format(data.not_checked_in) : "—"} meta="Expected at the start" tone="blue" />
    </div>
    <div className="dashboard-grid">
      <div className="panel category-panel"><div className="panel-head"><div><div className="panel-kicker">LIVE ATTENDANCE</div><h2>Runners by distance</h2></div><span className="live-pill"><span className="live-dot" /> LIVE</span></div>
        <div className="category-list">{categories.map((category, index) => {
          const stats = data?.categories[category];
          const total = stats?.total ?? 0;
          const percentage = data?.checked_in ? Math.round((total / data.checked_in) * 100) : 0;
          return <div className="category-row" key={category}><div className={`distance-icon distance-${index}`}><Activity size={16} /></div><div className="distance-name"><strong>{category}</strong><span>{category === "3M" ? "Fun run" : `${category.replace("KM", " km")} course`}</span></div><div className="category-progress"><div className="progress-track"><div className={`progress-fill fill-${index}`} style={{ width: `${percentage}%` }} /></div><span>{percentage}%</span></div><strong className="category-count">{fmt.format(total)}</strong></div>;
        })}</div>
        <div className="category-foot"><span><span className="legend-dot legend-male" /> Male</span><span><span className="legend-dot legend-female" /> Female</span><span><span className="legend-dot legend-other" /> Other</span></div>
      </div>
      <div className="panel gender-panel"><div className="panel-head"><div><div className="panel-kicker">CHECKED-IN RUNNERS</div><h2>Attendance mix</h2></div><Users size={18} className="subtle-icon" /></div>
        <div className="gender-total"><strong>{data ? fmt.format(data.checked_in) : "—"}</strong><span>total arrivals</span></div>
        <div className="gender-breakdown">{(["Male", "Female", "Other"] as const).map((gender) => {
          const total = categories.reduce((sum, category) => sum + (data?.categories[category][gender] ?? 0), 0);
          const percent = data?.checked_in ? Math.round(total / data.checked_in * 100) : 0;
          return <div className="gender-row" key={gender}><div className="gender-label"><span className={`legend-dot legend-${gender.toLowerCase()}`} />{gender}<strong>{fmt.format(total)}</strong><small>{percent}%</small></div><div className="progress-track"><div className={`gender-fill gender-fill-${gender.toLowerCase()}`} style={{ width: `${percent}%` }} /></div></div>;
        })}</div>
        <div className="gender-callout"><Sparkles size={16} /><span>Counts update automatically as participants are scanned.</span></div>
      </div>
    </div>
    <div className="panel category-table-panel"><div className="panel-head table-panel-head"><div><div className="panel-kicker">CATEGORY BREAKDOWN</div><h2>Who’s on the course</h2></div><span className="updated-note"><span className="live-dot" />Auto-refreshes every 15 seconds</span></div>
      <div className="table-scroll"><table><thead><tr><th>DISTANCE</th><th>CHECKED IN</th><th>MALE</th><th>FEMALE</th><th>OTHER</th><th>SHARE</th></tr></thead><tbody>{categories.map((category) => {
        const stats = data?.categories[category];
        const share = data?.checked_in ? Math.round(((stats?.total ?? 0) / data.checked_in) * 100) : 0;
        return <tr key={category}><td><span className={`table-distance-dot dot-${category.toLowerCase()}`} />{category}</td><td className="table-strong">{fmt.format(stats?.total ?? 0)}</td><td>{fmt.format(stats?.Male ?? 0)}</td><td>{fmt.format(stats?.Female ?? 0)}</td><td>{fmt.format(stats?.Other ?? 0)}</td><td><span className="share-cell"><span className="mini-track"><i style={{ width: `${share}%` }} /></span>{share}%</span></td></tr>;
      })}</tbody></table></div></div>
    <div className="data-footnote"><ShieldCheck size={14} /> Live counts reflect successful check-in scans only.</div>
  </section>;
}

function StatCard({ icon, label, value, meta, tone }: { icon: ReactNode; label: string; value: string; meta: string; tone: string }) {
  return <div className="stat-card"><div className={`stat-icon stat-${tone}`}>{icon}</div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-meta">{meta}</span></div>;
}

function ParticipantsPage() {
  const [items, setItems] = useState<Participant[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ search, category, skip: String(page * 50), limit: "50" });
      const result = await api<{ items: Participant[]; total: number }>(`/api/participants?${params}`);
      setItems(result.items); setTotal(result.total); setError("");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load participants."); }
  }, [category, page, search]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 250); return () => window.clearTimeout(timer); }, [load]);
  const importFile = async (file?: File) => {
    if (!file) return;
    setBusy(true); setError("");
    const body = new FormData(); body.append("file", file);
    try { await api("/api/participants/import", { method: "POST", body }); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Participant import failed."); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  return <section className="page-content">
    <div className="page-heading"><div><div className="eyebrow dark-eyebrow">EVENT ROSTER</div><h1>Participants<span className="brand-dot">.</span></h1><p>Find runners, check registration details and manage your roster.</p></div><button className="primary-button" onClick={() => fileRef.current?.click()} disabled={busy}><ArrowDownToLine size={16} />{busy ? "Importing..." : "Import participant CSV"}</button></div>
    {error && <div className="notice-error">{error}</div>}
    <div className="panel roster-panel"><div className="roster-toolbar"><div className="search-box"><Search size={17} /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Search name, UID or email" /></div><label className="filter-select"><span>Distance</span><select value={category} onChange={(e) => { setCategory(e.target.value); setPage(0); }}><option value="">All distances</option>{categories.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label><span className="result-count">{fmt.format(total)} participants</span><input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden-input" onChange={(e) => void importFile(e.target.files?.[0])} /></div>
      <div className="table-scroll"><table><thead><tr><th>PARTICIPANT</th><th>UID</th><th>DISTANCE</th><th>GENDER</th><th>CHECK-IN</th><th>FINISH</th></tr></thead><tbody>{items.map((item) => <tr key={item.uid}><td><div className="participant-cell"><div className="participant-avatar">{item.name.trim().charAt(0).toUpperCase()}</div><div><strong>{item.name}</strong><span>{item.email}</span></div></div></td><td><code>{item.uid}</code></td><td><span className={`distance-badge badge-${item.category.toLowerCase()}`}>{item.category}</span></td><td>{item.gender}</td><td>{item.checked_in_at ? <span className="status-tag status-done"><CheckCircle2 size={13} />Checked in</span> : <span className="status-tag status-waiting">Not arrived</span>}</td><td>{item.finished_at ? <span className="status-tag status-done"><Flag size={12} />Finished</span> : <span className="status-tag status-waiting">—</span>}</td></tr>)}
        {!items.length && <tr><td className="empty-table" colSpan={6}>{error ? "Roster unavailable." : "No participants found. Import your registration CSV to get started."}</td></tr>}</tbody></table></div>
      <div className="pagination"><span>Showing {total ? page * 50 + 1 : 0}–{Math.min((page + 1) * 50, total)} of {fmt.format(total)}</span><div><button className="icon-btn" disabled={page === 0} onClick={() => setPage(Math.max(0, page - 1))}><ArrowLeft size={16} /></button><button className="icon-btn" disabled={(page + 1) * 50 >= total} onClick={() => setPage(page + 1)}><ArrowRight size={16} /></button></div></div>
    </div><div className="import-note"><CircleHelp size={15} /><span>CSV columns required: <code>uid,email,name,category,gender</code>. Categories: 3M, 5KM, 10KM. Duplicate UIDs update registration details without erasing scan history.</span></div>
  </section>;
}

function CertificatesPage() {
  const [uid, setUid] = useState("");
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const search = async (event: FormEvent) => {
    event.preventDefault(); setError(""); setParticipant(null); setBusy(true);
    try { setParticipant(await api<Participant>(`/api/participants/${encodeURIComponent(uid.trim())}`)); }
    catch (err) { setError(err instanceof Error ? err.message : "Participant not found."); }
    finally { setBusy(false); }
  };
  return <section className="page-content">
    <div className="page-heading"><div><div className="eyebrow dark-eyebrow">FINISH-LINE MOMENT</div><h1>Finish certificates<span className="brand-dot">.</span></h1><p>Find a finisher and create a personalized certificate to print or save.</p></div></div>
    <div className="certificate-layout"><div className="panel certificate-search-panel"><div className="certificate-icon"><FileBadge2 size={20} /></div><div className="panel-kicker">CERTIFICATE STUDIO</div><h2>Celebrate their finish.</h2><p>Enter a runner’s UID to prepare their personalized finish-line certificate.</p>
      <form onSubmit={search}><label className="field-label">Participant UID</label><div className="search-box cert-search"><Search size={16} /><input value={uid} onChange={(e) => setUid(e.target.value)} placeholder="e.g. STR-20481" required /></div>{error && <div className="form-error">{error}</div>}<button className="primary-button cert-find" disabled={busy}>{busy ? "Looking up..." : "Find participant"}<ArrowRight size={16} /></button></form>
      <div className="cert-tip"><Sparkles size={16} /><span>Finish certificates are generated after a participant’s finish-line scan has been recorded.</span></div>
    </div><div className="certificate-preview-wrap">{participant?.finished_at ? <div className="certificate-paper"><div className="cert-corner cert-corner-tl" /><div className="cert-corner cert-corner-br" /><div className="cert-paper-inner"><div className="cert-logo"><span className="cert-logo-mark"><Activity size={18} /></span> STRIDE RUN CLUB</div><div className="cert-medal"><BadgeCheck size={34} /></div><span className="cert-eyebrow">OFFICIAL FINISHER CERTIFICATE</span><h2>This certifies that</h2><h1>{participant.name}</h1><div className="cert-rule" /><p>has completed the <strong>{participant.category}</strong> at the<br /><strong>Stride Marathon</strong></p><div className="cert-details"><div><span>PARTICIPANT ID</span><strong>{participant.uid}</strong></div><div><span>DATE</span><strong>{new Date(participant.finished_at).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</strong></div></div><div className="cert-bottom"><span className="cert-signature">Stride Run Club</span><span className="cert-finish-stamp">OFFICIAL FINISHER</span></div></div><button className="primary-button print-button no-print" onClick={() => window.print()}><ArrowDownToLine size={16} />Print / Save PDF</button></div> : participant ? <div className="certificate-placeholder"><div className="placeholder-award"><Clock3 size={27} /></div><strong>Finish certificate not ready</strong><span>{participant.name} needs a recorded finish-line scan<br />before a finisher certificate can be generated.</span><div className="placeholder-lines"><i /><i /><i /></div></div> : <div className="certificate-placeholder"><div className="placeholder-award"><FileBadge2 size={28} /></div><strong>Your certificate preview</strong><span>Look up a participant to generate their<br />personalized certificate.</span><div className="placeholder-lines"><i /><i /><i /></div></div>}</div></div>
  </section>;
}

function parseBarcode(raw: string): { uid: string; email?: string } | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === "object" && "uid" in parsed && "email" in parsed) {
      const record = parsed as { uid: unknown; email: unknown };
      if (typeof record.uid === "string" && typeof record.email === "string" && record.uid.trim() && record.email.trim()) {
        return { uid: record.uid.trim(), email: record.email.trim() };
      }
    }
  } catch { /* Scanners commonly emit a delimited text value instead of JSON. */ }
  const parts = value.split(/[|,;\t]/).map((part) => part.trim());
  const emailIndex = parts.findIndex((part) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part));
  if (emailIndex >= 0 && parts.length >= 2) {
    const uid = parts[emailIndex === 0 ? 1 : 0];
    if (uid) return { uid, email: parts[emailIndex] };
  }
  const match = value.match(/^(.+?)\s+([^\s@]+@[^\s@]+\.[^\s@]+)$/);
  if (match) return { uid: match[1].trim(), email: match[2].trim() };
  if (/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(value)) return { uid: value };
  return null;
}

function VolunteerScreen({ username, onSignOut }: { username: string; onSignOut: () => void }) {
  const [stage, setStage] = useState<ScanStage>("checkin");
  const [barcode, setBarcode] = useState("");
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string; participant?: Participant } | null>(null);
  const [busy, setBusy] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // The scanner may already have stopped after a successful scan.
      }
      scannerRef.current = null;
    }
    setCameraOn(false);
  }, []);
  useEffect(() => () => {
    if (scannerRef.current) {
      void scannerRef.current.stop().catch(() => {});
      scannerRef.current.clear();
      scannerRef.current = null;
    }
  }, []);
  const submitScan = async (event?: FormEvent, value = barcode) => {
    event?.preventDefault();
    const parsed = parseBarcode(value);
    if (!parsed) { setMessage({ kind: "error", text: "Barcode not recognized. It should contain a UID and email address." }); return; }
    setBusy(true); setMessage(null);
    try {
      const result = await api<ScanResult>(`/api/checkins/${encodeURIComponent(parsed.uid)}`, { method: "POST", body: JSON.stringify({ email: parsed.email, stage }) });
      setMessage({ kind: "success", text: result.message, participant: result.participant });
      setBarcode("");
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Unable to record scan." });
    } finally { setBusy(false); inputRef.current?.focus(); }
  };
  const startCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is unavailable. Check browser permissions or use the scanner input.");
      return;
    }
    try {
      setCameraOn(true);
      await new Promise((resolve) => window.setTimeout(resolve, 50));
      const scanner = new Html5Qrcode("barcode-camera");
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedValue) => {
          void stopCamera();
          setBarcode(decodedValue);
          void submitScan(undefined, decodedValue);
        },
        () => {},
      );
    } catch (err) {
      setCameraOn(false);
      setCameraError(err instanceof Error ? err.message : "Camera access is unavailable. Check browser permissions or use the scanner input.");
    }
  };

  return <div className="volunteer-page"><header className="volunteer-top"><div className="brand"><div className="brand-mark"><Activity size={19} /></div><span>stride<span className="brand-dot">.</span></span></div><div className="volunteer-top-right"><span className="volunteer-user"><span className="live-dot" />Volunteer station</span><div className="volunteer-name">{username}</div><button className="icon-btn" title="Sign out" onClick={onSignOut}><LogOut size={17} /></button></div></header>
    <main className="scanner-main"><div className="scanner-heading"><div className="eyebrow dark-eyebrow">RACE DAY · VOLUNTEER STATION</div><h1>Ready when<br /><em>they are.</em></h1><p>Scan a runner’s barcode to keep the race moving.</p></div>
      <div className="stage-toggle"><button className={stage === "checkin" ? "stage-selected" : ""} onClick={() => { setStage("checkin"); setMessage(null); }}><TicketCheck size={16} />Start check-in</button><button className={stage === "finish" ? "stage-selected" : ""} onClick={() => { setStage("finish"); setMessage(null); }}><Flag size={16} />Finish line</button></div>
      <div className="scanner-card">
        <div className="scanner-instructions"><div className="scan-step"><span>01</span><div><strong>{stage === "checkin" ? "Scan to check in" : "Scan at the finish"}</strong><small>{stage === "checkin" ? "Read the UID; email is optional if printed." : "Record this participant as across the finish line."}</small></div></div><span className="scanner-secure"><ShieldCheck size={14} />SECURE SCAN</span></div>
        <div className={`camera-frame ${cameraOn ? "camera-active" : ""}`}>{cameraOn ? <><div id="barcode-camera" className="barcode-camera" /><button className="camera-close" onClick={() => void stopCamera()}><X size={17} /></button><span className="camera-hint"><span className="live-dot" />Center the participant barcode</span></> : <><div className="camera-placeholder"><div className="camera-icon"><Camera size={24} /></div><strong>Camera scanner</strong><span>Use your device camera to scan a barcode</span><button className="outline-button" onClick={() => void startCamera()}><Camera size={15} />Open camera</button></div></>}</div>
        {cameraError && <div className="scanner-warning">{cameraError}</div>}
        <div className="or-divider"><span />OR USE A BARCODE SCANNER<span /></div>
        <form className="barcode-form" onSubmit={(event) => void submitScan(event)}><label className="field-label" htmlFor="barcode-input">Barcode value <span>UID or UID + email</span></label><div className="barcode-input-wrap"><input id="barcode-input" ref={inputRef} autoFocus autoComplete="off" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Scan barcode or type UID,email" /><span className="enter-hint">↵ ENTER</span></div><button className="primary-button scan-submit" disabled={busy}>{busy ? "Recording scan..." : stage === "checkin" ? "Confirm check-in" : "Record finish"}<ArrowRight size={16} /></button></form>
        {message && <div className={`scan-result ${message.kind}`}><div className="result-icon">{message.kind === "success" ? <Check size={20} /> : <X size={20} />}</div><div><strong>{message.kind === "success" ? message.participant?.name : "Scan not recorded"}</strong><span>{message.text}</span>{message.participant && <small>{message.participant.uid} · {message.participant.category} · {message.participant.email}</small>}</div></div>}
      </div><p className="volunteer-help"><Mail size={14} />Having trouble? Ask your event lead for help.</p>
    </main><div className="scanner-bottom"><span>STRIDE RIVERSIDE MARATHON</span><span>EVERY SCAN COUNTS <span className="brand-dot">✳</span></span></div>
  </div>;
}

export default App;
