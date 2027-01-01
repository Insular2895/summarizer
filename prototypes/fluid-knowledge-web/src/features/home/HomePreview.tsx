import { VideoThumbnail } from "../../components/video/VideoThumbnail.tsx";
import homeExample from "./homeExample.ts";
import text from "./content/fr.json";

export function HomePreview() {
  const video = homeExample;
  return (
    <section className="home-preview" aria-labelledby="home-example-title">
      <header className="home-example-intro">
        <h2 id="home-example-title">{text.exempleTitre}</h2>
        <p>{text.exempleTexte}</p>
      </header>
      <div className="home-preview-layout">
        <a className="home-preview-media" href={video.url} target="_blank" rel="noreferrer" aria-label={`${text.regarder} ${video.title} ${text.surYoutube}`}>
          <VideoThumbnail video={video} />
        </a>
        <div className="home-preview-content">
          <h3>{video.title}</h3>
          <p className="home-preview-summary">{video.summary}</p>
          <div className="home-preview-details">
            <div className="home-preview-section">
              <h4>{text.retenir}</h4>
              <ul>{video.points.map((point) => <li key={point}><span>{point}</span></li>)}</ul>
            </div>
            <div className="home-preview-section">
              <h4>{text.actionsPossibles}</h4>
              <ul>{video.actions.map((action) => <li key={action}><span>{action}</span></li>)}</ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
