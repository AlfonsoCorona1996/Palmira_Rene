import { Component, computed, input, OnInit, signal } from '@angular/core';
import { database, eventDocument, GuestPass } from './guest-pass';

type PersonalPass = Extract<GuestPass, { status: 'personal' }>;
const firestore = 'https://firestore.googleapis.com/v1/';

@Component({
  selector: 'app-rsvp',
  standalone: true,
  template: `
    @if (phase() === 'loading') {
      <p role="status">Consultando tu respuesta…</p>
    } @else if (phase() === 'unavailable') {
      <p role="alert">{{ error() }}</p>
      <button class="text-link pass-retry" type="button" (click)="load()">Volver a consultar</button>
    } @else if (phase() === 'saved') {
      <p role="status">{{ count() === 0 ? 'Gracias por avisarnos que no podrás acompañarnos.' :
        'Asistencia confirmada para ' + count() + (count() === 1 ? ' persona.' : ' personas.') }}</p>
      <button type="button" class="text-link pass-retry" (click)="phase.set('editing')">Cambiar respuesta</button>
    } @else {
      <form class="rsvp-form" (submit)="$event.preventDefault(); save()">
        <label for="rsvp-count">¿Cuántas personas asistirán?</label>
        <select #places id="rsvp-count" name="asistentes" required [disabled]="phase() === 'saving'"
          (change)="count.set(places.value === '' ? null : +places.value)">
          <option value="" disabled [selected]="count() === null">Selecciona una opción</option>
          @for (n of options(); track n) {
            <option [value]="n" [selected]="count() === n">{{ n }} {{ n === 1 ? 'persona' : 'personas' }}</option>
          }
          <option value="0" [selected]="count() === 0">No asistiré</option>
        </select>
        @if (error()) { <p class="rsvp-error" role="alert">{{ error() }}</p> }
        <button type="submit" class="rsvp-submit" [disabled]="phase() === 'saving'">
          {{ phase() === 'saving' ? 'Guardando…' : 'Enviar respuesta' }}
        </button>
      </form>
    }
  `
})
export class RsvpComponent implements OnInit {
  readonly pass = input.required<PersonalPass>();
  readonly options = computed(() => Array.from({ length: this.pass().passes }, (_, i) => i + 1));
  readonly count = signal<number | null>(null);
  readonly error = signal('');
  readonly phase = signal<'loading' | 'unavailable' | 'editing' | 'saving' | 'saved'>('loading');
  private version: string | null = null;

  private get activityPath(): string {
    return eventDocument + '/guestActivity/' + encodeURIComponent(this.pass().id);
  }

  ngOnInit(): void { void this.load(); }

  async load(): Promise<void> {
    this.phase.set('loading');
    this.error.set('');
    try {
      const res = await fetch(firestore + this.activityPath, {
        cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000)
      });
      if (!res.ok && res.status !== 404) throw new Error();
      const doc = res.ok ? await res.json() : null;
      this.version = doc?.updateTime ?? null;
      const status = doc?.fields?.rsvpStatus?.stringValue;
      const count = Number(doc?.fields?.attendingCount?.integerValue);
      const saved = status === 'declined' || (status === 'attending' && Number.isInteger(count) && count >= 1 && count <= this.pass().passes);
      this.count.set(status === 'declined' ? 0 : saved ? count : null);
      this.phase.set(saved ? 'saved' : 'editing');
    } catch {
      this.error.set('No pudimos consultar tu respuesta. Inténtalo de nuevo.');
      this.phase.set('unavailable');
    }
  }

  async save(): Promise<void> {
    if (this.phase() !== 'editing') return;
    const count = this.count();
    if (count === null || !Number.isInteger(count) || count < 0 || count > this.pass().passes) return;
    const answer = count === 0 ? 'declined' : 'attending';
    this.phase.set('saving');
    this.error.set('');
    try {
      const response = await fetch(firestore + database + '/documents:commit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({ writes: [{
          update: { name: this.activityPath, fields: { rsvpStatus: { stringValue: answer }, attendingCount: { integerValue: String(count) } } },
          updateMask: { fieldPaths: ['rsvpStatus', 'attendingCount'] },
          updateTransforms: (this.version ? ['rsvpUpdatedAt'] : ['viewedAt', 'rsvpUpdatedAt'])
            .map(fieldPath => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })),
          currentDocument: this.version ? { updateTime: this.version } : { exists: false }
        }] })
      });
      if (!response.ok) {
        const code = (await response.json()).error?.status;
        if (['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'NOT_FOUND', 'ABORTED'].includes(code)) {
          this.error.set('La respuesta cambió. Consulta la versión guardada antes de modificarla.');
          this.phase.set('unavailable');
          return;
        }
        throw new Error();
      }
      const result = await response.json();
      this.version = result.writeResults[0].updateTime;
      this.phase.set('saved');
    } catch {
      this.error.set('No pudimos confirmar el envío. Vuelve a intentarlo.');
      this.phase.set('editing');
    }
  }
}
