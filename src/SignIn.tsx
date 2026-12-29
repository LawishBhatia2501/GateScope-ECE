import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  UserRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { api, description } from "./model";
import "./entry.css";

type GoogleIdentity = {
  initialize: (options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }) => void;
  renderButton: (parent: HTMLElement, options: object) => void;
};

function GoogleButton({
  id,
  login,
}: {
  id: string;
  login: (credential: string) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const callback = useRef(login);
  callback.current = login;
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const host = node.current;
    if (!host) return;
    let active = true;
    let observer: ResizeObserver | undefined;
    const unavailable = () => {
      if (!active) return;
      active = false;
      observer?.disconnect();
      host.replaceChildren();
      fail(true);
    };
    const timer = window.setTimeout(unavailable, 10000);
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.referrerPolicy = "strict-origin-when-cross-origin";
    script.onload = () => {
      if (!active) return;
      clearTimeout(timer);
      const client = (
        window as Window & { google?: { accounts: { id: GoogleIdentity } } }
      ).google?.accounts?.id;
      if (!client) return unavailable();
      try {
        client.initialize({
          client_id: id,
          callback: ({ credential }) => {
            if (active && credential) callback.current(credential);
          },
        });
        // Google renders a fixed-width iframe. Resize it after a window change.
        let lastWidth = 0;
        observer = new ResizeObserver(() => {
          const width = Math.min(host.clientWidth, 400);
          if (!active || !width || width === lastWidth) return;
          lastWidth = width;
          host.replaceChildren();
          try {
            client.renderButton(host, {
              size: "large",
              theme: "outline",
              text: "continue_with",
              width,
            });
          } catch {
            unavailable();
          }
        });
        observer.observe(host);
      } catch {
        unavailable();
      }
    };
    script.onerror = unavailable;
    document.head.append(script);
    return () => {
      active = false;
      clearTimeout(timer);
      observer?.disconnect();
      host.replaceChildren();
      script.remove();
    };
  }, [id, attempt]);
  return (
    <div className="googleEntry">
      <div ref={node} hidden={failed} />
      {failed && (
        <small role="status">
          Google sign-in is unavailable.{" "}
          <button
            className="link"
            type="button"
            onClick={() => {
              fail(false);
              retry((n) => n + 1);
            }}
          >
            Retry
          </button>
        </small>
      )}
    </div>
  );
}
export function SignIn({
  signedIn,
  children,
  clientId,
  guest,
  checking,
  problem,
}: {
  signedIn: () => Promise<void>;
  children: ReactNode;
  clientId?: string;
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
              ? "Keep your progress across devices."
              : "Save scores, notes and unfinished tests."}
          </p>
          {clientId && (
            <GoogleButton
              id={clientId}
              login={(credential) => submit({ action: "google", credential })}
            />
          )}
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
            <label htmlFor="accountName">Gmail address or username</label>
            <div className="entryField">
              <Mail aria-hidden="true" />
              <input
                id="accountName"
                name="name"
                autoCapitalize="none"
                autoComplete="username"
                spellCheck={false}
                placeholder="you@gmail.com"
                required
                maxLength={70}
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
              <ShieldCheck aria-hidden="true" /> Never enter your Google
              password here.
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
