"use client";

import type { GameId } from "@/lib/games/logic";
import { ArrowFlanker } from "./ArrowFlanker";
import { DigitSpan } from "./DigitSpan";
import { ReactionTime } from "./ReactionTime";
import { RiskBalloons } from "./RiskBalloons";
import { SequenceMemory } from "./SequenceMemory";
import { TaskSwitching } from "./TaskSwitching";
import { VisualMemory } from "./VisualMemory";
import type { GameProps } from "./shared";

const GAMES: Record<GameId, (p: GameProps) => React.ReactNode> = {
  "reaction-time": ReactionTime,
  "digit-span": DigitSpan,
  "sequence-memory": SequenceMemory,
  "visual-memory": VisualMemory,
  "risk-balloons": RiskBalloons,
  "arrow-flanker": ArrowFlanker,
  "task-switching": TaskSwitching,
};

export function GameRunner({ id, ...props }: GameProps & { id: GameId }) {
  const Game = GAMES[id];
  return <Game {...props} />;
}

export type { GameResult } from "./shared";
