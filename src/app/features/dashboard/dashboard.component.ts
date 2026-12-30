import {
  Component,
  inject
} from '@angular/core';

import {
  AsyncPipe
} from '@angular/common';

import {
  BehaviorSubject,
  combineLatest,
  catchError,
  EMPTY,
  map,
  shareReplay,
  tap
} from 'rxjs';

import {
  AuthService
} from '../../core/services/auth.service';

import {
  VaultService
} from '../../core/services/vault.service';

import {
  Router,
  RouterLink
} from '@angular/router';

import {
  VaultGame
} from '../../core/models/vault-game.model';


import { normalizeGameText } from '../../core/utils/game-utils';

type LibraryFilter =
  | 'ALL'
  | 'WISHLIST'
  | 'OWNED';


type ViewMode =
  | 'GRID'
  | 'LIST';


type SortOption =
  | 'NAME_ASC'
  | 'NAME_DESC'
  | 'RELEASE_DESC'
  | 'RELEASE_ASC'
  | 'PLATFORM';


@Component({
  selector: 'app-dashboard',

  standalone: true,

  imports: [
    AsyncPipe,
    RouterLink
  ],

  templateUrl: './dashboard.html',

  styleUrl: './dashboard.scss'
})
export class Dashboard {

  // ========================================
  // SERVICIOS
  // ========================================

  readonly authService =
    inject(AuthService);

  private readonly vaultService =
    inject(VaultService);

  private readonly router =
    inject(Router);


  // ========================================
  // FIRESTORE
  // ========================================

  collectionLoading = true;
  collectionError = '';
  readonly games$ = this.vaultService.getGames().pipe(
    tap(() => { this.collectionLoading = false; }),
    catchError(() => {
      this.collectionLoading = false;
      this.collectionError = 'No se pudo cargar tu colección. Comprueba la conexión y recarga la página.';
      return EMPTY;
    }),
    shareReplay({ bufferSize: 1, refCount: true })
  );


  // ========================================
  // ESTADO DE LA INTERFAZ
  // ========================================

  libraryFilter: LibraryFilter =
    'WISHLIST';

  viewMode: ViewMode = this.readPreference('vault-view') === 'LIST' ? 'LIST' : 'GRID';

  sortOption: SortOption = this.validSort(this.readPreference('vault-sort'));
  collectionQuery = '';
  private readonly collectionQuerySubject = new BehaviorSubject<string>('');

  platformFilter =
    'ALL';


  private readonly libraryFilterSubject =
    new BehaviorSubject<LibraryFilter>(
      this.libraryFilter
    );

  private readonly sortSubject =
    new BehaviorSubject<SortOption>(
      this.sortOption
    );

  private readonly platformFilterSubject =
    new BehaviorSubject<string>(
      this.platformFilter
    );


  // ========================================
  // CONTADORES
  // ========================================

  readonly gameCounts$ =
    this.games$.pipe(

      map(games => ({

        all:
          games.length,

        wishlist:
          games.filter(
            game =>
              game.status === 'WISHLIST'
          ).length,

        owned:
          games.filter(
            game =>
              game.status === 'OWNED'
          ).length

      }))

    );


  // ========================================
  // PLATAFORMAS DISPONIBLES
  // ========================================

  readonly platforms$ =
    this.games$.pipe(

      map(games => {

        const platforms =
          new Set<string>();


        for (const game of games) {

          if (game.platformName) {

            platforms.add(
              game.platformName
            );

          }

        }


        return Array
          .from(platforms)
          .sort(
            (a, b) =>
              a.localeCompare(b)
          );

      })

    );


  // ========================================
  // FILTRADO + ORDENAMIENTO
  // ========================================

  readonly filteredGames$ =
    combineLatest([

      this.games$,

      this.libraryFilterSubject,

      this.platformFilterSubject,

      this.sortSubject,
      this.collectionQuerySubject

    ]).pipe(

      map(
        ([
          games,
          libraryFilter,
          platformFilter,
          sortOption,
          collectionQuery
        ]) => {

          let result =
            [...games];


          // STATUS

          if (
            libraryFilter !== 'ALL'
          ) {

            result =
              result.filter(
                game =>
                  game.status ===
                  libraryFilter
              );

          }


          // PLATAFORMA

          if (
            platformFilter !== 'ALL'
          ) {

            result =
              result.filter(
                game =>
                  game.platformName ===
                  platformFilter
              );

          }


          if (collectionQuery) {
            result = result.filter(game => normalizeGameText(game.name).includes(collectionQuery));
          }

          // ORDENAMIENTO

          result.sort(
            (a, b) =>
              this.compareGames(
                a,
                b,
                sortOption
              )
          );


          return result;

        }
      )

    );



  saveMessage = '';

  saveError = '';


  // ========================================
  // ACTUALIZAR
  // ========================================

  updatingGameId: string | null =
    null;


  // ========================================
  // ELIMINAR
  // ========================================

  deletingGameId: string | null =
    null;


  // ========================================
  // IMÁGENES
  // ========================================

  profileImageFailed = false;

  savedImageErrors =
    new Set<number>();


  // ========================================
  // FILTROS
  // ========================================

  setLibraryFilter(
    filter: LibraryFilter
  ): void {

    this.libraryFilter =
      filter;

    this.libraryFilterSubject
      .next(filter);

  }


  setViewMode(
    mode: ViewMode
  ): void {

    this.viewMode = mode;
    this.writePreference('vault-view', mode);

  }


  setSortOption(
    value: string
  ): void {

    const sortOption = this.validSort(value);
    this.writePreference('vault-sort', sortOption);

    this.sortOption =
      sortOption;

    this.sortSubject
      .next(sortOption);

  }


  setCollectionQuery(value: string): void {
    this.collectionQuery = value;
    this.collectionQuerySubject.next(normalizeGameText(value));
  }

  private readPreference(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  private writePreference(key: string, value: string): void {
    try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
  }

  private validSort(value: string | null): SortOption {
    return value === 'NAME_DESC' || value === 'RELEASE_DESC' || value === 'RELEASE_ASC' || value === 'PLATFORM'
      ? value : 'NAME_ASC';
  }

  setPlatformFilter(
    value: string
  ): void {

    this.platformFilter =
      value;

    this.platformFilterSubject
      .next(value);

  }


  // ========================================
  // ORDENAMIENTO
  // ========================================

  private compareGames(
    a: VaultGame,
    b: VaultGame,
    sortOption: SortOption
  ): number {

    switch (sortOption) {

      case 'NAME_ASC':

        return a.name.localeCompare(
          b.name
        );


      case 'NAME_DESC':

        return b.name.localeCompare(
          a.name
        );


      case 'PLATFORM':

        return (
          a.platformName.localeCompare(
            b.platformName
          ) ||
          a.name.localeCompare(
            b.name
          )
        );


      case 'RELEASE_DESC':

        return this.compareDates(
          a,
          b,
          true
        );


      case 'RELEASE_ASC':

        return this.compareDates(
          a,
          b,
          false
        );


      default:

        return 0;

    }

  }


  private compareDates(
    a: VaultGame,
    b: VaultGame,
    descending: boolean
  ): number {

    const rawA = Date.parse(a.releaseDate ?? '');
    const rawB = Date.parse(b.releaseDate ?? '');
    const dateA = Number.isFinite(rawA) ? rawA : null;
    const dateB = Number.isFinite(rawB) ? rawB : null;


    // Juegos sin fecha al final.

    if (
      dateA === null &&
      dateB === null
    ) {

      return a.name.localeCompare(
        b.name
      );

    }


    if (dateA === null) {

      return 1;

    }


    if (dateB === null) {

      return -1;

    }


    return (descending ? dateB - dateA : dateA - dateB) || a.name.localeCompare(b.name);

  }

  // ========================================
  // WISHLIST / OWNED
  // ========================================

  async onPurchasedChange(
    game: VaultGame,
    event: Event
  ): Promise<void> {

    if (!game.id) {
      return;
    }


    const input =
      event.target as HTMLInputElement;

    const checked = input.checked;
    if (checked && game.status === 'WISHLIST') {
      input.checked = false;
      await this.router.navigate(['/game', game.id, 'edit'], { queryParams: { purchase: 1 } });
      return;
    }


    if (
      this.updatingGameId !== null
    ) {

      input.checked =
        game.status === 'OWNED';

      return;

    }


    this.updatingGameId =
      game.id;

    this.saveMessage = '';

    this.saveError = '';


    try {

      await this.vaultService
        .updateGameStatus(

          game.id,

          checked
            ? 'OWNED'
            : 'WISHLIST'

        );


      this.saveMessage =
        checked
          ? `${game.name} marcado como comprado.`
          : `${game.name} volvió a tu Wishlist.`;

    } catch (error) {

      console.error(
        'Error actualizando juego:',
        error
      );


      input.checked =
        game.status === 'OWNED';


      this.saveError =
        'No fue posible actualizar el juego.';

    } finally {

      this.updatingGameId =
        null;

    }

  }


  // ========================================
  // ELIMINAR
  // ========================================

  async deleteGame(
    game: VaultGame
  ): Promise<void> {

    if (!game.id) {
      return;
    }


    const confirmed =
      window.confirm(
        `¿Seguro que quieres eliminar "${game.name}"?`
      );


    if (!confirmed) {
      return;
    }


    this.deletingGameId =
      game.id;

    this.saveMessage = '';

    this.saveError = '';


    try {

      await this.vaultService
        .deleteGame(game.id);


      this.saveMessage =
        `${game.name} fue eliminado.`;

    } catch (error) {

      console.error(
        'Error eliminando juego:',
        error
      );

      this.saveError =
        'No fue posible eliminar el juego.';

    } finally {

      this.deletingGameId =
        null;

    }

  }


  // ========================================
  // LOGOUT
  // ========================================

  async logout(): Promise<void> {

    await this.authService
      .logout();

    await this.router.navigate([
      '/login'
    ]);

  }


  // ========================================
  // IMÁGENES
  // ========================================

  onProfileImageError(): void {

    this.profileImageFailed =
      true;

  }


  getInitial(
    name: string | null
  ): string {

    return name
      ?.trim()
      .charAt(0)
      .toUpperCase() || 'U';

  }

  onSavedImageError(
    gameId: number
  ): void {

    this.savedImageErrors
      .add(gameId);

  }


  hasSavedImageError(
    gameId: number
  ): boolean {

    return this.savedImageErrors
      .has(gameId);

  }

}