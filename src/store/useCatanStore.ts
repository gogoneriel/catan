import { DevcardList, MaterialList } from "@/types/materials";
import { LocalPlayer, Player } from "@/types/player";
import { EventDispatcher } from "@/utils/EventDispatcher";
import { create } from "zustand";
import MaterialsStarter from "@/config/data/starter/materials.json";
import DevcardsStarter from "@/config/data/starter/devcards.json";
import Settlements from "@/config/data/game/settlements.json";
import { AREAS, VERTECIES } from "@/config/constants/game";
import { Trade } from "@/types/trade";
import type { GameState } from "@/games/libertalia";

export type UIMapState =
  | "loading"
  | "ready"
  | "picking vertex"
  | "picking area"
  | "picking edge"
  | "picking vertex upgrade"
  | "picking 2 edges";

export type UITurnState = "ready" | "rolling" | "mine" | "others";

type CatanData = {
  roomId: string | null;
  gameId: string | null;
  userId: string | null;
  version: number;
  gameState: GameState | null;
  largestArmy: number;
  longestRoad: number;
  harbors: number[];
  materials: Map<number, { num: number; material: string }>;
  robberArea: number;
  bank: { materials: MaterialList; devcards: DevcardList };
  client: { id?: number };
  onlines: Map<number, Player>;
  local: LocalPlayer;
  turnId: number;
  dices: undefined | [number, number];
  ui: {
    gameStarted: boolean;
    mapState: UIMapState;
    dicesState: UITurnState;
    events: EventDispatcher;
  };
  secondSettlement?: number;
  firstRounds: boolean;
  trades: Map<number, Trade>;
  dispatchAction: (actionType: string, payload?: Record<string, unknown>) => Promise<void>;
};

type CatanActions = {
  set: {
    (
      partial:
        | CatanStore
        | Partial<CatanStore>
        | ((state: CatanStore) => CatanStore | Partial<CatanStore>),
      replace?: false
    ): void;
    (state: CatanStore | ((state: CatanStore) => CatanStore), replace: true): void;
  };
  prepareMapSets: () => Record<"settlements" | "roads", Map<number, number>> & {
    cities: Set<number>;
  };
  allowedPicks: () => Set<number>;
  resetToDefaults: () => void;
  setDispatch: (
    fn: (actionType: string, payload?: Record<string, unknown>) => Promise<void>
  ) => void;
};

const defaultValue: Omit<CatanData, "dispatchAction"> & {
  dispatchAction: CatanData["dispatchAction"];
} = {
  roomId: null,
  gameId: null,
  userId: null,
  version: 0,
  gameState: null,
  trades: new Map(),
  longestRoad: -1,
  largestArmy: -1,
  robberArea: -1,
  harbors: [],
  materials: new Map(),
  bank: {
    devcards: [0, 0, 0, 0, 0],
    materials: [0, 0, 0, 0, 0],
  },
  client: { id: -1 },
  onlines: new Map(),
  local: {
    knightUsed: 0,
    materials: [...MaterialsStarter] as MaterialList,
    devcards: [...DevcardsStarter] as MaterialList,
    roads: [],
    cities: [],
    settlements: [],
    victoryPoints: 0,
    color: 0,
    name: "",
    amounts: { city: 4, road: 15, settlement: 5 },
    maxRoad: 0,
    ready: false,
  },
  turnId: 0,
  dices: undefined,
  ui: {
    gameStarted: false,
    mapState: "ready",
    dicesState: "ready",
    events: new EventDispatcher(),
  },
  firstRounds: true,
  dispatchAction: async () => {},
};

export type CatanStore = CatanData & CatanActions;

export const useCatanStore = create<CatanStore>((set, get) => ({
  ...defaultValue,
  set,
  setDispatch(fn) {
    set({ dispatchAction: fn });
  },
  prepareMapSets() {
    const { local, onlines } = get();
    const roads = new Map<number, number>();
    const settlements = new Map<number, number>();
    const cities = new Set<number>();

    [...Array.from(onlines.values()), local].flat().forEach((xplayer) => {
      xplayer.roads.forEach((road) => {
        roads.set(road[0] * 1000 + road[1], xplayer.color);
      });
      xplayer.settlements.forEach((settlement) => {
        settlements.set(settlement, xplayer.color);
      });
      xplayer.cities.forEach((city) => cities.add(city));
    });

    return { roads, settlements, cities };
  },
  resetToDefaults() {
    set((old) => ({
      ...defaultValue,
      onlines: new Map(),
      materials: new Map(),
      ui: { ...defaultValue.ui, events: old.ui.events },
      local: { ...defaultValue.local, name: old.local.name },
    }));
  },
  allowedPicks() {
    const {
      secondSettlement,
      ui: { mapState },
      local,
      firstRounds,
      prepareMapSets,
    } = get();
    const { roads, settlements } = prepareMapSets();
    const allowed = new Set<number>();

    const hashRoad = (from: number, to: number) => {
      const min = Math.min(from, to);
      const max = Math.max(from, to);
      return min * 1000 + max;
    };

    const addRoad = (from: number, to: number) => {
      allowed.add(hashRoad(from, to));
    };

    if (secondSettlement) {
      Settlements.filter(({ from }) => from === secondSettlement + AREAS).forEach(
        ({ from, to }) => addRoad(from, to)
      );
      return allowed;
    }

    if (firstRounds && mapState.includes("vertex")) {
      for (let index = 0; index < VERTECIES; index++) allowed.add(index);
      settlements.forEach((_, key) => {
        allowed.delete(key);
        Settlements.filter(({ from }) => from === key + AREAS).forEach(({ to }) =>
          allowed.delete(to - AREAS)
        );
      });
      return allowed;
    }

    if (mapState.includes("edge") && firstRounds) {
      Settlements.filter(({ from }) => from === local.settlements[0] + AREAS).forEach(
        ({ from, to }) => addRoad(from, to)
      );
      return allowed;
    }

    if (mapState.includes("edge")) {
      for (const { from, to } of Settlements.filter(({ from }) =>
        local.roads.some((road) => road.includes(from))
      )) {
        addRoad(from, to);
      }
      for (const { from, to } of Settlements.filter(({ to }) =>
        local.roads.some((road) => road.includes(to))
      )) {
        addRoad(from, to);
      }
      roads.forEach((roadHash) => {
        if (allowed.has(roadHash)) allowed.delete(roadHash);
      });
      return allowed;
    }

    if (mapState.includes("vertex")) {
      for (let index = 0; index < VERTECIES; index++) allowed.add(index);
      settlements.forEach((_, key) => {
        allowed.delete(key);
        Settlements.filter(({ from }) => from === key + AREAS).forEach(({ to }) =>
          allowed.delete(to - AREAS)
        );
      });
      const connectedRoads = Array.from(allowed.values()).filter((settlementIndex) => {
        const settlementId = settlementIndex + AREAS;
        return local.roads.some((road) => road.includes(settlementId));
      });
      return new Set(connectedRoads);
    }

    return allowed;
  },
}));
