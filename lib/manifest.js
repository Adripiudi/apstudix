(function () {
  "use strict";
  // Brand data and the catalogue of works. The main copy lives in index.html;
  // this feeds the dynamic details (links, year) and the museum (archive.js).
  window.__BRAND__ = {
    name: "AP Studio",
    role: "Web design, motion & video, interactive 3D",
    email: "adriperezwurth@gmail.com",
    links: {
      youtube: "https://www.youtube.com/@Adripstxdio",
      instagram: "https://www.instagram.com/apstudix",
      x: "https://x.com/a4drip"
    },
    // The museum, in order: finished pieces first, work in progress last.
    //   poster / posterS : light .webp cover (desktop / phone), always shown first
    //   preview          : short silent clip played inside the 3D card (optional)
    //   aspect           : width / height of the cover
    //   focus            : [x, y] from the top left (0..1), the point the 16:10 card keeps centred when it crops the cover (optional)
    // The 720 / 1080 films are only loaded in the viewing room (see the <template data-work> blocks).
    works: [
      { id: "anthropic",  aspect: 16 / 9,  poster: "./assets/img/gallery/anthropic-tribute-poster.webp?v=2", posterS: "./assets/img/gallery/anthropic-tribute-poster-s.webp?v=2", preview: "./assets/video/anthropic-tribute-preview.mp4" },
      { id: "nowornever", aspect: 16 / 9,  poster: "./assets/img/gallery/now-or-never-poster.webp",          posterS: "./assets/img/gallery/now-or-never-poster-s.webp",          preview: "./assets/video/now-or-never-preview.mp4" },
      { id: "drop",       aspect: 1920 / 804, poster: "./assets/img/gallery/drop-poster.webp",                 posterS: "./assets/img/gallery/drop-poster-s.webp",                  preview: "./assets/video/drop-preview.mp4" },
      { id: "xmas",       aspect: 16 / 9,  poster: "./assets/img/gallery/christmas-drop-poster.webp",       posterS: "./assets/img/gallery/christmas-drop-poster-s.webp",       preview: "./assets/video/christmas-drop-preview.mp4" },
      { id: "japan",      aspect: 16 / 9,  poster: "./assets/img/gallery/japan-2027-poster.webp",           posterS: "./assets/img/gallery/japan-2027-poster-s.webp",           preview: "./assets/video/japan-2027-preview.mp4" },
      { id: "spacex",     aspect: 4 / 5,   focus: [0.5, 0.29], poster: "./assets/img/gallery/space-closer.webp",                 posterS: "./assets/img/gallery/space-closer-s.webp" },
      { id: "next",       aspect: 4 / 5,   focus: [0.5, 0.45], poster: "./assets/img/gallery/next-v1.webp",                      posterS: "./assets/img/gallery/next-v1-s.webp" }
    ]
  };
})();
