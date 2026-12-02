import { Routes } from '@angular/router';
import { MercadoDetalle } from './mercado-detalle/mercado-detalle';
import { MercadoLista } from './mercado-lista/mercado-lista';

export const MERCADO_ROUTES: Routes = [
  {
    path: '',
    component: MercadoLista,
    title: 'Mercado · COM30',
  },
  {
    path: ':id',
    component: MercadoDetalle,
    title: 'Detalle del producto · COM30',
  },
];
