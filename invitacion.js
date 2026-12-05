'use strict';

const album = [
  ['beso-en-el-campo', 'Un beso en el campo con las montañas al fondo.', true],
  ['de-la-mano', 'Palmira y René de la mano bajo las nubes.'],
  ['el-brindis', 'Palmira y René comparten un brindis.'],
  ['al-atardecer', 'La silueta de la pareja al caer el sol.', true],
  ['la-escalera', 'Palmira y René en la escalera, en blanco y negro.'],
  ['caminando-juntos', 'La pareja camina de la mano por el campo.'],
  ['las-copas', 'Detalle de las manos y las copas.'],
  ['una-mirada', 'Una mirada compartida durante el brindis.'],
  ['bajo-el-cielo', 'Palmira y René frente a frente en el campo.'],
  ['entre-risas', 'Los novios ríen juntos durante el brindis.'],
  ['frente-a-frente', 'Un retrato de la pareja bajo el cielo de la tarde.'],
  ['al-anochecer', 'La pareja se mira bajo una luz cálida.']
];

const track = document.querySelector('.gallery-track');
const controls = document.querySelector('.gallery-controls');
const previous = controls.querySelector('[data-step="-1"]');
const next = controls.querySelector('[data-step="1"]');

for (const [file, description, landscape] of album) {
  const photo = new Image();
  photo.alt = description;
  photo.width = 480;
  photo.height = landscape ? 320 : 720;
  if (landscape) photo.className = 'landscape';
  photo.loading = 'lazy';
  photo.decoding = 'async';
  photo.sizes = landscape ? '(min-width:720px) 505px, 88vw' : '(min-width:720px) 352px, 72vw';
  photo.srcset = 'assets/' + file + '-480.webp 480w, assets/' + file + '-960.webp 960w';
  photo.src = 'assets/' + file + '-480.webp';
  track.append(photo);
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const rsvp = document.querySelector('.rsvp-form');
const rsvpLink = document.getElementById('rsvp-link');
rsvp.addEventListener('submit', event => {
  event.preventDefault();
  const nameInput = rsvp.elements.namedItem('nombre');
  const name = nameInput.value.trim();
  if (!name) {
    nameInput.value = '';
    nameInput.reportValidity();
    return;
  }
  const answer = rsvp.elements.namedItem('respuesta').value === 'si'
    ? 'Sí, asistiré a su boda el 20 de diciembre.'
    : 'Gracias por invitarme. No podré asistir a la boda.';
  const destination = new URL(rsvpLink.href);
  destination.searchParams.set('text', 'Hola, Palmira y René. Soy ' + name + '. ' + answer);
  window.location.assign(destination.href);
});
rsvp.hidden = false;
rsvpLink.hidden = true;

function updateControls() {
  previous.disabled = track.scrollLeft < 2;
  next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
}

function stepPhoto(direction) {
  const offsets = Array.from(track.children, photo => photo.offsetLeft - track.offsetLeft);
  const target = direction > 0
    ? offsets.find(left => left > track.scrollLeft + 2)
    : offsets.reverse().find(left => left < track.scrollLeft - 2);
  track.scrollTo({ left: target ?? (direction > 0 ? track.scrollWidth : 0), behavior: reducedMotion.matches ? 'auto' : 'smooth' });
}
previous.addEventListener('click', () => stepPhoto(-1));
next.addEventListener('click', () => stepPhoto(1));
track.addEventListener('scroll', updateControls, { passive: true });
window.addEventListener('resize', updateControls);
controls.hidden = false;
updateControls();

const openLetter = document.querySelector('.open-letter');
const letter = document.getElementById('carta');
letter.tabIndex = -1;
openLetter.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (openLetter.classList.contains('opening')) return;
  openLetter.classList.add('opening');
  window.setTimeout(() => {
    location.hash = 'carta';
    letter.focus({ preventScroll: true });
    openLetter.classList.remove('opening');
  }, reducedMotion.matches ? 0 : 320);
});
