import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import { UserProfile } from "./types";

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ADMIN_EMAIL = "osamaabedy@gmail.com";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (uid: string, currentUser: User) => {
    const docRef = doc(db, "users", uid);
    const docSnap = await getDoc(docRef);
    
      if (docSnap.exists()) {
        const data = docSnap.data();
        // Force admin role and approval if it's the admin email
        if (currentUser.email === ADMIN_EMAIL && (data.role !== "admin" || !data.approved)) {
          await updateDoc(docRef, { role: "admin", approved: true });
          setProfile({ uid, ...data, role: "admin", approved: true } as UserProfile);
        } else {
          setProfile({ uid, ...data } as UserProfile);
        }
      } else {
      // If document doesn't exist but it's the admin email, create it
      if (currentUser.email === ADMIN_EMAIL) {
        const newProfile = {
          username: currentUser.displayName || currentUser.email?.split("@")[0],
          fullName: currentUser.displayName,
          role: "admin",
          approved: true,
          createdAt: new Date().toISOString(),
        };
        await setDoc(docRef, newProfile);
        setProfile({ uid, ...newProfile } as UserProfile);
      } else {
        // If it's a new user (e.g. Google login), create a basic profile
        const newProfile = {
          username: currentUser.displayName || currentUser.email?.split("@")[0],
          fullName: currentUser.displayName,
          role: "user",
          approved: false, // Wait for admin approval
          createdAt: new Date().toISOString(),
        };
        await setDoc(docRef, newProfile);
        setProfile({ uid, ...newProfile } as UserProfile);
      }
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        await fetchProfile(user.uid, user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.uid, user);
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
