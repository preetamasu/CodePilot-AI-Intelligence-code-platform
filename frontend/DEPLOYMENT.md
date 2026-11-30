# Frontend authentication deployment

Vercel serves the frontend and proxies `/api`, `/oauth2`, `/login`, and `/logout`
to the CloudFront backend using `vercel.json`. Browser requests use relative URLs
so Spring Boot's host-only session cookie belongs to the frontend domain.
No Cognito client secret or AWS credentials belong in the frontend.

## Required production settings

1. In Cognito's CodePilot app client, add this allowed callback URL and select it
   as the default redirect URL:

   `https://code-pilot-ai-intelligence-code-pla.vercel.app/login/oauth2/code/cognito`

2. In Beanstalk, set:

   ```text
   COGNITO_REDIRECT_URI=https://code-pilot-ai-intelligence-code-pla.vercel.app/login/oauth2/code/cognito
   FRONTEND_URL=https://code-pilot-ai-intelligence-code-pla.vercel.app
   ```

   Keep the existing Cognito client ID, client secret, issuer URI, database,
   Lambda, and AgentCore settings. The callback must use Vercel so the OAuth
   authorization request and callback share the same browser session cookie.

3. In Cognito, keep this exact allowed sign-out URL (including the final slash):

   `https://code-pilot-ai-intelligence-code-pla.vercel.app/`

4. Keep CloudFront caching disabled for the backend and forward cookies, query
   strings, and request headers. Allow all seven HTTP methods.

5. In Vercel, set Root Directory to `frontend`, Build Command to
   `npm run build`, and Output Directory to `dist`. Deploy the updated code.
   `VITE_CODEPILOT_API_BASE_URL` is no longer used; requests go through the proxy.

## Live verification

Open the deployed frontend, continue to Cognito, and sign in. After redirecting
back, the repository workspace should appear. Connect a repository, ask a
question, and sign out. A backend 401 returns the interface to the login page.
Each modifying API request includes the session's `X-CSRF-TOKEN` header.

This wiring does not add per-user rate limiting or repository ownership checks.
The complete production login and indexing flow still needs live verification.
