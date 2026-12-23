import type { TvBoard } from "./tv-board.ts";
import type { TvConfig, TvScreenId } from "./tv-config.ts";

/**
 * What the admin must fix before saving (`problem`) and what it only needs to
 * know (`warning`). While TV 1 is set to the Canva menu, a live menu that does
 * not fit is no reason to refuse the rest of the settings.
 */
export function checkTvRoom(
  boards: {
    id: TvScreenId;
    board: Pick<TvBoard, "omitted"> | null;
    boardMode: TvConfig["boardMode"];
  }[],
): { problem?: string; warning?: string } {
  const result: { problem?: string; warning?: string } = {};
  for (const { id, board, boardMode } of boards) {
    if (!board) {
      result.problem ??= `TV ${id} is empty.`;
      continue;
    }
    const names = board.omitted.map((category) => category.name).join(", ");
    if (!names) continue;
    const text = `TV ${id} has no room for ${names}`;
    if (id === "1" && boardMode === "canva") {
      result.warning ??= `${text} in its live menu. You can still save.`;
    } else {
      result.problem ??= `${text}. Try smaller text or photos, other columns, or fewer products.`;
    }
  }
  return result;
}
