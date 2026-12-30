import { Timestamp } from '@angular/fire/firestore';

export type GameStatus = 'WISHLIST' | 'OWNED';
export type GameFormat = 'PHYSICAL' | 'DIGITAL';
export type GameCondition = 'SEALED' | 'CIB' | 'LOOSE';
export type GamePriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface VaultGame {
  id?: string;
  rawgId: number;
  name: string;
  normalizedName?: string;
  coverUrl: string | null;
  releaseDate: string | null;
  platformName: string;
  status: GameStatus;
  format: GameFormat;
  condition?: GameCondition | null;
  priority?: GamePriority | null;
  targetPrice?: number | null;
  purchasePrice?: number | null;
  region?: string | null;
  purchaseUrl?: string | null;
  notes?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  purchasedAt?: Timestamp | null;
}

export type GameChanges = Partial<Pick<VaultGame,
  'name' | 'platformName' | 'coverUrl' | 'releaseDate' | 'status' |
  'format' | 'condition' | 'priority' | 'targetPrice' | 'purchasePrice' |
  'region' | 'purchaseUrl' | 'notes' | 'purchasedAt'>>;
