import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { CarritoService } from './carrito.service';
import { PedidosService } from './pedidos.service';
import { ProductosService } from './productos.service';

export type PrefetchTarget = 'catalogo' | 'carrito' | 'pedidos' | 'rastreo' | 'vendedor';

@Injectable({ providedIn: 'root' })
export class PrefetchService {
  private readonly auth = inject(AuthService);
  private readonly productos = inject(ProductosService);
  private readonly pedidos = inject(PedidosService);
  private readonly carrito = inject(CarritoService);

  private readonly lastRun = new Map<string, number>();
  private readonly cooldownMs = 8_000;

  private shouldRun(key: string): boolean {
    const now = Date.now();
    const prev = this.lastRun.get(key) ?? 0;
    if (now - prev < this.cooldownMs) {
      return false;
    }
    this.lastRun.set(key, now);
    return true;
  }

  prefetchRoute(target: PrefetchTarget): void {
    if (!this.shouldRun(`route:${target}`)) {
      return;
    }

    const user = this.auth.user();

    switch (target) {
      case 'catalogo':
        this.productos.getProductos().subscribe({ error: () => {} });
        break;

      case 'carrito':
        this.productos.getProductos().subscribe({ error: () => {} });
        if (user) {
          this.carrito.loadCarrito(user.id).subscribe({ error: () => {} });
        }
        break;

      case 'pedidos':
        this.productos.getProductos().subscribe({ error: () => {} });
        if (user) {
          this.pedidos.getPedidosUsuario(user.id).subscribe({ error: () => {} });
        }
        break;

      case 'rastreo':
        if (user) {
          this.pedidos.getPedidosUsuario(user.id).subscribe({ error: () => {} });
        }
        break;

      case 'vendedor':
        this.productos.getProductos().subscribe({ error: () => {} });
        if (user?.rol === 'admin') {
          this.pedidos.getTodosPedidos().subscribe({ error: () => {} });
        }
        break;
    }
  }
}
