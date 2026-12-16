import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isAuthenticated()) return true;
  router.navigate(['/login']);
  return false;
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const home = router.createUrlTree(['/']);
  if (!auth.isAuthenticated()) return home;
  // Після перезавантаження сторінки є лише токен, тому роль спершу треба отримати з API
  return auth.loadCurrentUser().pipe(
    map((user) => user.role === 'admin' ? true : home),
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) return of(home);
      auth.logout();
      return of(router.createUrlTree(['/login']));
    })
  );
};
