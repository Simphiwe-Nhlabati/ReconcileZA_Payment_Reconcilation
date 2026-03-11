// Signup Page
import { createSignal } from "solid-js";
import { A, useNavigate } from "@solidjs/router";
import { signup } from "../../lib/api";
import type { SignupRequest } from "../../schemas";

export default function Signup() {
  const navigate = useNavigate();
  const [formData, setFormData] = createSignal<SignupRequest>({
    email: "",
    password: "",
    name: "",
    companyName: "",
  });
  const [error, setError] = createSignal<string | null>(null);
  const [loading, setLoading] = createSignal(false);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await signup(formData());
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Signup failed");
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
            <p class="auth-subtitle">Create your workspace</p>
          </div>

          <form class="auth-form" onSubmit={handleSubmit}>
            {error() && <div class="error-message">{error()}</div>}

            <div class="form-group">
              <label for="companyName">Company Name</label>
              <input
                id="companyName"
                type="text"
                required
                value={formData().companyName}
                onInput={(e) =>
                  setFormData({ ...formData(), companyName: e.currentTarget.value })
                }
                placeholder="Acme (Pty) Ltd"
              />
            </div>

            <div class="form-group">
              <label for="name">Full Name</label>
              <input
                id="name"
                type="text"
                required
                value={formData().name}
                onInput={(e) =>
                  setFormData({ ...formData(), name: e.currentTarget.value })
                }
                placeholder="John Doe"
              />
            </div>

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
                minlength={8}
                value={formData().password}
                onInput={(e) =>
                  setFormData({ ...formData(), password: e.currentTarget.value })
                }
                placeholder="••••••••"
              />
              <p class="form-hint">Minimum 8 characters</p>
            </div>

            <button type="submit" class="btn btn-primary" disabled={loading()}>
              {loading() ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <div class="auth-footer">
            <p>
              Already have an account?{" "}
              <A href="/login" class="auth-link">
                Sign in
              </A>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
