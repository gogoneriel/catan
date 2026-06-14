import areasEdges from "@/config/data/game/areas.json";
import settlementEdges from "@/config/data/game/settlements.json";
import harborVertices from "@/config/data/game/harbors.json";
import { ArrayShuffle } from "@/utils/ArrayShuffle";
import {
  AREAS,
  HARBOR_RESOURCES,
  MIDDLE_HEX,
  NUMBER_DISTRIBUTION,
  RESOURCE_DISTRIBUTION,
} from "./constants";
import type { BoardState, HexTile, Resource } from "./types";

type EdgePair = { from: number; to: number };

function buildAdjacency(): Record<number, number[]> {
  const adj: Record<number, number[]> = {};

  const add = (pairs: EdgePair[]) => {
    for (const { from, to } of pairs) {
      if (!adj[from]) adj[from] = [];
      if (!adj[to]) adj[to] = [];
      if (!adj[from].includes(to)) adj[from].push(to);
      if (!adj[to].includes(from)) adj[to].push(from);
    }
  };

  add(areasEdges as EdgePair[]);
  add(settlementEdges as EdgePair[]);

  return adj;
}

export const BOARD_ADJACENCY = buildAdjacency();

export function getHexNeighbors(hex: number): number[] {
  const verts: number[] = [];
  for (const [a, neighbors] of Object.entries(BOARD_ADJACENCY)) {
    const ai = Number(a);
    if (ai < AREAS && ai === hex) {
      for (const n of neighbors) {
        if (n >= AREAS) verts.push(n);
      }
    }
  }
  return [...new Set(verts)];
}

export function getVertexAdjacentHexes(vertex: number): number[] {
  return (BOARD_ADJACENCY[vertex] ?? []).filter((n) => n < AREAS);
}

export function generateBoard(seed?: number): BoardState {
  const resources = [...RESOURCE_DISTRIBUTION];
  const numbers = [...NUMBER_DISTRIBUTION];
  const harbors = [...HARBOR_RESOURCES];

  if (seed !== undefined) {
    // Deterministic shuffle from seed for tests
    let s = seed;
    const rngShuffle = <T,>(arr: T[]) => {
      for (let i = arr.length - 1; i > 0; i--) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const j = s % (i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    };
    rngShuffle(resources);
    rngShuffle(numbers);
    rngShuffle(harbors);
  } else {
    ArrayShuffle(resources);
    ArrayShuffle(numbers);
    ArrayShuffle(harbors);
  }

  const tiles: HexTile[] = Array.from({ length: AREAS }, () => ({
    resource: "desert" as const,
    number: 0,
  }));

  let resIdx = 0;
  let numIdx = 0;
  for (let hex = 0; hex < AREAS; hex++) {
    if (hex === MIDDLE_HEX) {
      tiles[hex] = { resource: "desert", number: 7 };
      continue;
    }
    const offset = hex > MIDDLE_HEX ? hex - 1 : hex;
    tiles[hex] = {
      resource: resources[offset] as Resource,
      number: numbers[numIdx++],
    };
  }

  const harborList: number[] = [];
  for (let i = 0; i < harbors.length; i++) {
    harborList.push(harbors[i] as number);
  }

  return {
    tiles,
    robberHex: MIDDLE_HEX,
    harbors: harborList,
    edges: {},
    vertices: {},
    vertexHubTier: {},
  };
}

export function serializeBoardForClient(board: BoardState) {
  return {
    tiles: board.tiles,
    robberHex: board.robberHex,
    harbors: board.harbors,
    edges: board.edges,
    vertices: board.vertices,
    vertexHubTier: board.vertexHubTier,
  };
}

export { harborVertices };
