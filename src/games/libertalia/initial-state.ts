import {
  BUILDING_COSTS,
  PLAYER_COLORS,
  STARTING_BANK_DEV_CARDS,
  STARTING_BANK_RESOURCES,
} from "./constants";
import { generateBoard } from "./map-generator";
import type { GameState, PlayerState, ResourceList } from "./types";

export type RoomPlayerInput = {
  userId: string;
  seat: number;
  displayName: string;
};

export function createPlayer(p: RoomPlayerInput): PlayerState {
  return {
    userId: p.userId,
    seat: p.seat,
    displayName: p.displayName,
    color: p.seat,
    resources: [0, 0, 0, 0, 0],
    devCards: [0, 0, 0, 0, 0],
    newDevCards: [0, 0, 0, 0, 0],
    piecesLeft: { roads: 15, farms: 5, hubs: 4 },
    roads: [],
    farms: [],
    hubs: [],
    hubTiers: {},
    knightsPlayed: 0,
    victoryPoints: 0,
    hiddenVpCards: 0,
    mustDiscard: false,
    roadBuildingRemaining: 0,
  };
}

export function createInitialGameState(players: RoomPlayerInput[]): GameState {
  const sorted = [...players].sort((a, b) => a.seat - b.seat);
  const playerOrder = sorted.map((p) => p.userId);
  const playerMap: Record<string, PlayerState> = {};
  for (const p of sorted) {
    playerMap[p.userId] = createPlayer(p);
  }

  const setupQueue: string[] = [];
  for (const uid of playerOrder) setupQueue.push(uid);
  for (let i = playerOrder.length - 1; i >= 0; i--) setupQueue.push(playerOrder[i]);

  return {
    phase: "setup",
    setupQueue,
    setupIndex: 0,
    setupPlacedFarm: false,
    secondFarmVertex: null,
    round: 0,
    turnUserId: setupQueue[0] ?? null,
    playerOrder,
    players: playerMap,
    board: generateBoard(),
    bankResources: [...STARTING_BANK_RESOURCES] as ResourceList,
    bankDevCards: [...STARTING_BANK_DEV_CARDS] as ResourceList,
    trades: [],
    nextTradeId: 1,
    dice: null,
    hasRolledThisTurn: false,
    winnerId: null,
    log: [{ at: Date.now(), message: "Game started. Place your first Ethereum Farm." }],
    longestRoadUserId: null,
    largestArmyUserId: null,
  };
}

export function getPlayerColor(seat: number): string {
  return PLAYER_COLORS[seat] ?? PLAYER_COLORS[0];
}

export const BUILD_COSTS = BUILDING_COSTS;
