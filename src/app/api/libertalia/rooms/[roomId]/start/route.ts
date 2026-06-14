import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/api/auth";
import { createInitialGameState } from "@/games/libertalia";

type Params = { params: Promise<{ roomId: string }> };

export async function POST(_request: Request, { params }: Params) {
  const { roomId } = await params;
  const { user, error: authError } = await requireUser();
  if (!user) {
    return NextResponse.json({ error: authError }, { status: 401 });
  }

  const admin = createAdminClient();

  const { data: hostRow } = await admin
    .from("libertalia_room_players")
    .select("*")
    .eq("room_id", roomId)
    .eq("user_id", user.id)
    .eq("is_host", true)
    .maybeSingle();

  if (!hostRow) {
    return NextResponse.json({ error: "Only host can start" }, { status: 403 });
  }

  const { data: players } = await admin
    .from("libertalia_room_players")
    .select("*")
    .eq("room_id", roomId)
    .order("seat");

  const count = players?.length ?? 0;
  if (count < 3 || count > 4) {
    return NextResponse.json({ error: "Need 3-4 players" }, { status: 400 });
  }

  const allReady = players?.every((p) => p.is_ready || p.is_host);
  if (!allReady) {
    return NextResponse.json({ error: "All players must be ready" }, { status: 400 });
  }

  const { data: existingGame } = await admin
    .from("libertalia_games")
    .select("id")
    .eq("room_id", roomId)
    .maybeSingle();

  if (existingGame) {
    return NextResponse.json({ gameId: existingGame.id, roomId });
  }

  const gameState = createInitialGameState(
    players!.map((p) => ({
      userId: p.user_id,
      seat: p.seat,
      displayName: p.display_name,
    }))
  );

  const { data: game, error: gameError } = await admin
    .from("libertalia_games")
    .insert({
      room_id: roomId,
      status: "setup",
      current_turn_user_id: gameState.turnUserId,
      round: 0,
      state: gameState,
      version: 0,
    })
    .select()
    .single();

  if (gameError || !game) {
    return NextResponse.json({ error: gameError?.message }, { status: 500 });
  }

  await admin
    .from("libertalia_rooms")
    .update({ status: "active" })
    .eq("id", roomId);

  return NextResponse.json({ gameId: game.id, roomId });
}
