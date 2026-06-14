import { createClient } from "@/lib/supabase/server";

export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) {
      return { supabase, user: null, error: error?.message ?? "Auth failed" };
    }
    return { supabase, user: data.user, error: null };
  }

  return { supabase, user, error: null };
}

export async function getRoomMembership(roomId: string, userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("libertalia_room_players")
    .select("*")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle();
  return data;
}
