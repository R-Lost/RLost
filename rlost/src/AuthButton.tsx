import { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth, dataConnect } from "./firebase";
import { upsertUser } from "@dataconnect/generated";

interface AuthButtonProps {
  className?: string;
}
export function AuthButton({ className }: AuthButtonProps){
    const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user && user.email?.endsWith("@ucr.edu")) {
            setCurrentUser(user); // default case, ucr student
            } else if(user && !user.email?.endsWith("@ucr.edu")) {
              await signOut(auth);
              alert("Sorry, this website is only for UCR students."); 
              // likely won't ever be seen due to hardset parameter  
              return setCurrentUser(null);
            } else{
              return setCurrentUser(null); // not logged in
            }
              try {
                upsertUser(dataConnect, {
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
        setLoading(true);
        const provider = new GoogleAuthProvider(); 
        provider.setCustomParameters({ hd: "ucr.edu" });
        try { // 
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
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        {currentUser.photoURL && (
          <img
            src={currentUser.photoURL}
            alt="Profile"
            referrerPolicy="no-referrer"
            style={{ width: "32px", height: "32px", borderRadius: "50%" }}
          />
        )}
        <span>{currentUser.displayName}</span>
        <button onClick={handleSignOut} className = {className}>Sign Out</button>
      </div>
    );
  } else{
return (
    <button onClick={handleGoogleSignIn} disabled={loading} className = {className}>
      {loading ? "Signing in..." : "Sign in with Google"}
    </button>
  );
  }
}