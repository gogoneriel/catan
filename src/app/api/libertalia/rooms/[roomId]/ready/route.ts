import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/api/auth";

type Params = { params: Promise<{ roomId: string }> };

export async function POST(_request: Request, { params }: Params) {
  const { roomId } = await params;
  const { user, error: authError } = await requireUser();
  if (!user) {
    return NextResponse.json({ error: authError }, { status: 401 });
  }

  const admin = createAdminClient();

  const { data: member } = await admin
    .from("libertalia_room_players")
    .select("id, is_ready")
    .eq("room_id", roomId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!member) {
    return NextResponse.json({ error: "Not in room" }, { status: 403 });
  }

  await admin
    .from("libertalia_room_players")
    .update({ is_ready: !member.is_ready })
    .eq("room_id", roomId)
    .eq("user_id", user.id);

  return NextResponse.json({ ok: true });
}
