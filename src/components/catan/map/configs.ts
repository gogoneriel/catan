import SVGBrick from "@/components/svg/custom/SVGBrick";
import SVGOre from "@/components/svg/custom/SVGOre";
import SVGWheet from "@/components/svg/custom/SVGWheet";
import SVGWool from "@/components/svg/custom/SVGWhool";
import SVGWood from "@/components/svg/custom/SVGWood";
import { JSX } from "react";

export const convertions = {
  matsColors: {
    wood: "#16a34a",
    herd: "#65a30d",
    wheat: "#ca8a04",
    blank: "#404040",
    stone: "#78716c",
    ore: "#a8a29e",
  } as Record<string, string>,
  matsNaming: ["wood", "herd", "wheat", "stone", "ore", "blank"],
};

export const matsToIcon: Record<
  string,
  ((props: React.SVGProps<SVGSVGElement>) => JSX.Element) | null
> = {
  wood: SVGWood,
  herd: SVGWool,
  wheat: SVGWheet,
  stone: SVGBrick,
  ore: SVGOre,
  blank: null,
};
