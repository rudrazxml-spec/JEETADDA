export interface SiteSearchItem {
  id: string;
  label: string;
  description: string;
  href: string;
  keywords: string[];
}

export const SITE_SEARCH_ITEMS: SiteSearchItem[] = [
  {
    id: "dashboard-home",
    label: "Dashboard",
    description: "Main account overview",
    href: "/dashboard",
    keywords: ["home", "overview", "account", "dashboard"],
  },
  {
    id: "sports",
    label: "Sports",
    description: "Browse sports and leagues",
    href: "/dashboard/sports",
    keywords: ["sports", "odds", "matches", "cricket", "football", "basketball", "tennis"],
  },
  {
    id: "casino",
    label: "Casino Games",
    description: "Dice, Mines, Plinko, Crash",
    href: "/dashboard/games",
    keywords: ["casino", "games", "dice", "mines", "plinko", "crash", "bet"],
  },
  {
    id: "wallets",
    label: "Wallets",
    description: "Check balances and funds",
    href: "/dashboard/wallets",
    keywords: ["wallet", "balance", "money", "funds", "usdt"],
  },
  {
    id: "payments",
    label: "Payments",
    description: "Deposit and withdraw INR",
    href: "/dashboard/payments",
    keywords: ["payment", "inr", "deposit", "withdraw", "upi", "bank", "cash"],
  },
  {
    id: "deposit",
    label: "Deposit",
    description: "Add funds to your wallet",
    href: "/dashboard/deposit",
    keywords: ["deposit", "add funds", "wallet topup", "money in"],
  },
  {
    id: "withdraw",
    label: "Withdraw",
    description: "Withdraw funds",
    href: "/dashboard/withdraw",
    keywords: ["withdraw", "payout", "cashout", "money out"],
  },
  {
    id: "vault",
    label: "Vault",
    description: "Secure your balance",
    href: "/dashboard/vault",
    keywords: ["vault", "security", "safe", "lock balance"],
  },
  {
    id: "vip",
    label: "VIP Status",
    description: "View VIP tier details",
    href: "/dashboard/vip",
    keywords: ["vip", "rewards", "status", "tier", "bonus"],
  },
  {
    id: "statistics",
    label: "Statistics",
    description: "Performance and betting stats",
    href: "/dashboard/statistics",
    keywords: ["stats", "statistics", "performance", "history", "analytics"],
  },
  {
    id: "transactions",
    label: "Transactions",
    description: "Payment and wallet transaction history",
    href: "/dashboard/transactions",
    keywords: ["transactions", "history", "ledger", "payment history"],
  },
  {
    id: "my-bets",
    label: "My Bets",
    description: "Track your sports bets",
    href: "/dashboard/bets",
    keywords: ["bets", "my bets", "slips", "bet history"],
  },
  {
    id: "security-settings",
    label: "Security Settings",
    description: "Manage password and account safety",
    href: "/settings/security",
    keywords: ["settings", "security", "password", "2fa", "account"],
  },
  {
    id: "kyc-settings",
    label: "KYC Verification",
    description: "Submit and track KYC documents",
    href: "/settings/kyc",
    keywords: ["kyc", "verify", "verification", "identity", "documents"],
  },
  {
    id: "support",
    label: "Support",
    description: "Contact support",
    href: "/support",
    keywords: ["support", "help", "contact", "issue", "ticket"],
  },
  {
    id: "feedback",
    label: "Feedback",
    description: "Share your feedback",
    href: "/feedback",
    keywords: ["feedback", "review", "suggestion"],
  },
  {
    id: "privacy-policy",
    label: "Privacy Policy",
    description: "Read privacy information",
    href: "/privacy-policy",
    keywords: ["privacy", "policy", "data", "terms"],
  },
  {
    id: "terms",
    label: "Terms of Service",
    description: "Platform terms and conditions",
    href: "/terms-of-service",
    keywords: ["terms", "conditions", "rules", "policy"],
  },
  {
    id: "about-team",
    label: "About Team",
    description: "Learn about the team",
    href: "/about-team",
    keywords: ["about", "team", "company", "who we are"],
  },
];
