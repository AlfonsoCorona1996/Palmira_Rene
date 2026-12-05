import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild, viewChildren } from '@angular/core';
import { album } from './album';

const weddingStart = Date.parse('2026-12-20T17:00:00-06:00');

const program = [
  { icon: 'bienvenida', time: '5:00 p. m.', dateTime: '2026-12-20T17:00', title: 'Bienvenida' },
  { icon: 'ceremonia', time: '5:30 p. m.', dateTime: '2026-12-20T17:30', title: 'Ceremonia' },
  { icon: 'coctel', time: '6:00 p. m.', dateTime: '2026-12-20T18:00', title: 'Cóctel' },
  { icon: 'cena', time: '7:00 p. m.', dateTime: '2026-12-20T19:00', title: 'Cena' },
  { icon: 'vals', time: '8:00 p. m.', dateTime: '2026-12-20T20:00', title: 'Vals' },
  { icon: 'pista', time: '8:15 p. m.', dateTime: '2026-12-20T20:15', title: 'Abrimos la pista' },
  { icon: 'despedida', time: '2:00 a. m.', dateTime: '2026-12-21T02:00', title: 'Fin de la celebración', note: 'Lunes 21 de diciembre' }
];

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './invitation.html'
})
export class Invitation {
  readonly album = album;
  readonly program = program;
  readonly opened = signal(false);
  readonly opening = signal(false);
  readonly remaining = signal(this.secondsUntilWedding());
  readonly countdown = computed(() => {
    const seconds = this.remaining();
    return [
      { unit: 'Días', number: Math.floor(seconds / 86400) },
      { unit: 'Horas', number: Math.floor(seconds / 3600) % 24 },
      { unit: 'Min', number: Math.floor(seconds / 60) % 60 },
      { unit: 'Seg', number: seconds % 60 }
    ].map(part => ({ unit: part.unit, value: String(part.number).padStart(2, '0') }));
  });
  readonly atStart = signal(true);
  readonly atEnd = signal(false);

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly moments = viewChildren<ElementRef<HTMLElement>>('moment');
  private readonly pieces = viewChildren<ElementRef<HTMLElement>>('piece');
  private readonly destroyRef = inject(DestroyRef);
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    afterNextRender(() => {
      if (this.remaining() > 0) {
        const clock = window.setInterval(() => {
          this.remaining.set(this.secondsUntilWedding());
          if (!this.remaining()) window.clearInterval(clock);
        }, 1000);
        this.destroyRef.onDestroy(() => window.clearInterval(clock));
      }
      if ('IntersectionObserver' in window && !this.reducedMotion.matches) {
        const reveal = new IntersectionObserver(entries => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('revealed');
              reveal.unobserve(entry.target);
            }
          }
        }, { threshold: 0.06 });
        for (const item of this.moments()) {
          item.nativeElement.classList.add('waiting');
          reveal.observe(item.nativeElement);
        }
        for (const piece of this.pieces()) {
          piece.nativeElement.classList.add('piece-waiting');
          reveal.observe(piece.nativeElement);
        }
        this.destroyRef.onDestroy(() => reveal.disconnect());
      }
      const observer = new ResizeObserver(() => this.updateControls());
      observer.observe(this.track().nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
      this.updateControls();
    });
  }

  private secondsUntilWedding(): number {
    return Math.max(0, Math.ceil((weddingStart - Date.now()) / 1000));
  }

  openEnvelope(cover: HTMLElement): void {
    if (this.opening()) return;
    this.opening.set(true);
    window.setTimeout(() => {
      this.opened.set(true);
      requestAnimationFrame(() => {
        const target = document.getElementById(location.hash.slice(1)) ?? cover;
        target.scrollIntoView({ behavior: 'instant' });
        if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
        target.focus({ preventScroll: true });
      });
    }, this.reducedMotion.matches ? 0 : 1050);
  }

  updateControls(): void {
    const track = this.track().nativeElement;
    this.atStart.set(track.scrollLeft < 2);
    this.atEnd.set(track.scrollLeft + track.clientWidth >= track.scrollWidth - 2);
  }

  stepPhoto(direction: -1 | 1): void {
    const track = this.track().nativeElement;
    const leftEdge = track.getBoundingClientRect().left;
    const offsets = Array.from(track.children, photo =>
      photo.getBoundingClientRect().left - leftEdge + track.scrollLeft
    );
    const target = direction > 0
      ? offsets.find(left => left > track.scrollLeft + 2)
      : offsets.reverse().find(left => left < track.scrollLeft - 2);
    track.scrollTo({
      left: target ?? (direction > 0 ? track.scrollWidth : 0),
      behavior: this.reducedMotion.matches ? 'auto' : 'smooth'
    });
  }
}
