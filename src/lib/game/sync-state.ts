import type { GameState } from "@/games/libertalia";
import { RESOURCE_NAMES } from "@/games/libertalia/constants";
import { totalVictoryPoints } from "@/games/libertalia/scoring";
import type { CatanStore } from "@/store/useCatanStore";
import type { MaterialList } from "@/types/materials";
import type { Player } from "@/types/player";
import type { Trade } from "@/types/trade";

const RESOURCE_UI_NAMES = ["wood", "herd", "wheat", "stone", "ore", "blank"];

export function syncGameStateToStore(
  gameState: GameState,
  userId: string,
  set: (
    partial:
      | Partial<CatanStore>
      | ((state: CatanStore) => Partial<CatanStore> | CatanStore)
  ) => void
) {
  const localPlayer = gameState.players[userId];
  if (!localPlayer) return;

  const materials = new Map<number, { num: number; material: string }>();
  gameState.board.tiles.forEach((tile, index) => {
    if (tile.resource === "desert") {
      materials.set(index, { num: tile.number, material: "blank" });
    } else {
      materials.set(index, {
        num: tile.number,
        material: RESOURCE_UI_NAMES[tile.resource] ?? "blank",
      });
    }
  });

  const onlines = new Map<number, Player>();
  for (const uid of gameState.playerOrder) {
    if (uid === userId) continue;
    const p = gameState.players[uid];
    onlines.set(p.seat, {
      color: p.seat,
      name: p.displayName,
      materials: p.resources.reduce((a, b) => a + b, 0),
      devcards: p.devCards.reduce((a, b) => a + b, 0),
      roads: p.roads,
      settlements: p.farms,
      cities: p.hubs,
      victoryPoints: totalVictoryPoints(gameState, uid),
      knightUsed: p.knightsPlayed,
      maxRoad: 0,
      ready: true,
    });
  }

  const turnSeat =
    gameState.turnUserId != null
      ? gameState.players[gameState.turnUserId]?.seat ?? 0
      : 0;

  const trades = new Map<number, Trade>();
  for (const t of gameState.trades) {
    const fromSeat = gameState.players[t.fromUserId]?.seat ?? 0;
    trades.set(t.id, {
      id: t.id,
      from: fromSeat,
      to: new Set(t.toUserIds.map((id) => gameState.players[id]?.seat ?? 0)),
      mats: t.give.map((v, i) => v - t.receive[i]) as MaterialList,
    });
  }

  const isMyTurn = gameState.turnUserId === userId;
  const dicesState =
    gameState.phase === "setup"
      ? isMyTurn
        ? "mine"
        : "others"
      : gameState.hasRolledThisTurn
        ? isMyTurn
          ? "mine"
          : "others"
        : isMyTurn
          ? "ready"
          : "others";

  set((old) => ({
    harbors: gameState.board.harbors,
    materials,
    robberArea: gameState.board.robberHex,
    bank: {
      materials: gameState.bankResources as MaterialList,
      devcards: gameState.bankDevCards as MaterialList,
    },
    client: { id: localPlayer.seat },
    onlines,
    local: {
      color: localPlayer.seat,
      name: localPlayer.displayName,
      materials: localPlayer.resources as MaterialList,
      devcards: localPlayer.devCards as MaterialList,
      roads: localPlayer.roads,
      settlements: localPlayer.farms,
      cities: localPlayer.hubs,
      victoryPoints: totalVictoryPoints(gameState, userId),
      knightUsed: localPlayer.knightsPlayed,
      maxRoad: 0,
      ready: true,
      amounts: {
        road: localPlayer.piecesLeft.roads,
        settlement: localPlayer.piecesLeft.farms,
        city: localPlayer.piecesLeft.hubs,
      },
    },
    turnId: turnSeat,
    dices: gameState.dice ?? undefined,
    ui: {
      ...old.ui,
      gameStarted: gameState.phase !== "setup" || gameState.setupIndex > 0,
      dicesState,
    },
    firstRounds: gameState.phase === "setup",
    trades,
    longestRoad:
      gameState.longestRoadUserId != null
        ? gameState.players[gameState.longestRoadUserId]?.seat ?? -1
        : -1,
    largestArmy:
      gameState.largestArmyUserId != null
        ? gameState.players[gameState.largestArmyUserId]?.seat ?? -1
        : -1,
  }));
}
