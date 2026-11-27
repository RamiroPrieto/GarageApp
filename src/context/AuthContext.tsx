import {
    createContext,
    useContext,
    useCallback,
    useEffect,
    useRef,
    useState,
  } from "react";
  
  import {
    loadAuthToken,
    setAuthToken,
    clearAuthToken,
    apiFetch,
    setUnauthorizedHandler,
  } from "../api/api";
  import { getExpoPushToken } from "../notifications/pushNotifications";
  
  type User = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    phoneVerified: boolean;
    profileImage: string | null;
    emailVerified: boolean;
    creditBalance: number;
  };
  
  type AuthContextType = {
    user: User | null;
    isLoading: boolean;
    isAuthenticated: boolean;
    restoreFailed: boolean;
    retryRestore: () => void;
    login: (email: string, password: string) => Promise<void>;
    loginWithGoogle: (idToken: string) => Promise<void>;
    refreshUser: () => Promise<User>;
    logout: () => Promise<void>;
    endSession: () => Promise<void>;
  };
  
  const AuthContext =
    createContext<AuthContextType | undefined>(
      undefined,
    );
  
  export function AuthProvider({
    children,
  }: {
    children: React.ReactNode;
  }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [restoreFailed, setRestoreFailed] = useState(false);
    const sessionVersion = useRef(0);
    const registeredPushToken = useRef<string | null>(null);
  
    // Closes the session on this device without calling the server.
    const endSession = useCallback(async () => {
      sessionVersion.current += 1;
      setUser(null);
      setRestoreFailed(false);
      setIsLoading(false);
      await clearAuthToken();
    }, []);

    useEffect(() => {
      setUnauthorizedHandler(() => void endSession());
      restoreSession();
      return () => setUnauthorizedHandler(null);
    }, []);

    useEffect(() => {
      if (!user) {
        registeredPushToken.current = null;
        return;
      }

      let cancelled = false;
      void getExpoPushToken()
        .then(async (token) => {
          if (!token || cancelled) return;
          const registrationKey = `${user.id}:${token}`;
          if (registeredPushToken.current === registrationKey) return;

          await apiFetch("/notifications/push-token", {
            method: "POST",
            body: JSON.stringify({ token }),
          });
          if (!cancelled) {
            registeredPushToken.current = registrationKey;
            console.info("[notifications] Push token registered with backend");
          }
        })
        .catch((error) => {
          console.warn("[notifications] Push token registration failed", error instanceof Error ? error.message : "unknown error");
        });

      return () => { cancelled = true; };
    }, [user?.id]);
  
    const restoreSession = async () => {
      const versionWhenRestoring = sessionVersion.current;

      try {
        const token = await loadAuthToken();

        if (!token || versionWhenRestoring !== sessionVersion.current) {
          return;
        }
  
        const currentUser = await apiFetch(
          "/users/me",
        );
  
        if (versionWhenRestoring === sessionVersion.current) {
          setUser(currentUser);
        }
      } catch (error) {
        console.log(
          "No se pudo restaurar la sesión",
          error,
        );
  
        // A rejected session is closed by the unauthorized handler. Anything else
        // (no network, server down) keeps the token so the user can retry.
        if (versionWhenRestoring === sessionVersion.current) {
          setRestoreFailed(true);
        }
      } finally {
        if (versionWhenRestoring === sessionVersion.current) {
          setIsLoading(false);
        }
      }
    };
  
    const login = async (
      email: string,
      password: string,
    ) => {
      const data = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
        }),
      });
  
      await setAuthToken(data.accessToken);
  
      const currentUser = await apiFetch(
        "/users/me",
      );
  
      setUser(currentUser);
    };
  
    const retryRestore = () => {
      setRestoreFailed(false);
      setIsLoading(true);
      void restoreSession();
    };

    const logout = async () => {
      const registered = registeredPushToken.current;
      if (registered) {
        // The request takes the session token now, so it is still authenticated
        // after the token is cleared below. Logging out must not wait for it.
        const token = registered.slice(registered.indexOf(":") + 1);
        void apiFetch("/notifications/push-token", {
          method: "DELETE",
          body: JSON.stringify({ token }),
        }).catch(() => undefined);
      }
      await endSession();
    };

    // Home uses this in a focus effect. Keeping its identity stable prevents a
    // refreshUser -> setUser -> Provider render -> focus effect loop.
    const refreshUser = useCallback(async () => {
      const versionWhenRefreshing = sessionVersion.current;
      const currentUser: User = await apiFetch('/users/me');
      if (versionWhenRefreshing === sessionVersion.current) setUser(currentUser);
      return currentUser;
    }, []);

    const loginWithGoogle = async (idToken: string) => {
      const data = await apiFetch("/auth/google", { method: "POST", body: JSON.stringify({ idToken }) });
      await setAuthToken(data.accessToken);
      setUser(await apiFetch("/users/me"));
    };
  
    return (
      <AuthContext.Provider
        value={{
          user,
          isLoading,
          isAuthenticated: !!user,
          restoreFailed,
          retryRestore,
          login,
          loginWithGoogle,
          refreshUser,
          logout,
          endSession,
        }}
      >
        {children}
      </AuthContext.Provider>
    );
  }
  
  export function useAuth() {
    const context = useContext(AuthContext);
  
    if (!context) {
      throw new Error(
        "useAuth debe utilizarse dentro de AuthProvider",
      );
    }
  
    return context;
  }
