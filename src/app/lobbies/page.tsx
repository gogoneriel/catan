"use client";

import { LobbiesTable, JoinByCodeInput } from "@/components/catan/components/LobbiesTable";
import { DiamondLogo } from "@/components/libertalia/DiamondLogo";
import Link from "next/link";

export default function LobbiesPage() {
  return (
    <main className="min-h-screen p-8 max-w-2xl mx-auto space-y-8">
      <div className="flex items-center gap-4">
        <DiamondLogo className="h-8 w-8 text-ruby" />
        <div>
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
            ← Home
          </Link>
          <h1 className="text-2xl font-serif">Open Lobbies</h1>
        </div>
      </div>
      <JoinByCodeInput />
      <LobbiesTable />
    </main>
  );
}
