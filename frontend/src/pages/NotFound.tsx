// Not Found Page (404)
import { A } from "@solidjs/router";

export default function NotFound() {
  return (
    <div class="auth-page">
      <div class="auth-container">
        <div class="auth-card">
          <div class="error-page">
            <h1 class="error-code">404</h1>
            <h2 class="error-title">Page Not Found</h2>
            <p class="error-message">
              The page you're looking for doesn't exist.
            </p>
            <A href="/dashboard" class="btn btn-primary">
              ← Back to Dashboard
            </A>
          </div>
        </div>
      </div>
    </div>
  );
}
