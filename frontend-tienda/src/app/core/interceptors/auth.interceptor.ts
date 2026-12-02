import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const TOKEN_STORAGE_KEY = 'tutienda_jwt_token';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const isPublicAuth =
    req.url.includes('/api/usuarios/login') || req.url.includes('/api/usuarios/registro');

  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token && !isPublicAuth && !req.url.endsWith('/health') && auth.isTokenExpired(token)) {
    auth.handleSessionExpired();
    return throwError(
      () =>
        new HttpErrorResponse({
          status: 401,
          error: {
            codigo: 'SESION_EXPIRADA',
            mensaje: 'Tu sesión ha expirado. Vuelve a iniciar sesión.',
          },
        })
    );
  }

  let outgoing = req;
  if (token && !req.headers.has('Authorization') && !req.url.endsWith('/health')) {
    outgoing = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && !isPublicAuth && token) {
        auth.handleSessionExpired();
      }
      return throwError(() => err);
    })
  );
};
