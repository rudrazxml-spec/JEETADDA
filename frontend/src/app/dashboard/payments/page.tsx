"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Copy, Landmark, Phone, Wallet } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useAuthStore } from "@/store/auth-store";
import { wallets } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface BalanceItem {
  currency: string;
  balance_display: string;
}

const PAYMENT_OPTIONS = [
  { key: "bank", label: "Bank", icon: Landmark },
  { key: "paytm", label: "Paytm", icon: Wallet },
  { key: "phonepe", label: "PhonePe", icon: Phone },
  { key: "gpay", label: "Google Pay", icon: Wallet },
] as const;

const BANK_DETAILS = {
  bankName: "Central Bank of India",
  accountNumber: "5710770953",
  ifsc: "CBIN0283551",
  accountHolder: "SUNIL",
};

const UPI_QR_CONFIG = {
  gpay: {
    label: "Google Pay",
    merchant: "SUNIL",
    upiId: "sunil.cbi@okaxis",
  },
  phonepe: {
    label: "PhonePe",
    merchant: "SUNIL",
    upiId: "sunil.cbi@ybl",
  },
  paytm: {
    label: "Paytm",
    merchant: "SUNIL",
    upiId: "sunil.cbi@paytm",
  },
} as const;

type PaymentMethod = (typeof PAYMENT_OPTIONS)[number]["key"];
type UpiMethod = Exclude<PaymentMethod, "bank">;

const QR_IMAGE_PATHS: Record<UpiMethod, string> = {
  gpay: "/payments/gpay-qr.jpg",
  phonepe: "/payments/phonepe-qr.jpg",
  paytm: "/payments/paytm-qr.jpg",
};

type WithdrawForm = {
  amount: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
  withdrawPassword: string;
};

export default function PaymentsPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();

  const [activeTab, setActiveTab] = useState<"deposit" | "withdraw">("deposit");
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [utr, setUtr] = useState("");
  const [depositAmount, setDepositAmount] = useState("");

  const [withdraw, setWithdraw] = useState<WithdrawForm>({
    amount: "",
    bankName: "",
    accountHolder: "",
    accountNumber: "",
    ifsc: "",
    withdrawPassword: "",
  });

  const [inrBalance, setInrBalance] = useState("0");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [brokenImages, setBrokenImages] = useState<Record<UpiMethod, boolean>>({
    gpay: false,
    phonepe: false,
    paytm: false,
  });

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/sign-in");
      return;
    }

    wallets.getBalances().then(async (res) => {
      if (!res.ok) return;
      const data = await res.json();
      const balances: BalanceItem[] = data.balances || [];
      const inr = balances.find((b) => b.currency === "INR");
      setInrBalance(inr?.balance_display || "0");
    });
  }, [isAuthenticated, router]);

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (tab === "withdraw" || tab === "deposit") {
      setActiveTab(tab);
    }
  }, []);

  const canSubmitDeposit = useMemo(() => {
    return !!receipt && !!utr.trim() && !!depositAmount && parseFloat(depositAmount) > 0;
  }, [receipt, utr, depositAmount]);

  const canSubmitWithdraw = useMemo(() => {
    return (
      !!withdraw.amount &&
      parseFloat(withdraw.amount) > 0 &&
      !!withdraw.bankName.trim() &&
      !!withdraw.accountHolder.trim() &&
      !!withdraw.accountNumber.trim() &&
      !!withdraw.ifsc.trim() &&
      !!withdraw.withdrawPassword
    );
  }, [withdraw]);

  const clearStatus = () => {
    setError("");
    setMessage("");
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied to clipboard");
      setError("");
    } catch {
      setError("Unable to copy. Please copy manually.");
    }
  };

  const refreshBalances = async () => {
    const res = await wallets.getBalances();
    if (!res.ok) return;
    const data = await res.json();
    const balances: BalanceItem[] = data.balances || [];
    const inr = balances.find((b) => b.currency === "INR");
    setInrBalance(inr?.balance_display || "0");
  };

  const getUpiPayload = (upiId: string, name: string) => {
    const params = new URLSearchParams({
      pa: upiId,
      pn: name,
      cu: "INR",
    });
    return `upi://pay?${params.toString()}`;
  };

  const submitDeposit = async () => {
    if (!canSubmitDeposit || !receipt) return;
    clearStatus();
    setLoading(true);
    try {
      const form = new FormData();
      form.append("method", method);
      form.append("utr", utr.trim());
      form.append("amount_inr", depositAmount);
      form.append("receipt", receipt);

      const res = await wallets.depositManualInr(form);
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Failed to submit deposit");
        return;
      }

      setMessage("Deposit submitted. Wallet balance will update after admin confirms payment receipt.");
      setReceipt(null);
      setUtr("");
      setDepositAmount("");
      await refreshBalances();
    } catch {
      setError("Something went wrong while submitting deposit.");
    } finally {
      setLoading(false);
    }
  };

  const submitWithdraw = async () => {
    if (!canSubmitWithdraw) return;
    clearStatus();
    setLoading(true);
    try {
      const res = await wallets.withdrawInr({
        amount_inr: parseFloat(withdraw.amount),
        bank_name: withdraw.bankName.trim(),
        account_holder: withdraw.accountHolder.trim(),
        account_number: withdraw.accountNumber.trim(),
        ifsc: withdraw.ifsc.trim().toUpperCase(),
        withdraw_password: withdraw.withdrawPassword,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Failed to create withdrawal request");
        return;
      }

      setMessage("Withdrawal request submitted for processing.");
      setWithdraw({
        amount: "",
        bankName: "",
        accountHolder: "",
        accountNumber: "",
        ifsc: "",
        withdrawPassword: "",
      });
      await refreshBalances();
    } catch {
      setError("Something went wrong while creating withdrawal request.");
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Payments</h1>
          <p className="text-sm text-muted-foreground">Deposit and withdraw INR from one place.</p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold">
          INR Balance: <span className="text-primary">{inrBalance}</span>
        </div>
      </div>

      <div className="mb-5 flex gap-2 rounded-xl border border-border bg-card p-2">
        <button
          type="button"
          className={`w-full rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === "deposit" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
          }`}
          onClick={() => setActiveTab("deposit")}
        >
          Deposit INR
        </button>
        <button
          type="button"
          className={`w-full rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === "withdraw" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
          }`}
          onClick={() => setActiveTab("withdraw")}
        >
          Withdraw INR
        </button>
      </div>

      {!!error && <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      {!!message && <p className="mb-4 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">{message}</p>}

      {activeTab === "deposit" && (
        <Card>
          <CardHeader>
            <CardTitle>Deposit</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PAYMENT_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = method === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => setMethod(option.key)}
                    className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                      selected
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-muted/40 hover:bg-muted"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      <span className="text-sm font-medium">{option.label}</span>
                    </div>
                    <span
                      className={`h-4 w-4 rounded-full border ${
                        selected ? "border-primary bg-primary" : "border-muted-foreground"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {method !== "bank" && (
              <div className="flex justify-center">
                <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 text-center">
                  <p className="text-sm font-semibold text-primary">Pay with {UPI_QR_CONFIG[method as UpiMethod].label}</p>
                  <p className="mb-4 mt-1 text-xs text-muted-foreground">
                    Scan this QR in {UPI_QR_CONFIG[method as UpiMethod].label} app
                  </p>
                  <div className="mx-auto inline-flex rounded-xl border border-border bg-white p-3">
                    {!brokenImages[method as UpiMethod] ? (
                      <Image
                        src={QR_IMAGE_PATHS[method as UpiMethod]}
                        alt={`${UPI_QR_CONFIG[method as UpiMethod].label} QR`}
                        width={220}
                        height={220}
                        className="h-55 w-55 rounded-md object-cover"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [method as UpiMethod]: true,
                          }))
                        }
                      />
                    ) : (
                      <QRCodeSVG
                        value={getUpiPayload(
                          UPI_QR_CONFIG[method as UpiMethod].upiId,
                          UPI_QR_CONFIG[method as UpiMethod].merchant
                        )}
                        size={220}
                        bgColor="#ffffff"
                        fgColor="#000000"
                        level="M"
                      />
                    )}
                  </div>
                  <p className="mt-3 text-sm font-semibold">{UPI_QR_CONFIG[method as UpiMethod].merchant}</p>
                  <p className="text-xs text-muted-foreground">UPI: {UPI_QR_CONFIG[method as UpiMethod].upiId}</p>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-primary/30 bg-muted/30 p-4">
              <p className="mb-3 text-center text-sm font-semibold">Bank transfer details</p>
              <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-4">
                <div className="grid gap-2 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="space-y-1">
                    <p>
                      <span className="font-medium">Bank:</span> {BANK_DETAILS.bankName}
                    </p>
                    <p>
                      <span className="font-medium">Name:</span> {BANK_DETAILS.accountHolder}
                    </p>
                    <p>
                      <span className="font-medium">A/C No:</span> {BANK_DETAILS.accountNumber}
                    </p>
                    <p>
                      <span className="font-medium">IFSC:</span> {BANK_DETAILS.ifsc}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Button variant="outline" size="sm" onClick={() => copyText(BANK_DETAILS.accountNumber)}>
                      <Copy className="mr-1 h-3.5 w-3.5" /> Copy A/C
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => copyText(BANK_DETAILS.ifsc)}>
                      <Copy className="mr-1 h-3.5 w-3.5" /> Copy IFSC
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyText(`${BANK_DETAILS.bankName}\n${BANK_DETAILS.accountHolder}\n${BANK_DETAILS.accountNumber}\n${BANK_DETAILS.ifsc}`)}
                    >
                      <Copy className="mr-1 h-3.5 w-3.5" /> Copy All
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="receipt">Upload payment slip</Label>
              <Input
                id="receipt"
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setReceipt(e.target.files?.[0] ?? null)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="utr">UTR Number</Label>
              <Input
                id="utr"
                placeholder="Enter UTR Number"
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="depositAmount">Amount (INR)</Label>
              <Input
                id="depositAmount"
                placeholder="Enter amount"
                type="number"
                min="1"
                step="0.01"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
              />
            </div>

            <Button className="w-full" disabled={loading || !canSubmitDeposit} onClick={submitDeposit}>
              {loading ? "Processing..." : "Proceed"}
            </Button>
          </CardContent>
        </Card>
      )}

      {activeTab === "withdraw" && (
        <Card>
          <CardHeader>
            <CardTitle>Withdraw</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="bankName">Bank Name</Label>
                <Input
                  id="bankName"
                  value={withdraw.bankName}
                  onChange={(e) => setWithdraw((w) => ({ ...w, bankName: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="accountHolder">Account Holder</Label>
                <Input
                  id="accountHolder"
                  value={withdraw.accountHolder}
                  onChange={(e) => setWithdraw((w) => ({ ...w, accountHolder: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="accountNumber">Account Number</Label>
                <Input
                  id="accountNumber"
                  value={withdraw.accountNumber}
                  onChange={(e) => setWithdraw((w) => ({ ...w, accountNumber: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ifsc">IFSC</Label>
                <Input
                  id="ifsc"
                  value={withdraw.ifsc}
                  onChange={(e) => setWithdraw((w) => ({ ...w, ifsc: e.target.value.toUpperCase() }))}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="withdrawAmount">Amount (INR)</Label>
                <Input
                  id="withdrawAmount"
                  type="number"
                  min="1"
                  step="0.01"
                  value={withdraw.amount}
                  onChange={(e) => setWithdraw((w) => ({ ...w, amount: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="withdrawPassword">Withdraw Password</Label>
                <Input
                  id="withdrawPassword"
                  type="password"
                  value={withdraw.withdrawPassword}
                  onChange={(e) => setWithdraw((w) => ({ ...w, withdrawPassword: e.target.value }))}
                />
              </div>
            </div>

            <Button className="w-full" disabled={loading || !canSubmitWithdraw} onClick={submitWithdraw}>
              {loading ? "Processing..." : "Withdraw"}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="mt-6">
        <Link href="/dashboard/wallets">
          <Button variant="outline">Back to Wallets</Button>
        </Link>
      </div>
    </div>
  );
}
