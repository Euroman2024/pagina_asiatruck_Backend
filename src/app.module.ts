import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { RepuestosModule } from './repuestos/repuestos.module';
import { CategoriasModule } from './categorias/categorias.module';
import { MarcasModule } from './marcas/marcas.module';
import { ModelosModule } from './modelos/modelos.module';
import { ContenidoModule } from './contenido/contenido.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { SincronizacionModule } from './sincronizacion/sincronizacion.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    PrismaModule,
    RepuestosModule,
    CategoriasModule,
    MarcasModule,
    ModelosModule,
    ContenidoModule,
    UsuariosModule,
    SincronizacionModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
