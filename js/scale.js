// El escenario mide 1920 × 1080 y se escala para llenar la pantalla (1080p, 4K u otra).
let scale = 1;
export const getScale = () => scale;
export function fitStage() {
  const stage = document.getElementById('stage');
  const w = innerWidth, h = innerHeight;
  scale = Math.min(w / 1920, h / 1080);
  const x = (w - 1920 * scale) / 2, y = (h - 1080 * scale) / 2;
  stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}
