import { Outlet } from "react-router-dom";
import { AdminSidebar } from "../components/AdminSidebar";
import { Header } from "../components/Header";

export function AdminLayout() {
  return (
    <div className="store-home admin-theme min-h-screen">
      <Header />

      <div className="admin-shell lg:flex lg:items-start">
        <AdminSidebar />

        <main
          className="admin-content min-w-0 w-full flex-1 px-4 py-6 sm:px-6 lg:px-8"
          style={{ colorScheme: "light" }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}