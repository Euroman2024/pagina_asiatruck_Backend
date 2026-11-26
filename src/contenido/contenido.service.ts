import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '../generated/prisma/client';

const ID = 'sitio';

@Injectable()
export class ContenidoService {
  constructor(private prisma: PrismaService) {}

  /** Devuelve lo guardado; si nunca se editó, un objeto vacío (el frontend completa con sus textos por defecto). */
  async obtener() {
    const fila = await this.prisma.contenidoSitio.findUnique({ where: { id: ID } });
    return fila?.datos ?? {};
  }

  async guardar(datos: Prisma.InputJsonObject) {
    const fila = await this.prisma.contenidoSitio.upsert({
      where: { id: ID },
      create: { id: ID, datos },
      update: { datos },
    });
    return fila.datos;
  }
}
