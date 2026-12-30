import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, defer, map, of, startWith, switchMap } from 'rxjs';
import { VaultGame } from '../../../core/models/vault-game.model';
import { VaultService } from '../../../core/services/vault.service';
import { formatCop, isHttpUrl, parseDateInput } from '../../../core/utils/game-utils';

interface DetailState {
  loading: boolean;
  game?: VaultGame;
  error?: string;
}

@Component({
  selector: 'app-game-detail',
  standalone: true,
  imports: [AsyncPipe, RouterLink],
  templateUrl: './game-detail.component.html',
  styleUrl: './game-detail.component.scss'
})
export class GameDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly vault = inject(VaultService);
  failedCover: string | null = null;
  deleting = false;
  actionError = '';

  readonly state$ = this.route.paramMap.pipe(
    switchMap(params => {
      this.failedCover = null;
      this.actionError = '';
      const id = params.get('id') ?? '';
      return defer(() => this.vault.getGameById(id)).pipe(
        map((game): DetailState => ({ loading: false, game })),
        startWith({ loading: true } as DetailState),
        catchError(() => of({ loading: false, error: 'No fue posible consultar el videojuego. Revisa tu conexión.' } as DetailState))
      );
    })
  );

  readonly money = formatCop;
  readonly validLink = isHttpUrl;
  releaseLabel(date: string | null): string {
    const value = date ? parseDateInput(date) : null;
    return value ? value.toLocaleDateString('es-CO', { dateStyle: 'long' }) : 'Sin fecha registrada';
  }
  timestampLabel(timestamp: VaultGame['purchasedAt']): string {
    return timestamp ? timestamp.toDate().toLocaleDateString('es-CO', { dateStyle: 'long' }) : 'Sin registrar';
  }
  conditionLabel(game: VaultGame): string {
    if (game.format === 'DIGITAL') return 'No aplica';
    return game.condition === 'CIB' ? 'Completo en caja (CIB)'
      : game.condition === 'SEALED' ? 'Sellado' : game.condition === 'LOOSE' ? 'Sin caja' : 'Sin registrar';
  }
  priorityLabel(game: VaultGame): string {
    return game.priority === 'HIGH' ? 'Alta' : game.priority === 'MEDIUM' ? 'Media' : game.priority === 'LOW' ? 'Baja' : 'Sin registrar';
  }
  difference(game: VaultGame): number | null {
    return typeof game.targetPrice === 'number' && typeof game.purchasePrice === 'number'
      ? game.targetPrice - game.purchasePrice : null;
  }

  async delete(game: VaultGame): Promise<void> {
    if (!game.id || this.deleting || !window.confirm(`¿Eliminar "${game.name}" (${game.platformName}) de tu bóveda? Esta acción no se puede deshacer.`)) return;
    this.deleting = true;
    this.actionError = '';
    try {
      await this.vault.deleteGame(game.id);
      await this.router.navigate(['/dashboard']);
    } catch {
      this.actionError = 'No fue posible eliminar el videojuego. Inténtalo nuevamente.';
    } finally { this.deleting = false; }
  }
}
