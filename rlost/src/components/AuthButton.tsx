import { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth, dataConnect } from "../firebase";
import { upsertUser } from "@dataconnect/generated";
import { Link } from "react-router";
import styles from "./AuthButton.module.css";

interface AuthButtonProps {
  className?: string;
}

export function AuthButton({ className }: AuthButtonProps) {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && user.email?.endsWith("@ucr.edu")) {
        setCurrentUser(user); // default case, ucr student
      } else if (user && !user.email?.endsWith("@ucr.edu")) {
        await signOut(auth);
        setError("Sorry, this website is only for UCR students!");
        // Someone tries signing in with a non-UCR email, sign them out and alert them
        return setCurrentUser(null);
      } else {
        return setCurrentUser(null); // not logged in
      }
      try {
        await upsertUser(dataConnect, {
          username: user.displayName || "",
          email: user.email || "",
          photoUrl: user.photoURL || ""
        });
      } catch (error) {
        console.error("Error upserting user:", error);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ hd: "ucr.edu", prompt: "select_account" });
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Error signing in with Google:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (currentUser) {
    return (
      <div className={styles.signedInContainer}>
        <Link to="/profile" className={className}>
          {currentUser.photoURL && (
            <img
              src={currentUser.photoURL}
              alt="Profile"
              referrerPolicy="no-referrer"
              className={styles.avatar}
            />
          )}
          <span>{currentUser.displayName}</span>
        </Link>
        <button onClick={handleSignOut} className={className}>
          Sign Out
        </button>
      </div>
    );
  } else if (currentUser === null && error) {
    return (
      <div className={styles.errorWrapper}>
        <button onClick={handleGoogleSignIn} disabled={loading} className={className}>
          {loading ? "Signing in..." : "Sign in with Google"}
        </button>
        {error && (
          <div
            role="alert"
            className={`${className ?? ""} ${styles.errorAlert}`.trim()}
          >
            <span>{error}</span>
            <button onClick={() => setError(null)} className={styles.dismissButton}>
              ×
            </button>
          </div>
        )}
      </div>
    );
  } else {
    return (
      <button onClick={handleGoogleSignIn} disabled={loading} className={className}>
        {loading ? "Signing in..." : "Sign in with Google"}
      </button>
    );
  }
}