import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { album } from './album';
import { GuestPass, readGuestPass } from './guest-pass';
import { RsvpComponent } from './rsvp';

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
  imports: [RsvpComponent],
  templateUrl: './invitation.html'
})
export class Invitation {
  readonly album = album;
  readonly program = program;
  readonly ready = signal(false);
  readonly slowLoad = signal(false);
  readonly loadFailed = signal(false);
  readonly guestPass = signal<GuestPass>({ status: 'loading' });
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    afterNextRender(() => {
      void this.prepareInvitation();
      if (this.remaining() > 0) {
        const clock = window.setInterval(() => {
          this.remaining.set(this.secondsUntilWedding());
          if (!this.remaining()) window.clearInterval(clock);
        }, 1000);
        this.destroyRef.onDestroy(() => window.clearInterval(clock));
      }
      const observer = new ResizeObserver(() => this.updateControls());
      observer.observe(this.track().nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
      this.updateControls();
    });
  }

  private async prepareInvitation(): Promise<void> {
    const slowTimer = window.setTimeout(() => this.slowLoad.set(true), 15000);
    this.destroyRef.onDestroy(() => window.clearTimeout(slowTimer));
    // Use the rendered images so the browser chooses the same srcset as the invitation.
    const images = Array.from(this.host.nativeElement.querySelectorAll('img'));
    for (const src of ['assets/papel.webp', 'assets/iconos.svg']) {
      const image = new Image();
      image.src = src;
      images.push(image);
    }
    const [loaded] = await Promise.all([
      Promise.all(images.map(image => this.waitForImage(image))),
      this.loadGuestPass()
    ]);
    window.clearTimeout(slowTimer);
    if (this.destroyRef.destroyed || this.ready()) return;
    if (loaded.every(Boolean)) {
      this.ready.set(true);
    } else {
      this.loadFailed.set(true);
    }
  }

  async loadGuestPass(): Promise<void> {
    this.guestPass.set({ status: 'loading' });
    const request = new AbortController();
    const timeout = window.setTimeout(() => request.abort(), 8000);
    try {
      const pass = await readGuestPass(location.pathname, request.signal);
      if (!this.destroyRef.destroyed) this.guestPass.set(pass);
    } finally {
      window.clearTimeout(timeout);
    }
  }

  private waitForImage(image: HTMLImageElement): Promise<boolean> {
    if (image.complete) return Promise.resolve(image.naturalWidth > 0);
    return new Promise(resolve => {
      const finish = () => {
        image.removeEventListener('load', finish);
        image.removeEventListener('error', finish);
        resolve(image.naturalWidth > 0);
      };
      image.addEventListener('load', finish);
      image.addEventListener('error', finish);
    });
  }

  private secondsUntilWedding(): number {
    return Math.max(0, Math.ceil((weddingStart - Date.now()) / 1000));
  }

  openEnvelope(entrance: HTMLElement, cover: HTMLElement): void {
    if (this.opening()) return;
    this.opening.set(true);

    afterNextRender(async () => {
      // The exit animation finishes after the flap and the card. Reduced motion has no wait.
      await Promise.allSettled(entrance.getAnimations().map(animation => animation.finished));
      if (this.destroyRef.destroyed) return;

      if (location.hash) {
        const url = new URL(location.href);
        url.hash = '';
        history.replaceState(history.state, '', url);
      }
      this.opened.set(true);
      afterNextRender(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        cover.focus({ preventScroll: true });
        this.observeReveals();
      }, { injector: this.injector });
    }, { injector: this.injector });
  }

  private observeReveals(): void {
    // Browsers with view timelines tie opacity and position directly to scroll progress.
    if (this.reducedMotion.matches ||
        CSS.supports('(animation-timeline: view()) and (animation-range: entry 0% entry 75%)') ||
        !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= 0.15) {
          entry.target.classList.remove('reveal-pending');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.15 });
    document.querySelectorAll('[data-reveal]').forEach(element => {
      element.classList.add('reveal-pending');
      observer.observe(element);
    });
    this.destroyRef.onDestroy(() => observer.disconnect());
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
