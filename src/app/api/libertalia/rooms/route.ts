import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/api/auth";

export async function POST(request: Request) {
  const { user, error: authError } = await requireUser();
  if (!user) {
    return NextResponse.json({ error: authError }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const displayName =
    typeof body.displayName === "string" && body.displayName.trim()
      ? body.displayName.trim().slice(0, 24)
      : `Captain_${Math.floor(Math.random() * 900 + 100)}`;
  const maxPlayers = body.maxPlayers === 3 ? 3 : 4;

  const admin = createAdminClient();

  const { data: room, error: roomError } = await admin
    .from("libertalia_rooms")
    .insert({
      created_by: user.id,
      status: "waiting",
      max_players: maxPlayers,
    })
    .select()
    .single();

  if (roomError || !room) {
    return NextResponse.json({ error: roomError?.message }, { status: 500 });
  }

  const { error: playerError } = await admin.from("libertalia_room_players").insert({
    room_id: room.id,
    user_id: user.id,
    seat: 0,
    display_name: displayName,
    color: 0,
    is_host: true,
    is_ready: false,
  });

  if (playerError) {
    return NextResponse.json({ error: playerError.message }, { status: 500 });
  }

  return NextResponse.json({ roomId: room.id });
}

export async function GET() {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("libertalia_rooms")
    .select(`
      id,
      status,
      max_players,
      created_at,
      libertalia_room_players (count)
    `)
    .eq("status", "waiting")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ lobbies: data ?? [] });
}
