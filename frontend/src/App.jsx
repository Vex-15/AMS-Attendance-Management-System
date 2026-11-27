import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Providers } from "@/components/providers";
import Login from "./pages/Login";
import StudentDashboard from "./pages/StudentDashboard";
import StudentReport from "./pages/StudentReport";
import TeacherDashboard from "./pages/TeacherDashboard";
import AdminConsole from "./pages/AdminConsole";
import Analytics from "./pages/Analytics";
import Leaderboard from "./pages/Leaderboard";
function App() {
  return <BrowserRouter>
      <Providers>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/dashboard/student" element={<StudentDashboard />} />
          <Route path="/dashboard/student/report" element={<StudentReport />} />
          <Route path="/dashboard/teacher" element={<TeacherDashboard />} />
          <Route path="/dashboard/admin" element={<AdminConsole />} />
          <Route path="/dashboard/analytics" element={<Analytics />} />
          <Route path="/dashboard/leaderboard" element={<Leaderboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Providers>
    </BrowserRouter>;
}
export {
  App as default
};
