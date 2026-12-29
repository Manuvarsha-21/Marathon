export type Role = "admin" | "volunteer";
export type Category = "3M" | "5KM" | "10KM";
export type Gender = "Male" | "Female" | "Other";

export interface Participant {
  uid: string;
  email: string;
  name: string;
  category: Category;
  gender: Gender;
  checked_in_at: string | null;
  finished_at: string | null;
}

export interface Overview {
  total_participants: number;
  checked_in: number;
  finished: number;
  not_checked_in: number;
  updated_at: string;
  categories: Record<Category, { total: number; Male: number; Female: number; Other: number }>;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("marathon_token");
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && path !== "/api/auth/login") {
      localStorage.removeItem("marathon_token");
      localStorage.removeItem("marathon_role");
    }
    throw new ApiError(payload.detail ?? "Something went wrong. Please try again.", response.status);
  }
  return payload as T;
}
