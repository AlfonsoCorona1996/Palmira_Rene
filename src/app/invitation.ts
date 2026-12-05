import { afterNextRender, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { album } from './album';

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './invitation.html'
})
export class Invitation {
  readonly album = album;
  readonly opening = signal(false);
  readonly atStart = signal(true);
  readonly atEnd = signal(false);

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly destroyRef = inject(DestroyRef);
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.updateControls());
      observer.observe(this.track().nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
      this.updateControls();
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    });
  }

  openLetter(event: MouseEvent, letter: HTMLElement): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (this.opening()) return;
    this.opening.set(true);
    window.setTimeout(() => {
      location.hash = letter.id;
      letter.scrollIntoView();
      letter.focus({ preventScroll: true });
      this.opening.set(false);
    }, this.reducedMotion.matches ? 0 : 320);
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
