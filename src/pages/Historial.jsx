import { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  format, subDays, subWeeks, subMonths,
  startOfDay, endOfDay, isWithinInterval
} from 'date-fns';
import { es } from 'date-fns/locale';
import { getEstadoCliente, ESTADO_COLORES } from '../utils/clienteUtils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const RANGOS = [
  { label: 'Hoy', getValue: () => ({ desde: startOfDay(new Date()), hasta: endOfDay(new Date()) }) },
  { label: 'Últimos 7 días', getValue: () => ({ desde: subDays(new Date(), 7), hasta: new Date() }) },
  { label: 'Últimas 2 semanas', getValue: () => ({ desde: subWeeks(new Date(), 2), hasta: new Date() }) },
  { label: 'Último mes', getValue: () => ({ desde: subMonths(new Date(), 1), hasta: new Date() }) },
  { label: 'Últimos 3 meses', getValue: () => ({ desde: subMonths(new Date(), 3), hasta: new Date() }) },
  { label: 'Todo', getValue: () => null },
];

export default function Historial() {
  const [pedidos, setPedidos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [filtroCliente, setFiltroCliente] = useState('');
  const [rangoActivo, setRangoActivo] = useState('Todo');
  const [fechaEspecifica, setFechaEspecifica] = useState('');
  const [tab, setTab] = useState('pedidos');

  useEffect(() => {
    const q = query(collection(db, 'pedidos'), orderBy('fecha', 'desc'));
    const u1 = onSnapshot(q, snap =>
      setPedidos(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u2 = onSnapshot(collection(db, 'clientes'), snap =>
      setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return () => { u1(); u2(); };
  }, []);

  const aplicarRango = (rango) => {
    setRangoActivo(rango.label);
    setFechaEspecifica('');
  };

  const pedidosFiltrados = pedidos.filter(p => {
    if (filtroCliente && p.clienteId !== filtroCliente) return false;

    if (fechaEspecifica) {
      if (!p.fecha) return false;
      const fechaPedido = format(p.fecha.toDate(), 'yyyy-MM-dd');
      return fechaPedido === fechaEspecifica;
    }

    const rangoObj = RANGOS.find(r => r.label === rangoActivo);
    const intervalo = rangoObj?.getValue();
    if (intervalo && p.fecha) {
      return isWithinInterval(p.fecha.toDate(), {
        start: intervalo.desde,
        end: intervalo.hasta,
      });
    }
    return true;
  });

  const totalVentas = pedidosFiltrados.reduce((s, p) => s + (p.total || 0), 0);
  const totalPagado = pedidosFiltrados
    .filter(p => p.pagado)
    .reduce((s, p) => s + (p.total || 0), 0);
  const totalDeuda = pedidosFiltrados
    .filter(p => !p.pagado)
    .reduce((s, p) => s + (p.total || 0), 0);

  // ─── Exportar PDF ───────────────────────────────────────────────────────────
  const exportarPDF = () => {
    const pdfdoc = new jsPDF();

    // Título
    pdfdoc.setFontSize(20);
    pdfdoc.setTextColor(249, 115, 22);
    pdfdoc.text('Reparto Agua', 14, 18);

    pdfdoc.setFontSize(11);
    pdfdoc.setTextColor(100);
    pdfdoc.text('Historial de Pedidos', 14, 25);
    pdfdoc.text(
      `Generado: ${format(new Date(), "d 'de' MMMM yyyy", { locale: es })}`,
      14, 31
    );

    // Resumen
    pdfdoc.setFontSize(10);
    pdfdoc.setTextColor(50);
    pdfdoc.text(
      `Total vendido: $${totalVentas.toLocaleString('es-AR')}   ` +
      `Cobrado: $${totalPagado.toLocaleString('es-AR')}   ` +
      `Pendiente: $${totalDeuda.toLocaleString('es-AR')}`,
      14, 39
    );

    autoTable(pdfdoc, {
      startY: 45,
      head: [['Fecha', 'Cliente', 'Productos', 'Dev.', 'Total', 'Método', 'Estado']],
      body: pedidosFiltrados.map(p => [
        p.fecha ? format(p.fecha.toDate(), 'd MMM yyyy', { locale: es }) : '—',
        p.clienteNombre,
        (p.items || []).map(i => `${i.cantidad}x ${i.producto}`).join(', '),
        p.envasesDevueltos || 0,
        `$${(p.total || 0).toLocaleString('es-AR')}`,
        p.metodoPago || '—',
        p.pagado ? 'Pagado' : 'Debe',
      ]),
      headStyles: { fillColor: [249, 115, 22], fontSize: 9 },
      bodyStyles: { fontSize: 8 },
      alternateRowStyles: { fillColor: [255, 247, 237] },
      columnStyles: {
        0: { cellWidth: 22 },
        1: { cellWidth: 35 },
        2: { cellWidth: 55 },
        3: { cellWidth: 12 },
        4: { cellWidth: 22 },
        5: { cellWidth: 22 },
        6: { cellWidth: 18 },
      },
    });

    pdfdoc.save(`historial-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  // ─── Exportar Excel ─────────────────────────────────────────────────────────
  const exportarExcel = () => {
    const datos = pedidosFiltrados.map(p => ({
      'Fecha': p.fecha ? format(p.fecha.toDate(), 'd/MM/yyyy') : '—',
      'Cliente': p.clienteNombre,
      'Productos': (p.items || []).map(i => `${i.cantidad}x ${i.producto}`).join(', '),
      'Env. devueltos': p.envasesDevueltos || 0,
      'Total ($)': p.total || 0,
      'Método pago': p.metodoPago || '—',
      'Estado': p.pagado ? 'Pagado' : 'Debe',
      'Nota': p.nota || '',
    }));

    // Fila de totales al final
    datos.push({
      'Fecha': '',
      'Cliente': 'TOTALES',
      'Productos': `${pedidosFiltrados.length} pedidos`,
      'Env. devueltos': pedidosFiltrados.reduce((s, p) => s + (p.envasesDevueltos || 0), 0),
      'Total ($)': totalVentas,
      'Método pago': '',
      'Estado': `Cobrado: $${totalPagado.toLocaleString('es-AR')} | Debe: $${totalDeuda.toLocaleString('es-AR')}`,
      'Nota': '',
    });

    const ws = XLSX.utils.json_to_sheet(datos);
    ws['!cols'] = [
      { wch: 12 }, { wch: 24 }, { wch: 38 },
      { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 20 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Historial');
    XLSX.writeFile(wb, `historial-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  };

  // Stats por estado
  const clientesPorEstado = Object.keys(ESTADO_COLORES).map(estado => ({
    estado,
    grupo: clientes.filter(c => getEstadoCliente(c.ultimoPedido) === estado),
    colores: ESTADO_COLORES[estado],
  }));

  return (
    <div>
      <h1 className="page-title">Historial</h1>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
        {[
          ['pedidos', '📋 Pedidos'],
          ['estado', '🟡 Estado de clientes'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            style={{
              padding: '8px 20px', borderRadius: 8, border: '1px solid',
              borderColor: tab === key ? 'var(--naranja)' : 'var(--borde)',
              background: tab === key ? 'var(--naranja)' : 'white',
              color: tab === key ? 'white' : 'var(--gris-medio)',
              fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'pedidos' && (
        <>
          {/* Filtros */}
          <div className="card" style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div>
                <div style={{
                  fontSize: '0.78rem', color: 'var(--gris-medio)',
                  fontWeight: 600, textTransform: 'uppercase', marginBottom: 4,
                }}>Cliente</div>
                <select
                  value={filtroCliente}
                  onChange={e => setFiltroCliente(e.target.value)}
                  style={{
                    padding: '8px 12px', border: '1px solid var(--borde)',
                    borderRadius: 8, fontSize: '0.88rem', background: 'white', minWidth: 200,
                  }}
                >
                  <option value="">Todos los clientes</option>
                  {clientes.map(c => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <div style={{
                  fontSize: '0.78rem', color: 'var(--gris-medio)',
                  fontWeight: 600, textTransform: 'uppercase', marginBottom: 4,
                }}>Fecha específica</div>
                <input
                  type="date"
                  value={fechaEspecifica}
                  onChange={e => {
                    setFechaEspecifica(e.target.value);
                    setRangoActivo('');
                  }}
                  style={{
                    padding: '8px 12px', border: '1px solid var(--borde)',
                    borderRadius: 8, fontSize: '0.88rem',
                  }}
                />
              </div>
            </div>

            {/* Rangos rápidos */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
              {RANGOS.map(rango => (
                <button
                  key={rango.label}
                  onClick={() => aplicarRango(rango)}
                  style={{
                    padding: '5px 12px', borderRadius: '100px', border: '1px solid',
                    borderColor: rangoActivo === rango.label && !fechaEspecifica
                      ? 'var(--naranja)' : 'var(--borde)',
                    background: rangoActivo === rango.label && !fechaEspecifica
                      ? 'var(--naranja)' : 'white',
                    color: rangoActivo === rango.label && !fechaEspecifica
                      ? 'white' : 'var(--gris-medio)',
                    cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600,
                  }}
                >
                  {rango.label}
                </button>
              ))}
            </div>
          </div>

          {/* Resumen */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '0.75rem', marginBottom: '1rem',
          }}>
            {[
              { label: 'Total vendido', valor: totalVentas, color: 'var(--naranja)' },
              { label: 'Cobrado', valor: totalPagado, color: '#4caf50' },
              { label: 'Pendiente de cobro', valor: totalDeuda, color: '#f44336' },
            ].map(({ label, valor, color }) => (
              <div key={label} className="stat-card">
                <div className="stat-label">{label}</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color }}>
                  ${valor.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                </div>
              </div>
            ))}
          </div>

          {/* Botones exportar */}
          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
            <button
              className="btn-secondary"
              onClick={exportarExcel}
              disabled={pedidosFiltrados.length === 0}
            >
              📊 Exportar Excel
            </button>
            <button
              className="btn-secondary"
              onClick={exportarPDF}
              disabled={pedidosFiltrados.length === 0}
            >
              📄 Exportar PDF
            </button>
          </div>

          {/* Tabla */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table className="tabla-historial">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Productos</th>
                  <th>Dev.</th>
                  <th>Total</th>
                  <th>Método</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {pedidosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{
                      textAlign: 'center', color: 'var(--gris-medio)', padding: '2rem',
                    }}>
                      Sin pedidos en este período
                    </td>
                  </tr>
                ) : pedidosFiltrados.map(p => (
                  <tr key={p.id}>
                    <td style={{ fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                      {p.fecha ? format(p.fecha.toDate(), "d MMM yyyy", { locale: es }) : '—'}
                    </td>
                    <td style={{ fontWeight: 600 }}>{p.clienteNombre}</td>
                    <td style={{ fontSize: '0.83rem' }}>
                      {(p.items || []).map(i => `${i.cantidad}x ${i.producto}`).join(', ')}
                    </td>
                    <td style={{ textAlign: 'center' }}>{p.envasesDevueltos || 0}</td>
                    <td style={{ fontWeight: 700, color: 'var(--naranja)' }}>
                      ${(p.total || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                    </td>
                    <td style={{ fontSize: '0.83rem' }}>
                      {p.metodoPago === 'efectivo' ? '💵' : p.metodoPago === 'transferencia' ? '💳' : '—'}
                      {' '}{p.metodoPago || '—'}
                    </td>
                    <td>
                      <span style={{
                        padding: '3px 10px', borderRadius: 100,
                        fontSize: '0.78rem', fontWeight: 600,
                        background: p.pagado ? '#e8f5e9' : '#fff8e1',
                        color: p.pagado ? '#2e7d32' : '#e65100',
                      }}>
                        {p.pagado ? '✅ Pagado' : '⏳ Debe'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'estado' && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1rem',
        }}>
          {clientesPorEstado.map(({ estado, grupo, colores }) => (
            <div
              key={estado}
              className="card"
              style={{ borderTop: `4px solid ${colores.border}` }}
            >
              <div style={{
                display: 'flex', justifyContent: 'space-between',
                alignItems: 'center', marginBottom: '0.75rem',
              }}>
                <div style={{ fontWeight: 700, color: colores.text, fontSize: '1rem' }}>
                  {colores.label}
                </div>
                <div style={{
                  background: colores.bg, color: colores.text,
                  border: `1px solid ${colores.border}`,
                  borderRadius: '100px', padding: '2px 14px',
                  fontWeight: 800, fontSize: '1.2rem',
                }}>
                  {grupo.length}
                </div>
              </div>
              {grupo.length === 0 ? (
                <div style={{ color: 'var(--gris-medio)', fontSize: '0.85rem' }}>
                  Sin clientes en esta categoría
                </div>
              ) : (
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {grupo.map(c => (
                    <li key={c.id} style={{
                      fontSize: '0.87rem', display: 'flex',
                      justifyContent: 'space-between', alignItems: 'center',
                    }}>
                      <span style={{ fontWeight: 500 }}>{c.nombre}</span>
                      <span style={{ color: 'var(--gris-medio)', fontSize: '0.8rem' }}>
                        {c.ultimoPedido
                          ? format(c.ultimoPedido.toDate(), "d MMM", { locale: es })
                          : 'Nunca pidió'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}