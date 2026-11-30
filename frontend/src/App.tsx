import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle, ArrowDown, ArrowRight, ArrowUp, BookOpen, Check,
  ChevronDown, ChevronRight, Code2, Copy, ExternalLink, FileCode2,
  FolderGit2, GitBranch, Github, Layers3, Loader2, MessageSquare,
  PanelLeftClose, PanelLeftOpen, Plus, RotateCcw, X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { askRepository, createRepository, type AnswerSource, type CodeRepoResponse } from "./api/codepilotApi";

type ChatMessage = { id: string; role: "user" | "assistant"; content: string; sources?: AnswerSource[] };
const STARTERS = [
  { icon: Layers3, title: "Understand the architecture", detail: "See how the pieces fit together", prompt: "Explain the high-level architecture of this repository." },
  { icon: Code2, title: "Follow the implementation", detail: "Explore the core business logic", prompt: "What are the main modules and how do they work together?" },
  { icon: GitBranch, title: "Trace the data flow", detail: "Follow a request through the code", prompt: "Trace a typical request through the controllers, services, and data layer." },
  { icon: FileCode2, title: "Explore the tests", detail: "Find what is covered", prompt: "Explain the tests in this repository and the behavior they cover." },
];
const STATUS_LABELS: Record<CodeRepoResponse["status"], string> = {
  QUEUED: "Queued", CLONING: "Cloning", PARSING: "Reading files",
  INDEXING: "Indexing", READY: "Ready", FAILED: "Failed",
};
function makeThreadId() { return "chat-" + crypto.randomUUID(); }
function repositoryName(repo: CodeRepoResponse | null) {
  if (!repo) return "";
  try { return new URL(repo.url).pathname.replace(/^\/|\/$/g, "").replace(/\.git$/, ""); }
  catch { return repo.name; }
}
function sourceUrl(repo: CodeRepoResponse | null, path: string) {
  if (!repo) return undefined;
  try {
    const url = new URL(repo.url);
    if (url.protocol !== "https:" || url.hostname !== "github.com") return undefined;
    return url.origin + url.pathname.replace(/\/$/, "").replace(/\.git$/, "") +
      "/blob/HEAD/" + path.split("/").map(encodeURIComponent).join("/");
  } catch { return undefined; }
}
function CopyAnswer({ content }: { content: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); }
  }
  return <button type="button" className="icon-button" title={copied ? "Copied" : "Copy answer"}
    aria-label={copied ? "Answer copied" : "Copy answer"} onClick={() => void copy()}>
    {copied ? <Check size={15} /> : <Copy size={15} />}
  </button>;
}

export default function App({ onSignOut, signingOut }: { onSignOut: () => void; signingOut: boolean }) {
  const [repoUrl, setRepoUrl] = useState("");
  const [repo, setRepo] = useState<CodeRepoResponse | null>(null);
  const [threadId, setThreadId] = useState(makeThreadId);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isCreatingRepo, setIsCreatingRepo] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const repoInput = useRef<HTMLInputElement>(null);
  const questionInput = useRef<HTMLTextAreaElement>(null);
  const latestSources = useMemo(() =>
    [...messages].reverse().find(message => message.role === "assistant")?.sources ?? [], [messages]);
  const name = repositoryName(repo);
  const canAsk = !!repo && repo.status === "READY" && !isAsking && !isCreatingRepo;
  const answerCount = messages.filter(message => message.role === "assistant").length;

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [messages, isAsking]);
  useEffect(() => {
    if (!questionInput.current) return;
    questionInput.current.style.height = "auto";
    questionInput.current.style.height = Math.min(questionInput.current.scrollHeight, 160) + "px";
  }, [question]);
  useEffect(() => {
    if (!sidebarOpen && !showSources) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") { setSidebarOpen(false); setShowSources(false); }
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [sidebarOpen, showSources]);

  async function handleCreateRepo(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!repoUrl.trim() || isCreatingRepo || isAsking) return;
    setIsCreatingRepo(true);
    setError(null);
    try {
      const createdRepo = await createRepository(repoUrl.trim());
      setRepo(createdRepo);
      setThreadId(makeThreadId());
      setMessages([]);
      setQuestion("");
      if (createdRepo.status === "FAILED") setError(createdRepo.errorMessage || "Repository indexing failed. Try connecting again.");
      else setSidebarOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to connect the repository. Try again.");
    } finally { setIsCreatingRepo(false); }
  }
  async function submitQuestion(value: string) {
    if (!canAsk || !repo || !value.trim()) return;
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: value.trim() };
    setMessages(current => [...current, userMessage]);
    setQuestion("");
    setIsAsking(true);
    setError(null);
    try {
      const response = await askRepository(repo.id, userMessage.content, threadId);
      setMessages(current => [...current, {
        id: crypto.randomUUID(), role: "assistant", content: response.answer, sources: response.sources,
      }]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to get an answer. Try again.");
      setQuestion(value);
    } finally { setIsAsking(false); }
  }
  function newConversation() {
    if (isAsking || isCreatingRepo) return;
    setMessages([]); setQuestion(""); setThreadId(makeThreadId()); setError(null);
  }
  function chooseStarter(prompt: string) {
    setQuestion(prompt);
    if (!repo) { setSidebarOpen(true); requestAnimationFrame(() => repoInput.current?.focus()); }
    else questionInput.current?.focus();
  }

  const sourcesContent = <>
    <div className="panel-heading">
      <div className="flex items-center gap-2"><BookOpen size={16} /><h2>Sources</h2><span className="count">{latestSources.length}</span></div>
      <button className="icon-button sources-close" title="Close sources" aria-label="Close sources" onClick={() => setShowSources(false)}><X size={17} /></button>
    </div>
    <div className="source-content">
      {latestSources.length === 0 ? <div className="source-empty">
        <div className="file-stack"><FileCode2 size={24} strokeWidth={1.4} /></div>
        <h3>No references yet</h3>
        <p>File references from your latest answer will appear here.</p>
      </div> : <>
        <p className="section-caption">Referenced in the latest answer</p>
        <ul className="source-list">{latestSources.map((source, index) => {
          const href = sourceUrl(repo, source.path);
          const filename = source.path.split("/").pop();
          return <li key={source.path + index}>
            <div className="source-file-icon"><FileCode2 size={17} /></div>
            <div className="min-w-0 flex-1">
              {href ? <a href={href} target="_blank" rel="noreferrer" className="source-name">{filename}<ExternalLink size={12} /></a> : <strong className="source-name">{filename}</strong>}
              <p className="source-path">{source.path}</p>
              <span className="language-label">{source.language}</span>
            </div>
          </li>;
        })}</ul>
      </>}
    </div>
    <div className="source-footer"><GitBranch size={14} /><span>{repo ? name : "No repository connected"}</span></div>
  </>;

  return <div className="app-shell">
    <a className="skip-link" href="#conversation">Skip to conversation</a>
    <header className="app-header">
      <a className="brand" href="/" aria-label="CodePilot workspace"><span className="brand-mark"><Code2 size={23} strokeWidth={2.3} /></span><span>CodePilot<span className="brand-ai">AI</span></span></a>
      <div className="header-divider" />
      <span className="workspace-label">Repository workspace</span>
      <div className="header-end"><span className="session-label"><span className="neutral-dot" />{repo ? "Repository connected" : "No repository connected"}</span>
        <button className="public-nav-link" onClick={onSignOut} disabled={signingOut}>{signingOut ? "Signing out…" : "Sign out"}</button>
        <a href="https://github.com" target="_blank" rel="noreferrer" className="icon-button github-link" title="Open GitHub" aria-label="Open GitHub"><Github size={18} /></a>
      </div>
    </header>
    <div className="workspace-grid">
      {sidebarOpen && <button className="mobile-backdrop" onClick={() => setSidebarOpen(false)} aria-label="Close repository panel" />}
      <aside className={"repository-panel " + (sidebarOpen ? "is-open" : "")} aria-label="Repository">
        <div className="panel-heading"><span>Workspace</span><button className="icon-button sidebar-close" title="Close repository panel" aria-label="Close repository panel" onClick={() => setSidebarOpen(false)}><PanelLeftClose size={17} /></button><FolderGit2 className="desktop-folder" size={16} /></div>
        <div className="repository-body">
          <div className="active-navigation"><MessageSquare size={16} /><span>Repository chat</span><span className="nav-indicator" /></div>
          <div className="sidebar-section-heading"><h2>Repository</h2><Github size={15} /></div>
          <form onSubmit={handleCreateRepo}>
            <label htmlFor="repo-url" className="field-label">GitHub URL</label>
            <div className="repo-input-wrap"><input ref={repoInput} id="repo-url" type="url" required value={repoUrl} onChange={event => setRepoUrl(event.target.value)} placeholder="https://github.com/owner/repo" disabled={isCreatingRepo || isAsking} autoComplete="url" /></div>
            <button type="submit" className="connect-button" disabled={isCreatingRepo || isAsking || !repoUrl.trim()}>
              {isCreatingRepo ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              {isCreatingRepo ? "Connecting repository..." : repo ? "Connect repository" : "Connect repository"}
              {!isCreatingRepo && <ArrowRight size={14} className="ml-auto" />}
            </button>
          </form>
          {repo ? <div className="connected-repository">
            <div className="flex items-start gap-2"><FolderGit2 size={18} className="mt-0.5 shrink-0 text-[var(--accent)]" /><div className="min-w-0"><strong>{name.split("/").pop()}</strong><p>{name.split("/").slice(0, -1).join("/")}</p></div></div>
            <div className={"repo-status status-" + repo.status.toLowerCase()}><span />{STATUS_LABELS[repo.status]}</div>
            <a href={repo.url.startsWith("https://github.com/") ? repo.url : undefined} target="_blank" rel="noreferrer" className="repo-external">View on GitHub<ExternalLink size={12} /></a>
          </div> : <div className="repository-placeholder"><FolderGit2 size={19} /><span>No repository selected</span></div>}
          <div className="sidebar-section-heading conversation-heading"><h2>Conversation</h2><button className="icon-button" title="New conversation" aria-label="New conversation" disabled={isAsking || isCreatingRepo || messages.length === 0} onClick={newConversation}><Plus size={16} /></button></div>
          <div className="thread-item"><MessageSquare size={14} /><span>{messages[0]?.content || "New conversation"}</span></div>
        </div>
        <div className="sidebar-bottom"><span className="small-brand"><Code2 size={16} />CodePilot</span><span className="version-label">Workspace</span></div>
      </aside>
      <main className="conversation-panel" id="conversation">
        <div className="conversation-toolbar">
          <button className="icon-button sidebar-open" title="Open repository panel" aria-label="Open repository panel" onClick={() => setSidebarOpen(true)}><PanelLeftOpen size={18} /></button>
          <span className="breadcrumb"><FolderGit2 size={16} /><span>{repo ? name : "Workspace"}</span><ChevronRight size={13} /><strong>Chat</strong></span>
          <div className="flex items-center gap-2"><button className="icon-button" title="New conversation" aria-label="Reset conversation" onClick={newConversation} disabled={isAsking || isCreatingRepo || messages.length === 0}><RotateCcw size={15} /></button><button className="sources-toggle" onClick={() => setShowSources(value => !value)} aria-expanded={showSources}><BookOpen size={15} />Sources<span className="count">{latestSources.length}</span></button></div>
        </div>
        <div className="conversation-scroll">
          {messages.length === 0 ? <div className="welcome-state">
            <img className="source-art" src="/source-lines.png" width="360" height="144" alt="" />
            <div className="welcome-wordmark"><Code2 size={18} />CodePilot</div>
            <h1>Your codebase, understood.</h1>
            <p className="welcome-description">{repo ? "A fresh perspective on " + name + "." : "Every repository has a story. Find yours in the code."}</p>
            <div className="starter-grid">{STARTERS.map(({ icon: Icon, title, detail, prompt }) => <button key={title} className="starter" disabled={isCreatingRepo || isAsking} onClick={() => chooseStarter(prompt)}>
              <Icon size={19} strokeWidth={1.6} /><span><strong>{title}</strong><small>{detail}</small></span><ArrowUp size={14} className="starter-arrow" />
            </button>)}</div>
            {!repo && <button className="welcome-connect" onClick={() => { setSidebarOpen(true); repoInput.current?.focus(); }}><Github size={14} />Connect a repository to begin<ArrowRight size={13} /></button>}
          </div> : <div className="message-list">
            {messages.map(message => <article className={"message message-" + message.role} key={message.id}>
              <div className={"message-avatar " + message.role}>{message.role === "assistant" ? <Code2 size={17} /> : "Y"}</div>
              <div className="message-body"><div className="message-heading"><strong>{message.role === "assistant" ? "CodePilot" : "You"}</strong>{message.role === "assistant" && <span className="answer-label">Repository answer</span>}</div>
                {message.role === "assistant" ? <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: props => <a {...props} target="_blank" rel="noreferrer" /> }}>{message.content}</ReactMarkdown></div> : <p className="user-content">{message.content}</p>}
                {message.role === "assistant" && <div className="answer-footer"><span><FileCode2 size={13} />{message.sources?.length ?? 0} source {(message.sources?.length ?? 0) === 1 ? "file" : "files"}</span><CopyAnswer content={message.content} /></div>}
              </div>
            </article>)}
            {isAsking && <div className="message" role="status"><div className="message-avatar assistant"><Code2 size={17} /></div><div className="message-body"><div className="message-heading"><strong>CodePilot</strong></div><p className="thinking"><Loader2 size={14} className="animate-spin" />Reading your repository...</p></div></div>}
            <div ref={bottom} />
          </div>}
        </div>
        <div className="composer-region">
          {error && <div className="error-notice" role="alert"><AlertCircle size={16} className="shrink-0 mt-0.5" /><span>{error}</span><button className="icon-button" title="Dismiss error" aria-label="Dismiss error" onClick={() => setError(null)}><X size={15} /></button></div>}
          {repo && repo.status !== "READY" && !error && <div className="indexing-notice" role="status"><AlertCircle size={15} /><span>{repo.status === "FAILED" ? "Indexing failed. Connect the repository again to retry." : STATUS_LABELS[repo.status] + ". The repository is not ready for questions yet."}</span></div>}
          <form className="composer" onSubmit={event => { event.preventDefault(); void submitQuestion(question); }}>
            <label className="sr-only" htmlFor="question">Question about your repository</label>
            <textarea ref={questionInput} id="question" rows={1} value={question} onChange={event => setQuestion(event.target.value)} placeholder={repo ? "Ask anything about this repository..." : "What would you like to understand?"} disabled={isAsking || isCreatingRepo} onKeyDown={event => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void submitQuestion(question); }
            }} />
            <div className="composer-bottom"><span className="composer-context"><FolderGit2 size={14} /><span>{repo ? name.split("/").pop() : "No repository connected"}</span><ChevronDown size={12} /></span><button className="send-button" type="submit" disabled={!canAsk || !question.trim()} title="Send question" aria-label="Send question">{isAsking ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} />}</button></div>
          </form>
          <div className="composer-caption"><span>Answers can be imperfect. Check the source.</span><span className="answer-count">{answerCount} {answerCount === 1 ? "answer" : "answers"} in this conversation</span></div>
        </div>
      </main>
      {showSources && <button className="sources-backdrop" aria-label="Close sources" onClick={() => setShowSources(false)} />}
      <aside className={"sources-panel " + (showSources ? "is-open" : "")} aria-label="Answer sources">{sourcesContent}</aside>
    </div>
    <footer className="statusbar"><span><GitBranch size={12} />{repo ? name : "No repository selected"}</span><span className="statusbar-right">{isCreatingRepo ? "Connecting" : isAsking ? "Generating answer" : repo ? STATUS_LABELS[repo.status] : "Not connected"}<span className={"status-dot " + (repo?.status === "READY" ? "ready" : "")} /></span></footer>
  </div>;
}
