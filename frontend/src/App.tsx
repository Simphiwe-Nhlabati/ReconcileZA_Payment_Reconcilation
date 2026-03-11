// Main App Component with Routing
import { Router, Route } from "@solidjs/router";
import { QueryClientProvider } from "@tanstack/solid-query";
import { queryClient } from "./lib/queryClient";
import { wsService } from "./services/websocket";
import { isAuthenticated } from "./lib/api";

import AppLayout from "./components/layout/AppLayout";
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import Dashboard from "./pages/dashboard/Dashboard";
import SetupWizard from "./pages/setup/SetupWizard";
import Customers from "./pages/customers/Customers";
import Invoices from "./pages/invoices/Invoices";
import Imports from "./pages/imports/Imports";
import ReviewQueue from "./pages/review/ReviewQueue";
import Reports from "./pages/reports/Reports";
import AuditLog from "./pages/audit/AuditLog";
import NotFound from "./pages/NotFound";

// Protected Route Component
function ProtectedRoute(props: { children: any }) {
  if (!isAuthenticated()) {
    window.location.href = "/login";
    return null;
  }

  // Connect WebSocket when authenticated route loads
  if (!wsService.isConnected()) {
    wsService.connect();
  }

  return props.children;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router
        root={(props) => (
          <ProtectedRoute>
            <AppLayout>{props.children}</AppLayout>
          </ProtectedRoute>
        )}
      >
        {/* Public Routes */}
        <Route path="/login" component={Login} />
        <Route path="/signup" component={Signup} />

        {/* Protected Routes */}
        <Route path="/" component={Dashboard} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/setup" component={SetupWizard} />
        <Route path="/customers" component={Customers} />
        <Route path="/invoices" component={Invoices} />
        <Route path="/imports" component={Imports} />
        <Route path="/review" component={ReviewQueue} />
        <Route path="/reports" component={Reports} />
        <Route path="/audit" component={AuditLog} />

        {/* 404 */}
        <Route path="*" component={NotFound} />
      </Router>
    </QueryClientProvider>
  );
}

export default App;
