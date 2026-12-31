import { BookmarkIcon, ExternalLinkIcon, LightningBoltIcon } from "@radix-ui/react-icons";
import { SiYoutube } from "react-icons/si";
import { VideoThumbnail } from "../../components/video/VideoThumbnail.tsx";
import homeExample from "./homeExample.ts";
import text from "./content/fr.json";

export function HomePreview() {
  const video = homeExample;
  return (
    <section className="home-preview" aria-labelledby="home-preview-label">
      <header className="home-preview-header">
        <p className="home-preview-label" id="home-preview-label">
          <SiYoutube className="source-logo" aria-hidden="true" />
          {text.apercuUneFiche}
        </p>
        <a className="home-preview-source" href={video.url} target="_blank" rel="noreferrer" aria-label={`${video.author} sur YouTube`}>
          {video.author}<ExternalLinkIcon aria-hidden="true" />
        </a>
      </header>
      <div className="home-preview-layout">
        <div className="home-preview-media">
          <VideoThumbnail video={video} />
        </div>
        <div className="home-preview-content">
          <h2>{video.title}</h2>
          <p className="home-preview-summary">{video.summary}</p>
          <div className="home-preview-details">
            <div className="home-preview-section">
              <h3><BookmarkIcon width="20" height="20" aria-hidden="true" /> {text.retenir}</h3>
              <ul>{video.points.map((point) => <li key={point}><span>{point}</span></li>)}</ul>
            </div>
            <div className="home-preview-section">
              <h3><LightningBoltIcon width="20" height="20" aria-hidden="true" /> {text.actionsPossibles}</h3>
              <ul>{video.actions.map((action) => <li key={action}><span>{action}</span></li>)}</ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
