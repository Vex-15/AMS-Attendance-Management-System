"use client";
import { createContext, useContext, useState, useEffect } from "react";
const AuthContext = createContext(void 0);
function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const clearSession = () => {
      localStorage.removeItem("mitaoe_user");
      localStorage.removeItem("mitaoe_roleData");
    };
    const savedUser = localStorage.getItem("mitaoe_user");
    if (savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        if (!parsedUser || typeof parsedUser.id !== "string") {
          throw new Error("Invalid saved user");
        }
        if (parsedUser.role !== "admin") {
          const savedRoleData = localStorage.getItem("mitaoe_roleData");
          const parsedRoleData = savedRoleData ? JSON.parse(savedRoleData) : null;
          if (!parsedRoleData || typeof parsedRoleData.id !== "string") {
            throw new Error("Missing role profile");
          }
        }
        setUser(parsedUser);
      } catch (error) {
        console.error("[v0] Failed to restore session:", error);
        clearSession();
      }
    }
    setIsLoading(false);
  }, []);
  const login = async (email, password) => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof data.error === "string" && data.error ? data.error : "Invalid credentials"
        );
      }
      if (!data.user) {
        throw new Error("Unexpected response from the server. Please try again.");
      }
      setUser(data.user);
      localStorage.setItem("mitaoe_user", JSON.stringify(data.user));
      if (data.roleData) {
        localStorage.setItem("mitaoe_roleData", JSON.stringify(data.roleData));
      } else {
        localStorage.removeItem("mitaoe_roleData");
      }
    } catch (error) {
      console.error("[v0] Login error:", error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };
  const logout = () => {
    setUser(null);
    localStorage.removeItem("mitaoe_user");
    localStorage.removeItem("mitaoe_roleData");
  };
  return <AuthContext.Provider value={{ user, isLoading, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>;
}
function useAuth() {
  const context = useContext(AuthContext);
  if (context === void 0) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
export {
  AuthProvider,
  useAuth
};
