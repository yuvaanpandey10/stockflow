import { getApps, initializeApp } from "firebase/app";
import {
  EmailAuthProvider,
  getAuth,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  verifyPasswordResetCode,
  confirmPasswordReset,
  signOut,
} from "firebase/auth";
import { apiUrl } from "./api-url";

export function getFirebaseAuth() {
  const config = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };
  if (
    !config.apiKey ||
    !config.authDomain ||
    !config.projectId ||
    !config.appId
  ) {
    throw new Error(
      "Firebase is not configured. Add the StockFlow Firebase web settings to the VITE_FIREBASE_* environment variables.",
    );
  }
  const app =
    getApps().find((candidate) => candidate.name === "stockflow-web") ??
    initializeApp(config, "stockflow-web");
  return getAuth(app);
}

export const firebaseAuthApi = {
  async register(input: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }) {
    const auth = getFirebaseAuth();
    const credential = await createUserWithEmailAndPassword(
      auth,
      input.email.trim(),
      input.password,
    );
    await updateProfile(credential.user, {
      displayName: `${input.firstName.trim()} ${input.lastName.trim()}`,
    });
    try {
      await sendEmailVerification(credential.user, {
        url: `${window.location.origin}/verify-email?email=${encodeURIComponent(input.email.trim())}`,
      });
    } catch {
      // The account is created; the verification screen lets the signed-in user retry delivery.
    }
  },
  async login(email: string, password: string) {
    return signInWithEmailAndPassword(
      getFirebaseAuth(),
      email.trim(),
      password,
    );
  },
  async sendVerificationEmail() {
    const auth = getFirebaseAuth();
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user)
      throw new Error("Sign in again to resend the verification email.");
    await sendEmailVerification(user, {
      url: `${window.location.origin}/verify-email?email=${encodeURIComponent(user.email ?? "")}`,
    });
  },
  async requestPasswordReset(email: string) {
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim(), {
        url: `${window.location.origin}/login`,
      });
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "auth/user-not-found"
      )
        return;
      throw error;
    }
  },
  async verifyResetCode(code: string) {
    return verifyPasswordResetCode(getFirebaseAuth(), code);
  },
  async confirmReset(code: string, password: string) {
    await confirmPasswordReset(getFirebaseAuth(), code, password);
  },
  async exchangeSession(firstName?: string, lastName?: string) {
    const user = getFirebaseAuth().currentUser;
    if (!user) throw new Error("Sign in to continue.");
    const idToken = await user.getIdToken(true);
    const response = await fetch(apiUrl("/api/v1/firebase-auth/session"), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ firstName, lastName }),
    });
    const payload = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    if (!response.ok)
      throw new Error(
        payload?.message ?? "Unable to create your StockFlow session.",
      );
    return payload;
  },
  async signOut() {
    await signOut(getFirebaseAuth());
  },
  async reauthenticate(password: string) {
    const user = getFirebaseAuth().currentUser;
    if (!user?.email)
      throw new Error("Sign in again before deleting your account.");
    const credential = EmailAuthProvider.credential(user.email, password);
    await reauthenticateWithCredential(user, credential);
    return user.getIdToken(true);
  },
  async deleteFirebaseAccount() {
    const user = getFirebaseAuth().currentUser;
    if (user) {
      try {
        await user.delete();
      } catch (error) {
        if (!(
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "auth/user-not-found"
        ))
          throw error;
      }
    }
  },
};
