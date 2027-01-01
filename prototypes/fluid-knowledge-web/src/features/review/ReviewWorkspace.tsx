import type { Video } from "../../components/video/video.types.ts";
import { IS_LEGACY_REVIEW, REVIEW_LAYOUT_VARIANT } from "./layoutVariant.ts";
import { ReviewCard } from "./ReviewCard.tsx";
import { ReviewContextPanel } from "./ReviewContextPanel.tsx";
import { ReviewDecisionBar } from "./ReviewDecisionBar.tsx";
import { ReviewHeading } from "./ReviewHeading.tsx";
import type { CardDragEnd, CardMotion, Decision, ReviewMemoryState, ReviewPlaylist } from "./review.types.ts";
import text from "./content/fr.json";

interface ReviewWorkspaceProps {
  video: Video;
  playlist: ReviewPlaylist;
  position: number;
  totalVideos: number;
  progressPercent: number;
  memory: ReviewMemoryState;
  cardMotion: CardMotion;
  isDeciding: boolean;
  canUndo: boolean;
  onDragEnd: CardDragEnd;
  onDecide: (decision: Decision) => unknown;
  onUndo: () => void;
  onOpenDetail: () => void;
}

export function ReviewWorkspace(props: ReviewWorkspaceProps) {
  const { video, playlist, position, totalVideos, progressPercent, isDeciding } = props;
  return (
    <div className="review-page" data-testid="review-page" data-review-layout={REVIEW_LAYOUT_VARIANT}>
      <ReviewHeading playlist={playlist} position={position} totalVideos={totalVideos} progressPercent={progressPercent} />

      <div className="review-layout">
        <section className="review-column" aria-label={text.column}>
          <div className="desktop-card-deck">
            <article className="desktop-review-card next-card" aria-hidden="true" />
            <ReviewCard
              key={video.id}
              video={video}
              memory={props.memory}
              cardMotion={props.cardMotion}
              isDeciding={isDeciding}
              onDragEnd={props.onDragEnd}
              onOpenDetail={props.onOpenDetail}
            />
          </div>
          <ReviewDecisionBar isDeciding={isDeciding} canUndo={props.canUndo} onDecide={props.onDecide} onUndo={props.onUndo} />
        </section>

        {IS_LEGACY_REVIEW ? <ReviewContextPanel video={video} /> : null}
      </div>
    </div>
  );
}
