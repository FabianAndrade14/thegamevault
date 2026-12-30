import { Injectable, inject } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import {
  Firestore, CollectionReference, DocumentData, Timestamp,
  addDoc, collection, collectionData, deleteDoc, doc, docData,
  getDocFromServer, getDocsFromServer, serverTimestamp, updateDoc
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { GameChanges, GameStatus, VaultGame } from '../models/vault-game.model';
import { hasSameGame, normalizeGameText } from '../utils/game-utils';

@Injectable({ providedIn: 'root' })
export class VaultService {
  private readonly firestore = inject(Firestore);
  private readonly auth = inject(Auth);

  private getCurrentUserId(): string {
    const uid = this.auth.currentUser?.uid;
    if (!uid) throw new Error('USER_NOT_AUTHENTICATED');
    return uid;
  }

  private getGamesCollection() {
    return collection(this.firestore, 'users', this.getCurrentUserId(), 'games');
  }

  private gameRef(gameId: string) {
    if (!gameId || gameId.includes('/')) throw new Error('GAME_NOT_FOUND');
    return doc(this.getGamesCollection(), gameId);
  }

  getGames(): Observable<VaultGame[]> {
    return collectionData(this.getGamesCollection(), { idField: 'id' }) as Observable<VaultGame[]>;
  }

  getGameById(gameId: string): Observable<VaultGame | undefined> {
    return docData(this.gameRef(gameId), { idField: 'id' }) as Observable<VaultGame | undefined>;
  }

  async loadGame(gameId: string): Promise<VaultGame | undefined> {
    const snap = await getDocFromServer(this.gameRef(gameId));
    return snap.exists() ? { ...(snap.data() as VaultGame), id: snap.id } : undefined;
  }

  // Check the complete small personal library on the server, including legacy documents.
  // This is a client validation, not a transactional uniqueness constraint.
  private async existsIn(
    games: CollectionReference<DocumentData>,
    name: string, platformName: string, excludeId?: string
  ): Promise<boolean> {
    const snapshot = await getDocsFromServer(games);
    return snapshot.docs.some(item => item.id !== excludeId
      && hasSameGame(item.data() as VaultGame, { name, platformName }));
  }

  async gameExists(name: string, platformName: string, excludeId?: string): Promise<boolean> {
    return this.existsIn(this.getGamesCollection(), name, platformName, excludeId);
  }

  async addGame(game: VaultGame): Promise<string> {
    const games = this.getGamesCollection();
    const name = game.name.trim();
    const platformName = game.platformName.trim();
    if (!normalizeGameText(name) || !normalizeGameText(platformName)) throw new Error('INVALID_GAME');
    if (await this.existsIn(games, name, platformName)) throw new Error('GAME_ALREADY_EXISTS');
    const { id, ...data } = game;
    const reference = await addDoc(games, {
      ...data, name, platformName, normalizedName: normalizeGameText(name),
      createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    return reference.id;
  }

  async updateGame(gameId: string, changes: GameChanges): Promise<void> {
    const reference = this.gameRef(gameId);
    const snapshot = await getDocFromServer(reference);
    if (!snapshot.exists()) throw new Error('GAME_NOT_FOUND');
    const current = snapshot.data() as VaultGame;
    const name = (changes.name ?? current.name).trim();
    const platformName = (changes.platformName ?? current.platformName).trim();
    if (!normalizeGameText(name) || !normalizeGameText(platformName)) throw new Error('INVALID_GAME');
    if (!hasSameGame(current, { name, platformName })
      && await this.existsIn(reference.parent, name, platformName, gameId)) {
      throw new Error('GAME_ALREADY_EXISTS');
    }
    await updateDoc(reference, {
      ...changes, name, platformName, normalizedName: normalizeGameText(name),
      updatedAt: serverTimestamp()
    });
  }

  async updateGameStatus(gameId: string, status: GameStatus): Promise<void> {
    // Keep previously entered purchase details when returning an item to the wishlist.
    const ref = this.gameRef(gameId);
    await updateDoc(ref, {
      status,
      ...(status === 'OWNED' ? { purchasedAt: Timestamp.now() } : {}),
      updatedAt: serverTimestamp()
    });
  }

  async deleteGame(gameId: string): Promise<void> {
    await deleteDoc(this.gameRef(gameId));
  }
}
