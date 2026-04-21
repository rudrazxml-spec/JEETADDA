import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  User,
  sendPasswordResetEmail,
} from "firebase/auth";
import { auth } from "@/lib/firebase";

export interface AuthError {
  code: string;
  message: string;
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

function parseFirebaseError(error: unknown): AuthError {
  if (error instanceof Error) {
    const firebaseError = error as unknown as Record<string, unknown>;
    const code = (firebaseError.code as string) || "auth/unknown-error";
    let message = "An authentication error occurred";

    switch (code) {
      case "auth/user-not-found":
        message = "No account found with this email";
        break;
      case "auth/invalid-credential":
        message = "Invalid email or password";
        break;
      case "auth/wrong-password":
        message = "Incorrect password";
        break;
      case "auth/email-already-in-use":
        message = "Email is already registered";
        break;
      case "auth/invalid-email":
        message = "Invalid email address";
        break;
      case "auth/weak-password":
        message = "Password must be at least 6 characters";
        break;
      case "auth/operation-not-allowed":
        message = "Email/password sign-up is not enabled";
        break;
      case "auth/too-many-requests":
        message = "Too many failed login attempts. Please try again later";
        break;
      default:
        message = (firebaseError.message as string) || message;
    }

    return { code, message };
  }

  return {
    code: "auth/unknown-error",
    message: "An unknown error occurred",
  };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<{ user: AuthUser | null; error: AuthError | null }> {
  try {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );
    const user = userCredential.user;

    // Update profile with display name
    if (displayName) {
      await updateProfile(user, {
        displayName,
      });
    }

    const authUser: AuthUser = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || displayName,
      photoURL: user.photoURL,
    };

    return { user: authUser, error: null };
  } catch (error) {
    return { user: null, error: parseFirebaseError(error) };
  }
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ user: AuthUser | null; error: AuthError | null }> {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    const authUser: AuthUser = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
    };

    return { user: authUser, error: null };
  } catch (error) {
    return { user: null, error: parseFirebaseError(error) };
  }
}

export async function signOut(): Promise<{ error: AuthError | null }> {
  try {
    await firebaseSignOut(auth);
    return { error: null };
  } catch (error) {
    return { error: parseFirebaseError(error) };
  }
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

export async function sendPasswordReset(
  email: string
): Promise<{ success: boolean; message: string }> {
  try {
    await sendPasswordResetEmail(auth, email);
    return {
      success: true,
      message: "Password reset link sent to your email. Please check your inbox.",
    };
  } catch (error) {
    const { message } = parseFirebaseError(error);
    return { success: false, message };
  }
}
