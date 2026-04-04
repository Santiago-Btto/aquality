import { useState, useEffect } from 'react';
import {
  collection, onSnapshot, addDoc,
  serverTimestamp, doc, updateDoc, increment
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { Search } from 'lucide-react';

export default function Pedidos() {
  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState({});
  const [busqueda, setBusqueda] = useState('');
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [mostrarLista, setMostrarLista] = useState(false);
  const [form, setForm] = useState({
    bidon20: '',
    bidon12: '',
    sifon: '',
    envasesDevueltos: '',
    pagado: false,
    metodoPago: '',
    montoPagado: '',
    nota: '',
    foto: null,
  });
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);

  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'clientes'), snap =>
      setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u2 = onSnapshot(doc(db, 'configuracion', 'precios'), snap => {
      if (snap.exists()) setProductos(snap.data());
    });
    return () => { u1(); u2(); };
  }, []);

  // Cerrar dropdown al hacer click fuera
  useEffect(() => {
    const cerrar = () => setMostrarLista(false);
    document.addEventListener('click', cerrar);
    return () => document.removeEventListener('click', cerrar);
  }, []);

  const clientesFiltrados = clientes.filter(c =>
    c.nombre?.toLowerCase().includes(busqueda.toLowerCase())
  );

  const seleccionarCliente = (cliente) => {
    setClienteSeleccionado(cliente);
    setBusqueda(cliente.nombre);
    setMostrarLista(false);
  };

  const limpiarCliente = () => {
    setClienteSeleccionado(null);
    setBusqueda('');
  };

  const soloNumeros = (val) => val.replace(/[^0-9]/g, '');

  const calcularTotal = () =>
    (parseInt(form.bidon20 || 0) * (productos.bidon20l || 0)) +
    (parseInt(form.bidon12 || 0) * (productos.bidon12l || 0)) +
    (parseInt(form.sifon || 0) * (productos.sifon || 0));

    const subirFoto = async (archivo) => {
    if (!archivo) return null;
    setSubiendoFoto(true);
    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(archivo);
      });
      const formData = new FormData();
      formData.append('image', base64);
      formData.append('key', import.meta.env.VITE_IMGBB_API_KEY);
      const res = await fetch('https://api.imgbb.com/1/upload', {
        method: 'POST', body: formData,
      });
      const data = await res.json();
      return data.success ? data.data.url : null;
    } catch (e) {
      console.error('Error subiendo foto:', e);
      return null;
    } finally {
      setSubiendoFoto(false);
    }
  };

  const registrarPedido = async () => {
    if (!clienteSeleccionado) return alert('Seleccioná un cliente');
    const total = calcularTotal();
    const devueltos = parseInt(form.envasesDevueltos || 0);
    if (total === 0 && devueltos === 0) {
      return alert('Agregá al menos un producto o envase devuelto');
    }
    if (form.pagado && !form.metodoPago) {
      return alert('Indicá cómo pagó el cliente');
    }

    setEnviando(true);
    try {
      const totalEnvasesDados =
        parseInt(form.bidon20 || 0) +
        parseInt(form.bidon12 || 0) +
        parseInt(form.sifon || 0);

      // Crear el pedido
      const pedidoRef = await addDoc(collection(db, 'pedidos'), {
        clienteId: clienteSeleccionado.id,
        clienteNombre: clienteSeleccionado.nombre,
        items: [
          { producto: 'Bidón 20L', cantidad: parseInt(form.bidon20 || 0), precio: productos.bidon20l || 0 },
          { producto: 'Bidón 12L', cantidad: parseInt(form.bidon12 || 0), precio: productos.bidon12l || 0 },
          { producto: 'Sifón Soda', cantidad: parseInt(form.sifon || 0), precio: productos.sifon || 0 },
        ].filter(i => i.cantidad > 0),
        envasesDevueltos: devueltos,
        total,
        pagado: form.pagado,
        metodoPago: form.pagado ? form.metodoPago : null,
        nota: form.nota,
        fotoUrl: null,
        fecha: serverTimestamp(),
      });

      // Subir foto si es transferencia y hay archivo
      if (form.foto && form.metodoPago === 'transferencia') {
        const url = await subirFoto(form.foto);
        if (url) {
          await updateDoc(doc(db, 'pedidos', pedidoRef.id), { fotoUrl: url });
        }
      }

      // Actualizar datos del cliente
      await updateDoc(doc(db, 'clientes', clienteSeleccionado.id), {
        ultimoPedido: serverTimestamp(), // ← reinicia el contador de semanas a verde
        envasesDados: increment(totalEnvasesDados),
        envasesDevueltos: increment(devueltos),
        saldo: form.pagado
        ? increment(-(parseFloat(form.montoPagado) || total))  // resta lo que pagó
        : increment(total),
        ...(form.pagado && form.metodoPago ? { metodoPago: form.metodoPago } : {}),
      });

      // Resetear formulario
      setForm({
        bidon20: '', bidon12: '', sifon: '',
        envasesDevueltos: '', pagado: false,
        metodoPago: '', montoPagado: '',   // ← agregar montoPagado
        nota: '', foto: null,
      });
      limpiarCliente();
      setExito(true);
      setTimeout(() => setExito(false), 3500);
    } catch (e) {
      alert('Error al registrar: ' + e.message);
    }
    setEnviando(false);
  };

  const total = calcularTotal();

  return (
    <div style={{ maxWidth: 600, margin: '0 auto' }}>
      <h1 className="page-title">Nuevo Pedido</h1>

      {exito && (
        <div style={{
          background: '#e8f5e9', border: '1px solid #4caf50',
          borderRadius: 8, padding: '12px 16px', marginBottom: 16,
          color: '#2e7d32', fontWeight: 600,
        }}>
          ✅ Pedido registrado correctamente
        </div>
      )}

      <div className="card">

        {/* Buscador de cliente */}
        <div className="form-group" style={{ position: 'relative' }}>
          <label>Cliente</label>
          <div style={{ position: 'relative' }} onClick={e => e.stopPropagation()}>
            <Search size={15} style={{
              position: 'absolute', left: 12, top: '50%',
              transform: 'translateY(-50%)', color: 'var(--gris-medio)',
            }} />
            <input
              value={busqueda}
              onChange={e => {
                setBusqueda(e.target.value);
                setClienteSeleccionado(null);
                setMostrarLista(true);
              }}
              onFocus={() => setMostrarLista(true)}
              placeholder="Buscar cliente por nombre..."
              style={{ paddingLeft: 36 }}
            />
            {clienteSeleccionado && (
              <button
                onClick={limpiarCliente}
                style={{
                  position: 'absolute', right: 10, top: '50%',
                  transform: 'translateY(-50%)', background: 'none',
                  border: 'none', cursor: 'pointer', color: 'var(--gris-medio)', fontSize: '1rem',
                }}
              >✕</button>
            )}
          </div>

          {/* Dropdown resultados */}
          {mostrarLista && busqueda && !clienteSeleccionado && (
            <div
              onClick={e => e.stopPropagation()}
              style={{
                position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
                background: 'white', border: '1px solid var(--borde)', borderRadius: 8,
                boxShadow: '0 4px 16px rgba(0,0,0,0.1)', maxHeight: 240, overflowY: 'auto',
              }}
            >
              {clientesFiltrados.length === 0 ? (
                <div style={{ padding: '12px 16px', color: 'var(--gris-medio)', fontSize: '0.88rem' }}>
                  Sin resultados para "{busqueda}"
                </div>
              ) : clientesFiltrados.map(c => (
                <div
                  key={c.id}
                  onClick={() => seleccionarCliente(c)}
                  style={{
                    padding: '10px 16px', cursor: 'pointer',
                    borderBottom: '1px solid var(--borde)',
                    transition: 'background 0.1s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--naranja-light)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'white'}
                >
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{c.nombre}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--gris-medio)' }}>
                    📍 {c.direccion || 'Sin dirección'} &nbsp;|&nbsp;
                    💰 Deuda: ${(c.saldo || 0).toLocaleString('es-AR')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Info del cliente seleccionado */}
        {clienteSeleccionado && (
          <div style={{
            background: 'var(--naranja-light)', borderRadius: 8,
            padding: '10px 14px', marginBottom: '1rem', fontSize: '0.85rem',
            border: '1px solid #fed7aa',
          }}>
            📍 {clienteSeleccionado.direccion || 'Sin dirección'} &nbsp;|&nbsp;
            📞 {clienteSeleccionado.telefono || '—'} &nbsp;|&nbsp;
            💧 Envases: {(clienteSeleccionado.envasesDados || 0) - (clienteSeleccionado.envasesDevueltos || 0)} &nbsp;|&nbsp;
            💰 Deuda: <strong>${(clienteSeleccionado.saldo || 0).toLocaleString('es-AR')}</strong>
          </div>
        )}

        {/* Productos */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
          {[
            { key: 'bidon20', label: 'Bidón 20L', precio: productos.bidon20l },
            { key: 'bidon12', label: 'Bidón 12L', precio: productos.bidon12l },
            { key: 'sifon', label: 'Sifón', precio: productos.sifon },
          ].map(({ key, label, precio }) => (
            <div key={key} className="form-group" style={{ margin: 0 }}>
              <label>{label}</label>
              <div style={{ fontSize: '0.78rem', color: 'var(--naranja)', marginBottom: 4 }}>
                ${precio || 0} c/u
              </div>
              <input
                inputMode="numeric"
                value={form[key]}
                placeholder="0"
                onChange={e => setForm({ ...form, [key]: soloNumeros(e.target.value) })}
              />
            </div>
          ))}
        </div>

        <div className="form-group">
          <label>Envases devueltos en este pedido</label>
          <input
            inputMode="numeric"
            placeholder="0"
            value={form.envasesDevueltos}
            onChange={e => setForm({ ...form, envasesDevueltos: soloNumeros(e.target.value) })}
          />
        </div>

        <div className="form-group">
          <label>Nota (opcional)</label>
          <input
            value={form.nota}
            onChange={e => setForm({ ...form, nota: e.target.value })}
            placeholder="Ej: dejar en portería, llamar antes..."
          />
        </div>

        {/* Resumen total */}
        <div style={{
          background: 'var(--gris-claro)', borderRadius: 8,
          padding: '1rem', marginBottom: '1rem',
          border: '1px solid var(--borde)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.1rem', fontWeight: 700 }}>
            <span>Total del pedido:</span>
            <span style={{ color: 'var(--naranja)' }}>
              $ {total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
            </span>
          </div>
          {clienteSeleccionado && (clienteSeleccionado.saldo || 0) > 0 && (
            <div style={{ fontSize: '0.83rem', color: '#c62828', marginTop: 4 }}>
              ⚠️ Deuda anterior: ${(clienteSeleccionado.saldo || 0).toLocaleString('es-AR')}
            </div>
          )}
        </div>

        {/* Checkbox pagó */}
        <div>
          <label style={{
            display: 'flex', alignItems: 'center', gap: 10,
            cursor: 'pointer', fontSize: '0.95rem', fontWeight: 500,
          }}>
            <input
              type="checkbox"
              checked={form.pagado}
              onChange={e => setForm({ ...form, pagado: e.target.checked, metodoPago: '', foto: null })}
              style={{ width: 18, height: 18, cursor: 'pointer', accentColor: 'var(--naranja)' }}
            />
            Pagó en este momento
          </label>

          {/* Método de pago — solo si marcó pagó */}
          {form.pagado && (
            <div style={{
              marginTop: '0.75rem', padding: '1rem',
              background: '#f0fdf4', borderRadius: 8,
              border: '1px solid #bbf7d0',
            }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#166534', marginBottom: '0.5rem' }}>
                ¿Cómo pagó?
              </div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                {[
                  { val: 'efectivo', label: '💵 Efectivo' },
                  { val: 'transferencia', label: '💳 Transferencia' },
                ].map(({ val, label }) => (
                  <button
                    key={val}
                    onClick={() => setForm({ ...form, metodoPago: val, foto: null })}
                    style={{
                      flex: 1, padding: '9px', borderRadius: 8, border: '2px solid',
                      borderColor: form.metodoPago === val ? '#16a34a' : '#bbf7d0',
                      background: form.metodoPago === val ? '#16a34a' : 'white',
                      color: form.metodoPago === val ? 'white' : '#166534',
                      fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem',
                      transition: 'all 0.15s',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Monto pagado */}
          <div style={{ marginTop: '0.75rem' }}>
            <div style={{ fontSize: '0.83rem', fontWeight: 700, color: '#166534', marginBottom: 6 }}>
              ¿Cuánto pagó?
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <span style={{
                  position: 'absolute', left: 10, top: '50%',
                  transform: 'translateY(-50%)', color: '#166534', fontWeight: 700,
                }}>$</span>
                <input
                  inputMode="decimal"
                  value={form.montoPagado}
                  onChange={e => setForm({ ...form, montoPagado: e.target.value.replace(/[^0-9.]/g, '') })}
                  placeholder={total > 0 ? total.toLocaleString('es-AR') : '0'}
                  style={{
                    paddingLeft: 22, padding: '9px 12px 9px 22px',
                    border: '1px solid #bbf7d0', borderRadius: 8,
                    width: '100%', fontSize: '0.95rem', background: 'white',
                  }}
                />
              </div>
              <button
                onClick={() => setForm({ ...form, montoPagado: String(total) })}
                style={{
                  padding: '9px 12px', borderRadius: 8, border: '1px solid #16a34a',
                  background: 'white', color: '#16a34a', cursor: 'pointer',
                  fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap',
                }}
              >
                Total (${total.toLocaleString('es-AR')})
              </button>
            </div>

          {/* Mostrar vuelto o deuda restante */}
          {form.montoPagado && parseFloat(form.montoPagado) > 0 && (
            <div style={{ marginTop: 6, fontSize: '0.85rem' }}>
              {parseFloat(form.montoPagado) >= total ? (
                <span style={{ color: '#16a34a', fontWeight: 600 }}>
                  ✅ Pago completo
                  {parseFloat(form.montoPagado) > total &&
                    ` — Vuelto: $${(parseFloat(form.montoPagado) - total).toLocaleString('es-AR')}`
                  }
                </span>
              ) : (
                <span style={{ color: '#dc2626', fontWeight: 600 }}>
                  ⚠️ Queda debiendo: ${(total - parseFloat(form.montoPagado)).toLocaleString('es-AR')}
                </span>
              )}
            </div>
          )}
        </div>

              {/* Foto de comprobante — solo para transferencia */}
              {form.metodoPago === 'transferencia' && (
                <div style={{ marginTop: '0.75rem' }}>
                  <div style={{
                    fontSize: '0.83rem', fontWeight: 600, color: '#166534', marginBottom: 6,
                  }}>
                    📎 Comprobante de transferencia (opcional)
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={e => setForm({ ...form, foto: e.target.files[0] || null })}
                    style={{ fontSize: '0.85rem', width: '100%' }}
                  />
                  {form.foto && (
                    <div style={{
                      fontSize: '0.8rem', color: '#166534',
                      marginTop: 4, display: 'flex', alignItems: 'center', gap: 4,
                    }}>
                      ✅ {form.foto.name}
                      <button
                        onClick={() => setForm({ ...form, foto: null })}
                        style={{
                          background: 'none', border: 'none', cursor: 'pointer',
                          color: '#dc2626', fontSize: '0.85rem',
                        }}
                      >✕</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
          <button
            className="btn-primary"
            onClick={registrarPedido}
            disabled={enviando || subiendoFoto}
            style={{ padding: '11px 28px', fontSize: '0.95rem' }}
          >
            {subiendoFoto ? '📤 Subiendo foto...' : enviando ? 'Guardando...' : 'Registrar Pedido'}
          </button>
        </div>
      </div>
    </div>
  );
}