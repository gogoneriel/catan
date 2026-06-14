import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/api/auth";
import {
  parseAction,
  reduceGame,
  validateAction,
  ValidationError,
} from "@/games/libertalia";
import type { GameState } from "@/games/libertalia";

export async function POST(request: Request) {
  const { user, error: authError } = await requireUser();
  if (!user) {
    return NextResponse.json({ error: authError }, { status: 401 });
  }

  const body = await request.json();
  const { roomId, gameId, actionType, payload = {}, expectedVersion } = body;

  if (!roomId || !gameId || !actionType) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: membership } = await admin
    .from("libertalia_room_players")
    .select("id")
    .eq("room_id", roomId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ error: "Not a room member" }, { status: 403 });
  }

  const { data: game, error: gameError } = await admin
    .from("libertalia_games")
    .select("*")
    .eq("id", gameId)
    .eq("room_id", roomId)
    .single();

  if (gameError || !game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  if (expectedVersion !== undefined && game.version !== expectedVersion) {
    return NextResponse.json(
      { error: "Version conflict", version: game.version },
      { status: 409 }
    );
  }

  const state = game.state as GameState;
  let action;

  try {
    action = parseAction(actionType, payload);
    validateAction(state, action, { userId: user.id, roomId, gameId });
  } catch (err) {
    const message = err instanceof ValidationError ? err.message : "Invalid action";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const newState = reduceGame(state, action, { userId: user.id, roomId, gameId });
  const newVersion = game.version + 1;

  const turnUserId =
    newState.turnUserId ??
    game.current_turn_user_id;

  const { error: updateError } = await admin
    .from("libertalia_games")
    .update({
      state: newState,
      version: newVersion,
      current_turn_user_id: turnUserId,
      round: newState.round,
      status: newState.phase === "finished" ? "finished" : newState.phase === "setup" ? "setup" : "playing",
      updated_at: new Date().toISOString(),
    })
    .eq("id", gameId)
    .eq("version", game.version);

  if (updateError) {
    return NextResponse.json({ error: "Update failed", detail: updateError.message }, { status: 409 });
  }

  if (newState.phase === "finished") {
    await admin
      .from("libertalia_rooms")
      .update({ status: "finished" })
      .eq("id", roomId);
  }

  await admin.from("libertalia_game_events").insert({
    game_id: gameId,
    user_id: user.id,
    action_type: actionType,
    payload,
    state_version_before: game.version,
    state_version_after: newVersion,
  });

  return NextResponse.json({
    state: newState,
    version: newVersion,
    currentTurnUserId: turnUserId,
  });
}
