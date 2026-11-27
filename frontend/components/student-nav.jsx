"use client";
import AppNav from "@/components/app-nav";
function StudentNav({ userName, onLogout }) {
  return <AppNav userName={userName} onLogout={onLogout} role="student" />;
}
export {
  StudentNav as default
};
