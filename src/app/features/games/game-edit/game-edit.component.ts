import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Timestamp } from '@angular/fire/firestore';
import { catchError, defer, of, switchMap } from 'rxjs';
import { GameChanges, GameCondition, GameFormat, GamePriority, GameStatus, VaultGame } from '../../../core/models/vault-game.model';
import { VaultService } from '../../../core/services/vault.service';
import { isHttpUrl, parseDateInput, toDateInput, normalizeGameText } from '../../../core/utils/game-utils';

const webUrl = (c: AbstractControl) => !c.value || !String(c.value).trim() || isHttpUrl(String(c.value))
  ? null : { url: true };
const calendarDate = (c: AbstractControl) => !c.value || parseDateInput(String(c.value))
  ? null : { date: true };
const validName = (c: AbstractControl) => normalizeGameText(String(c.value ?? '')) ? null : { required: true };
const validPrice = (c: AbstractControl) => c.value === null ||
  (Number.isSafeInteger(c.value) && c.value >= 0 && c.value <= 999999999)
  ? null : { price: true };

@Component({
  selector: 'app-game-edit',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './game-edit.component.html',
  styleUrl: './game-edit.component.scss'
})
export class GameEditComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly vault = inject(VaultService);
  private readonly destroy = inject(DestroyRef);
  game?: VaultGame;
  loading = true;
  loadError = '';
  saveError = '';
  saving = false;
  purchase = false;

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [validName, Validators.maxLength(180)] }),
    platformName: new FormControl('', { nonNullable: true, validators: [validName, Validators.maxLength(100)] }),
    coverUrl: new FormControl('', { nonNullable: true, validators: [webUrl, Validators.maxLength(2048)] }),
    releaseDate: new FormControl('', { nonNullable: true, validators: [calendarDate] }),
    status: new FormControl<GameStatus>('WISHLIST', { nonNullable: true }),
    format: new FormControl<GameFormat>('PHYSICAL', { nonNullable: true }),
    condition: new FormControl<GameCondition | ''>('', { nonNullable: true }),
    priority: new FormControl<GamePriority | ''>('', { nonNullable: true }),
    targetPrice: new FormControl<number | null>(null, { validators: [validPrice] }),
    purchasePrice: new FormControl<number | null>(null, { validators: [validPrice] }),
    purchasedDate: new FormControl('', { nonNullable: true, validators: [calendarDate] }),
    region: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(80)] }),
    purchaseUrl: new FormControl('', { nonNullable: true, validators: [webUrl, Validators.maxLength(2048)] }),
    notes: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(4000)] })
  });

  readonly platformSuggestions = [
    'PlayStation 5', 'PlayStation 4', 'PlayStation 3', 'PlayStation 2', 'PlayStation',
    'PS Vita', 'PSP', 'Nintendo Switch 2', 'Nintendo Switch', 'Nintendo 3DS',
    'Nintendo DS', 'Wii U', 'Wii', 'GameCube', 'Nintendo 64', 'SNES', 'NES',
    'Game Boy', 'Game Boy Advance', 'Xbox Series S/X', 'Xbox One', 'Xbox 360', 'Xbox', 'PC'
  ];

  constructor() {
    this.route.paramMap.pipe(
      switchMap(params => {
        this.loading = true;
        this.game = undefined;
        this.loadError = '';
        this.saveError = '';
        this.purchase = this.route.snapshot.queryParamMap.get('purchase') === '1';
        return defer(() => this.vault.loadGame(params.get('id') ?? '')).pipe(
          catchError(() => {
            this.loadError = 'No fue posible cargar el registro. Revisa tu conexión e inténtalo nuevamente.';
            return of(undefined);
          })
        );
      }),
      takeUntilDestroyed(this.destroy)
    ).subscribe(game => {
      this.loading = false;
      if (!game) {
        if (!this.loadError) this.loadError = 'El videojuego ya no existe en tu colección.';
        return;
      }
      this.game = game;
      const acquired = game.purchasedAt ? toDateInput(game.purchasedAt.toDate()) : '';
      this.form.reset({
        name: game.name,
        platformName: game.platformName,
        coverUrl: game.coverUrl ?? '',
        releaseDate: game.releaseDate ?? '',
        status: this.purchase ? 'OWNED' : game.status,
        format: game.format,
        condition: game.condition ?? '',
        priority: game.priority ?? '',
        targetPrice: game.targetPrice ?? null,
        purchasePrice: game.purchasePrice ?? null,
        purchasedDate: this.purchase ? toDateInput(new Date()) : acquired,
        region: game.region ?? '',
        purchaseUrl: game.purchaseUrl ?? '',
        notes: game.notes ?? ''
      });
    });
  }

  setStatus(): void {
    if (this.form.controls.status.value === 'OWNED'
        && this.game?.status !== 'OWNED' && !this.form.controls.purchasedDate.value) {
      this.form.controls.purchasedDate.setValue(toDateInput(new Date()));
    }
  }

  async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.saving || !this.game?.id) return;
    if (this.form.invalid) {
      this.saveError = 'Revisa los campos señalados antes de guardar.';
      return;
    }
    this.saving = true;
    this.saveError = '';
    const id = this.game.id;
    const value = this.form.getRawValue();
    const purchased = value.purchasedDate ? parseDateInput(value.purchasedDate) : null;
    const changes: GameChanges = {
      name: value.name.trim(), platformName: value.platformName.trim(),
      coverUrl: value.coverUrl.trim() || null, releaseDate: value.releaseDate || null,
      status: value.status, format: value.format,
      condition: value.format === 'PHYSICAL' ? value.condition || null : null,
      priority: value.priority || null,
      targetPrice: value.targetPrice, purchasePrice: value.purchasePrice,
      purchasedAt: purchased ? Timestamp.fromDate(purchased) : null,
      region: value.region.trim() || null, purchaseUrl: value.purchaseUrl.trim() || null,
      notes: value.notes.trim() || null
    };
    try {
      await this.vault.updateGame(id, changes);
      await this.router.navigate(['/game', id]);
    } catch (error) {
      this.saveError = error instanceof Error && error.message === 'GAME_ALREADY_EXISTS'
        ? 'Ya tienes un registro con ese nombre y plataforma.'
        : 'No se pudo guardar. Tus cambios siguen en el formulario; comprueba la conexión.';
    } finally { this.saving = false; }
  }
}
