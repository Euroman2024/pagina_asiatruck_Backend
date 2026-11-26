import { BadRequestException, Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ContenidoService } from './contenido.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Rol } from '../generated/prisma/client';
import type { Prisma } from '../generated/prisma/client';

@Controller('contenido')
export class ContenidoController {
  constructor(private readonly contenidoService: ContenidoService) {}

  @Get()
  obtener() {
    return this.contenidoService.obtener();
  }

  @Put()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN)
  guardar(@Body() datos: unknown) {
    if (typeof datos !== 'object' || datos === null || Array.isArray(datos)) {
      throw new BadRequestException('El contenido debe ser un objeto.');
    }
    return this.contenidoService.guardar(datos as Prisma.InputJsonObject);
  }
}
