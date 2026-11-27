'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
}

export interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check if user is logged in on mount. A student or teacher session is only
  // usable together with its profile row, so a half-written session is cleared
  // and the user is asked to sign in again instead of loading an empty page.
  useEffect(() => {
    const clearSession = () => {
      localStorage.removeItem('mitaoe_user');
      localStorage.removeItem('mitaoe_roleData');
    };

    const savedUser = localStorage.getItem('mitaoe_user');
    if (savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        if (!parsedUser || typeof parsedUser.id !== 'string') {
          throw new Error('Invalid saved user');
        }

        if (parsedUser.role !== 'admin') {
          const savedRoleData = localStorage.getItem('mitaoe_roleData');
          const parsedRoleData = savedRoleData ? JSON.parse(savedRoleData) : null;
          if (!parsedRoleData || typeof parsedRoleData.id !== 'string') {
            throw new Error('Missing role profile');
          }
        }

        setUser(parsedUser);
      } catch (error) {
        console.error('[v0] Failed to restore session:', error);
        clearSession();
      }
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data.error === 'string' && data.error ? data.error : 'Invalid credentials'
        );
      }

      if (!data.user) {
        throw new Error('Unexpected response from the server. Please try again.');
      }

      setUser(data.user);
      localStorage.setItem('mitaoe_user', JSON.stringify(data.user));

      // Admins have no extra profile row; keep storage free of a literal null so
      // every page can parse it as an object.
      if (data.roleData) {
        localStorage.setItem('mitaoe_roleData', JSON.stringify(data.roleData));
      } else {
        localStorage.removeItem('mitaoe_roleData');
      }
    } catch (error) {
      console.error('[v0] Login error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('mitaoe_user');
    localStorage.removeItem('mitaoe_roleData');
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
