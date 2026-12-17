import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { useAuth } from "./auth";
import Shell, { canOpenTax } from "./components/Shell";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import ManagementReports from "./pages/ManagementReports";
import ReportDocument from "./pages/ReportDocument";
import FinancialStatements from "./pages/FinancialStatements";
import Budgets from "./pages/Budgets";
import CashForecast from "./pages/CashForecast";
import Kpis from "./pages/Kpis";
import Valuation from "./pages/Valuation";
import DrakeCheckLite from "./pages/DrakeCheckLite";
import Tax from "./pages/Tax";
import Billing from "./pages/Billing";
import RequestBuild from "./pages/RequestBuild";
import Business from "./pages/Business";
import AdminPeople from "./pages/AdminPeople";
import AdminUser from "./pages/AdminUser";
import AdminInvites from "./pages/AdminInvites";
import AdminRequests from "./pages/AdminRequests";
import AdminPlanning from "./pages/AdminPlanning";
import AdminReports from "./pages/AdminReports";
import AdminAnnualPreview from "./pages/AdminAnnualPreview";
import AdminTemplates from "./pages/AdminTemplates";
import AdminTemplateBuilder from "./pages/AdminTemplateBuilder";
import TemplateBuilderOpen from "./pages/TemplateBuilderOpen";
import AnnualPrint from "./pages/AnnualPrint";

function Loading() {
  return <p className="grid min-h-screen place-items-center text-mute">Loading…</p>;
}

function RequireAuth() {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

function RequireAdmin() {
  const { user } = useAuth();
  if (user.role !== "admin") return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

function Home() {
  const { user } = useAuth();
  if (user.role === "admin") return <Navigate to="/admin" replace />;
  if (user.taxAccess) return <Navigate to="/tax" replace />;
  return <Navigate to="/dashboard" replace />;
}

function TaxRoute() {
  const { user } = useAuth();
  if (!canOpenTax(user)) return <Navigate to="/dashboard" replace />;
  return <Tax />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/register" element={<Register />} />
      <Route path="/print/financial-statements/:clientId/:year" element={<AnnualPrint />} />
      <Route element={<RequireAuth />}>
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="reports" element={<ManagementReports />} />
          <Route path="reports/:month" element={<ReportDocument />} />
          <Route path="statements" element={<FinancialStatements />} />
          <Route path="budgets" element={<Budgets />} />
          <Route path="cash-forecast" element={<CashForecast />} />
          <Route path="kpis" element={<Kpis />} />
          <Route path="valuation" element={<Valuation />} />
          <Route path="drake-check" element={<DrakeCheckLite />} />
          <Route path="tax" element={<TaxRoute />} />
          <Route path="billing" element={<Billing />} />
          <Route path="request" element={<RequestBuild />} />
          <Route path="business" element={<Business />} />
          <Route element={<RequireAdmin />}>
            <Route path="admin" element={<AdminPeople />} />
            <Route path="admin/reports" element={<AdminReports />} />
            <Route path="admin/annual-statements/:id" element={<AdminAnnualPreview />} />
            <Route path="admin/templates" element={<AdminTemplates />} />
            <Route path="admin/template-builder" element={<AdminTemplateBuilder />} />
            <Route path="admin/template-builder/:clientId/templates/:templateId" element={<TemplateBuilderOpen />} />
            <Route path="admin/invites" element={<AdminInvites />} />
            <Route path="admin/requests" element={<AdminRequests />} />
            <Route path="admin/planning" element={<AdminPlanning />} />
            <Route path="admin/users/:id" element={<AdminUser />} />
            <Route path="admin/users/:id/reports/:month" element={<ReportDocument />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
