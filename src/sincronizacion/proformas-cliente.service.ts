import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface ResultadoEnvio {
  ok: boolean;
  error?: string;
  /**
   * true: proformas no respondió (ngrok caído, máquina apagada…). El cambio en la web sigue adelante.
   * false con ok=false: proformas RECHAZÓ el cambio (p. ej. la categoría la usan repuestos allá).
   */
  sinConexion?: boolean;
}

export type TipoCatalogo = 'categoria' | 'marca';

/**
 * Envía al sistema de proformas lo que se cambia en el panel de la web: repuestos (crear, editar,
 * eliminar), categorías y marcas (crear, renombrar, eliminar).
 * El stock no viaja en este sentido: lo controla el kárdex de proformas.
 * Se activa definiendo PROFORMAS_SYNC_URL (y SYNC_API_KEY) en el .env; tras cambiar el .env hay que
 * reiniciar el backend (las variables se leen al arrancar).
 */
@Injectable()
export class ProformasClienteService {
  private readonly logger = new Logger(ProformasClienteService.name);

  /** true si la sincronización con proformas está configurada */
  get activa() {
    return Boolean(process.env.PROFORMAS_SYNC_URL?.trim() && process.env.SYNC_API_KEY?.trim());
  }

  constructor(private prisma: PrismaService) {}

  async enviarRepuesto(id: string, skuAnterior?: string): Promise<ResultadoEnvio> {
    if (!this.activa) return { ok: true };

    const repuesto = await this.prisma.repuesto.findUnique({
      where: { id },
      include: { categoria: true, marcas: true },
    });
    if (!repuesto) return { ok: false, error: 'El repuesto no existe' };

    const resultado = await this.post(null, `el repuesto ${repuesto.sku}`, {
      sku: repuesto.sku,
      sku_anterior: skuAnterior && skuAnterior !== repuesto.sku ? skuAnterior : undefined,
      nombre: repuesto.nombre,
      // Las notas viven en proformas y la web no las guarda: solo se mandan si se escribieron en el
      // panel. Si se mandara vacía, proformas borraría sus notas al editar el precio o las fotos.
      ...(repuesto.descripcion?.trim() && { descripcion: repuesto.descripcion }),
      precio: Number(repuesto.precio),
      categoria: repuesto.categoria.nombre,
      marcas: repuesto.marcas.map((m) => m.nombre),
      imagenes: repuesto.imagenes,
    });

    // Proformas responde con el código cliente (lo genera si el repuesto no tenía): es el que se publica
    const codigoCliente = resultado.datos?.codigo_cliente;
    if (resultado.ok && typeof codigoCliente === 'string' && codigoCliente.trim() && codigoCliente !== repuesto.codigoCliente) {
      await this.prisma.repuesto.update({ where: { id }, data: { codigoCliente: codigoCliente.trim() } });
    }
    const { datos: _datos, ...envio } = resultado;
    return envio;
  }

  /** El repuesto se eliminó en la web: en proformas queda inactivo (conserva su historial de kárdex) */
  eliminarRepuesto(sku: string): Promise<ResultadoEnvio> {
    if (!this.activa) return Promise.resolve({ ok: true });
    return this.post('repuesto_eliminar', `la eliminación de ${sku}`, { sku });
  }

  /**
   * Categoría o marca creada, renombrada o eliminada en la web.
   *   guardar:  crea, renombra (nombreAnterior) o reactiva en proformas
   *   eliminar: en proformas queda inactiva (rechaza si la usan repuestos activos)
   */
  enviarCatalogo(
    tipo: TipoCatalogo,
    accion: 'guardar' | 'eliminar',
    nombre: string,
    extra: { nombreAnterior?: string; descripcion?: string | null } = {},
  ): Promise<ResultadoEnvio> {
    if (!this.activa) return Promise.resolve({ ok: true });
    return this.post('catalogo', tipo === 'marca' ? `la marca ${nombre}` : `la categoría ${nombre}`, {
      tipo,
      accion,
      nombre,
      ...(extra.nombreAnterior && extra.nombreAnterior !== nombre && { nombre_anterior: extra.nombreAnterior }),
      ...(extra.descripcion !== undefined && { descripcion: extra.descripcion }),
    });
  }

  private async post(
    recurso: string | null,
    que: string,
    cuerpo: object,
  ): Promise<ResultadoEnvio & { datos?: Record<string, unknown> }> {
    const url = new URL(process.env.PROFORMAS_SYNC_URL!.trim());
    if (recurso) url.searchParams.set('recurso', recurso);

    try {
      const respuesta = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-clave-sincronizacion': process.env.SYNC_API_KEY!.trim(),
          // El sistema de proformas está detrás de ngrok: evita su página de aviso
          'ngrok-skip-browser-warning': '1',
        },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(10_000),
      });
      if (respuesta.ok) {
        const datos = (await respuesta.json().catch(() => ({}))) as Record<string, unknown>;
        return { ok: true, datos };
      }

      const datos = (await respuesta.json().catch(() => ({}))) as { error?: string; message?: string };
      const mensaje = datos.error ?? datos.message ?? `Proformas respondió ${respuesta.status}`;
      // 5xx o páginas de error de ngrok (sistema apagado): no es un rechazo, es falta de conexión
      if (respuesta.status >= 500 || (!datos.error && !datos.message)) {
        this.logger.warn(`Proformas no pudo procesar ${que}: ${mensaje}`);
        return { ok: false, error: 'El sistema de proformas no responde', sinConexion: true };
      }
      return { ok: false, error: mensaje, sinConexion: false };
    } catch (e) {
      this.logger.warn(`No se pudo enviar ${que} a proformas: ${(e as Error).message}`);
      return { ok: false, error: 'El sistema de proformas no responde', sinConexion: true };
    }
  }
}
