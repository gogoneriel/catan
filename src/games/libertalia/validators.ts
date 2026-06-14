import { AREAS, BUILDING_COSTS, resourceKey, sumResources, VERTICES } from "./constants";
import { BOARD_ADJACENCY, getVertexAdjacentHexes } from "./map-generator";
import {
  canAfford,
  totalVictoryPoints,
} from "./scoring";
import type { GameAction } from "./actions";
import type { ActionContext, GameState, ResourceList } from "./types";

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

function assertTurn(state: GameState, userId: string) {
  if (state.turnUserId !== userId) {
    throw new ValidationError("Not your turn");
  }
}

function assertPlaying(state: GameState) {
  if (state.phase !== "playing" && state.phase !== "setup") {
    throw new ValidationError("Game is not active");
  }
}

function vertexKey(v: number): string {
  return String(v);
}

export function hasAdjacentBuilding(state: GameState, vertex: number, excludeUser?: string): boolean {
  for (const neighbor of BOARD_ADJACENCY[vertex] ?? []) {
    if (neighbor >= AREAS) continue;
    const owner = state.board.vertices[vertexKey(neighbor)];
    if (owner !== null && owner !== undefined) {
      const uid = state.playerOrder[owner];
      if (uid !== excludeUser) return true;
    }
  }
  return false;
}

export function isValidFarmPlacement(state: GameState, userId: string, vertex: number): boolean {
  if (vertex < 0 || vertex >= VERTICES) return false;
  if (state.board.vertices[vertexKey(vertex)] != null) return false;
  if (hasAdjacentBuilding(state, vertex)) return false;

  if (state.phase === "setup") return true;

  const player = state.players[userId];
  const seat = player.seat;
  for (const neighbor of BOARD_ADJACENCY[vertex] ?? []) {
    const key = resourceKey(vertex, neighbor);
    if (state.board.edges[key] === seat) return true;
  }
  return false;
}

export function isValidRoadPlacement(
  state: GameState,
  userId: string,
  a: number,
  b: number,
  freeSetup = false
): boolean {
  const key = resourceKey(a, b);
  if (state.board.edges[key] != null) return false;

  const player = state.players[userId];
  const seat = player.seat;

  const touchesOwn = (v: number) => {
    if (state.board.vertices[vertexKey(v)] === seat) return true;
    for (const n of BOARD_ADJACENCY[v] ?? []) {
      const ek = resourceKey(v, n);
      if (state.board.edges[ek] === seat && !(v === a && n === b) && !(v === b && n === a)) return true;
    }
    return false;
  };

  if (!touchesOwn(a) && !touchesOwn(b)) return false;

  if (state.phase === "setup" && state.setupPlacedFarm && state.secondFarmVertex !== null) {
    const fv = state.secondFarmVertex;
    return (a === fv || b === fv) || touchesOwn(a) || touchesOwn(b);
  }

  if (freeSetup || state.phase === "setup") return true;
  return true;
}

export function validateAction(
  state: GameState,
  action: GameAction,
  ctx: ActionContext
): void {
  assertPlaying(state);
  const player = state.players[ctx.userId];
  if (!player) throw new ValidationError("Player not in game");

  switch (action.type) {
    case "READY":
      return;

    case "ROLL_DICE":
      if (state.phase !== "playing") throw new ValidationError("Cannot roll during setup");
      assertTurn(state, ctx.userId);
      if (state.hasRolledThisTurn) throw new ValidationError("Already rolled this turn");
      if (player.mustDiscard) throw new ValidationError("Must discard first");
      return;

    case "END_TURN":
      if (state.phase === "setup") {
        assertTurn(state, ctx.userId);
        return;
      }
      assertTurn(state, ctx.userId);
      if (!state.hasRolledThisTurn) throw new ValidationError("Must roll dice first");
      if (player.mustDiscard) throw new ValidationError("Must discard first");
      if (player.roadBuildingRemaining > 0) throw new ValidationError("Must place road building roads");
      return;

    case "BUILD_FARM":
      assertTurn(state, ctx.userId);
      if (!isValidFarmPlacement(state, ctx.userId, action.vertex)) {
        throw new ValidationError("Invalid farm placement");
      }
      if (state.phase === "playing") {
        if (!state.hasRolledThisTurn) throw new ValidationError("Roll dice first");
        if (!canAfford(player.resources, BUILDING_COSTS.farm)) {
          throw new ValidationError("Insufficient resources");
        }
        if (player.piecesLeft.farms <= 0) throw new ValidationError("No farms left");
      }
      return;

    case "BUILD_ROAD": {
      assertTurn(state, ctx.userId);
      const [a, b] = action.edge;
      const freeSetup = state.phase === "setup";
      if (!isValidRoadPlacement(state, ctx.userId, a, b, freeSetup)) {
        throw new ValidationError("Invalid road placement");
      }
      if (state.phase === "playing") {
        const freeRoad = player.roadBuildingRemaining > 0;
        if (!freeRoad) {
          if (!state.hasRolledThisTurn) throw new ValidationError("Roll dice first");
          if (!canAfford(player.resources, BUILDING_COSTS.road)) {
            throw new ValidationError("Insufficient resources");
          }
        }
        if (player.piecesLeft.roads <= 0) throw new ValidationError("No roads left");
      } else if (state.phase === "setup" && !state.setupPlacedFarm) {
        throw new ValidationError("Place farm first");
      }
      return;
    }

    case "UPGRADE_HUB":
      assertTurn(state, ctx.userId);
      if (state.phase !== "playing") throw new ValidationError("Cannot upgrade during setup");
      if (!state.hasRolledThisTurn) throw new ValidationError("Roll dice first");
      if (!player.farms.includes(action.vertex)) throw new ValidationError("No farm at vertex");
      if (player.hubs.includes(action.vertex)) throw new ValidationError("Already a hub");
      if (!canAfford(player.resources, BUILDING_COSTS.hub)) {
        throw new ValidationError("Insufficient resources");
      }
      if (player.piecesLeft.hubs <= 0) throw new ValidationError("No hubs left");
      return;

    case "BUY_DEV_CARD":
      assertTurn(state, ctx.userId);
      if (state.phase !== "playing") throw new ValidationError("Cannot buy during setup");
      if (!state.hasRolledThisTurn) throw new ValidationError("Roll dice first");
      if (!canAfford(player.resources, BUILDING_COSTS.devCard)) {
        throw new ValidationError("Insufficient resources");
      }
      if (sumResources(state.bankDevCards) <= 0) throw new ValidationError("No dev cards left");
      return;

    case "DISCARD": {
      if (!player.mustDiscard) throw new ValidationError("No discard required");
      const total = sumResources(action.resources);
      const needed = Math.floor(sumResources(player.resources) / 2);
      if (total !== needed) throw new ValidationError(`Must discard ${needed} resources`);
      if (!canAfford(player.resources, action.resources)) {
        throw new ValidationError("Invalid discard amounts");
      }
      return;
    }

    case "MOVE_ROBBER":
    case "PLAY_KNIGHT":
      assertTurn(state, ctx.userId);
      if (action.type === "PLAY_KNIGHT" && player.devCards[0] <= 0) {
        throw new ValidationError("No knight card");
      }
      if (action.hex < 0 || action.hex >= AREAS) throw new ValidationError("Invalid hex");
      if (action.hex === state.board.robberHex) throw new ValidationError("Must move robber");
      return;

    case "PLAY_ROAD_BUILDING":
      assertTurn(state, ctx.userId);
      if (player.devCards[2] <= 0) throw new ValidationError("No road building card");
      return;

    case "PLAY_YEAR_OF_PLENTY":
      assertTurn(state, ctx.userId);
      if (player.devCards[3] <= 0) throw new ValidationError("No year of plenty card");
      if (sumResources(action.resources) !== 2) throw new ValidationError("Pick 2 resources");
      return;

    case "PLAY_MONOPOLY":
      assertTurn(state, ctx.userId);
      if (player.devCards[4] <= 0) throw new ValidationError("No monopoly card");
      return;

    case "BANK_TRADE":
      assertTurn(state, ctx.userId);
      if (state.phase !== "playing") throw new ValidationError("Cannot trade during setup");
      if (!state.hasRolledThisTurn) throw new ValidationError("Roll dice first");
      return;

    case "OFFER_TRADE":
      assertTurn(state, ctx.userId);
      if (state.phase !== "playing") throw new ValidationError("Cannot trade during setup");
      if (!canAfford(player.resources, action.give)) {
        throw new ValidationError("Insufficient resources to offer");
      }
      return;

    case "ACCEPT_TRADE": {
      const trade = state.trades.find((t) => t.id === action.tradeId);
      if (!trade) throw new ValidationError("Trade not found");
      if (trade.fromUserId === ctx.userId) throw new ValidationError("Cannot accept own trade");
      if (!trade.toUserIds.includes(ctx.userId)) throw new ValidationError("Trade not offered to you");
      if (!canAfford(state.players[trade.fromUserId].resources, trade.give)) {
        throw new ValidationError("Offerer lacks resources");
      }
      if (!canAfford(player.resources, trade.receive)) {
        throw new ValidationError("Insufficient resources");
      }
      return;
    }

    case "CANCEL_TRADE": {
      const trade = state.trades.find((t) => t.id === action.tradeId);
      if (!trade) throw new ValidationError("Trade not found");
      if (trade.fromUserId !== ctx.userId) throw new ValidationError("Not your trade");
      return;
    }

    case "REJECT_TRADE":
      return;

    default:
      throw new ValidationError("Unknown action");
  }
}

export function getPlayerSeat(state: GameState, userId: string): number {
  return state.players[userId]?.seat ?? -1;
}

export function getPlayersOnHex(state: GameState, hex: number): string[] {
  const result: string[] = [];
  for (const uid of state.playerOrder) {
    const p = state.players[uid];
    for (const v of [...p.farms, ...p.hubs]) {
      if (getVertexAdjacentHexes(v).includes(hex) && uid !== result[result.length - 1]) {
        if (!result.includes(uid)) result.push(uid);
      }
    }
  }
  return result.filter((uid) => {
    const p = state.players[uid];
    for (const v of [...p.farms, ...p.hubs]) {
      if (getVertexAdjacentHexes(v).includes(hex)) return true;
    }
    return false;
  });
}

export { totalVictoryPoints, vertexKey };
