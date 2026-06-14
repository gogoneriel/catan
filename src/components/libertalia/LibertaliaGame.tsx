"use client";

import dynamic from "next/dynamic";
import { ActionDeck } from "@/components/catan/components/ActionDeck";
import { BankCard } from "@/components/catan/components/BankCard";
import { Chat } from "@/components/catan/components/Chat";
import { LocalPlayerDeck } from "@/components/catan/components/LocalPlayerDeck";
import PlayersBar from "@/components/catan/components/PlayersBar";
import Dices2D from "@/components/catan/dices/Dices2D";
import { MonopolyStateShow } from "@/components/catan/states/MonopolyShowState";
import { MonopolyState } from "@/components/catan/states/MonopolyState";
import { SevenMatsDropState } from "@/components/catan/states/SevenMatsDropState";
import { StateOverlay } from "@/components/catan/states/StateOverlay";
import { TwoYearOfPlentyState } from "@/components/catan/states/TwoYearOfPlentyState";
import { WinState } from "@/components/catan/states/WinState";
import { KnightPickPlayer } from "@/components/catan/states/KnightPickPlayer";
import { KnightSteal } from "@/components/catan/states/KnightSteal";
import { StopMidgameState } from "@/components/catan/states/StopMidgameState";
import { PlayerTrade } from "@/components/catan/states/PlayerTrade";
import { TradesArea } from "@/components/catan/trades/TradesArea";
import { useLibertaliaGame } from "@/hooks/useLibertaliaGame";
import { useCatanStore } from "@/store/useCatanStore";
import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const Catan2D = dynamic(() => import("@/components/catan/map/Catan2D"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-[60vh] text-muted-foreground">
      Loading board...
    </div>
  ),
});

function SetupGuide() {
  const { gameState, userId, ui, set, dispatchAction } = useCatanStore();

  useEffect(() => {
    if (!gameState || gameState.phase !== "setup") return;
    if (gameState.turnUserId !== userId) return;

    if (!gameState.setupPlacedFarm) {
      set((old) => ({ ui: { ...old.ui, mapState: "picking vertex" } }));
      ui.events.once("picked vertex", (index: number) => {
        void dispatchAction("BUILD_FARM", { vertex: index });
        set((old) => ({ ui: { ...old.ui, mapState: "picking edge" } }));
        ui.events.once("picked edge", (from: number, to: number) => {
          void dispatchAction("BUILD_ROAD", { edge: [from, to] });
          void dispatchAction("END_TURN");
        });
      });
    } else {
      set((old) => ({ ui: { ...old.ui, mapState: "picking edge" } }));
      ui.events.once("picked edge", (from: number, to: number) => {
        void dispatchAction("BUILD_ROAD", { edge: [from, to] });
        void dispatchAction("END_TURN");
      });
    }
  }, [gameState?.setupIndex, gameState?.phase, gameState?.turnUserId, userId]);

  return null;
}

export default function LibertaliaGame({ roomId }: { roomId: string }) {
  useLibertaliaGame(roomId);
  const { set, gameState } = useCatanStore();

  useEffect(() => {
    set({ roomId });
  }, [roomId, set]);

  return (
    <div className="flex absolute w-full h-full top-0 left-0 bg-background">
      <SetupGuide />
      <StateOverlay />
      <MonopolyStateShow />
      <WinState />
      <StopMidgameState />
      <KnightSteal />

      <div className="absolute pt-24 h-full z-10 hidden md:block">
        <div className="flex flex-col gap-3 px-5 w-[300px] h-full">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-ruby">Libertalia</p>
            <h1 className="text-3xl font-serif font-bold">Trade. Build. Liberate.</h1>
          </div>
          <Dices2D />
          <SevenMatsDropState />
          <KnightPickPlayer />
          <PlayerTrade />
          <TwoYearOfPlentyState />
          <MonopolyState />
          <TradesArea />
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-3 items-center pt-16 px-2">
        <div className="flex items-center gap-4 text-sm">
          <span className="text-muted-foreground">
            Round {gameState?.round ?? 0}
          </span>
          <Link href={`/watch/${roomId}`}>
            <Button variant="outline" size="sm">
              Watch Mode
            </Button>
          </Link>
        </div>
        <Catan2D />
        <ActionDeck />
        <LocalPlayerDeck />
      </div>

      <div className="right-0 absolute pt-24 h-full z-10 hidden lg:block">
        <div className="flex flex-col gap-3 px-5 w-[280px] h-full pb-8">
          <BankCard />
          <PlayersBar />
          <Chat className="flex-1" />
        </div>
      </div>
    </div>
  );
}
