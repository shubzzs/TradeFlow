"use client";

export interface AuthUser {
  id: string;
  email: string;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("tf_token");
}

export function setAuth(token: string, user: AuthUser) {
  localStorage.setItem("tf_token", token);
  localStorage.setItem("tf_user", JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem("tf_token");
  localStorage.removeItem("tf_user");
}

export function getUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem("tf_user") || "null");
  } catch {
    return null;
  }
}

export function isAuthenticated(): boolean {
  return !!getToken();
}
