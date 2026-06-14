"use client";

import dynamic from "next/dynamic";
import { DiamondLogo } from "@/components/libertalia/DiamondLogo";
import { useLibertaliaGame } from "@/hooks/useLibertaliaGame";
import { useCatanStore } from "@/store/useCatanStore";
import { totalVictoryPoints } from "@/games/libertalia/scoring";
import { use, useEffect, useState } from "react";
import QRCode from "qrcode";

const Catan2D = dynamic(() => import("@/components/catan/map/Catan2D"), { ssr: false });

export default function WatchPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  useLibertaliaGame(roomId);
  const { gameState, dices, set } = useCatanStore();
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    set({ roomId });
  }, [roomId, set]);

  useEffect(() => {
    const url = `${process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin}/room/${roomId}`;
    QRCode.toDataURL(url, { width: 160, margin: 1 }).then(setQrDataUrl);
  }, [roomId]);

  const turnName =
    gameState?.turnUserId != null
      ? gameState.players[gameState.turnUserId]?.displayName
      : "—";

  return (
    <div className="min-h-screen bg-navy flex flex-col p-6 gap-4">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <DiamondLogo className="h-8 w-8 text-ruby" />
          <div>
            <h1 className="text-2xl font-serif tracking-wide">Libertalia</h1>
            <p className="text-xs text-muted-foreground">Trade. Build. Liberate.</p>
          </div>
        </div>
        <div className="text-center">
          <p className="text-xs uppercase text-muted-foreground">Round</p>
          <p className="text-xl font-semibold">{gameState?.round ?? 0}</p>
        </div>
        <div className="text-right">
          <p className="text-ruby font-semibold uppercase text-sm">{turnName}&apos;s Turn</p>
          {dices && (
            <p className="text-3xl font-bold tabular-nums">
              {dices[0]} + {dices[1]} = {dices[0] + dices[1]}
            </p>
          )}
        </div>
      </header>

      <div className="flex justify-center gap-4 flex-wrap">
        {gameState?.playerOrder.map((uid) => {
          const p = gameState.players[uid];
          const vp = totalVictoryPoints(gameState, uid);
          const isTurn = uid === gameState.turnUserId;
          return (
            <div
              key={uid}
              className={`px-4 py-2 rounded-lg border ${isTurn ? "border-ruby bg-ruby/10" : "border-border"}`}
            >
              <p className="font-medium">{p.displayName}</p>
              <p className="text-2xl font-bold text-ruby">{vp} VP</p>
            </div>
          );
        })}
      </div>

      <div className="flex-1 flex gap-6 min-h-0">
        <div className="flex-1 flex items-center justify-center scale-110">
          <Catan2D />
        </div>

        <div className="w-64 space-y-4 hidden xl:block">
          <h3 className="text-sm uppercase tracking-wide text-muted-foreground">Active Trades</h3>
          {gameState?.trades.map((t) => (
            <div key={t.id} className="border border-border rounded-lg p-3 text-sm bg-card/30">
              <p className="font-medium">{gameState.players[t.fromUserId]?.displayName} offers</p>
              <p className="text-muted-foreground text-xs mt-1">Trade #{t.id}</p>
            </div>
          ))}
          {(gameState?.trades.length ?? 0) === 0 && (
            <p className="text-muted-foreground text-sm">No active trades</p>
          )}
        </div>
      </div>

      <footer className="flex items-end justify-between gap-4 border-t border-border pt-4">
        <div className="flex-1 overflow-x-auto">
          <div className="flex gap-6 text-sm whitespace-nowrap">
            {gameState?.log.slice(-8).map((entry, i) => (
              <span key={i} className="text-muted-foreground">
                {new Date(entry.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}{" "}
                {entry.message}
              </span>
            ))}
          </div>
        </div>
        <div className="text-center shrink-0">
          <p className="text-xs uppercase mb-1">Join / Watch</p>
          {qrDataUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="QR code to join room" className="mx-auto rounded bg-white p-1" />
          )}
          <p className="text-xs text-muted-foreground mt-1">Scan to join</p>
        </div>
      </footer>
    </div>
  );
}
