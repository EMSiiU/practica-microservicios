import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MockStoreService } from '../mocks/mock-store.service';
import { CrearProductoRequest, Producto } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly http = inject(HttpClient);
  private readonly mockStore = inject(MockStoreService);

  private readonly _cache = signal<{ items: Producto[]; fetchedAt: number } | null>(null);
  private readonly cacheTtlMs = 20_000;

  getCachedProductos(): Producto[] | null {
    const entry = this._cache();
    if (!entry) return null;
    if (Date.now() - entry.fetchedAt > this.cacheTtlMs) return null;
    return entry.items;
  }

  invalidateCache(): void {
    this._cache.set(null);
  }

  getProductos(forceRefresh = false): Observable<Producto[]> {
    const cached = !forceRefresh ? this.getCachedProductos() : null;
    if (cached) {
      return of(cached);
    }

    const req$ = environment.useMocks
      ? this.mockStore.getProductos()
      : this.http.get<Producto[]>(`${environment.apiUrls.productos}/api/productos`);

    return req$.pipe(
      tap((items) => this._cache.set({ items, fetchedAt: Date.now() }))
    );
  }

  getProducto(id: number): Observable<Producto> {
    if (environment.useMocks) {
      return this.mockStore.getProducto(id);
    }
    return this.http.get<Producto>(`${environment.apiUrls.productos}/api/productos/${id}`);
  }

  crearProducto(payload: CrearProductoRequest): Observable<Producto> {
    return this.http
      .post<Producto>(`${environment.apiUrls.productos}/api/productos`, payload)
      .pipe(tap(() => this.invalidateCache()));
  }
}
