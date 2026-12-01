import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface ResultadoEnvio {
  ok: boolean;
  error?: string;
}

/**
 * Envía al sistema de proformas los repuestos creados o editados en el panel de la web.
 * Solo datos de catálogo: el stock lo controla el kárdex de proformas y no viaja en este sentido.
 * Se activa definiendo PROFORMAS_SYNC_URL (y SYNC_API_KEY) en el .env; tras cambiar el .env hay que
 * reiniciar el backend (las variables se leen al arrancar).
 */
@Injectable()
export class ProformasClienteService {
  private readonly logger = new Logger(ProformasClienteService.name);

  /** true si la sincronización con proformas está configurada */
  get activa() {
    return Boolean(process.env.PROFORMAS_SYNC_URL && process.env.SYNC_API_KEY);
  }

  constructor(private prisma: PrismaService) {}

  async enviarRepuesto(id: string, skuAnterior?: string): Promise<ResultadoEnvio> {
    if (!this.activa) return { ok: true };

    const repuesto = await this.prisma.repuesto.findUnique({
      where: { id },
      include: { categoria: true, marcas: true },
    });
    if (!repuesto) return { ok: false, error: 'El repuesto no existe' };

    try {
      const respuesta = await fetch(process.env.PROFORMAS_SYNC_URL!, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-clave-sincronizacion': process.env.SYNC_API_KEY!,
          // El sistema de proformas está detrás de ngrok: evita su página de aviso
          'ngrok-skip-browser-warning': '1',
        },
        body: JSON.stringify({
          sku: repuesto.sku,
          sku_anterior: skuAnterior && skuAnterior !== repuesto.sku ? skuAnterior : undefined,
          nombre: repuesto.nombre,
          descripcion: repuesto.descripcion,
          precio: Number(repuesto.precio),
          categoria: repuesto.categoria.nombre,
          marcas: repuesto.marcas.map((m) => m.nombre),
          imagenes: repuesto.imagenes,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (respuesta.ok) return { ok: true };

      const cuerpo = (await respuesta.json().catch(() => ({}))) as { error?: string; message?: string };
      return { ok: false, error: cuerpo.error ?? cuerpo.message ?? `Proformas respondió ${respuesta.status}` };
    } catch (e) {
      this.logger.warn(`No se pudo enviar ${repuesto.sku} a proformas: ${(e as Error).message}`);
      return { ok: false, error: 'El sistema de proformas no responde' };
    }
  }
}
