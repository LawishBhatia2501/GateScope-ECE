import { useState, useRef, useEffect, type ReactNode } from "react";
import { ArrowRight, Eye, EyeOff, UserRound, LockKeyhole } from "lucide-react";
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
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.referrerPolicy = "strict-origin-when-cross-origin";
    script.onload = () => {
      const client = (
        window as Window & { google?: { accounts: { id: GoogleIdentity } } }
      ).google?.accounts.id;
      if (!client || !node.current) return fail(true);
      client.initialize({
        client_id: id,
        callback: ({ credential }) => callback.current(credential),
      });
      client.renderButton(node.current, {
        size: "large",
        theme: "outline",
        text: "continue_with",
        width: Math.min(node.current.clientWidth, 395),
      });
    };
    script.onerror = () => fail(true);
    document.head.append(script);
    return () => script.remove();
  }, [id]);
  return (
    <div ref={node} className="googleEntry">
      {failed && <small>Google sign-in is unavailable. Reload to retry.</small>}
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
            <div className="overline">GATE preparation</div>
            <h2>
              Practice by topic.
              <br />
              <span>Test yourself.</span>
            </h2>
            <p>
              Work through past GATE EC papers, then try a timed mock in the
              exam interface.
            </p>
          </div>
          {children}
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
          <p>Save your scores, notes and unfinished tests.</p>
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
            <label>
              Gmail address or username
              <input
                name="name"
                autoCapitalize="none"
                autoComplete="username"
                spellCheck={false}
                placeholder="you@gmail.com"
                required
                maxLength={70}
              />
            </label>
            <label htmlFor="pass">GateScope password</label>
            <div className="passField">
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
              <LockKeyhole /> Never enter your Google password here.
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
            Guest work disappears when you refresh or leave.
          </small>
        </div>
      </div>
    </div>
  );
}
