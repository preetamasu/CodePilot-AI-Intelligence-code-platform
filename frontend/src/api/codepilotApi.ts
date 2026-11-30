export type RepositoryStatus =
  | "QUEUED"
  | "CLONING"
  | "PARSING"
  | "INDEXING"
  | "READY"
  | "FAILED";

export type CodeRepoResponse = {
  id: string;
  name: string;
  url: string;
  status: RepositoryStatus;
  errorMessage: string | null;
  createdAt: string;
};

export type AnswerSource = {
  path: string;
  language: string;
};

export type FastApiResponse = {
  answer: string;
  sources: AnswerSource[];
  thread_id: string;
};

// Production requests stay on the frontend origin; Vercel proxies them to Spring Boot.
const API_BASE_URL = "";
let csrfToken: string | undefined;

export type AuthStatus = { authenticated: boolean; csrfToken: string };

export async function getAuthStatus(signal?: AbortSignal): Promise<AuthStatus> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/status`, {
    credentials: "include", cache: "no-store", signal,
  });
  if (!response.ok) throw new Error("Unable to check your session. Please try again.");
  const status: AuthStatus = await response.json();
  if (typeof status.authenticated !== "boolean" || !status.csrfToken) {
    throw new Error("The backend returned an invalid session response.");
  }
  csrfToken = status.csrfToken;
  return status;
}

export function startLogin() {
  window.location.assign(`${API_BASE_URL}/oauth2/authorization/cognito`);
}

export async function signOut() {
  await getAuthStatus();
  const response = await fetch(`${API_BASE_URL}/logout`, {
    method: "POST", credentials: "include", headers: { "X-CSRF-TOKEN": csrfToken! },
  });
  if (!response.ok) throw new Error("Unable to sign out. Please try again.");
  csrfToken = undefined;
  // End Cognito's browser session as well as the Spring Boot session.
  const logout = new URL("https://us-east-1mbaixjwkd.auth.us-east-1.amazoncognito.com/logout");
  logout.searchParams.set("client_id", "5t6nri4m9slcnlra4gm0lcu3lq");
  logout.searchParams.set("logout_uri", "https://code-pilot-ai-intelligence-code-pla.vercel.app/");
  window.location.assign(logout.toString());
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  if (!csrfToken) await getAuthStatus();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-TOKEN": csrfToken!,
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      csrfToken = undefined;
      window.dispatchEvent(new Event("codepilot:session-expired"));
      throw new Error("Your session expired. Please sign in again.");
    }
    if (response.status === 403) {
      csrfToken = undefined;
      throw new Error("Your request could not be verified. Refresh the page and try again.");
    }
    const message = await response.text();
    throw new Error(message || `Request failed with ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function createRepository(url: string): Promise<CodeRepoResponse> {
  return request<CodeRepoResponse>("/api/v1/code/", {
    method: "POST",
    body: JSON.stringify({ url }),
  });
}

export function askRepository(
  repoId: string,
  question: string,
  threadId: string,
): Promise<FastApiResponse> {
  return request<FastApiResponse>("/api/v1/repositories/questions", {
    method: "POST",
    body: JSON.stringify({
      repo_id: repoId,
      question,
      thread_id: threadId,
    }),
  });
}
