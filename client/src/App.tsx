import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { EmployeesPage } from './pages/admin/EmployeesPage';
import { EmployeeProfilePage } from './pages/admin/EmployeeProfilePage';
import { SalaryRatesPage } from './pages/admin/SalaryRatesPage';
import { AttendancePage } from './pages/admin/AttendancePage';
import { AdvancesPage } from './pages/admin/AdvancesPage';
import { FoodExpensesPage } from './pages/admin/FoodExpensesPage';
import { SettlementPage } from './pages/admin/SettlementPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { EmployeeDashboardPage } from './pages/employee/EmployeeDashboardPage';
import { Role } from './types';

const ProtectedRoute: React.FC<{ role: Role; children: React.ReactNode }> = ({
  role,
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== role) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/employee'} replace />;
  }

  return <Layout>{children}</Layout>;
};

const RootRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/employee'} replace />;
};

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<RootRedirect />} />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees"
              element={
                <ProtectedRoute role="ADMIN">
                  <EmployeesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees/:id"
              element={
                <ProtectedRoute role="ADMIN">
                  <EmployeeProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/salary-rates"
              element={
                <ProtectedRoute role="ADMIN">
                  <SalaryRatesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/attendance"
              element={
                <ProtectedRoute role="ADMIN">
                  <AttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/advances"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdvancesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/food-expenses"
              element={
                <ProtectedRoute role="ADMIN">
                  <FoodExpensesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settlement"
              element={
                <ProtectedRoute role="ADMIN">
                  <SettlementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute role="ADMIN">
                  <ReportsPage />
                </ProtectedRoute>
              }
            />

            {/* Employee Isolated Read-Only Route */}
            <Route
              path="/employee"
              element={
                <ProtectedRoute role="EMPLOYEE">
                  <EmployeeDashboardPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
};

export default App;
