"use client";

import { Button } from "@/components/ui/button";
import { DiamondLogo } from "@/components/libertalia/DiamondLogo";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import { use, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type PlayerRow = {
  id: string;
  user_id: string;
  seat: number;
  display_name: string;
  color: number;
  is_host: boolean;
  is_ready: boolean;
};

export default function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [joined, setJoined] = useState(false);
  const name = searchParams.get("name") ?? `Guest_${Math.floor(Math.random() * 999)}`;

  const refreshPlayers = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("libertalia_room_players")
      .select("*")
      .eq("room_id", roomId)
      .order("seat");
    if (data) setPlayers(data);
  }, [roomId]);

  useEffect(() => {
    async function init() {
      const supabase = createClient();
      let {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        await supabase.auth.signInAnonymously();
        ({ data: { user } } = await supabase.auth.getUser());
      }
      if (!user) return;
      setUserId(user.id);

      const joinRes = await fetch(`/api/libertalia/rooms/${roomId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: name }),
      });
      if (joinRes.ok) setJoined(true);

      await refreshPlayers();

      const channel = supabase
        .channel(`room-${roomId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "libertalia_room_players",
            filter: `room_id=eq.${roomId}`,
          },
          () => refreshPlayers()
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "libertalia_rooms",
            filter: `id=eq.${roomId}`,
          },
          (payload) => {
            const row = payload.new as { status: string };
            if (row.status === "active") {
              router.push(`/game/${roomId}`);
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
    init();
  }, [roomId, name, refreshPlayers, router]);

  useEffect(() => {
    const me = players.find((p) => p.user_id === userId);
    setIsHost(me?.is_host ?? false);
  }, [players, userId]);

  const toggleReady = async () => {
    await fetch(`/api/libertalia/rooms/${roomId}/ready`, { method: "POST" });
    refreshPlayers();
  };

  const startGame = async () => {
    const res = await fetch(`/api/libertalia/rooms/${roomId}/start`, { method: "POST" });
    if (!res.ok) {
      const err = await res.json();
      toast.error(err.error ?? "Cannot start");
      return;
    }
    router.push(`/game/${roomId}`);
  };

  const me = players.find((p) => p.user_id === userId);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 gap-8">
      <DiamondLogo className="h-10 w-10 text-ruby" />
      <h1 className="text-2xl font-serif">Room Lobby</h1>
      <p className="font-mono text-xs text-muted-foreground break-all">{roomId}</p>

      <div className="w-full max-w-md space-y-2">
        {players.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between border rounded-lg px-4 py-3 bg-card/50"
            style={{ borderColor: p.is_ready ? "#dc2626" : undefined }}
          >
            <span>{p.display_name}</span>
            <span className="text-xs text-muted-foreground">
              {p.is_host ? "Host" : p.is_ready ? "Ready" : "Waiting"}
            </span>
          </div>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        {players.length} / 4 players · Need 3–4 to start
      </p>

      <div className="flex gap-3">
        <Button variant="secondary" onClick={toggleReady} disabled={!joined}>
          {me?.is_ready ? "Unready" : "Ready Up"}
        </Button>
        {isHost && (
          <Button className="bg-ruby hover:bg-ruby/90" onClick={startGame}>
            Start Game
          </Button>
        )}
      </div>

      <Button variant="link" onClick={() => router.push(`/watch/${roomId}`)}>
        Open Watch Mode
      </Button>
    </main>
  );
}
