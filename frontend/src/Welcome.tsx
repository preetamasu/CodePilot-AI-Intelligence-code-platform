import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Code2, FileCode2, GitBranch, Github, MessageSquare, SearchCode } from "lucide-react";
import { startLogin } from "./api/codepilotApi";

type Screen = "home" | "signin" | "signup";

export default function Welcome() {
  const [screen, setScreen] = useState<Screen>("home");

  function navigate(next: Screen) {
    setScreen(next);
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
          <div className="auth-form">
            <p className="auth-notice">Continue to our secure Amazon Cognito page to {screen === "signin" ? "sign in" : "sign up"}. Your password is handled by Cognito.</p>
            <button className="public-primary auth-submit" type="button" onClick={startLogin}>Continue securely<ArrowRight size={16} /></button>
            {screen === "signup" && <p className="field-hint">Choose “Sign up” on the next page to create your account.</p>}
          </div>
          <p className="auth-switch">{screen === "signin" ? "New to CodePilot?" : "Already have an account?"} <button onClick={() => navigate(screen === "signin" ? "signup" : "signin")}>{screen === "signin" ? "Create an account" : "Sign in"}</button></p>
        </section>
      </div>
    </main>}
    <footer className="public-footer"><span><Code2 size={14} />CodePilot</span><span>Understand the code. Build with context.</span></footer>
  </div>;
}
