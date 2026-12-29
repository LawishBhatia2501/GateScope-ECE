import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  UserRound,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { api, description } from "./model";
import "./entry.css";

export function SignIn({
  signedIn,
  children,
  guest,
  checking,
  problem,
}: {
  signedIn: () => Promise<void>;
  children: ReactNode;
  guest: () => void;
  checking: boolean;
  problem: string;
}) {
  const [signup, toggle] = useState(false);
  const [show, reveal] = useState(false);
  const [error, warn] = useState("");
  const [busy, lock] = useState(false);
  async function submit(data: object) {
    if (busy || checking) return;
    warn("");
    lock(true);
    try {
      await api("account", data);
      await signedIn();
    } catch (e) {
      warn(description(e));
      lock(false);
    }
  }
  return (
    <div className="entryScreen">
      <div className="entryCard">
        <section className="entryArt">
          <div className="brand">
            <img src="/logo.svg" width="40" alt="" />
            <strong>
              Gate<span>Scope</span>
            </strong>
            <b>ECE</b>
          </div>
          <div className="entryIntro">
            <div className="overline">GATE EC preparation</div>
            <h2>
              Practice by topic.
              <br />
              <span>Test yourself.</span>
            </h2>
            <p>
              Solve past papers, take timed mocks and revisit the questions you
              missed.
            </p>
          </div>
          <div className="entrySignal">{children}</div>
          <div className="entryStats">
            <div>
              <strong>15</strong>Years of PYQs
            </div>
            <div>
              <strong>10</strong>Original mocks
            </div>
            <div>
              <strong>180</strong>Minutes per test
            </div>
          </div>
        </section>
        <div className="entryPane">
          <h1>{signup ? "Create an account" : "Sign in to GateScope"}</h1>
          <p>
            {signup
              ? "Save your progress without an email address."
              : "Save scores, notes and unfinished tests."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              submit({
                action: signup ? "register" : "login",
                name: String(data.get("name")).trim(),
                password: data.get("password"),
              });
            }}
          >
            <label htmlFor="accountName">
              {signup ? "Choose a username" : "Username or email"}
            </label>
            <div className="entryField">
              <UserRound aria-hidden="true" />
              <input
                id="accountName"
                name="name"
                autoCapitalize="none"
                autoComplete="username"
                spellCheck={false}
                placeholder={
                  signup
                    ? "3–32 letters, numbers, _ or -"
                    : "Enter your username or email"
                }
                required
                minLength={3}
                maxLength={signup ? 32 : 70}
                pattern={signup ? "[A-Za-z0-9_\\-]{3,32}" : undefined}
                title={
                  signup
                    ? "Use 3–32 letters, numbers, underscores or hyphens."
                    : undefined
                }
              />
            </div>
            <label htmlFor="pass">GateScope password</label>
            <div className="entryField">
              <LockKeyhole aria-hidden="true" />
              <input
                id="pass"
                name="password"
                type={show ? "text" : "password"}
                autoComplete={signup ? "new-password" : "current-password"}
                required
                minLength={8}
                maxLength={128}
                placeholder={
                  signup ? "At least 8 characters" : "Your GateScope password"
                }
              />
              <button
                className="icon"
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => reveal(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <small className="privacy">
              <ShieldCheck aria-hidden="true" />{" "}
              {signup
                ? "Keep your password safe. There’s no reset option."
                : "Use the password you created for GateScope."}
            </small>
            {(error || problem) && (
              <div className="alert" role="alert">
                {error || problem}
                {problem && (
                  <button type="button" onClick={() => location.reload()}>
                    Reload
                  </button>
                )}
              </div>
            )}
            <button className="btn wide primary" disabled={busy || checking}>
              {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
              <ArrowRight />
            </button>
            <div className="entryToggle">
              {signup ? "Already registered?" : "New to GateScope?"}{" "}
              <button
                className="link"
                type="button"
                disabled={busy}
                onClick={() => {
                  warn("");
                  toggle(!signup);
                  reveal(false);
                }}
              >
                {signup ? "Sign in" : "Create account"}
              </button>
            </div>
          </form>
          <div className="entryDivider">or</div>
          <button className="btn wide" disabled={busy} onClick={guest}>
            <UserRound />
            Continue as guest
          </button>
          <small className="guestInfo">
            Guest progress clears on refresh or exit.
          </small>
        </div>
      </div>
    </div>
  );
}
