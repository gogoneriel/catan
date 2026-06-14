"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LobbiesTable, JoinByCodeInput } from "@/components/catan/components/LobbiesTable";
import { DiamondLogo } from "@/components/libertalia/DiamondLogo";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

export default function HomePage() {
  const router = useRouter();
  const [name, setName] = useState(`Marauder_${Math.floor(Math.random() * 900 + 100)}`);

  const createRoom = async () => {
    const res = await fetch("/api/libertalia/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: name }),
    });
    if (!res.ok) {
      toast.error("Failed to create room");
      return;
    }
    const { roomId } = await res.json();
    router.push(`/room/${roomId}?name=${encodeURIComponent(name)}`);
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 gap-8">
      <div className="text-center space-y-3 max-w-md">
        <DiamondLogo className="mx-auto h-12 w-12 text-ruby" />
        <h1 className="text-5xl font-serif tracking-wide">Libertalia</h1>
        <p className="text-muted-foreground text-lg">Trade. Build. Liberate.</p>
      </div>

      <div className="w-full max-w-sm space-y-4">
        <Input
          placeholder="Display name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button className="w-full bg-ruby hover:bg-ruby/90" onClick={createRoom}>
          Create Room
        </Button>
        <JoinByCodeInput />
        <Button variant="outline" className="w-full" onClick={() => router.push("/lobbies")}>
          Browse Lobbies
        </Button>
      </div>

      <LobbiesTable />
    </main>
  );
}
