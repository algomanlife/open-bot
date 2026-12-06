"use client";

/**
 * Open Bot session: wallet identity via SIWE (EIP-4361), modelled on
 * Openfund's useOpenfundSession.
 *
 * States: anonymous → unauthenticated → signing → authenticated (or error).
 * Connecting a wallet is never a login: a signature over a fresh single-use
 * nonce is required, on Arbitrum One. The API keeps the session in an
 * HttpOnly cookie; this code never sees a token. A session never follows a
 * different wallet: switching or disconnecting the wallet signs out.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAccount, useSignMessage, useSwitchChain } from "wagmi";
import { createSiweMessage } from "viem/siwe";
import { ApiError, get, post, type User } from "./api";
import { SIGN_IN_CHAIN } from "./wallet";

export type SessionStatus = "checking" | "anonymous" | "unauthenticated" | "signing" | "authenticated" | "error";

type Session = {
  status: SessionStatus;
  user: User | null;
  error: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export const SIWE_STATEMENT = "Sign in to Open Bot by Openfund. This request costs nothing and sends no transaction.";

function explain(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return "This wallet is not an owner of this Open Bot.";
    if (error.status === 503) return "Open Bot is not ready to sign in. Try again in a minute.";
    return error.message;
  }
  const text = error instanceof Error ? error.message : String(error);
  if (/reject|denied|cancel/i.test(text)) return "The signature was cancelled in the wallet.";
  return "Sign-in failed. Check the wallet and try again.";
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { address, isConnected, chainId } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { switchChainAsync } = useSwitchChain();
  const [status, setStatus] = useState<SessionStatus>("checking");
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastAddress = useRef<string | undefined>(undefined);
  const restored = useRef(false);

  const clear = useCallback(async () => {
    await post("/api/auth/logout", {}).catch(() => undefined);
    setUser(null);
  }, []);

  /* restore the cookie session once, then follow the wallet */
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    get<User>("/api/auth/session")
      .then((me) => {
        setUser(me);
        setStatus("authenticated");
      })
      .catch(() => setStatus("anonymous"));
  }, []);

  useEffect(() => {
    if (status === "checking") return;
    const previous = lastAddress.current;
    lastAddress.current = isConnected ? address?.toLowerCase() : undefined;
    if (!isConnected || !address) {
      /* a disconnected wallet ends the session (after the first restore) */
      if (previous) void clear().then(() => setStatus("anonymous"));
      else if (!user) setStatus("anonymous");
      return;
    }
    if (user && user.walletAddress.toLowerCase() !== address.toLowerCase()) {
      void clear().then(() => setStatus("unauthenticated"));
      return;
    }
    if (!user && status !== "signing") setStatus("unauthenticated");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, address, status === "checking"]);

  const signIn = useCallback(async () => {
    if (!address) return;
    setError(null);
    setStatus("signing");
    try {
      if (chainId !== SIGN_IN_CHAIN.id) await switchChainAsync({ chainId: SIGN_IN_CHAIN.id });
      const { nonce } = await post<{ nonce: string }>("/api/auth/nonce", {});
      const now = new Date();
      const message = createSiweMessage({
        domain: window.location.host,
        address,
        statement: SIWE_STATEMENT,
        uri: window.location.origin,
        version: "1",
        chainId: SIGN_IN_CHAIN.id,
        nonce,
        issuedAt: now,
        expirationTime: new Date(now.getTime() + 10 * 60 * 1000)
      });
      const signature = await signMessageAsync({ message });
      const result = await post<{ user: User }>("/api/auth/verify", { message, signature });
      setUser(result.user);
      setStatus("authenticated");
    } catch (cause) {
      setError(explain(cause));
      setStatus("unauthenticated");
    }
  }, [address, chainId, signMessageAsync, switchChainAsync]);

  const signOut = useCallback(async () => {
    await clear();
    setStatus(isConnected ? "unauthenticated" : "anonymous");
  }, [clear, isConnected]);

  return <SessionContext.Provider value={{ status, user, error, signIn, signOut }}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession outside SessionProvider");
  return session;
}
