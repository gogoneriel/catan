"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type LobbyRow = {
  id: string;
  status: string;
  max_players: number;
  created_at: string;
};

export function LobbiesTable({ onJoin }: { onJoin?: (code: string) => void }) {
  const [lobbies, setLobbies] = useState<LobbyRow[]>([]);
  const router = useRouter();

  const refresh = useCallback(async () => {
    const res = await fetch("/api/libertalia/rooms");
    if (res.ok) {
      const data = await res.json();
      setLobbies(data.lobbies ?? []);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, [refresh]);

  return (
    <div className="w-full max-w-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Room</TableHead>
            <TableHead>Players</TableHead>
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lobbies.map((lobby) => (
            <TableRow key={lobby.id}>
              <TableCell className="font-mono text-xs">{lobby.id.slice(0, 8)}</TableCell>
              <TableCell>max {lobby.max_players}</TableCell>
              <TableCell>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onJoin?.(lobby.id);
                    router.push(`/room/${lobby.id}`);
                  }}
                >
                  Join
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {lobbies.length === 0 && (
            <TableRow>
              <TableCell colSpan={3} className="text-center text-muted-foreground">
                No open lobbies — host a room!
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export function JoinByCodeInput() {
  const [code, setCode] = useState("");
  const router = useRouter();

  return (
    <div className="flex gap-2">
      <Input
        placeholder="Room ID"
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <Button
        disabled={!code.trim()}
        onClick={() => router.push(`/room/${code.trim()}`)}
      >
        Join
      </Button>
    </div>
  );
}
