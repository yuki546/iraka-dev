"use client";

import { Layers } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";

/** 3 層重なり図の「重ねてみる／分けてみる」状態を切り替える最小のクライアント枠 */
export function LayerStackToggle({ children }: { children: ReactNode }) {
  const [joined, setJoined] = useState(false);

  return (
    <figure
      data-joined={joined}
      className="group relative isolate mx-auto w-full max-w-[470px] md:max-w-none"
    >
      <div className="bg-dots-hero absolute inset-0 -z-10 mask-[radial-gradient(ellipse,#000_44%,transparent_74%)]" />
      {children}
      <Button
        type="button"
        variant="outline"
        className="absolute right-[4%] bottom-0 lg:bottom-[6%]"
        onClick={() => setJoined((prev) => !prev)}
      >
        <Layers className="size-4.5" aria-hidden="true" />
        {joined ? "分けてみる" : "重ねてみる"}
      </Button>
    </figure>
  );
}
