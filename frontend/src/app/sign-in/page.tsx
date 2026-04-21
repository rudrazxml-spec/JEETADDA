"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuthStore } from "@/store/auth-store";
import { signInWithEmail } from "@/lib/firebase-auth";
import { adminLogin } from "@/lib/admin-api";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

export default function SignInPage() {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { setAuth } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated) router.replace("/");
  }, [isAuthenticated, router]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess(false);
    setLoading(true);
    try {
      const { user, error: authError } = await signInWithEmail(email, password);
      
      if (authError) {
        const adminResult = await adminLogin(email, password);
        if (adminResult.ok) {
          router.replace("/admin/dashboard");
          return;
        }

        setError(authError.message);
        return;
      }

      if (user) {
        setSuccess(true);
        
        // Update Zustand store
        setAuth(
          {
            id: 0,
            email: user.email || "",
            username: user.displayName || user.email?.split("@")[0] || "",
            is_verified: false,
            kyc_status: "pending",
            vip_level: 0,
            two_factor_enabled: false,
            created_at: new Date().toISOString(),
          },
          "",
          ""
        );
        
        // Store user data in localStorage
        localStorage.setItem(
          "firebaseUser",
          JSON.stringify({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
          })
        );
        
        // Redirect to dashboard after successful login
        setTimeout(() => {
          router.push("/dashboard");
        }, 500);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (isAuthenticated) return null;

  return (
    <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign In</CardTitle>
          <CardDescription>
            Enter your email and password to access your account.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <GoogleSignInButton />

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">
                Or sign in with email
              </span>
            </div>
          </div>
        </CardContent>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-md bg-green-500/10 p-3 text-sm text-green-600">
                Sign in successful! Redirecting...
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-primary hover:underline"
                >
                  Forgot?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                required
              />
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-4">
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link href="/join" className="text-primary hover:underline">
                Create one
              </Link>
            </p>
            <p className="text-center text-xs text-muted-foreground">
              Admin?{" "}
              <Link href="/admin/login" className="text-emerald-400 hover:underline">
                Open admin panel login
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
