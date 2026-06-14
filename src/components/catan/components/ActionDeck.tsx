import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { STORE_ICONS } from "@/config/constants/ui";
import Store from "@/config/data/game/store.json";
import { useCatanStore } from "@/store/useCatanStore";
import VMath from "@/utils/VMath";
import { ReactNode, useState } from "react";
import { FaStopwatch } from "react-icons/fa";
import { FaHandshakeSimple } from "react-icons/fa6";
import { RiDiceFill } from "react-icons/ri";
import { MaterialNotify } from "../notifications/MaterialNotify";
import { TradeButton } from "./TradeButton";
import { cn } from "@/lib/utils";

export function ActionDeck() {
  const {
    client: { id },
    turnId,
    ui: { dicesState, events, mapState },
    local,
    set,
    firstRounds,
    dispatchAction,
    gameState,
  } = useCatanStore();

  const [sevenMode, setSevenMode] = useState(false);
  const cancelPickingDisabled =
    sevenMode || ["ready", "loading", "picking 2 edges"].includes(mapState);

  events.on("dock 7 free", () => setSevenMode(false));
  events.on("dock 7", () => setSevenMode(true));

  const isSetup = gameState?.phase === "setup";

  const ACTION_DECK_BUTTONS = [
    {
      icon: dicesState === "mine" ? FaStopwatch : RiDiceFill,
      header: isSetup
        ? "Confirm Placement"
        : dicesState === "mine"
          ? "End Turn"
          : "Roll Dice",
    },
    { icon: STORE_ICONS.road, header: "Build Road", count: local.amounts.road },
    {
      icon: STORE_ICONS.settlement,
      header: "Build Ethereum Farm",
      count: local.amounts.settlement,
    },
    {
      icon: STORE_ICONS.city,
      header: "Upgrade to Staking Hub",
      count: local.amounts.city,
    },
    { icon: STORE_ICONS.devcard, header: "Buy Development Card" },
    { icon: FaHandshakeSimple, header: "Trade" },
  ];

  const noParent = (children: ReactNode) => children;
  const { parent } = TradeButton();
  const parents = [noParent, noParent, noParent, noParent, noParent, parent];

  const actions = [
    () => {
      set((old) => ({ ui: { ...old.ui, mapState: "ready" } }));
      if (isSetup) {
        void dispatchAction("END_TURN");
        return;
      }
      if (dicesState === "mine") {
        void dispatchAction("END_TURN");
      } else {
        void dispatchAction("ROLL_DICE");
      }
    },
    () => {
      set((old) => ({ ui: { ...old.ui, mapState: "picking edge" } }));
      events.once("picked edge", (from: number, to: number) => {
        void dispatchAction("BUILD_ROAD", { edge: [from, to] });
        set((old) => ({ ui: { ...old.ui, mapState: "ready" } }));
      });
    },
    () => {
      set((old) => ({ ui: { ...old.ui, mapState: "picking vertex" } }));
      events.once("picked vertex", (index: number) => {
        void dispatchAction("BUILD_FARM", { vertex: index });
        set((old) => ({ ui: { ...old.ui, mapState: "ready" } }));
      });
    },
    () => {
      set((old) => ({ ui: { ...old.ui, mapState: "picking vertex upgrade" } }));
      events.once("picked vertex upgrade", (index: number) => {
        void dispatchAction("UPGRADE_HUB", { vertex: index });
        set((old) => ({ ui: { ...old.ui, mapState: "ready" } }));
      });
    },
    () => {
      set((old) => ({ ui: { ...old.ui, mapState: "ready" } }));
      void dispatchAction("BUY_DEV_CARD");
    },
    () => {},
  ];

  const turnNotMine = dicesState !== "mine";
  const allDisabled =
    mapState === "picking area" ||
    mapState === "picking 2 edges" ||
    turnId !== id ||
    dicesState === "rolling";

  const disabled = [
    allDisabled && !isSetup,
    (turnNotMine && !isSetup) || allDisabled || (!isSetup && !VMath(local.materials).available(Store.road)),
    (turnNotMine && !isSetup) || allDisabled || (!isSetup && !VMath(local.materials).available(Store.settlement)),
    turnNotMine || allDisabled || !VMath(local.materials).available(Store.city),
    turnNotMine || allDisabled || !VMath(local.materials).available(Store.devcard),
    turnNotMine || allDisabled,
  ];

  return (
    <div
      className={cn(
        "transition-[opacity,scale] duration-1000",
        firstRounds && !isSetup && "opacity-0 scale-80 pointer-events-none"
      )}
    >
      <MaterialNotify />
      <div className="relative z-30 flex flex-row-reverse border rounded-2xl bg-accent gap-5 px-4 pb-1 pt-2 scale-110 items-center justify-around border-ruby/30">
        <div className="absolute -top-[32px]">
          <Button
            variant="link"
            className="cursor-pointer disabled:pointer-events-none disabled:opacity-0 opacity-50 hover:opacity-80 transition-opacity"
            disabled={cancelPickingDisabled}
            onClick={() => set((old) => ({ ui: { ...old.ui, mapState: "ready" } }))}
          >
            cancel picking
          </Button>
        </div>
        {ACTION_DECK_BUTTONS.map(({ header, icon, count }, index) =>
          parents[index](
            <Tooltip key={header}>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  className="hover:animate-pulse cursor-pointer aspect-square hover:scale-125"
                  onClick={actions[index]}
                  disabled={disabled[index]}
                >
                  {count ? (
                    <p className="text-md opacity-65 font-[Rubik]">{count}</p>
                  ) : null}
                  {icon({ color: "white", size: 30 })}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{header}</p>
              </TooltipContent>
            </Tooltip>,
            disabled[index]
          )
        )}
      </div>
    </div>
  );
}
