"use client";
import AppNav from "@/components/app-nav";
function AdminNav({ userName, onLogout }) {
  return <AppNav userName={userName} onLogout={onLogout} role="admin" />;
}
export {
  AdminNav as default
};
