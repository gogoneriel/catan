import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/api/auth";

type Params = { params: Promise<{ roomId: string }> };

export async function POST(request: Request, { params }: Params) {
  const { roomId } = await params;
  const { user, error: authError } = await requireUser();
  if (!user) {
    return NextResponse.json({ error: authError }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const displayName =
    typeof body.displayName === "string" && body.displayName.trim()
      ? body.displayName.trim().slice(0, 24)
      : `Marauder_${Math.floor(Math.random() * 900 + 100)}`;

  const admin = createAdminClient();

  const { data: room } = await admin
    .from("libertalia_rooms")
    .select("*")
    .eq("id", roomId)
    .single();

  if (!room || room.status !== "waiting") {
    return NextResponse.json({ error: "Room not joinable" }, { status: 400 });
  }

  const { data: existing } = await admin
    .from("libertalia_room_players")
    .select("id")
    .eq("room_id", roomId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ roomId, alreadyJoined: true });
  }

  const { data: players } = await admin
    .from("libertalia_room_players")
    .select("seat")
    .eq("room_id", roomId);

  if ((players?.length ?? 0) >= room.max_players) {
    return NextResponse.json({ error: "Room full" }, { status: 400 });
  }

  const usedSeats = new Set(players?.map((p) => p.seat) ?? []);
  let seat = 0;
  while (usedSeats.has(seat) && seat < room.max_players) seat++;

  const { error } = await admin.from("libertalia_room_players").insert({
    room_id: roomId,
    user_id: user.id,
    seat,
    display_name: displayName,
    color: seat,
    is_host: false,
    is_ready: false,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ roomId, seat });
}
