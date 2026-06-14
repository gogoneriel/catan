import type { ResourceList } from "./types";
import { Resource } from "./types";

export const AREAS = 19;
export const VERTICES = 54;
export const MIDDLE_HEX = 9;
export const MAX_PLAYERS = 4;
export const VICTORY_POINTS_TO_WIN = 10;

export const PLAYER_COLORS = ["#dc2626", "#2563eb", "#6b7280", "#ea580c"] as const;

export const RESOURCE_NAMES = ["wood", "herd", "wheat", "stone", "ore"] as const;

export const BUILDING_COSTS = {
  road: [1, 0, 0, 1, 0] as ResourceList,
  farm: [1, 1, 1, 1, 0] as ResourceList,
  hub: [0, 0, 2, 0, 3] as ResourceList,
  devCard: [0, 1, 1, 0, 1] as ResourceList,
};

export const STARTING_BANK_RESOURCES: ResourceList = [19, 19, 19, 19, 19];
export const STARTING_BANK_DEV_CARDS = [14, 5, 2, 2, 2] as ResourceList;

export const RESOURCE_DISTRIBUTION: Resource[] = [
  Resource.Wood, Resource.Wood, Resource.Wood, Resource.Wood,
  Resource.Herd, Resource.Herd, Resource.Herd, Resource.Herd,
  Resource.Wheat, Resource.Wheat, Resource.Wheat, Resource.Wheat,
  Resource.Stone, Resource.Stone, Resource.Stone,
  Resource.Ore, Resource.Ore, Resource.Ore,
];

export const NUMBER_DISTRIBUTION = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];

export const HARBOR_RESOURCES = [
  Resource.Wood, Resource.Herd, Resource.Wheat, Resource.Stone, Resource.Ore,
  5, 5, 5, 5,
] as const;

export const LONGEST_ROAD_MIN = 5;
export const LARGEST_ARMY_MIN = 3;

export function emptyResources(): ResourceList {
  return [0, 0, 0, 0, 0];
}

export function sumResources(r: ResourceList): number {
  return r.reduce((a, b) => a + b, 0);
}

export function resourceKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}
