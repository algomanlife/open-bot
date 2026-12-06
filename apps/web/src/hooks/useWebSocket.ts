"use client";

/** Realtime WebSocket hook — pushes API events into TanStack Query caches. */
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { API_URL } from "@/lib/api";

export type WsEvent =
  | { type: "trade"; data: unknown }
  | { type: "alert"; data: unknown }
  | { type: "position"; data: unknown };

/** Same-origin WebSocket: the browser sends the session cookie with the upgrade. */
export function useWebSocket(enabled: boolean): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const base = API_URL || window.location.origin;
    const wsUrl = base.replace(/^http/, "ws") + "/ws";
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const connect = (): void => {
      socket = new WebSocket(wsUrl);
      socket.onmessage = (event: MessageEvent<string>) => {
        let parsed: WsEvent | null = null;
        try {
          parsed = JSON.parse(event.data) as WsEvent;
        } catch {
          return;
        }
        if (!parsed) return;
        if (parsed.type === "trade") {
          void queryClient.invalidateQueries({ queryKey: ["trades"] });
          void queryClient.invalidateQueries({ queryKey: ["stats"] });
        } else if (parsed.type === "alert") {
          void queryClient.invalidateQueries({ queryKey: ["alerts"] });
          void queryClient.invalidateQueries({ queryKey: ["stats"] });
        } else if (parsed.type === "position") {
          void queryClient.invalidateQueries({ queryKey: ["positions"] });
        }
      };
      socket.onclose = (event: CloseEvent) => {
        /* 4401: the session is not valid; reconnecting would not help */
        if (!closed && event.code !== 4401) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [queryClient, enabled]);
}
