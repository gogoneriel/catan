export enum Resource {
  Wood = 0,
  Herd = 1,
  Wheat = 2,
  Stone = 3,
  Ore = 4,
}

export type ResourceList = [number, number, number, number, number];

export enum DevCardType {
  Knight = 0,
  VictoryPoint = 1,
  RoadBuilding = 2,
  YearOfPlenty = 3,
  Monopoly = 4,
}

export type DevCardList = ResourceList;

export type HubTier = "eth" | "reth" | "leth" | "sleth";

export type HexTile = {
  resource: Resource | "desert";
  number: number;
};

export type BoardState = {
  tiles: HexTile[];
  robberHex: number;
  harbors: number[];
  edges: Record<string, number | null>;
  vertices: Record<string, number | null>;
  vertexHubTier: Record<string, HubTier>;
};

export type PlayerState = {
  userId: string;
  seat: number;
  displayName: string;
  color: number;
  resources: ResourceList;
  devCards: DevCardList;
  newDevCards: DevCardList;
  piecesLeft: { roads: number; farms: number; hubs: number };
  roads: Array<[number, number]>;
  farms: number[];
  hubs: number[];
  hubTiers: Record<number, HubTier>;
  knightsPlayed: number;
  victoryPoints: number;
  hiddenVpCards: number;
  mustDiscard: boolean;
  roadBuildingRemaining: number;
};

export type TradeOffer = {
  id: number;
  fromUserId: string;
  toUserIds: string[];
  give: ResourceList;
  receive: ResourceList;
  expiresAt: number | null;
};

export type LogEntry = {
  at: number;
  message: string;
  userId?: string;
};

export type GamePhase = "setup" | "playing" | "finished";

export type GameState = {
  phase: GamePhase;
  setupQueue: string[];
  setupIndex: number;
  setupPlacedFarm: boolean;
  secondFarmVertex: number | null;
  round: number;
  turnUserId: string | null;
  playerOrder: string[];
  players: Record<string, PlayerState>;
  board: BoardState;
  bankResources: ResourceList;
  bankDevCards: DevCardList;
  trades: TradeOffer[];
  nextTradeId: number;
  dice: [number, number] | null;
  hasRolledThisTurn: boolean;
  winnerId: string | null;
  log: LogEntry[];
  longestRoadUserId: string | null;
  largestArmyUserId: string | null;
};

export type ActionContext = {
  userId: string;
  roomId: string;
  gameId: string;
};
