import { Module } from '@nestjs/common';
import { CategoriasService } from './categorias.service';
import { CategoriasController } from './categorias.controller';
import { SincronizacionModule } from '../sincronizacion/sincronizacion.module';

@Module({
  imports: [SincronizacionModule],
  controllers: [CategoriasController],
  providers: [CategoriasService],
})
export class CategoriasModule {}
