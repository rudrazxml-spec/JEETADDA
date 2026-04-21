"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminApi,
  clearAdminSession,
  getAdminAccessToken,
  getAdminUser,
  type AdminSummary,
  type PendingManualDeposit,
  type AdminUserDetail,
  type AdminWithdrawal,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type ActivePanel = "users" | "verified" | "deposits" | "withdrawals" | null;

export default function AdminDashboardPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [pendingDeposits, setPendingDeposits] = useState<PendingManualDeposit[]>([]);
  const [pendingWithdrawals, setPendingWithdrawals] = useState<AdminWithdrawal[]>([]);
  const [allUsers, setAllUsers] = useState<AdminUserDetail[]>([]);
  const [verifiedUsers, setVerifiedUsers] = useState<AdminUserDetail[]>([]);
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [loading, setLoading] = useState(true);
  const [panelLoading, setPanelLoading] = useState(false);
  const [busyTxId, setBusyTxId] = useState<number | null>(null);
  const [noteByTx, setNoteByTx] = useState<Record<number, string>>({});
  const [error, setError] = useState("");

  const adminUser = useMemo(() => getAdminUser(), []);

  const loadSummaryAndDeposits = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [summaryRes, pendingRes] = await Promise.all([
        adminApi.getSummary(),
        adminApi.getPendingManualDeposits(),
      ]);

      if (!summaryRes.ok || !pendingRes.ok) {
        setError("Session expired or unauthorized. Please login again.");
        clearAdminSession();
        router.replace("/admin/login");
        return;
      }

      setSummary((await summaryRes.json()) as AdminSummary);
      const pd = await pendingRes.json();
      setPendingDeposits(Array.isArray(pd) ? pd : []);
    } catch {
      setError("Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (!getAdminAccessToken()) {
      router.replace("/admin/login");
      return;
    }
    loadSummaryAndDeposits();
  }, [router, loadSummaryAndDeposits]);

  // Load panel-specific data when activePanel changes
  useEffect(() => {
    if (!activePanel) return;

    async function loadPanel() {
      setPanelLoading(true);
      setError("");
      try {
        if (activePanel === "users") {
          const res = await adminApi.getUsers();
          if (res.ok) { const data = await res.json(); setAllUsers(Array.isArray(data) ? data : []); }
        } else if (activePanel === "verified") {
          const res = await adminApi.getVerifiedUsers();
          if (res.ok) { const data = await res.json(); setVerifiedUsers(Array.isArray(data) ? data : []); }
        } else if (activePanel === "withdrawals") {
          const res = await adminApi.getPendingWithdrawals();
          if (res.ok) { const data = await res.json(); setPendingWithdrawals(Array.isArray(data) ? data : []); }
        }
      } catch {
        setError("Failed to load panel data.");
      } finally {
        setPanelLoading(false);
      }
    }

    loadPanel();
  }, [activePanel]);

  function togglePanel(panel: ActivePanel) {
    setActivePanel((prev) => (prev === panel ? null : panel));
  }

  async function handleApproveDeposit(txId: number) {
    setBusyTxId(txId);
    setError("");
    try {
      const res = await adminApi.approveManualDeposit(txId, noteByTx[txId] || "");
      const data = await res.json();
      if (!res.ok) { setError(data.detail || "Could not approve deposit."); return; }
      await loadSummaryAndDeposits();
    } catch {
      setError("Could not approve deposit.");
    } finally {
      setBusyTxId(null);
    }
  }

  async function handleRejectDeposit(txId: number) {
    setBusyTxId(txId);
    setError("");
    try {
      const res = await adminApi.rejectManualDeposit(txId, noteByTx[txId] || "");
      const data = await res.json();
      if (!res.ok) { setError(data.detail || "Could not reject deposit."); return; }
      await loadSummaryAndDeposits();
    } catch {
      setError("Could not reject deposit.");
    } finally {
      setBusyTxId(null);
    }
  }

  async function handleApproveWithdrawal(txId: number) {
    setBusyTxId(txId);
    setError("");
    try {
      const res = await adminApi.approveWithdrawal(txId, noteByTx[txId] || "");
      const data = await res.json();
      if (!res.ok) { setError(data.detail || "Could not approve withdrawal."); return; }
      const [summaryRes, wdRes] = await Promise.all([adminApi.getSummary(), adminApi.getPendingWithdrawals()]);
      if (summaryRes.ok) setSummary(await summaryRes.json());
      if (wdRes.ok) { const d = await wdRes.json(); setPendingWithdrawals(Array.isArray(d) ? d : []); }
    } catch {
      setError("Could not approve withdrawal.");
    } finally {
      setBusyTxId(null);
    }
  }

  async function handleRejectWithdrawal(txId: number) {
    setBusyTxId(txId);
    setError("");
    try {
      const res = await adminApi.rejectWithdrawal(txId, noteByTx[txId] || "");
      const data = await res.json();
      if (!res.ok) { setError(data.detail || "Could not reject withdrawal."); return; }
      const [summaryRes, wdRes] = await Promise.all([adminApi.getSummary(), adminApi.getPendingWithdrawals()]);
      if (summaryRes.ok) setSummary(await summaryRes.json());
      if (wdRes.ok) { const d = await wdRes.json(); setPendingWithdrawals(Array.isArray(d) ? d : []); }
    } catch {
      setError("Could not reject withdrawal.");
    } finally {
      setBusyTxId(null);
    }
  }

  function handleLogout() {
    clearAdminSession();
    router.replace("/admin/login");
  }

  function formatDate(iso: string | null) {
    if (!iso) return "-";
    return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }

  const statCards: { key: ActivePanel; label: string; value: string | number; color: string }[] = [
    { key: "users", label: "Total Users", value: summary?.users_total ?? "-", color: "text-blue-400" },
    { key: "verified", label: "Verified Users", value: summary?.users_verified ?? "-", color: "text-emerald-400" },
    { key: "deposits", label: "Pending Deposits", value: summary?.pending_deposits ?? "-", color: "text-yellow-400" },
    { key: "withdrawals", label: "Pending Withdrawals", value: summary?.pending_withdrawals ?? "-", color: "text-orange-400" },
    { key: null, label: "Total INR in Wallets", value: summary ? `₹${Number(summary.inr_wallet_total).toFixed(2)}` : "₹0.00", color: "text-purple-400" },
  ];

  return (
    <div className="min-h-[calc(100vh-7rem)] bg-[radial-gradient(circle_at_10%_20%,rgba(16,185,129,0.12),transparent_35%),radial-gradient(circle_at_90%_10%,rgba(6,182,212,0.12),transparent_35%)] px-4 py-6 md:px-8">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/80 p-4">
          <div>
            <h1 className="text-2xl font-bold">Admin Dashboard</h1>
            <p className="text-sm text-muted-foreground">Signed in as {adminUser?.email || "admin"}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={loadSummaryAndDeposits} disabled={loading}>Refresh</Button>
            <Button onClick={handleLogout} className="bg-red-600 hover:bg-red-500">Logout</Button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
        )}

        {/* Stat Cards — click to open/close detail panel */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {statCards.map((card) => (
            <Card
              key={card.label}
              onClick={card.key ? () => togglePanel(card.key) : undefined}
              className={`transition-all duration-200 ${
                card.key ? "cursor-pointer hover:border-emerald-500/60 hover:bg-card/90 active:scale-95" : ""
              } ${activePanel === card.key && card.key ? "border-emerald-500/80 ring-1 ring-emerald-500/40" : ""}`}
            >
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">{card.label}</CardDescription>
                <CardTitle className={`text-2xl font-bold ${card.color}`}>{loading ? "…" : card.value}</CardTitle>
              </CardHeader>
              {card.key && (
                <CardContent className="pt-0">
                  <p className="text-xs text-muted-foreground">{activePanel === card.key ? "Click to close ↑" : "Click to view →"}</p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>

        {/* All Users Panel */}
        {activePanel === "users" && (
          <Card>
            <CardHeader>
              <CardTitle>All Registered Users ({allUsers.length})</CardTitle>
              <CardDescription>Every user who has signed up on JeetAdda.</CardDescription>
            </CardHeader>
            <CardContent>
              {panelLoading ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Loading users…</div>
              ) : allUsers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No users found.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th className="pb-2 pr-4">Email</th>
                        <th className="pb-2 pr-4">Username</th>
                        <th className="pb-2 pr-4">INR Balance</th>
                        <th className="pb-2 pr-4">Status</th>
                        <th className="pb-2 pr-4">KYC</th>
                        <th className="pb-2">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {allUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-muted/20">
                          <td className="py-2 pr-4 font-medium">{u.email}</td>
                          <td className="py-2 pr-4 text-muted-foreground">{u.username || "-"}</td>
                          <td className="py-2 pr-4 font-mono text-emerald-400">₹{Number(u.inr_balance).toFixed(2)}</td>
                          <td className="py-2 pr-4">
                            {u.is_verified
                              ? <span className="inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium bg-emerald-600/20 text-emerald-400 border border-emerald-600/30">Verified</span>
                              : <span className="inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium border border-border text-muted-foreground">Unverified</span>}
                          </td>
                          <td className="py-2 pr-4">
                            <span className="inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium border border-border">{u.kyc_status}</span>
                          </td>
                          <td className="py-2 text-muted-foreground">{formatDate(u.date_joined)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Verified Users Panel */}
        {activePanel === "verified" && (
          <Card>
            <CardHeader>
              <CardTitle>Verified Users ({verifiedUsers.length})</CardTitle>
              <CardDescription>Users who have made at least one admin-confirmed deposit.</CardDescription>
            </CardHeader>
            <CardContent>
              {panelLoading ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Loading verified users…</div>
              ) : verifiedUsers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No verified users yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th className="pb-2 pr-4">Email</th>
                        <th className="pb-2 pr-4">Username</th>
                        <th className="pb-2 pr-4">INR Balance</th>
                        <th className="pb-2 pr-4">KYC</th>
                        <th className="pb-2">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {verifiedUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-muted/20">
                          <td className="py-2 pr-4 font-medium">{u.email}</td>
                          <td className="py-2 pr-4 text-muted-foreground">{u.username || "-"}</td>
                          <td className="py-2 pr-4 font-mono text-emerald-400">₹{Number(u.inr_balance).toFixed(2)}</td>
                          <td className="py-2 pr-4">
                            <span className="inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium border border-border">{u.kyc_status}</span>
                          </td>
                          <td className="py-2 text-muted-foreground">{formatDate(u.date_joined)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Pending Deposits Panel */}
        {activePanel === "deposits" && (
          <Card>
            <CardHeader>
              <CardTitle>Manual INR Payment Confirmations</CardTitle>
              <CardDescription>Approve to mark payment successful and instantly credit user wallet.</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Loading pending deposits…</div>
              ) : pendingDeposits.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No pending manual deposits right now.</div>
              ) : (
                <div className="space-y-3">
                  {pendingDeposits.map((tx) => (
                    <div key={tx.id} className="rounded-xl border border-border bg-background/40 p-4">
                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                        <div>
                          <p className="text-xs uppercase text-muted-foreground">User</p>
                          <p className="font-medium">{tx.user.email}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase text-muted-foreground">Amount</p>
                          <p className="font-semibold text-emerald-400">₹{tx.amount} {tx.currency}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase text-muted-foreground">UTR</p>
                          <p className="font-mono text-sm">{tx.metadata?.utr || "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase text-muted-foreground">Reference</p>
                          <p className="font-mono text-xs">{tx.reference_id}</p>
                        </div>
                      </div>
                      <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto_auto]">
                        <Input
                          value={noteByTx[tx.id] || ""}
                          onChange={(e) => setNoteByTx((prev) => ({ ...prev, [tx.id]: e.target.value }))}
                          placeholder="Optional admin note"
                        />
                        <Button onClick={() => handleApproveDeposit(tx.id)} disabled={busyTxId === tx.id} className="bg-emerald-600 hover:bg-emerald-500">
                          {busyTxId === tx.id ? "Working…" : "Confirm Payment"}
                        </Button>
                        <Button onClick={() => handleRejectDeposit(tx.id)} disabled={busyTxId === tx.id} variant="destructive">
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Pending Withdrawals Panel */}
        {activePanel === "withdrawals" && (
          <Card>
            <CardHeader>
              <CardTitle>Pending Withdrawal Requests</CardTitle>
              <CardDescription>Approve to release funds. Reject to refund balance back to user wallet.</CardDescription>
            </CardHeader>
            <CardContent>
              {panelLoading ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Loading pending withdrawals…</div>
              ) : pendingWithdrawals.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No pending withdrawals right now.</div>
              ) : (
                <div className="space-y-3">
                  {pendingWithdrawals.map((tx) => (
                    <div key={tx.id} className="rounded-xl border border-border bg-background/40 p-4">
                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                        <div>
                          <p className="text-xs uppercase text-muted-foreground">User</p>
                          <p className="font-medium">{tx.user.email}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase text-muted-foreground">Amount</p>
                          <p className="font-semibold text-orange-400">
                            {tx.currency === "INR" ? "₹" : ""}{tx.amount} {tx.currency}
                          </p>
                        </div>
                        {tx.metadata?.bank_name && (
                          <div>
                            <p className="text-xs uppercase text-muted-foreground">Bank</p>
                            <p className="text-sm">{tx.metadata.bank_name}</p>
                          </div>
                        )}
                        {tx.metadata?.account_number && (
                          <div>
                            <p className="text-xs uppercase text-muted-foreground">Account / IFSC</p>
                            <p className="font-mono text-sm">{tx.metadata.account_number} / {tx.metadata.ifsc}</p>
                          </div>
                        )}
                        {tx.metadata?.destination_address && (
                          <div className="xl:col-span-2">
                            <p className="text-xs uppercase text-muted-foreground">Destination Address</p>
                            <p className="font-mono text-xs break-all">{tx.metadata.destination_address}</p>
                          </div>
                        )}
                        <div>
                          <p className="text-xs uppercase text-muted-foreground">Account Holder</p>
                          <p className="text-sm">{tx.metadata?.account_holder || "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase text-muted-foreground">Reference</p>
                          <p className="font-mono text-xs">{tx.reference_id || "-"}</p>
                        </div>
                      </div>
                      <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto_auto]">
                        <Input
                          value={noteByTx[tx.id] || ""}
                          onChange={(e) => setNoteByTx((prev) => ({ ...prev, [tx.id]: e.target.value }))}
                          placeholder="Optional admin note"
                        />
                        <Button onClick={() => handleApproveWithdrawal(tx.id)} disabled={busyTxId === tx.id} className="bg-emerald-600 hover:bg-emerald-500">
                          {busyTxId === tx.id ? "Working…" : "Approve Withdrawal"}
                        </Button>
                        <Button onClick={() => handleRejectWithdrawal(tx.id)} disabled={busyTxId === tx.id} variant="destructive">
                          Reject &amp; Refund
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

      </div>
    </div>
  );
}
