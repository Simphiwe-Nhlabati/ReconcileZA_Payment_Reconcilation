// Login Page
import { createSignal } from "solid-js";
import { A, useNavigate } from "@solidjs/router";
import { login } from "../../lib/api";
import type { LoginRequest } from "../../schemas";

export default function Login() {
  const navigate = useNavigate();
  const [formData, setFormData] = createSignal<LoginRequest>({
    email: "",
    password: "",
  });
  const [error, setError] = createSignal<string | null>(null);
  const [loading, setLoading] = createSignal(false);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login(formData());
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div class="auth-page">
      <div class="auth-container">
        <div class="auth-card">
          <div class="auth-header">
            <div class="logo-large">
              <span class="logo-icon">⚡</span>
              <h1>ReconcileZA</h1>
            </div>
            <p class="auth-subtitle">Sign in to your workspace</p>
          </div>

          <form class="auth-form" onSubmit={handleSubmit}>
            {error() && <div class="error-message">{error()}</div>}

            <div class="form-group">
              <label for="email">Email</label>
              <input
                id="email"
                type="email"
                required
                value={formData().email}
                onInput={(e) =>
                  setFormData({ ...formData(), email: e.currentTarget.value })
                }
                placeholder="you@company.com"
              />
            </div>

            <div class="form-group">
              <label for="password">Password</label>
              <input
                id="password"
                type="password"
                required
                value={formData().password}
                onInput={(e) =>
                  setFormData({ ...formData(), password: e.currentTarget.value })
                }
                placeholder="••••••••"
              />
            </div>

            <button type="submit" class="btn btn-primary" disabled={loading()}>
              {loading() ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div class="auth-footer">
            <p>
              Don't have an account?{" "}
              <A href="/signup" class="auth-link">
                Sign up
              </A>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
