import { useState, useEffect } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import { getEstadoCliente, ESTADO_COLORES } from '../utils/clienteUtils';
import { Search, Plus, Pencil, Trash2, ChevronDown, ChevronUp, Phone, MapPin, Package } from 'lucide-react';

const EMPTY_FORM = {
  nombre: '',
  direccion: '',
  telefono: '',
  tieneDispenser: false,
  envasesDados: 0,
};

async function validarDireccion(direccion) {
  const query = encodeURIComponent(`${direccion}, Mendoza, Argentina`);
  const url = `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`;
  const res = await fetch(url, { headers: { 'Accept-Language': 'es' } });
  const data = await res.json();
  if (data.length > 0) return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), displayName: data[0].display_name };
  return null;
}

export default function Clientes() {
  const [clientes, setClientes] = useState([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [expandido, setExpandido] = useState(null);
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [validandoDireccion, setValidandoDireccion] = useState(false);
  const [errorDireccion, setErrorDireccion] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'clientes'), snap => {
      setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, []);

  const abrirModal = (cliente = null) => {
    if (cliente) {
      setEditando(cliente.id);
      setForm({
        nombre: cliente.nombre || '',
        direccion: cliente.direccion || '',
        telefono: cliente.telefono || '',
        tieneDispenser: cliente.tieneDispenser || false,
        envasesDados: cliente.envasesDados || 0,
      });
    } else {
      setEditando(null);
      setForm(EMPTY_FORM);
    }
    setErrorDireccion('');
    setModal(true);
  };

  const guardar = async () => {
    if (!form.nombre.trim()) return alert('El nombre es obligatorio');
    if (!form.direccion.trim()) return alert('La dirección es obligatoria');

    setValidandoDireccion(true);
    setErrorDireccion('');
    const coords = await validarDireccion(form.direccion);
    setValidandoDireccion(false);

    if (!coords) {
      setErrorDireccion('No se encontró esta dirección en Mendoza. Revisá que esté bien escrita (Ej: "San Martín 1234, Godoy Cruz")');
      return;
    }

    const data = {
      ...form,
      coords: { lat: coords.lat, lon: coords.lon },
      updatedAt: serverTimestamp(),
    };

    if (editando) {
      await updateDoc(doc(db, 'clientes', editando), data);
    } else {
      await addDoc(collection(db, 'clientes'), {
        ...data,
        createdAt: serverTimestamp(),
        ultimoPedido: null,
        saldo: 0,
        metodoPago: 'efectivo',
        envasesDevueltos: 0,
      });
    }
    setModal(false);
  };

  const eliminar = async (id) => {
    if (!confirm('¿Eliminar este cliente?')) return;
    await deleteDoc(doc(db, 'clientes', id));
  };

  const clientesFiltrados = clientes
    .filter(c => c.nombre?.toLowerCase().includes(search.toLowerCase()) ||
                 c.direccion?.toLowerCase().includes(search.toLowerCase()))
    .filter(c => filtroEstado === 'todos' || getEstadoCliente(c.ultimoPedido) === filtroEstado);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title" style={{ margin: 0 }}>Clientes</h1>
        <button className="btn-primary" onClick={() => abrirModal()}>
          <Plus size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
          Agregar Cliente
        </button>
      </div>

      <div className="search-bar">
        <Search size={16} className="search-icon" />
        <input placeholder="Buscar cliente..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="filtros-row">
        {['todos', 'verde', 'amarillo', 'rojo', 'sin-pedidos'].map(estado => (
          <button key={estado} onClick={() => setFiltroEstado(estado)} style={{
            padding: '6px 14px', borderRadius: '100px', border: '1px solid',
            borderColor: filtroEstado === estado ? 'var(--naranja)' : 'var(--borde)',
            background: filtroEstado === estado ? 'var(--naranja)' : 'white',
            color: filtroEstado === estado ? 'white' : 'var(--gris-medio)',
            cursor: 'pointer', fontSize: '0.83rem', fontWeight: 600,
          }}>
            {estado === 'todos' ? `Todos (${clientes.length})` :
             `${ESTADO_COLORES[estado]?.label} (${clientes.filter(c => getEstadoCliente(c.ultimoPedido) === estado).length})`}
          </button>
        ))}
      </div>

      {clientesFiltrados.map(cliente => {
        const estado = getEstadoCliente(cliente.ultimoPedido);
        const colores = ESTADO_COLORES[estado];
        const envasesActuales = (cliente.envasesDados || 0) - (cliente.envasesDevueltos || 0);
        const abierto = expandido === cliente.id;

        return (
          <div key={cliente.id} className="card cliente-card"
            style={{ borderLeftColor: colores.border, background: abierto ? colores.bg : 'white' }}>
            <div className="cliente-info-row">
              <div>
                <div className="cliente-nombre">{cliente.nombre}</div>
                <div style={{ display: 'flex', gap: '1rem', marginTop: 4 }}>
                  <span className="cliente-meta"><MapPin size={13} /> {cliente.direccion || 'Sin dirección'}</span>
                  <span className="cliente-meta"><Phone size={13} /> {cliente.telefono || '—'}</span>
                </div>
              </div>
              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <span className="badge" style={{ background: colores.bg, color: colores.text, border: `1px solid ${colores.border}` }}>
                  {colores.label}
                </span>
                <span className={`cliente-saldo ${(cliente.saldo || 0) <= 0 ? 'positivo' : ''}`}>
                  $ {(cliente.saldo || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                </span>
                <div className="cliente-acciones">
                  <button className="btn-icon" onClick={() => abrirModal(cliente)}><Pencil size={15} /></button>
                  <button className="btn-icon" onClick={() => eliminar(cliente.id)}><Trash2 size={15} /></button>
                  <button className="btn-icon" onClick={() => setExpandido(abierto ? null : cliente.id)}>
                    {abierto ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>
              </div>
            </div>

            {abierto && (
              <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: `1px solid ${colores.border}`, fontSize: '0.88rem' }}>
                <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                  <div><strong>Método de pago:</strong> {cliente.metodoPago === 'efectivo' ? '💵 Efectivo' : '💳 Transferencia'}</div>
                  <div><strong>Dispenser:</strong> {cliente.tieneDispenser ? '✅ Sí' : '❌ No'}</div>
                  <div>
                    <Package size={13} style={{ verticalAlign: 'middle' }} />
                    <strong> Envases en posesión:</strong> {envasesActuales}
                    <span style={{ color: 'var(--gris-medio)', fontSize: '0.82rem' }}>
                      {' '}({cliente.envasesDados || 0} dados / {cliente.envasesDevueltos || 0} devueltos)
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {clientesFiltrados.length === 0 && (
        <div style={{ textAlign: 'center', color: 'var(--gris-medio)', padding: '3rem' }}>
          No se encontraron clientes.
        </div>
      )}

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editando ? 'Editar Cliente' : 'Nuevo Cliente'}</h2>
              <button className="btn-icon" onClick={() => setModal(false)}>✕</button>
            </div>

            <div className="form-group">
              <label>Nombre completo</label>
              <input value={form.nombre} onChange={e => setForm({...form, nombre: e.target.value})} placeholder="Ej: María Fernández" />
            </div>
            <div className="form-group">
              <label>Dirección</label>
              <input
                value={form.direccion}
                onChange={e => { setForm({...form, direccion: e.target.value}); setErrorDireccion(''); }}
                placeholder="Ej: San Martín 1234, Godoy Cruz"
              />
              {errorDireccion && (
                <span style={{ color: '#f44336', fontSize: '0.82rem', marginTop: 4 }}>⚠️ {errorDireccion}</span>
              )}
              <span style={{ color: 'var(--gris-medio)', fontSize: '0.78rem' }}>
                Se valida automáticamente que exista en el mapa de Mendoza
              </span>
            </div>
            <div className="form-group">
              <label>Teléfono</label>
              <input value={form.telefono} onChange={e => setForm({...form, telefono: e.target.value})} placeholder="Ej: 2614123456" />
            </div>
            <div className="form-group">
              <label>Envases en posesión inicial</label>
              <input type="number" min="0" value={form.envasesDados}
                onChange={e => setForm({...form, envasesDados: parseInt(e.target.value) || 0})} />
            </div>
            <div className="form-group">
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.tieneDispenser}
                  onChange={e => setForm({...form, tieneDispenser: e.target.checked})}
                  style={{ width: 'auto' }} />
                {' '}Posee dispenser
              </label>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={guardar} disabled={validandoDireccion}>
                {validandoDireccion ? '⏳ Validando dirección...' : editando ? 'Guardar cambios' : 'Crear cliente'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}