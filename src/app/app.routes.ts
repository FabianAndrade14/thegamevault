import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [

  {
    path: 'login',

    loadComponent: () =>
      import('./features/auth/login/login.component')
        .then(m => m.Login)
  },

  {
    path: 'dashboard',

    canActivate: [
      authGuard
    ],

    loadComponent: () =>
      import('./features/dashboard/dashboard.component')
        .then(m => m.Dashboard)
  },

  {
    path: 'search',

    canActivate: [
      authGuard
    ],

    loadComponent: () =>
      import('./features/search/search.component')
        .then(m => m.SearchComponent)
  },

  {
    path: 'game/:id/edit',
    canActivate: [authGuard],
    loadComponent: () => import('./features/games/game-edit/game-edit.component')
      .then(m => m.GameEditComponent)
  },
  {
    path: 'game/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/games/game-detail/game-detail.component')
      .then(m => m.GameDetailComponent)
  },

  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'dashboard'
  },

  {
    path: '**',
    redirectTo: 'dashboard'
  }

];