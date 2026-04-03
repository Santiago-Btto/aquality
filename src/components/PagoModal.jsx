import { useState } from 'react';
import { doc, updateDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';

export default function PagoModal({ cliente, onClose }) {
  const [monto, setMonto] = useState('');
  const [metodo, setMetodo] = useState('efectivo');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const deuda = cliente.saldo || 0;

  const registrar = async () => {
    const montoNum = parseFloat(monto);
    if (!monto || isNaN(montoNum) || montoNum <= 0) {
      setError('Ingresá un monto válido');
      return;
    }
    if (montoNum > deuda) {
      setError(`El monto no puede superar la deuda de $${deuda.toLocaleString('es-AR')}`);
      return;
    }
    setGuardando(true);
    try {
      const nuevoSaldo = deuda - montoNum;
      await updateDoc(doc(db, 'clientes', cliente.id), {
        saldo: nuevoSaldo,
        metodoPago: metodo,
      });
      await addDoc(collection(db, 'pagos'), {
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        monto: montoNum,
        metodoPago: metodo,
        saldoAnterior: deuda,
        saldoNuevo: nuevoSaldo,
        fecha: serverTimestamp(),
      });
      onClose();
    } catch (e) {
      setError('Error al registrar: ' + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>💰 Registrar Pago</h2>
          <button className="btn-icon" onClick={onClose}>✕</button>
        </div>

        <div style={{
          background: '#fff3e0', border: '1px solid #ffcc80',
          borderRadius: 8, padding: '12px 16px', marginBottom: '1.25rem'
        }}>
          <div style={{ fontSize: '0.85rem', color: '#e65100', marginBottom: 2 }}>
            Deuda actual de <strong>{cliente.nombre}</strong>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#bf360c' }}>
            ${deuda.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
          </div>
        </div>

        {error && (
          <div style={{
            background: '#ffebee', color: '#c62828', border: '1px solid #ef9a9a',
            borderRadius: 8, padding: '10px 14px', marginBottom: '1rem', fontSize: '0.88rem'
          }}>
            ⚠️ {error}
          </div>
        )}

        <div className="form-group">
          <label>Monto que paga</label>
          <div style={{ position: 'relative' }}>
            <span style={{
              position: 'absolute', left: 12, top: '50%',
              transform: 'translateY(-50%)', color: 'var(--gris-medio)', fontWeight: 600
            }}>$</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={monto}
              onChange={e => { setMonto(e.target.value); setError(''); }}
              placeholder="0,00"
              style={{ paddingLeft: 28 }}
              autoFocus
            />
          </div>
          <button
            onClick={() => { setMonto(String(deuda)); setError(''); }}
            style={{
              marginTop: 6, fontSize: '0.8rem', padding: '4px 12px',
              borderRadius: 6, border: '1px solid var(--naranja)',
              color: 'var(--naranja)', background: 'white', cursor: 'pointer',
              alignSelf: 'flex-start',
            }}
          >
            Pagar deuda completa (${deuda.toLocaleString('es-AR')})
          </button>
        </div>

        <div className="form-group">
          <label>Método de pago</label>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {[
              { val: 'efectivo', label: '💵 Efectivo' },
              { val: 'transferencia', label: '💳 Transferencia' },
            ].map(({ val, label }) => (
              <button
                key={val}
                onClick={() => setMetodo(val)}
                style={{
                  flex: 1, padding: '10px', borderRadius: 8, border: '2px solid',
                  borderColor: metodo === val ? 'var(--naranja)' : 'var(--borde)',
                  background: metodo === val ? 'var(--naranja-light)' : 'white',
                  color: metodo === val ? 'var(--naranja)' : 'var(--gris-medio)',
                  fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem',
                  transition: 'all 0.15s',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={registrar} disabled={guardando}>
            {guardando ? 'Guardando...' : 'Confirmar pago'}
          </button>
        </div>
      </div>
    </div>
  );
}