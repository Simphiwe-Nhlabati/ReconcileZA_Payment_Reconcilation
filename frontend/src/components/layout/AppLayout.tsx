// Main Application Layout
import { A, useLocation } from "@solidjs/router";
import { createSignal, createEffect, onCleanup } from "solid-js";
import { getUser, logout } from "../../lib/api";
import { wsService, type WebSocketEvent } from "../../services/websocket";
import type { User } from "../../schemas";

interface AppLayoutProps {
  children: any;
}

export default function AppLayout(props: AppLayoutProps) {
  const location = useLocation();
  const [user, setUser] = createSignal<User | null>(null);
  const [sidebarOpen, setSidebarOpen] = createSignal(true);
  const [notifications, setNotifications] = createSignal<WebSocketEvent[]>([]);

  // Load user data
  createEffect(() => {
    const userData = getUser();
    setUser(userData);
  });

  // WebSocket event listener
  createEffect(() => {
    const unsubscribe = wsService.subscribe((event) => {
      setNotifications((prev) => [...prev.slice(-9), event]); // Keep last 10
    });

    onCleanup(() => unsubscribe());
  });

  const navItems = [
    { path: "/dashboard", label: "Dashboard", icon: "📊" },
    { path: "/imports", label: "Imports", icon: "📥" },
    { path: "/review", label: "Review Queue", icon: "🔍", badge: notifications().length },
    { path: "/invoices", label: "Invoices", icon: "📄" },
    { path: "/customers", label: "Customers", icon: "👥" },
    { path: "/reports", label: "Reports", icon: "📈" },
    { path: "/audit", label: "Audit Log", icon: "📋" },
  ];

  const isActive = (path: string) => location.pathname === path;

  const handleLogout = async () => {
    wsService.disconnect();
    await logout();
    window.location.href = "/login";
  };

  return (
    <div class="app-layout">
      {/* Sidebar */}
      <aside class={`sidebar ${sidebarOpen() ? "open" : "closed"}`}>
        <div class="sidebar-header">
          <h1 class="logo">
            <span class="logo-icon">⚡</span>
            {sidebarOpen() && <span>ReconcileZA</span>}
          </h1>
        </div>

        <nav class="sidebar-nav">
          {navItems.map((item) => (
            <A
              href={item.path}
              class={`nav-item ${isActive(item.path) ? "active" : ""}`}
            >
              <span class="nav-icon">{item.icon}</span>
              {sidebarOpen() && (
                <>
                  <span class="nav-label">{item.label}</span>
                  {item.badge && item.badge > 0 && (
                    <span class="nav-badge">{item.badge}</span>
                  )}
                </>
              )}
            </A>
          ))}
        </nav>

        <div class="sidebar-footer">
          {sidebarOpen() && user() && (
            <div class="user-info">
              <div class="user-avatar">{user()!.name[0]?.toUpperCase()}</div>
              <div class="user-details">
                <div class="user-name">{user()!.name}</div>
                <div class="user-role">{user()!.role}</div>
              </div>
            </div>
          )}
          <button class="logout-btn" onClick={handleLogout}>
            <span class="icon">🚪</span>
            {sidebarOpen() && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main class="main-content">
        {/* Top Bar */}
        <header class="top-bar">
          <button
            class="sidebar-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen())}
          >
            ☰
          </button>
          <div class="top-bar-actions">
            <button class="notification-btn">
              🔔
              {notifications().length > 0 && (
                <span class="notification-dot"></span>
              )}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <div class="page-content">{props.children}</div>
      </main>

      {/* Toast Notifications */}
      <div class="toast-container">
        {notifications().map((notification) => (
          <div class={`toast toast-${notification.type}`}>
            {notification.type === "alert" && (
              <span>⚠️ {notification.data.message}</span>
            )}
            {notification.type === "import_completed" && (
              <span>✅ Import completed: {notification.data.transactionCount} transactions</span>
            )}
            {notification.type === "match_created" && (
              <span>🔗 Match created</span>
            )}
            {notification.type === "review_required" && (
              <span>🔍 Review required: {notification.data.reason}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
