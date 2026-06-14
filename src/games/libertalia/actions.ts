import type { ResourceList } from "./types";

export type GameAction =
  | { type: "READY" }
  | { type: "ROLL_DICE" }
  | { type: "END_TURN" }
  | { type: "BUILD_ROAD"; edge: [number, number] }
  | { type: "BUILD_FARM"; vertex: number }
  | { type: "UPGRADE_HUB"; vertex: number }
  | { type: "BUY_DEV_CARD" }
  | { type: "PLAY_KNIGHT"; hex: number; stealFromUserId?: string }
  | { type: "PLAY_ROAD_BUILDING"; edges: [[number, number], [number, number]] }
  | { type: "PLAY_YEAR_OF_PLENTY"; resources: ResourceList }
  | { type: "PLAY_MONOPOLY"; resource: number }
  | { type: "DISCARD"; resources: ResourceList }
  | { type: "MOVE_ROBBER"; hex: number }
  | { type: "BANK_TRADE"; give: number; receive: number; ratio: number }
  | { type: "OFFER_TRADE"; toUserIds: string[]; give: ResourceList; receive: ResourceList }
  | { type: "ACCEPT_TRADE"; tradeId: number }
  | { type: "CANCEL_TRADE"; tradeId: number }
  | { type: "REJECT_TRADE"; tradeId: number };

export function parseAction(actionType: string, payload: Record<string, unknown>): GameAction {
  switch (actionType) {
    case "READY":
      return { type: "READY" };
    case "ROLL_DICE":
      return { type: "ROLL_DICE" };
    case "END_TURN":
      return { type: "END_TURN" };
    case "BUILD_ROAD":
      return { type: "BUILD_ROAD", edge: payload.edge as [number, number] };
    case "BUILD_FARM":
      return { type: "BUILD_FARM", vertex: payload.vertex as number };
    case "UPGRADE_HUB":
      return { type: "UPGRADE_HUB", vertex: payload.vertex as number };
    case "BUY_DEV_CARD":
      return { type: "BUY_DEV_CARD" };
    case "PLAY_KNIGHT":
      return {
        type: "PLAY_KNIGHT",
        hex: payload.hex as number,
        stealFromUserId: payload.stealFromUserId as string | undefined,
      };
    case "PLAY_ROAD_BUILDING":
      return { type: "PLAY_ROAD_BUILDING", edges: payload.edges as [[number, number], [number, number]] };
    case "PLAY_YEAR_OF_PLENTY":
      return { type: "PLAY_YEAR_OF_PLENTY", resources: payload.resources as ResourceList };
    case "PLAY_MONOPOLY":
      return { type: "PLAY_MONOPOLY", resource: payload.resource as number };
    case "DISCARD":
      return { type: "DISCARD", resources: payload.resources as ResourceList };
    case "MOVE_ROBBER":
      return { type: "MOVE_ROBBER", hex: payload.hex as number };
    case "BANK_TRADE":
      return {
        type: "BANK_TRADE",
        give: payload.give as number,
        receive: payload.receive as number,
        ratio: payload.ratio as number,
      };
    case "OFFER_TRADE":
      return {
        type: "OFFER_TRADE",
        toUserIds: payload.toUserIds as string[],
        give: payload.give as ResourceList,
        receive: payload.receive as ResourceList,
      };
    case "ACCEPT_TRADE":
      return { type: "ACCEPT_TRADE", tradeId: payload.tradeId as number };
    case "CANCEL_TRADE":
      return { type: "CANCEL_TRADE", tradeId: payload.tradeId as number };
    case "REJECT_TRADE":
      return { type: "REJECT_TRADE", tradeId: payload.tradeId as number };
    default:
      throw new Error(`Unknown action: ${actionType}`);
  }
}
