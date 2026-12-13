import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/home.page').then((m) => m.HomePage) },
  { path: 'read/:sid/:cid', loadComponent: () => import('./features/reader.page').then((m) => m.ReaderPage) },
  { path: 'page/:id', loadComponent: () => import('./features/static.page').then((m) => m.StaticPage) },
  { path: 'practice', loadComponent: () => import('./features/practice.page').then((m) => m.PracticePage) },
  { path: 'wrong-book', redirectTo: 'practice' },
  { path: 'drill', redirectTo: 'practice' },
  { path: '**', redirectTo: '' },
];
