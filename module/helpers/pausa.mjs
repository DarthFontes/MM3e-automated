/**
 * Ícones de pausa animados só com SVG e CSS (os estilos ficam em styles/mm.css, ".mm3-pause").
 * As chaves "Pause_Icon_1..3" são as mesmas que a opção do sistema já guardava.
 */

const BARS = `<g class="bars"><rect x="68" y="56" width="24" height="88" rx="9"/><rect x="108" y="56" width="24" height="88" rx="9"/></g>`;

// Estrela de 12 pontas, centrada em (100, 100)
const burst = () => {
  const pts = [];
  for(let k = 0; k < 24; k++) {
    const a = (k * 15 - 90) * Math.PI / 180;
    const r = k % 2 ? 66 : 96;
    pts.push(`${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
};

const ANIMATIONS = {
  // Explosão de quadrinhos girando devagar atrás do símbolo de pausa
  Pause_Icon_1: () => `<g class="spin"><polygon points="${burst()}" fill="#f4b400" stroke="#c62828" stroke-width="5" stroke-linejoin="round"/></g><g class="pulse">${BARS}</g>`,
  // Ondas que se abrem a partir do símbolo
  Pause_Icon_2: () => `<circle class="ring" cx="100" cy="100" r="80"/><circle class="ring" cx="100" cy="100" r="80"/><circle class="ring" cx="100" cy="100" r="80"/><g class="pulse">${BARS}</g>`,
  // Três esferas em órbita
  Pause_Icon_3: () => `<circle cx="100" cy="100" r="84" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3" stroke-dasharray="6 10"/><g class="orbit"><circle cx="100" cy="16" r="9" fill="#ffd75e"/><circle cx="173" cy="142" r="9" fill="#ff6b5e"/><circle cx="27" cy="142" r="9" fill="#6bc5ff"/></g><g class="pulse">${BARS}</g>`,
};

export function applyPause(value) {
  const root = document.getElementById('pause');
  if(!root) return;

  root.querySelectorAll('video, .mm3-pause').forEach(el => el.remove());

  if(value in ANIMATIONS) {
    root.querySelectorAll('img, figcaption').forEach(el => el.remove());

    const box = document.createElement('div');
    box.className = 'mm3-pause';
    box.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true">${ANIMATIONS[value]()}</svg>`;
    root.append(box);
    return;
  }

  // Ícone padrão do Foundry
  if(!root.querySelector('img')) {
    const img = document.createElement('img');
    img.src = 'icons/svg/clockwork.svg';
    img.className = 'fa-spin';
    root.append(img);
  }

  if(!root.querySelector('figcaption')) {
    const caption = document.createElement('figcaption');
    caption.textContent = game.i18n.localize('GAME.Paused');
    root.append(caption);
  }
}
