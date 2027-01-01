import { BookmarkIcon, LightningBoltIcon } from "@radix-ui/react-icons";
import type { Video } from "../../components/video/video.types.ts";
import text from "./content/fr.json";

function readableActions(actions: unknown): string[] {
  if (!Array.isArray(actions)) return [];
  return actions.filter((action): action is string => typeof action === "string" && Boolean(action.trim()));
}

export function ReviewContextPanel({ video }: { video: Video }) {
  const actions = readableActions(video.actions);
  return (
    <aside className="context-panel" aria-label={text.context.label}>
      <section>
        <div className="panel-heading"><BookmarkIcon aria-hidden="true" /><h3>{text.context.keyPoints}</h3></div>
        <ul>{video.points.map((point, index) => <li key={index}>{point}</li>)}</ul>
      </section>
      <section className="source-actions-panel">
        <div className="panel-heading"><LightningBoltIcon aria-hidden="true" /><h3>{text.context.actions}</h3></div>
        {actions.length ? (
          <ul className="source-action-list">{actions.map((action, index) => <li key={index}>{action}</li>)}</ul>
        ) : (
          <p className="empty-source-actions">{text.context.noAction}</p>
        )}
      </section>
    </aside>
  );
}
