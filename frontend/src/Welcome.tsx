import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Code2, Eye, EyeOff, FileCode2, GitBranch, Github, MessageSquare, SearchCode } from "lucide-react";

type Screen = "home" | "signin" | "signup";

export default function Welcome() {
  const [screen, setScreen] = useState<Screen>("home");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState("");

  function navigate(next: Screen) {
    setScreen(next);
    setNotice("");
    setShowPassword(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(screen === "signup"
      ? "Account registration is not available yet. No account was created."
      : "Sign-in is not available yet. Your details have not been sent.");
  }

  return <div className="public-site">
    <header className="public-header">
      <button className="brand" onClick={() => navigate("home")} aria-label="CodePilot home">
        <span className="brand-mark"><Code2 size={23} /></span><span>CodePilot<span className="brand-ai">AI</span></span>
      </button>
      <nav aria-label="Main navigation">
        {screen === "home" && <a className="public-nav-link" href="#workflow">How it works</a>}
        <button className="public-nav-link" onClick={() => navigate("signin")}>Sign in</button>
        <button className="public-primary small" onClick={() => navigate("signup")}>Get started<ArrowRight size={14} /></button>
      </nav>
    </header>

    {screen === "home" ? <main>
      <section className="product-hero">
        <div className="product-art" aria-hidden="true"><img src="/source-lines.png" alt="" /></div>
        <span className="product-category"><GitBranch size={14} />Your repository, in context</span>
        <h1>CodePilot</h1>
        <p className="product-subtitle">Less searching.<br />More understanding.</p>
        <p className="product-description">Turn a GitHub repository into a conversation. Explore the architecture, follow the logic, and find the files behind the answer.</p>
        <div className="product-actions"><button className="public-primary" onClick={() => navigate("signup")}>Get started<ArrowRight size={16} /></button><button className="public-secondary" onClick={() => navigate("signin")}>Sign in</button></div>
        <div className="product-proof"><FileCode2 size={14} />Repository context. Referenced source files.</div>
      </section>
      <section className="product-workflow" id="workflow" aria-labelledby="workflow-heading">
        <div className="workflow-heading"><h2 id="workflow-heading">From unfamiliar code to a clearer picture.</h2><p>Start with a repository. Follow your curiosity.</p></div>
        <div className="workflow-columns">
          <article><span className="workflow-icon"><Github size={23} strokeWidth={1.5} /></span><h3>Connect a repository</h3><p>Bring in a public GitHub repository. CodePilot reads and indexes its source files.</p></article>
          <article><span className="workflow-icon teal"><MessageSquare size={23} strokeWidth={1.5} /></span><h3>Ask your questions</h3><p>Explore the big picture or dig into a specific implementation using natural language.</p></article>
          <article><span className="workflow-icon copper"><SearchCode size={23} strokeWidth={1.5} /></span><h3>Go back to the source</h3><p>Get explanations with file references, then inspect the code for yourself.</p></article>
        </div>
      </section>
    </main> : <main className="auth-main">
      <div className="auth-layout">
        <div className="auth-intro">
          <span className="product-category"><GitBranch size={14} />CodePilot workspace</span>
          <h1>Your next codebase.<br />A little less unfamiliar.</h1>
          <p>Keep the questions close to the code.</p>
          <ul><li><Check size={16} />Explore repository architecture</li><li><Check size={16} />Understand the implementation</li><li><Check size={16} />Follow source-file references</li></ul>
          <img src="/source-lines.png" alt="" className="auth-art" />
        </div>
        <section className="auth-form-section" aria-labelledby="auth-title">
          <button className="auth-back" onClick={() => navigate("home")}><ArrowLeft size={14} />Back to home</button>
          <div className="auth-form-title"><h2 id="auth-title">{screen === "signin" ? "Welcome back." : "Create your account."}</h2><p>{screen === "signin" ? "Sign in to your CodePilot workspace." : "Start exploring the code behind your next idea."}</p></div>
          <form key={screen} onSubmit={submit} className="auth-form">
            {screen === "signup" && <div className="auth-field"><label htmlFor="full-name">Full name</label><input id="full-name" name="name" autoComplete="name" placeholder="Your name" required maxLength={100} /></div>}
            <div className="auth-field"><label htmlFor="email">Email address</label><input type="email" id="email" name="email" autoComplete="email" placeholder="you@example.com" required /></div>
            <div className="auth-field"><label htmlFor="password">Password</label><div className="password-field"><input type={showPassword ? "text" : "password"} id="password" name="password" autoComplete={screen === "signin" ? "current-password" : "new-password"} placeholder="Enter your password" required minLength={screen === "signup" ? 12 : undefined} /><button className="icon-button" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} title={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>{screen === "signup" && <p className="field-hint">At least 12 characters.</p>}</div>
            {notice && <p className="auth-notice" role="status">{notice}</p>}
            <button className="public-primary auth-submit" type="submit">{screen === "signin" ? "Sign in" : "Create account"}<ArrowRight size={16} /></button>
          </form>
          <p className="auth-switch">{screen === "signin" ? "New to CodePilot?" : "Already have an account?"} <button onClick={() => navigate(screen === "signin" ? "signup" : "signin")}>{screen === "signin" ? "Create an account" : "Sign in"}</button></p>
        </section>
      </div>
    </main>}
    <footer className="public-footer"><span><Code2 size={14} />CodePilot</span><span>Understand the code. Build with context.</span></footer>
  </div>;
}
