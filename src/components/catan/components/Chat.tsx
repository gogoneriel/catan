"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCatanStore } from "@/store/useCatanStore";
import { useEffect, useRef, useState } from "react";
import { FaPaperPlane } from "react-icons/fa6";
import { createClient } from "@/lib/supabase/client";

type ChatMessage = {
  from: string;
  name: string;
  date: number;
  message: string;
};

export function Chat({ className }: { className?: string }) {
  const { roomId, local } = useCatanStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!roomId) return;
    const supabase = createClient();

    supabase
      .from("libertalia_chat_messages")
      .select("*")
      .eq("room_id", roomId)
      .order("created_at", { ascending: true })
      .limit(50)
      .then(({ data }) => {
        if (data) {
          setMessages(
            data.map((m) => ({
              from: m.user_id,
              name: "Player",
              date: new Date(m.created_at).getTime(),
              message: m.message,
            }))
          );
        }
      });

    const channel = supabase
      .channel(`chat-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "libertalia_chat_messages",
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const m = payload.new as { user_id: string; message: string; created_at: string };
          setMessages((prev) => [
            ...prev,
            {
              from: m.user_id,
              name: "Player",
              date: new Date(m.created_at).getTime(),
              message: m.message,
            },
          ]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    if (!text.trim() || !roomId) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from("libertalia_chat_messages").insert({
      room_id: roomId,
      user_id: user.id,
      message: text.trim().slice(0, 500),
    });
    setText("");
  };

  return (
    <div className={`flex flex-col gap-2 ${className ?? ""}`}>
      <h3 className="font-[Rubik] font-semibold text-sm uppercase tracking-wide text-muted-foreground">
        Game Log
      </h3>
      <div className="flex-1 overflow-y-auto max-h-48 border rounded-lg p-2 bg-card/50 text-sm space-y-1">
        {messages.map((m, i) => (
          <p key={i}>
            <span className="text-muted-foreground text-xs">
              {new Date(m.date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>{" "}
            {m.message}
          </p>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="flex gap-2">
        <Input
          placeholder="Message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
        />
        <Button size="icon" variant="secondary" onClick={send}>
          <FaPaperPlane />
        </Button>
      </div>
    </div>
  );
}
