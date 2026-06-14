import type { GameState, ResourceList, TradeOffer } from "./types";
import { canAfford } from "./scoring";

export function getHarborRatios(state: GameState, userId: string): Record<number, number> {
  const player = state.players[userId];
  const ratios: Record<number, number> = { 5: 3 };

  for (const vertex of [...player.farms, ...player.hubs]) {
    const harborType = state.board.harbors[Math.floor(vertex / 6)] ?? null;
    if (harborType !== undefined && harborType < 5) {
      ratios[harborType] = 2;
    }
  }

  return ratios;
}

export function validateBankTrade(
  state: GameState,
  userId: string,
  giveResource: number,
  receiveResource: number,
  ratio: number
): boolean {
  const player = state.players[userId];
  const give: ResourceList = [0, 0, 0, 0, 0];
  const receive: ResourceList = [0, 0, 0, 0, 0];
  give[giveResource] = ratio;
  receive[receiveResource] = 1;

  if (!canAfford(player.resources, give)) return false;
  if (!canAfford(state.bankResources, receive)) return false;

  const ratios = getHarborRatios(state, userId);
  if (ratio === 4) return player.resources[giveResource] >= 4;
  if (ratio === 3) return ratios[5] === 3 && player.resources[giveResource] >= 3;
  if (ratio === 2) return ratios[giveResource] === 2 && player.resources[giveResource] >= 2;
  return false;
}

export function applyBankTrade(
  state: GameState,
  userId: string,
  giveResource: number,
  receiveResource: number,
  ratio: number
): GameState {
  const player = { ...state.players[userId] };
  player.resources = [...player.resources] as ResourceList;
  player.resources[giveResource] -= ratio;
  player.resources[receiveResource] += 1;

  const bank = [...state.bankResources] as ResourceList;
  bank[giveResource] += ratio;
  bank[receiveResource] -= 1;

  return {
    ...state,
    players: { ...state.players, [userId]: player },
    bankResources: bank,
  };
}

export function applyPlayerTrade(
  state: GameState,
  trade: TradeOffer,
  acceptorId: string
): GameState {
  const from = { ...state.players[trade.fromUserId] };
  const to = { ...state.players[acceptorId] };

  from.resources = addLists(from.resources, trade.receive);
  from.resources = subLists(from.resources, trade.give);
  to.resources = addLists(to.resources, trade.give);
  to.resources = subLists(to.resources, trade.receive);

  return {
    ...state,
    players: {
      ...state.players,
      [trade.fromUserId]: from,
      [acceptorId]: to,
    },
    trades: state.trades.filter((t) => t.id !== trade.id),
  };
}

function addLists(a: ResourceList, b: ResourceList): ResourceList {
  return a.map((v, i) => v + b[i]) as ResourceList;
}

function subLists(a: ResourceList, b: ResourceList): ResourceList {
  return a.map((v, i) => v - b[i]) as ResourceList;
}

export function createTradeOffer(
  state: GameState,
  fromUserId: string,
  toUserIds: string[],
  give: ResourceList,
  receive: ResourceList
): GameState {
  const trade: TradeOffer = {
    id: state.nextTradeId,
    fromUserId,
    toUserIds,
    give,
    receive,
    expiresAt: Date.now() + 60_000,
  };

  return {
    ...state,
    trades: [...state.trades, trade],
    nextTradeId: state.nextTradeId + 1,
  };
}
