import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { AdminLayout } from './layouts/AdminLayout';
import { CustomerLayout } from './layouts/CustomerLayout';
import { KitchenLayout } from './layouts/KitchenLayout';
import { CategoriesManagePage } from './features/admin/CategoriesManagePage';
import { DashboardPage } from './features/admin/DashboardPage';
import { MenuManagePage } from './features/admin/MenuManagePage';
import { OrdersManagePage } from './features/admin/OrdersManagePage';
import { TablesManagePage } from './features/admin/TablesManagePage';
import { UsersManagePage } from './features/admin/UsersManagePage';
import { LoginPage } from './features/auth/LoginPage';
import { NotFoundPage } from './features/common/NotFoundPage';
import { RoleSelectPage } from './features/common/RoleSelectPage';
import { CartPage } from './features/customer/CartPage';
import { MenuPage } from './features/customer/MenuPage';
import { MyOrdersPage } from './features/customer/MyOrdersPage';
import { OpenSessionPage } from './features/customer/OpenSessionPage';
import { OrderTrackingPage } from './features/customer/OrderTrackingPage';
import { KitchenBoardPage } from './features/kitchen/KitchenBoardPage';
import { ProcessedEventsPage } from './features/kitchen/ProcessedEventsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RoleSelectPage />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Khách quét QR mở phiên bàn */}
      <Route path="/t/:tableId" element={<OpenSessionPage />} />
      <Route path="/t/:tableId" element={<CustomerLayout />}>
        <Route path="menu" element={<MenuPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="orders" element={<MyOrdersPage />} />
        <Route path="orders/:id" element={<OrderTrackingPage />} />
      </Route>

      {/* Màn hình Bếp (KDS) */}
      <Route
        path="/kitchen"
        element={
          <ProtectedRoute roles={['KITCHEN', 'ADMIN']}>
            <KitchenLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<KitchenBoardPage />} />
        <Route path="events" element={<ProcessedEventsPage />} />
      </Route>

      {/* Quản trị */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['ADMIN', 'STAFF']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="menu" element={<MenuManagePage />} />
        <Route path="categories" element={<CategoriesManagePage />} />
        <Route path="tables" element={<TablesManagePage />} />
        <Route path="orders" element={<OrdersManagePage />} />
        <Route path="users" element={<UsersManagePage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
