import { differenceInWeeks } from 'date-fns';

// ⚙️ CONFIGURACIÓN FÁCIL DE CAMBIAR — solo tocá estos números
export const CONFIG_SEMANAS = {
  amarillo: 3,  // semanas sin pedir → amarillo
  rojo: 5,      // semanas sin pedir → rojo
};

export function getEstadoCliente(ultimoPedidoFecha) {
  if (!ultimoPedidoFecha) return 'sin-pedidos'; // nunca pidió

  const fecha = ultimoPedidoFecha.toDate
    ? ultimoPedidoFecha.toDate()
    : new Date(ultimoPedidoFecha);

  const semanas = differenceInWeeks(new Date(), fecha);

  if (semanas >= CONFIG_SEMANAS.rojo) return 'rojo';
  if (semanas >= CONFIG_SEMANAS.amarillo) return 'amarillo';
  return 'verde';
}

export const ESTADO_COLORES = {
  verde: { bg: '#e8f5e9', border: '#4caf50', text: '#2e7d32', label: 'Al día' },
  amarillo: { bg: '#fff8e1', border: '#ff9800', text: '#e65100', label: 'Sin pedir' },
  rojo: { bg: '#ffebee', border: '#f44336', text: '#c62828', label: 'Inactivo' },
  'sin-pedidos': { bg: '#f5f5f5', border: '#9e9e9e', text: '#616161', label: 'Nuevo' },
};

export function calcularEnvasesActuales(movimientos = []) {
  // Cada movimiento tiene { tipo: 'entrega'|'devolucion', cantidad, producto }
  return movimientos.reduce((acc, mov) => {
    if (mov.tipo === 'entrega') acc += mov.cantidad;
    if (mov.tipo === 'devolucion') acc -= mov.cantidad;
    return acc;
  }, 0);
}