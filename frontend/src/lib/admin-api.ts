const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const ADMIN_ACCESS_KEY = "adminAccessToken";
const ADMIN_REFRESH_KEY = "adminRefreshToken";
const ADMIN_USER_KEY = "adminUser";

export interface AdminUser {
  id: number;
  email: string;
  username: string;
  is_staff: boolean;
}

export interface PendingManualDeposit {
  id: number;
  reference_id: string;
  amount: string;
  status: string;
  created_at: string;
  currency: string;
  user: {
    id: number;
    email: string;
    username: string;
  };
  metadata: {
    utr?: string;
    method?: string;
    receipt_path?: string;
  };
}

export interface AdminSummary {
  users_total: number;
  users_verified: number;
  pending_deposits: number;
  pending_withdrawals: number;
  inr_wallet_total: string;
}

export function getAdminAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ADMIN_ACCESS_KEY);
}

export function clearAdminSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ADMIN_ACCESS_KEY);
  localStorage.removeItem(ADMIN_REFRESH_KEY);
  localStorage.removeItem(ADMIN_USER_KEY);
}

export function getAdminUser(): AdminUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(ADMIN_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

export async function adminLogin(email: string, password: string): Promise<{ ok: boolean; message?: string }> {
  const res = await fetch(`${API_URL}/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) {
    return { ok: false, message: data.detail || "Login failed" };
  }

  if (!data.user?.is_staff) {
    return { ok: false, message: "This account is not an admin account." };
  }

  localStorage.setItem(ADMIN_ACCESS_KEY, data.access);
  localStorage.setItem(ADMIN_REFRESH_KEY, data.refresh);
  localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(data.user));
  return { ok: true };
}

async function adminFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const access = getAdminAccessToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (access) {
    headers.Authorization = `Bearer ${access}`;
  }
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (res.status === 401 || res.status === 403) {
    clearAdminSession();
  }
  return res;
}

export interface AdminUserDetail {
  id: number;
  email: string;
  username: string;
  is_verified: boolean;
  kyc_status: string;
  date_joined: string | null;
  inr_balance: string;
}

export interface AdminWithdrawal {
  id: number;
  reference_id: string;
  amount: string;
  status: string;
  created_at: string;
  currency: string;
  user: {
    id: number;
    email: string;
    username: string;
  };
  metadata: {
    bank_name?: string;
    account_holder?: string;
    account_number?: string;
    ifsc?: string;
    destination_address?: string;
  };
}

export const adminApi = {
  getSummary: () => adminFetch("/admin-panel/summary/"),
  getPendingManualDeposits: () => adminFetch("/admin-panel/deposits/manual/pending/"),
  approveManualDeposit: (txId: number, note?: string) =>
    adminFetch(`/admin-panel/deposits/manual/${txId}/approve/`, {
      method: "POST",
      body: JSON.stringify({ note: note || "" }),
    }),
  rejectManualDeposit: (txId: number, note?: string) =>
    adminFetch(`/admin-panel/deposits/manual/${txId}/reject/`, {
      method: "POST",
      body: JSON.stringify({ note: note || "" }),
    }),
  getUsers: () => adminFetch("/admin-panel/users/all/"),
  getVerifiedUsers: () => adminFetch("/admin-panel/users/verified/"),
  getPendingWithdrawals: () => adminFetch("/admin-panel/withdrawals/pending/"),
  approveWithdrawal: (txId: number, note?: string) =>
    adminFetch(`/admin-panel/withdrawals/${txId}/approve/`, {
      method: "POST",
      body: JSON.stringify({ note: note || "" }),
    }),
  rejectWithdrawal: (txId: number, note?: string) =>
    adminFetch(`/admin-panel/withdrawals/${txId}/reject/`, {
      method: "POST",
      body: JSON.stringify({ note: note || "" }),
    }),
};
