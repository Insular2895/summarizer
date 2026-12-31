// La photo locale n'est pas publiée. Sans elle, on affiche la miniature YouTube de la même vidéo.
const [localPhoto] = Object.values(import.meta.glob<string>("../../assets/yusufa-sey-investor-pitch.jpg", { eager: true, import: "default" }));
const thumbnail = localPhoto ?? "https://i.ytimg.com/vi/Io8ctiLGjbs/maxresdefault.jpg";

// Short excerpt of the Playlist 32 summary for this public video.
export default {
  id: "Io8ctiLGjbs",
  title: "If I Wanted to Pitch INVESTORS, I'd Do This",
  author: "Yusufa Sey",
  url: "https://www.youtube.com/watch?v=Io8ctiLGjbs",
  thumbnail,
  summary: "Pour Yusufa Sey, présenter un projet commence par raconter son parcours.",
  points: [
    "Prouver sa crédibilité par des faits.",
    "Nouer une relation avant le pitch.",
  ],
  actions: ["Garder le contact même sans accord."],
};
