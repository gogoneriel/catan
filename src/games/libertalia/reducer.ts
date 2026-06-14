import type { GameAction } from "./actions";
import { BUILDING_COSTS, resourceKey, sumResources } from "./constants";
import type { ActionContext, GameState, ResourceList } from "./types";
import {
  addResources,
  appendLog,
  canAfford,
  checkWinner,
  collectProductionForVertex,
  subtractResources,
  updateLargestArmy,
  updateLongestRoad,
} from "./scoring";
import {
  applyBankTrade,
  applyPlayerTrade,
  createTradeOffer,
} from "./trades";
import { getPlayersOnHex, vertexKey } from "./validators";

function rollDice(): [number, number] {
  return [
    Math.floor(Math.random() * 6) + 1,
    Math.floor(Math.random() * 6) + 1,
  ];
}

function pickRandomDevCard(bank: ResourceList): number {
  const total = sumResources(bank);
  if (total <= 0) return -1;
  let pick = Math.floor(Math.random() * total);
  for (let i = 0; i < 5; i++) {
    pick -= bank[i];
    if (pick < 0) return i;
  }
  return 0;
}

function stealRandomResource(from: ResourceList): { index: number; list: ResourceList } | null {
  const total = sumResources(from);
  if (total <= 0) return null;
  let pick = Math.floor(Math.random() * total);
  const copy = [...from] as ResourceList;
  for (let i = 0; i < 5; i++) {
    pick -= copy[i];
    if (pick < 0) {
      copy[i]--;
      return { index: i, list: copy };
    }
  }
  return null;
}

function advanceSetup(state: GameState): GameState {
  const nextIndex = state.setupIndex + 1;
  if (nextIndex >= state.setupQueue.length) {
    return appendLog(
      {
        ...state,
        phase: "playing",
        setupIndex: nextIndex,
        round: 1,
        turnUserId: state.playerOrder[0],
        hasRolledThisTurn: false,
        setupPlacedFarm: false,
        secondFarmVertex: null,
      },
      "Setup complete. Game on!"
    );
  }

  const isSecondRound = nextIndex >= state.playerOrder.length;
  return {
    ...state,
    setupIndex: nextIndex,
    turnUserId: state.setupQueue[nextIndex],
    setupPlacedFarm: false,
    secondFarmVertex: null,
    round: isSecondRound ? 1 : 0,
  };
}

function applyProduction(state: GameState, diceSum: number): GameState {
  if (diceSum === 7) {
    let next = state;
    for (const uid of state.playerOrder) {
      const p = next.players[uid];
      if (sumResources(p.resources) > 7) {
        next = {
          ...next,
          players: {
            ...next.players,
            [uid]: { ...p, mustDiscard: true },
          },
        };
      }
    }
    return appendLog(next, "Rolled 7 — move the robber!");
  }

  let next = { ...state, players: { ...state.players } };
  for (const uid of state.playerOrder) {
    const player = next.players[uid];
    let gain: ResourceList = [0, 0, 0, 0, 0];
    for (const v of player.farms) {
      gain = addResources(gain, collectProductionForVertex(next, v, diceSum, false));
    }
    for (const v of player.hubs) {
      gain = addResources(gain, collectProductionForVertex(next, v, diceSum, true));
    }
    if (sumResources(gain) > 0) {
      const bank = [...next.bankResources] as ResourceList;
      for (let i = 0; i < 5; i++) {
        const take = Math.min(gain[i], bank[i]);
        gain[i] = take;
        bank[i] -= take;
      }
      next = {
        ...next,
        bankResources: bank,
        players: {
          ...next.players,
          [uid]: {
            ...player,
            resources: addResources(player.resources, gain),
          },
        },
      };
    }
  }
  return appendLog(next, `Rolled ${diceSum} — resources produced`);
}

function placeFarm(state: GameState, userId: string, vertex: number): GameState {
  const player = { ...state.players[userId] };
  const seat = player.seat;
  const key = vertexKey(vertex);

  const board = {
    ...state.board,
    vertices: { ...state.board.vertices, [key]: seat },
    vertexHubTier: { ...state.board.vertexHubTier, [key]: "eth" as const },
  };

  player.farms = [...player.farms, vertex];
  if (state.phase === "playing") {
    player.resources = subtractResources(player.resources, BUILDING_COSTS.farm);
    player.piecesLeft = { ...player.piecesLeft, farms: player.piecesLeft.farms - 1 };
    state = {
      ...state,
      bankResources: addResources(state.bankResources, BUILDING_COSTS.farm),
    };
  }

  let next: GameState = {
    ...state,
    board,
    players: { ...state.players, [userId]: player },
    setupPlacedFarm: true,
    secondFarmVertex: state.phase === "setup" ? vertex : state.secondFarmVertex,
  };

  if (state.phase === "setup" && state.setupIndex >= state.playerOrder.length) {
    const gain = collectProductionForVertex(next, vertex, 0, false);
    for (const hex of [0, 1, 2, 3, 4]) {
      void hex;
    }
    for (let dice = 2; dice <= 12; dice++) {
      const prod = collectProductionForVertex(next, vertex, dice, false);
      if (sumResources(prod) > 0) {
        next = {
          ...next,
          players: {
            ...next.players,
            [userId]: {
              ...next.players[userId],
              resources: addResources(next.players[userId].resources, prod),
            },
          },
          bankResources: subtractResources(next.bankResources, prod),
        };
        break;
      }
    }
    const adjacent = collectProductionForSecondSetup(next, vertex);
    if (sumResources(adjacent) > 0) {
      next = {
        ...next,
        players: {
          ...next.players,
          [userId]: {
            ...next.players[userId],
            resources: addResources(next.players[userId].resources, adjacent),
          },
        },
        bankResources: subtractResources(next.bankResources, adjacent),
      };
    }
  }

  return appendLog(next, `${player.displayName} built an Ethereum Farm`, userId);
}

function collectProductionForSecondSetup(state: GameState, vertex: number): ResourceList {
  let gain: ResourceList = [0, 0, 0, 0, 0];
  for (let dice = 2; dice <= 12; dice++) {
    gain = addResources(gain, collectProductionForVertex(state, vertex, dice, false));
  }
  return gain;
}

function placeRoad(state: GameState, userId: string, a: number, b: number, free: boolean): GameState {
  const player = { ...state.players[userId] };
  const key = resourceKey(a, b);
  const board = {
    ...state.board,
    edges: { ...state.board.edges, [key]: player.seat },
  };

  player.roads = [...player.roads, [Math.min(a, b), Math.max(a, b)] as [number, number]];

  if (!free && state.phase === "playing") {
    player.resources = subtractResources(player.resources, BUILDING_COSTS.road);
    state = { ...state, bankResources: addResources(state.bankResources, BUILDING_COSTS.road) };
  }
  if (player.roadBuildingRemaining > 0) {
    player.roadBuildingRemaining -= 1;
  } else {
    player.piecesLeft = { ...player.piecesLeft, roads: player.piecesLeft.roads - 1 };
  }

  let next = appendLog(
    { ...state, board, players: { ...state.players, [userId]: player } },
    `${player.displayName} built a Road`,
    userId
  );
  next = updateLongestRoad(next);
  return next;
}

function endTurn(state: GameState): GameState {
  const idx = state.playerOrder.indexOf(state.turnUserId!);
  const nextIdx = (idx + 1) % state.playerOrder.length;
  const round = nextIdx === 0 ? state.round + 1 : state.round;

  return {
    ...state,
    turnUserId: state.playerOrder[nextIdx],
    round,
    hasRolledThisTurn: false,
    dice: null,
  };
}

export function reduceGame(state: GameState, action: GameAction, ctx: ActionContext): GameState {
  const userId = ctx.userId;
  let next = state;

  switch (action.type) {
    case "READY":
      return state;

    case "ROLL_DICE": {
      const dice = rollDice();
      next = { ...state, dice, hasRolledThisTurn: true };
      next = applyProduction(next, dice[0] + dice[1]);
      const winner = checkWinner(next);
      if (winner) {
        next = { ...next, phase: "finished", winnerId: winner };
        next = appendLog(next, `${next.players[winner].displayName} wins!`, winner);
      }
      return next;
    }

    case "END_TURN":
      if (state.phase === "setup") {
        if (!state.setupPlacedFarm) throw new Error("Place farm first");
        return advanceSetup(state);
      }
      return endTurn(state);

    case "BUILD_FARM":
      next = placeFarm(state, userId, action.vertex);
      if (state.phase === "setup") {
        return { ...next, setupPlacedFarm: true, secondFarmVertex: action.vertex };
      }
      {
        const winner = checkWinner(next);
        if (winner) next = { ...next, phase: "finished", winnerId: winner };
      }
      return next;

    case "BUILD_ROAD": {
      const free = state.phase === "setup" || next.players[userId].roadBuildingRemaining > 0;
      next = placeRoad(state, userId, action.edge[0], action.edge[1], free);
      if (state.phase === "setup" && state.setupPlacedFarm) {
        return advanceSetup(next);
      }
      return next;
    }

    case "UPGRADE_HUB": {
      const player = { ...state.players[userId] };
      player.resources = subtractResources(player.resources, BUILDING_COSTS.hub);
      player.farms = player.farms.filter((v) => v !== action.vertex);
      player.hubs = [...player.hubs, action.vertex];
      player.hubTiers = { ...player.hubTiers, [action.vertex]: "reth" };
      player.piecesLeft = { ...player.piecesLeft, hubs: player.piecesLeft.hubs - 1 };

      const key = vertexKey(action.vertex);
      const board = {
        ...state.board,
        vertexHubTier: { ...state.board.vertexHubTier, [key]: "reth" as const },
      };

      next = appendLog(
        {
          ...state,
          board,
          bankResources: addResources(state.bankResources, BUILDING_COSTS.hub),
          players: { ...state.players, [userId]: player },
        },
        `${player.displayName} upgraded to Staking Hub`,
        userId
      );
      const winner = checkWinner(next);
      if (winner) next = { ...next, phase: "finished", winnerId: winner };
      return next;
    }

    case "BUY_DEV_CARD": {
      const idx = pickRandomDevCard(state.bankDevCards);
      const player = { ...state.players[userId] };
      player.resources = subtractResources(player.resources, BUILDING_COSTS.devCard);
      player.newDevCards[idx]++;
      const bankDev = [...state.bankDevCards] as ResourceList;
      bankDev[idx]--;
      const bankRes = addResources(state.bankResources, BUILDING_COSTS.devCard);
      next = {
        ...state,
        bankResources: bankRes,
        bankDevCards: bankDev,
        players: { ...state.players, [userId]: player },
      };
      if (idx === 1) {
        player.hiddenVpCards++;
        player.victoryPoints = player.farms.length + player.hubs.length * 2 + player.hiddenVpCards;
      }
      return appendLog(next, `${player.displayName} bought a development card`, userId);
    }

    case "DISCARD": {
      const player = { ...state.players[userId] };
      player.resources = subtractResources(player.resources, action.resources);
      player.mustDiscard = false;
      return {
        ...state,
        bankResources: addResources(state.bankResources, action.resources),
        players: { ...state.players, [userId]: player },
      };
    }

    case "MOVE_ROBBER":
    case "PLAY_KNIGHT": {
      const player = { ...state.players[userId] };
      if (action.type === "PLAY_KNIGHT") {
        player.devCards[0]--;
        player.knightsPlayed++;
      }
      const board = { ...state.board, robberHex: action.hex };
      next = { ...state, board, players: { ...state.players, [userId]: player } };
      next = updateLargestArmy(next);

      const victims = getPlayersOnHex(next, action.hex).filter((id) => id !== userId);
      const stealFrom =
        action.type === "PLAY_KNIGHT" ? action.stealFromUserId : undefined;

      if (stealFrom && victims.includes(stealFrom)) {
        const victim = { ...next.players[stealFrom] };
        const stolen = stealRandomResource(victim.resources);
        if (stolen) {
          victim.resources = stolen.list;
          player.resources = addResources(player.resources, [0, 0, 0, 0, 0].map((_, i) =>
            i === stolen.index ? 1 : 0
          ) as ResourceList);
          next = {
            ...next,
            players: { ...next.players, [userId]: player, [stealFrom]: victim },
          };
        }
      }
      return appendLog(next, `${player.displayName} moved the robber`, userId);
    }

    case "PLAY_ROAD_BUILDING": {
      const player = { ...state.players[userId] };
      player.devCards[2]--;
      player.roadBuildingRemaining = 2;
      next = { ...state, players: { ...state.players, [userId]: player } };
      for (const edge of action.edges) {
        next = placeRoad(next, userId, edge[0], edge[1], true);
      }
      return next;
    }

    case "PLAY_YEAR_OF_PLENTY": {
      const player = { ...state.players[userId] };
      player.devCards[3]--;
      player.resources = addResources(player.resources, action.resources);
      return {
        ...state,
        bankResources: subtractResources(state.bankResources, action.resources),
        players: { ...state.players, [userId]: player },
      };
    }

    case "PLAY_MONOPOLY": {
      const player = { ...state.players[userId] };
      player.devCards[4]--;
      const mat = action.resource;
      for (const uid of state.playerOrder) {
        if (uid === userId) continue;
        const other = { ...next.players[uid] };
        const amount = other.resources[mat];
        other.resources = [...other.resources] as ResourceList;
        other.resources[mat] = 0;
        player.resources = addResources(player.resources, [0, 0, 0, 0, 0].map((_, i) =>
          i === mat ? amount : 0
        ) as ResourceList);
        next = { ...next, players: { ...next.players, [uid]: other } };
      }
      next = { ...next, players: { ...next.players, [userId]: player } };
      return next;
    }

    case "BANK_TRADE":
      return applyBankTrade(state, userId, action.give, action.receive, action.ratio);

    case "OFFER_TRADE":
      return createTradeOffer(state, userId, action.toUserIds, action.give, action.receive);

    case "ACCEPT_TRADE": {
      const trade = state.trades.find((t) => t.id === action.tradeId)!;
      next = applyPlayerTrade(state, trade, userId);
      return appendLog(next, "Trade completed", userId);
    }

    case "CANCEL_TRADE":
      return {
        ...state,
        trades: state.trades.filter((t) => t.id !== action.tradeId),
      };

    case "REJECT_TRADE": {
      const trade = state.trades.find((t) => t.id === action.tradeId);
      if (!trade) return state;
      return {
        ...state,
        trades: state.trades.map((t) =>
          t.id === action.tradeId
            ? { ...t, toUserIds: t.toUserIds.filter((id) => id !== userId) }
            : t
        ).filter((t) => t.toUserIds.length > 0),
      };
    }

    default:
      return state;
  }
}

export { reduceGame as reducer };
