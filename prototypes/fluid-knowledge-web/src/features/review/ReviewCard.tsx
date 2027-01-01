import { useMemo, useRef, type MouseEvent as ReactMouseEvent } from "react";
import { VideoIcon } from "../../components/icons.tsx";
import { motion } from "motion/react";
import { SiYoutube } from "react-icons/si";
import { VideoAnalysisStatus } from "../../components/video/VideoAnalysisStatus.tsx";
import { VideoThumbnail } from "../../components/video/VideoThumbnail.tsx";
import type { Video } from "../../components/video/video.types.ts";
import { extractSubcategories } from "../../summary-card.mjs";
import { IS_LEGACY_REVIEW } from "./layoutVariant.ts";
import { CardBackdrop } from "./CardBackdrop.tsx";
import { ReviewContextPanel } from "./ReviewContextPanel.tsx";
import { ReviewMemory } from "./ReviewMemory.tsx";
import type { CardDragEnd, CardMotion, ReviewMemoryState } from "./review.types.ts";
import text from "./content/fr.json";

interface ReviewCardProps {
  video: Video;
  memory: ReviewMemoryState;
  cardMotion: CardMotion;
  isDeciding: boolean;
  onDragEnd: CardDragEnd;
  onOpenDetail: () => void;
}

function SourceLine({ video }: { video: Video }) {
  return (
    <div className="source-line">
      {video.local ? <VideoIcon aria-hidden="true" /> : <SiYoutube className="source-logo" aria-hidden="true" />}
      <span>{video.source}</span>
      <VideoAnalysisStatus visual={video.visual} />
    </div>
  );
}

function CardReading({ video, memory }: { video: Video; memory: ReviewMemoryState }) {
  const subcategories = useMemo<string[]>(() => extractSubcategories(video.fullSummary), [video.fullSummary]);
  const scrollable = IS_LEGACY_REVIEW
    ? {}
    : { role: "region", "aria-label": text.reading, tabIndex: 0 };
  return (
    <div className="card-reading" {...scrollable}>
      <SourceLine video={video} />
      <ReviewMemory {...memory} />
      <h2>{video.title}</h2>
      {subcategories.length ? (
        <div className="card-subcategories">
          <span className="sr-only">{text.subcategories} </span>
          {subcategories.join(" · ")}
        </div>
      ) : null}
      <p>{video.summary}</p>
      {IS_LEGACY_REVIEW ? null : <ReviewContextPanel video={video} />}
    </div>
  );
}

function SwipeTints({ cardMotion }: { cardMotion: CardMotion }) {
  return (
    <>
      <motion.div className="card-swipe-layer discard-swipe-layer" data-testid="discard-swipe-layer" style={{ opacity: cardMotion.discardTintOpacity }} aria-hidden="true" />
      <motion.div className="card-swipe-layer keep-swipe-layer" data-testid="keep-swipe-layer" style={{ opacity: cardMotion.keepTintOpacity }} aria-hidden="true" />
    </>
  );
}

export function ReviewCard({ video, memory, cardMotion, isDeciding, onDragEnd, onOpenDetail }: ReviewCardProps) {
  // Un glissement se termine par un clic du navigateur : il ne doit pas ouvrir la fiche.
  const dragging = useRef(false);
  const { x, rotate, scale, reducedMotion } = cardMotion;

  const handleDragEnd: CardDragEnd = (event, info) => {
    onDragEnd(event, info);
    window.setTimeout(() => {
      dragging.current = false;
    }, 0);
  };
  const openFromThumbnail = () => {
    if (!dragging.current) onOpenDetail();
  };
  const openFromCard = (event: ReactMouseEvent<HTMLElement>) => {
    if (dragging.current || (event.target as Element).closest("button, a")) return;
    onOpenDetail();
  };

  return (
    <motion.article
      className="desktop-review-card active-card"
      data-testid="active-review-card"
      drag={isDeciding ? false : "x"}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.42}
      dragMomentum={false}
      onDragStart={() => {
        dragging.current = true;
      }}
      onDragEnd={handleDragEnd}
      onClick={openFromCard}
      style={{ x, rotate: reducedMotion ? 0 : rotate, scale }}
      initial={reducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
      whileTap={reducedMotion ? undefined : { scale: 0.994 }}
      aria-label={`${video.title}. ${text.swipeHint}`}
    >
      {IS_LEGACY_REVIEW ? null : <CardBackdrop cardMotion={cardMotion} />}
      {IS_LEGACY_REVIEW ? null : <div className="mobile-review-source"><SourceLine video={video} /></div>}
      <VideoThumbnail video={video} onOpen={openFromThumbnail} showDuration={false} />
      <div className="card-copy">
        <CardReading video={video} memory={memory} />
        <button className="detail-link" type="button" onClick={onOpenDetail}>
          {text.openDetail}
        </button>
      </div>
      <SwipeTints cardMotion={cardMotion} />
    </motion.article>
  );
}
