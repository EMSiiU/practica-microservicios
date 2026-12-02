import { Injectable, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MockStoreService } from '../mocks/mock-store.service';
import {
  CrearPedidoRequest,
  EstadoPedido,
  PagarPedidoRequest,
  Pedido,
  ResultadoSimulado,
} from '../models/api.models';
import { AuthService } from './auth.service';

export interface PagarPedidoResponse {
  status: 200 | 202;
  body: Pedido;
}

@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);
  private readonly mockStore = inject(MockStoreService);
  private readonly auth = inject(AuthService);

  readonly pedidoActivo = signal<Pedido | null>(null);
  readonly pending202 = signal(false);

  private readonly _pedidosCache = signal<{
    userId: number;
    items: Pedido[];
    fetchedAt: number;
  } | null>(null);

  constructor() {
    effect(() => {
      if (!this.auth.user()) {
        this.pedidoActivo.set(null);
        this.pending202.set(false);
        this._pedidosCache.set(null);
      }
    });
  }

  getCachedPedidosUsuario(usuarioId: number): Pedido[] | null {
    const entry = this._pedidosCache();
    if (!entry || entry.userId !== usuarioId) return null;
    return entry.items;
  }

  setPedidoActivo(pedido: Pedido | null): void {
    this.pedidoActivo.set(pedido);
    this.pending202.set(pedido?.estado_pago === 'en_proceso');
  }

  clearPedidoActivo(): void {
    this.pedidoActivo.set(null);
    this.pending202.set(false);
  }

  crearPedido(payload: CrearPedidoRequest): Observable<Pedido> {
    const uid = this.auth.user()?.id;
    if (!uid) {
      return throwError(() => ({
        codigo: 'NO_AUTENTICADO',
        mensaje: 'Debes iniciar sesión para crear un pedido.',
      }));
    }

    const req$ = environment.useMocks
      ? this.mockStore.crearPedido(uid, payload)
      : this.http.post<Pedido>(`${environment.apiUrls.pedidos}/api/pedidos`, payload);

    return req$.pipe(tap(() => this._pedidosCache.set(null)));
  }

  pagarPedido(
    pedidoId: number,
    resultadoSimulado: ResultadoSimulado,
    simularRespuesta202 = false
  ): Observable<PagarPedidoResponse> {
    if (environment.useMocks) {
      return this.mockStore
        .pagarPedido(pedidoId, resultadoSimulado, simularRespuesta202)
        .pipe(tap(() => this._pedidosCache.set(null)));
    }

    const body: PagarPedidoRequest = { resultado_simulado: resultadoSimulado };
    return this.http
      .post<Pedido>(`${environment.apiUrls.pedidos}/api/pedidos/${pedidoId}/pagar`, body, {
        observe: 'response',
      })
      .pipe(
        map((resp) => ({
          status: resp.status === 202 ? (202 as const) : (200 as const),
          body: resp.body as Pedido,
        })),
        tap(() => this._pedidosCache.set(null))
      );
  }

  getPedidosUsuario(usuarioId: number): Observable<Pedido[]> {
    const req$ = environment.useMocks
      ? this.mockStore.getPedidosUsuario(usuarioId)
      : this.http.get<Pedido[]>(
          `${environment.apiUrls.pedidos}/api/pedidos/usuario/${usuarioId}`
        );

    return req$.pipe(
      tap((items) => this._pedidosCache.set({ userId: usuarioId, items, fetchedAt: Date.now() }))
    );
  }

  getTodosPedidos(): Observable<Pedido[]> {
    return this.http.get<Pedido[]>(`${environment.apiUrls.pedidos}/api/pedidos`);
  }

  actualizarEstado(pedidoId: number, estado: EstadoPedido): Observable<Pedido> {
    return this.http
      .patch<Pedido>(`${environment.apiUrls.pedidos}/api/pedidos/${pedidoId}/estado`, { estado })
      .pipe(tap(() => this._pedidosCache.set(null)));
  }
}
