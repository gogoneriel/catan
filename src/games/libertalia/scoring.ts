import { LARGEST_ARMY_MIN, LONGEST_ROAD_MIN } from "./constants";
import { BOARD_ADJACENCY, getVertexAdjacentHexes } from "./map-generator";
import { resourceKey } from "./constants";
import type { GameState, PlayerState, ResourceList } from "./types";

export function canAfford(have: ResourceList, cost: ResourceList): boolean {
  return cost.every((c, i) => have[i] >= c);
}

export function subtractResources(from: ResourceList, cost: ResourceList): ResourceList {
  return from.map((v, i) => v - cost[i]) as ResourceList;
}

export function addResources(to: ResourceList, gain: ResourceList): ResourceList {
  return to.map((v, i) => v + gain[i]) as ResourceList;
}

export function countVisibleVictoryPoints(player: PlayerState): number {
  let vp = player.farms.length + player.hubs.length * 2;
  vp += player.hiddenVpCards;
  return vp;
}

export function computeLongestRoad(state: GameState, userId: string): number {
  const player = state.players[userId];
  if (!player) return 0;

  const roadSet = new Set(player.roads.map(([a, b]) => resourceKey(a, b)));
  let maxLen = 0;

  const dfs = (vertex: number, length: number, visited: Set<string>): void => {
    maxLen = Math.max(maxLen, length);
    for (const neighbor of BOARD_ADJACENCY[vertex] ?? []) {
      const key = resourceKey(vertex, neighbor);
      if (!roadSet.has(key) || visited.has(key)) continue;
      visited.add(key);
      dfs(neighbor, length + 1, visited);
      visited.delete(key);
    }
  };

  for (const [a, b] of player.roads) {
    const visited = new Set<string>();
    visited.add(resourceKey(a, b));
    dfs(b, 1, visited);
    dfs(a, 1, visited);
  }

  return maxLen;
}

export function updateLongestRoad(state: GameState): GameState {
  let bestUser: string | null = null;
  let bestLen = LONGEST_ROAD_MIN - 1;

  for (const uid of state.playerOrder) {
    const len = computeLongestRoad(state, uid);
    if (len >= LONGEST_ROAD_MIN && len > bestLen) {
      bestLen = len;
      bestUser = uid;
    } else if (len === bestLen && len >= LONGEST_ROAD_MIN) {
      bestUser = state.longestRoadUserId;
    }
  }

  return { ...state, longestRoadUserId: bestUser };
}

export function updateLargestArmy(state: GameState): GameState {
  let bestUser: string | null = null;
  let bestKnights = LARGEST_ARMY_MIN - 1;

  for (const uid of state.playerOrder) {
    const k = state.players[uid].knightsPlayed;
    if (k >= LARGEST_ARMY_MIN && k > bestKnights) {
      bestKnights = k;
      bestUser = uid;
    } else if (k === bestKnights && k >= LARGEST_ARMY_MIN) {
      bestUser = state.largestArmyUserId;
    }
  }

  return { ...state, largestArmyUserId: bestUser };
}

export function totalVictoryPoints(state: GameState, userId: string): number {
  const player = state.players[userId];
  let vp = countVisibleVictoryPoints(player);
  if (state.longestRoadUserId === userId) vp += 2;
  if (state.largestArmyUserId === userId) vp += 2;
  return vp;
}

export function checkWinner(state: GameState): string | null {
  for (const uid of state.playerOrder) {
    if (totalVictoryPoints(state, uid) >= 10) return uid;
  }
  return null;
}

export function collectProductionForVertex(
  state: GameState,
  vertex: number,
  diceSum: number,
  isHub: boolean
): ResourceList {
  const gain: ResourceList = [0, 0, 0, 0, 0];
  for (const hex of getVertexAdjacentHexes(vertex)) {
    if (hex === state.board.robberHex) continue;
    const tile = state.board.tiles[hex];
    if (tile.resource === "desert" || tile.number !== diceSum) continue;
    const r = tile.resource as number;
    gain[r]++;
    if (isHub) gain[r]++;
  }
  return gain;
}

export function appendLog(state: GameState, message: string, userId?: string): GameState {
  return {
    ...state,
    log: [...state.log.slice(-49), { at: Date.now(), message, userId }],
  };
}
