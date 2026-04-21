"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  GoogleAuthProvider,
  signInWithPopup,
  User as FirebaseUser,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

interface GoogleSignInButtonProps {
  onSuccess?: (user: FirebaseUser) => void;
  onError?: (error: Error) => void;
  className?: string;
}

export function GoogleSignInButton({
  onSuccess,
  onError,
  className,
}: GoogleSignInButtonProps) {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setLoading(true);
    setError(null);

    try {
      const provider = new GoogleAuthProvider();
      
      // Request specific scopes
      provider.addScope("profile");
      provider.addScope("email");

      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Update Zustand store immediately
      setAuth(
        {
          id: 0,
          email: user.email || "",
          username: user.displayName || user.email?.split("@")[0] || "",
          is_verified: user.emailVerified,
          kyc_status: "pending",
          vip_level: 0,
          two_factor_enabled: false,
          created_at: new Date().toISOString(),
        },
        "",
        ""
      );

      // Store user data in localStorage for potential backend sync
      const userData = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        emailVerified: user.emailVerified,
      };

      localStorage.setItem("firebaseUser", JSON.stringify(userData));

      if (onSuccess) {
        onSuccess(user);
      }

      // Wait a moment to ensure Firebase auth state is persisted before redirecting
      // This ensures onAuthStateChanged listeners have time to fire
      await new Promise(resolve => setTimeout(resolve, 500));

      // Redirect to dashboard
      router.push("/dashboard");
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to sign in with Google. Please try again.";

      setError(errorMessage);

      if (onError && err instanceof Error) {
        onError(err);
      }

      // Log error details
      console.error("Google Sign-In Error:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full space-y-3">
      <Button
        type="button"
        variant="outline"
        onClick={handleGoogleSignIn}
        disabled={loading}
        className={`w-full font-medium ${className}`}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Signing in...
          </>
        ) : (
          <>
            <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
              <g transform="matrix(1, 0, 0, 1, 27.009766, -39.238281)">
                <path
                  fill="#4285F4"
                  d="M -3.264 51.509 C -3.264 50.719 -3.334 49.969 -3.454 49.239 L -14.754 49.239 L -14.754 53.749 L -8.284 53.749 C -8.574 55.229 -9.424 56.479 -10.684 57.329 L -10.684 60.329 L -6.824 60.329 C -4.564 58.239 -3.264 55.159 -3.264 51.509 Z"
                />
                <path
                  fill="#34A853"
                  d="M -14.754 63.239 C -11.514 63.239 -8.804 62.159 -6.824 60.329 L -10.684 57.329 C -11.764 58.049 -13.134 58.489 -14.754 58.489 C -17.884 58.489 -20.534 56.379 -21.484 53.529 L -25.464 53.529 L -25.464 56.619 C -23.494 60.539 -19.444 63.239 -14.754 63.239 Z"
                />
                <path
                  fill="#FBBC05"
                  d="M -21.484 53.529 C -21.734 52.809 -21.864 52.039 -21.864 51.239 C -21.864 50.439 -21.724 49.669 -21.484 48.949 L -21.484 45.859 L -25.464 45.859 C -26.284 47.479 -26.754 49.299 -26.754 51.239 C -26.754 53.179 -26.284 54.999 -25.464 56.619 L -21.484 53.529 Z"
                />
                <path
                  fill="#EA4335"
                  d="M -14.754 43.989 C -13.004 43.989 -11.404 44.599 -10.154 45.789 L -6.734 42.369 C -8.804 40.429 -11.514 39.239 -14.754 39.239 C -19.444 39.239 -23.494 41.939 -25.464 45.859 L -21.484 48.949 C -20.534 46.099 -17.884 43.989 -14.754 43.989 Z"
                />
              </g>
            </svg>
            Continue with Google
          </>
        )}
      </Button>
      {error && <p className="text-center text-sm text-destructive">{error}</p>}
    </div>
  );
}
