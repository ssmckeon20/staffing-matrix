import { useState } from "react";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { Icon, type IconName } from "../components/ui";

type Mode = "sign-in" | "sign-up" | "setup";

const LANDING_FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "team", title: "Team roster & groups", text: "Keep staff, job-duty groups, training status, and overtime rules in one place." },
  { icon: "sliders", title: "Staffing matrix", text: "Build shift coverage across the whole cycle at a glance, group by group." },
  { icon: "print", title: "Employee schedule", text: "Publish a clean, printable schedule with holidays and totals built in." },
  { icon: "sparkles", title: "AI assistant", text: "Ask open-ended questions about coverage and get answers from live schedule data." },
  { icon: "history", title: "Change history", text: "Every edit is logged, and each publish captures a snapshot you can revert to." },
];

interface ClaimableSite { id: string; name: string; cost_center_number: string }

export default function AuthScreen({ mode, hasInvite }: { mode: Mode; hasInvite: boolean }) {
  const { signIn, signUp, signOut, createSite, error, clearError } = useAuth();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [tab, setTab] = useState<"sign-in" | "sign-up">("sign-in");
  const [siteName, setSiteName] = useState("");
  const [costCenter, setCostCenter] = useState("");
  const [claimable, setClaimable] = useState<ClaimableSite[] | null>(null);
  const [localError, setLocalError] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");

  const errorText = localError || error;

  async function handleSubmit() {
    setLocalError("");
    if (!email.trim() || !password) {
      setLocalError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      if (tab === "sign-in") {
        await signIn(email.trim(), password);
      } else {
        if (!firstName.trim() || !lastName.trim()) {
          setLocalError("Enter your first and last name.");
          setBusy(false);
          return;
        }
        await signUp(email.trim(), password, firstName.trim(), lastName.trim());
      }
    } catch (e) {
      setLocalError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateDepartment() {
    setLocalError("");
    if (!siteName.trim()) {
      setLocalError("Give your department a name.");
      return;
    }
    setBusy(true);
    try {
      await createSite(siteName.trim(), costCenter.trim() || "0000");
    } catch (e) {
      setLocalError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotPassword() {
    setForgotError("");
    setForgotMessage("");
    if (!forgotEmail.trim()) {
      setForgotError("Enter the email tied to your account.");
      return;
    }
    setForgotBusy(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim(), {
        redirectTo: window.location.origin,
      });
      if (err) throw err;
      setForgotMessage(`If an account exists for ${forgotEmail.trim()}, a password reset link has been sent. Check your inbox (and spam folder).`);
    } catch (e) {
      setForgotError(String((e as Error).message ?? e));
    } finally {
      setForgotBusy(false);
    }
  }

  if (mode === "setup") {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-brand">
            <div className="brand-mark"><Icon name="layout" size={20} /></div>
            <span>Shiftline</span>
          </div>
          <h1>Set up your workspace</h1>
          <p className="auth-sub">
            If you already had schedules in ShiftLine, claim that workspace below.
            Otherwise, create a new department. You can belong to multiple
            departments and switch between them.
          </p>
          {hasInvite && (
            <div className="auth-invite-note">
              <Icon name="alert" size={14} /> You have a pending invitation. Use the invite link again after setting up your workspace to accept it.
            </div>
          )}
          {errorText && <div className="error-banner"><Icon name="alert" size={14} /> {errorText}</div>}
          {claimable === null ? (
            <button
              className="button button-primary auth-submit"
              onClick={async () => {
                setLocalError("");
                setBusy(true);
                try {
                  const { data, error: err } = await supabase.rpc("list_claimable_sites");
                  if (err) setLocalError(err.message);
                  else setClaimable((data as Claimable[]) ?? []);
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy}
            >
              {busy ? "Checking…" : "Check for my existing schedules"}
            </button>
          ) : claimable.length > 0 ? (
            <div className="auth-claim-list">
              {claimable.map((s) => (
                <div className="auth-claim-row" key={s.id}>
                  <div>
                    <strong>{s.name}</strong>
                    <span>Cost center {s.cost_center_number}</span>
                  </div>
                  <button
                    className="button button-primary"
                    onClick={async () => {
                      setLocalError("");
                      setBusy(true);
                      try {
                        const { error: err } = await supabase.rpc("claim_site", { p_site_id: s.id });
                        if (err) setLocalError(err.message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    disabled={busy}
                  >
                    Claim
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="access-muted">No existing workspace found — create one below.</p>
          )}
          <div className="auth-divider"><span>or create a new department</span></div>
          <div className="auth-field">
            <label>Department name</label>
            <input
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="e.g. Patient Transportation"
            />
          </div>
          <div className="auth-field">
            <label>Cost center number (optional)</label>
            <input
              value={costCenter}
              onChange={(e) => setCostCenter(e.target.value)}
              placeholder="e.g. 4210"
            />
          </div>
          <button className="button button-primary auth-submit" onClick={handleCreateDepartment} disabled={busy}>
            {busy ? "Creating…" : "Create department"}
          </button>
          <button className="button button-ghost auth-secondary" onClick={() => signOut()} disabled={busy}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-screen landing">
      <aside className="landing-hero">
        <div className="landing-hero-brand">
          <div className="brand-mark"><Icon name="layout" size={20} /></div>
          <span>Shiftline</span>
        </div>
        <div className="landing-hero-body">
          <img
            className="landing-photo"
            src="https://images.pexels.com/photos/6129644/pexels-photo-6129644.jpeg?auto=compress&cs=tinysrgb&w=1200"
            alt="Doctors and nurses talking together in a hospital hallway"
          />
          <p className="landing-eyebrow">Staffing &amp; shift management for healthcare teams</p>
          <h1>Scheduling that keeps your whole department covered.</h1>
          <p className="landing-hero-lede">
            Shiftline gives hospital cost centers one place to manage staff, build
            shift coverage, publish printable schedules, and answer staffing
            questions in seconds — so coordinators spend less time in
            spreadsheets and more time on patient care.
          </p>
          <div className="landing-features">
            {LANDING_FEATURES.map((f) => (
              <div className="landing-feature" key={f.title}>
                <div className="landing-feature-icon"><Icon name={f.icon} size={17} /></div>
                <div>
                  <strong>{f.title}</strong>
                  <span>{f.text}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="landing-footnote">Every cost center is its own private workspace. Sign in to continue.</p>
      </aside>
      <div className="landing-panel">
        <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark"><Icon name="layout" size={20} /></div>
          <span>Shiftline</span>
        </div>
        <h1>{tab === "sign-in" ? "Welcome back" : "Create your account"}</h1>
        <p className="auth-sub">
          {hasInvite
            ? "You've been invited to join a department. Sign in or create an account to accept."
            : "Sign in to manage your department's schedule and staffing."}
        </p>
        <div className="auth-tabs">
          <button className={tab === "sign-in" ? "active" : ""} onClick={() => { setTab("sign-in"); clearError(); setLocalError(""); }}>Sign in</button>
          <button className={tab === "sign-up" ? "active" : ""} onClick={() => { setTab("sign-up"); clearError(); setLocalError(""); }}>Sign up</button>
        </div>
        {errorText && <div className="error-banner"><Icon name="alert" size={14} /> {errorText}</div>}
        {tab === "sign-up" && (
          <div className="auth-row">
            <div className="auth-field">
              <label>First name</label>
              <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Jane" />
            </div>
            <div className="auth-field">
              <label>Last name</label>
              <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Diaz" />
            </div>
          </div>
        )}
        <div className="auth-field">
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            placeholder="you@hospital.org"
          />
        </div>
        <div className="auth-field">
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            placeholder={tab === "sign-up" ? "At least 6 characters" : "Your password"}
          />
        </div>
        {tab === "sign-in" && (
          <div className="auth-forgot-row">
            <button type="button" className="auth-forgot-link" onClick={() => { setForgotOpen(true); setForgotEmail(email); setForgotError(""); setForgotMessage(""); }}>
              Forgot password?
            </button>
          </div>
        )}
        <button className="button button-primary auth-submit" onClick={handleSubmit} disabled={busy}>
          {busy ? "Please wait…" : tab === "sign-in" ? "Sign in" : "Create Account"}
        </button>
        </div>
      </div>

      {forgotOpen && (
        <div className="auth-screen" onClick={() => setForgotOpen(false)}>
          <div className="auth-card" onClick={(e) => e.stopPropagation()}>
            <div className="auth-brand">
              <div className="brand-mark"><Icon name="layout" size={20} /></div>
              <span>Shiftline</span>
            </div>
            <h1>Reset your password</h1>
            <p className="auth-sub">Enter the email tied to your account and we'll send you a link to set a new password.</p>
            {forgotError && <div className="error-banner"><Icon name="alert" size={14} /> {forgotError}</div>}
            {forgotMessage && <div className="success-banner"><Icon name="check" size={16} /> {forgotMessage}</div>}
            <div className="auth-field">
              <label>Email</label>
              <input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleForgotPassword()}
                placeholder="you@hospital.org"
                autoFocus
              />
            </div>
            <button className="button button-primary auth-submit" onClick={handleForgotPassword} disabled={forgotBusy}>
              {forgotBusy ? "Sending…" : "Send reset link"}
            </button>
            <button className="button button-ghost auth-secondary" onClick={() => setForgotOpen(false)} disabled={forgotBusy}>
              Back to sign in
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
