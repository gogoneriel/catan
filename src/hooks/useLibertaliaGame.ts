"use client";

import { useCallback, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { syncGameStateToStore } from "@/lib/game/sync-state";
import type { GameState } from "@/games/libertalia";
import { useCatanStore } from "@/store/useCatanStore";

export function useLibertaliaGame(roomId: string) {
  const { set, setDispatch, resetToDefaults, userId, gameId, version } = useCatanStore();
  const versionRef = useRef(version);
  versionRef.current = version;

  const applyState = useCallback(
    (state: GameState, uid: string, ver: number, gid: string) => {
      set({ roomId, gameId: gid, userId: uid, version: ver, gameState: state });
      syncGameStateToStore(state, uid, set);
    },
    [roomId, set]
  );

  const dispatchAction = useCallback(
    async (actionType: string, payload: Record<string, unknown> = {}) => {
      const { gameId: gid, userId: uid } = useCatanStore.getState();
      if (!gid || !uid) return;

      const res = await fetch("/api/libertalia/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          gameId: gid,
          actionType,
          payload,
          expectedVersion: versionRef.current,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Action failed");
      }

      const data = await res.json();
      applyState(data.state, uid, data.version, gid);
    },
    [roomId, applyState]
  );

  useEffect(() => {
    setDispatch(dispatchAction);
    return () => setDispatch(async () => {});
  }, [dispatchAction, setDispatch]);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        await supabase.auth.signInAnonymously();
      }

      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (!authUser) return;

      const { data: game } = await supabase
        .from("libertalia_games")
        .select("*")
        .eq("room_id", roomId)
        .maybeSingle();

      if (game) {
        applyState(game.state as GameState, authUser.id, game.version, game.id);
      }

      channel = supabase
        .channel(`game-${roomId}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "libertalia_games",
            filter: `room_id=eq.${roomId}`,
          },
          (payload) => {
            const row = payload.new as {
              state: GameState;
              version: number;
              id: string;
            };
            applyState(row.state, authUser.id, row.version, row.id);
          }
        )
        .subscribe();
    }

    load();

    return () => {
      if (channel) supabase.removeChannel(channel);
      resetToDefaults();
    };
  }, [roomId, applyState, resetToDefaults]);

  return { dispatchAction, gameId, userId, version };
}
