"use client";

import { useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuthStore } from "@/store/auth-store";

/**
 * Syncs Firebase authentication state with Zustand store
 * Run this on app startup to hydrate auth state
 */
export function AuthStateSync() {
  const { setAuth } = useAuthStore();

  useEffect(() => {
    // Subscribe to Firebase auth state changes
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        // Update Zustand store with Firebase user data
        setAuth(
          {
            id: 0, // Firebase doesn't have this, using 0 as placeholder
            email: firebaseUser.email || "",
            username: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "",
            is_verified: firebaseUser.emailVerified,
            kyc_status: "pending",
            vip_level: 0,
            two_factor_enabled: false,
            created_at: new Date().toISOString(),
          },
          "", // accessToken (would come from ID token if needed)
          "" // refreshToken (handled by Firebase)
        );

        // Also sync to localStorage
        localStorage.setItem(
          "firebaseUser",
          JSON.stringify({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName,
            photoURL: firebaseUser.photoURL,
          })
        );
      }
    });

    // Cleanup on unmount
    return () => unsubscribe();
  }, [setAuth]);

  return null;
}
