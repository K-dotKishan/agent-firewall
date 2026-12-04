export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: { extend: {
    colors: { ink: "#0a0e14", panel: "#111823", edge: "#1f2a3a", mute: "#8294ad",
      allow: "#3ddc97", block: "#ff5c6c", flag: "#ffb347", accent: "#5cc8ff" },
    fontFamily: { sans: ["IBM Plex Sans", "system-ui", "sans-serif"], mono: ["JetBrains Mono", "ui-monospace", "monospace"] },
  } },
};
