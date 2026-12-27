"use client";

import { useOptimistic } from "react";
import { Bookmark, Heart } from "lucide-react";

type ReactionButtonProps = { kind: "like" | "bookmark"; active: boolean; count?: number; signedIn: boolean; action: () => Promise<void> };

export function ReactionButton({ kind, active, count, signedIn, action }: ReactionButtonProps) {
  const [state, flip] = useOptimistic({ active, count }, (current) => ({
    active: !current.active,
    count: current.count === undefined ? undefined : Math.max(0, current.count + (current.active ? -1 : 1)),
  }));
  const label = kind === "like" ? (state.active ? "Unlike project" : "Like project") : state.active ? "Remove bookmark" : "Bookmark project";
  const Icon = kind === "like" ? Heart : Bookmark;

  async function submit() {
    if (signedIn) flip(undefined);
    await action();
  }

  return <form action={submit}><button className={`button button-secondary icon-action${state.active ? " is-active" : ""}`} type="submit" aria-label={label}><Icon size={16} aria-hidden="true" /> {state.count}</button></form>;
}
