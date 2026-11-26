import { Controller, Get, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Rol } from '../generated/prisma/client';

@Controller('usuarios')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN)
export class UsuariosController {
  constructor(private prisma: PrismaService) {}

  /** Listado para el panel: nunca incluye contraseñas ni códigos de verificación. */
  @Get()
  findAll() {
    return this.prisma.usuario.findMany({
      orderBy: { creadoEn: 'desc' },
      select: {
        id: true,
        email: true,
        nombre: true,
        telefono: true,
        comentario: true,
        rol: true,
        emailVerificado: true,
        creadoEn: true,
      },
    });
  }
}
