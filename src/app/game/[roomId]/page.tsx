"use client";

import LibertaliaGame from "@/components/libertalia/LibertaliaGame";
import { use } from "react";

export default function GamePage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  return (
    <div className="relative w-full h-screen overflow-hidden">
      <LibertaliaGame roomId={roomId} />
    </div>
  );
}
