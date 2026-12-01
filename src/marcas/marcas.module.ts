import { Module } from '@nestjs/common';
import { MarcasService } from './marcas.service';
import { MarcasController } from './marcas.controller';
import { SincronizacionModule } from '../sincronizacion/sincronizacion.module';

@Module({
  imports: [SincronizacionModule],
  controllers: [MarcasController],
  providers: [MarcasService],
})
export class MarcasModule {}
