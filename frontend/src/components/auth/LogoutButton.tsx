"use client";

import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { signOut } from "@/lib/firebase-auth";

export function LogoutButton() {
  const router = useRouter();
  const { logout: logoutFromStore } = useAuthStore();

  async function handleLogout() {
    try {
      // Sign out from Firebase
      await signOut();

      // Clear localStorage
      localStorage.removeItem("firebaseUser");

      // Clear Zustand store
      logoutFromStore();

      // Redirect to sign-in page
      router.replace("/sign-in");
    } catch (error) {
      console.error("Logout error:", error);
      // Still logout from store and redirect even if Firebase signOut fails
      logoutFromStore();
      localStorage.removeItem("firebaseUser");
      router.replace("/sign-in");
    }
  }

  return (
    <button
      type="button"
      className="flex w-full items-center gap-2 px-4 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      onClick={handleLogout}
    >
      Sign Out
    </button>
  );
}
