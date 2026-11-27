"use client";
import AppNav from "@/components/app-nav";
function TeacherNav({ userName, onLogout }) {
  return <AppNav userName={userName} onLogout={onLogout} role="teacher" />;
}
export {
  TeacherNav as default
};
