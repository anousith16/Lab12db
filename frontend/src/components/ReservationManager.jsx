// src/components/ReservationManager.jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API = "http://127.0.0.1:8000/api";

// ─────────────────────────────────────────────
// Status Badge Component
// ─────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const config = {
    confirmed: { icon: '✅', color: '#2e7d32', bg: '#e8f5e9', label: 'Confirmed' },
    pending:   { icon: '⏳', color: '#ed6c02', bg: '#fff4e5', label: 'Pending' },
    cancelled: { icon: '❌', color: '#d32f2f', bg: '#ffebee', label: 'Cancelled' },
    completed: { icon: '🔵', color: '#0288d1', bg: '#e1f5fe', label: 'Completed' },
  };
  const { icon, color, bg, label } = config[status] || config.pending;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '4px',
      padding: '4px 12px', borderRadius: '30px', fontSize: '0.78rem',
      fontWeight: 600, color, backgroundColor: bg
    }}>
      {icon} {label}
    </span>
  );
};

// Simple CSS spinner
const Spinner = ({ size = 18, color = 'white' }) => (
  <span style={{
    width: size, height: size,
    border: `2px solid rgba(255,255,255,0.3)`,
    borderTop: `2px solid ${color}`,
    borderRadius: '50%',
    display: 'inline-block',
    animation: 'spin 0.6s linear infinite',
  }} />
);

// ─────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────
const ReservationManager = () => {
  const [reservations, setReservations] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const emptyForm = {
    table_id: '',
    customer_name: '',
    customer_phone: '',
    reservation_date: '',
    reservation_time: '',
    number_of_guests: 2,
    status: 'confirmed',
  };
  const [formData, setFormData] = useState(emptyForm);

  // ─── Auto-clear messages ───────────────────
  useEffect(() => {
    if (error)   { const t = setTimeout(() => setError(''),   4000); return () => clearTimeout(t); }
  }, [error]);
  useEffect(() => {
    if (success) { const t = setTimeout(() => setSuccess(''), 3000); return () => clearTimeout(t); }
  }, [success]);

  // ─── 1. Fetch all tables ──────────────────
  const fetchAllTables = async () => {
    try {
      const res = await axios.get(`${API}/tables`);
      setTables(res.data);
    } catch {
      // fallback: available tables endpoint
      try {
        const future = new Date();
        future.setMonth(future.getMonth() + 1);
        const dateStr = future.toISOString().split('T')[0];
        const res = await axios.get(`${API}/tables/available`, {
          params: { reservation_date: dateStr, reservation_time: '12:00', guests: 2 }
        });
        setTables(res.data);
      } catch {
        setError('⚠️ ບໍ່ສາມາດໂຫຼດລາຍການໂຕະໄດ້');
      }
    }
  };

  // ─── 2. Fetch reservations ────────────────
  const fetchReservations = async () => {
    setLoading(true);
    setError('');
    try {
      const params = filterStatus !== 'all' ? { status: filterStatus } : {};
      const res = await axios.get(`${API}/reservations`, { params });
      setReservations(res.data);
    } catch {
      setError('❌ ບໍ່ສາມາດໂຫຼດຂໍ້ມູນການຈອງໄດ້');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAllTables(); fetchReservations(); }, []);
  useEffect(() => { fetchReservations(); }, [filterStatus]);

  // ─── 3. Form handlers ─────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const resetForm = () => { setEditingId(null); setFormData(emptyForm); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');



    try {
      if (editingId) {
        await axios.put(`${API}/reservations/${editingId}`, formData);
        setSuccess('✅ ອັບເດດຂໍ້ມູນສຳເລັດ!');
      } else {
        await axios.post(`${API}/reservations`, formData);
        setSuccess('✅ ສ້າງການຈອງໃໝ່ສຳເລັດ!');
      }
      resetForm();
      fetchReservations();
    } catch (err) {
      setError(err.response?.data?.detail || 'ເກີດຂໍ້ຜິດພາດ');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (res) => {
    setEditingId(res.id);
    setFormData({
      table_id:         res.table_id,
      customer_name:    res.customer_name,
      customer_phone:   res.customer_phone,
      reservation_date: res.reservation_date,
      reservation_time: res.reservation_time?.slice(0, 5),
      number_of_guests: res.number_of_guests,
      status:           res.status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/reservations/${id}`);
      setSuccess('✅ ລຶບຂໍ້ມູນສຳເລັດ!');
      fetchReservations();
    } catch {
      setError('❌ ລຶບຂໍ້ມູນບໍ່ສຳເລັດ');
    } finally {
      setDeleteConfirm(null);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  // ─────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────
  return (
    <div style={s.container}>

      {/* ── Header ── */}
      <div style={s.header}>
        <h2 style={s.headerTitle}>📋 ຈັດການການຈອງ (CRUD)</h2>
        <button onClick={fetchReservations} style={s.refreshBtn}>🔄 ຣີເຟຣຊ</button>
      </div>

      {/* ── Alerts ── */}
      {error   && <div style={s.alert('error')}>{error}</div>}
      {success && <div style={s.alert('success')}>{success}</div>}

      {/* ── Form ── */}
      <form onSubmit={handleSubmit} style={s.card}>
        <h3 style={s.cardTitle}>
          {editingId ? '✏️ ແກ້ໄຂຂໍ້ມູນການຈອງ' : '➕ ສ້າງການຈອງໃໝ່'}
        </h3>

        <div style={s.grid}>
          {/* Table select */}
          <label style={s.label}>
            🪑 ໂຕະ
            <select name="table_id" value={formData.table_id}
              onChange={handleChange} required style={s.input}>
              <option value="">-- ເລືອກໂຕະ --</option>
              {tables.map(t => (
                <option key={t.id} value={t.id}>
                  ໂຕະ #{t.table_number}
                </option>
              ))}
            </select>
          </label>

          {/* Customer name */}
          <label style={s.label}>
            👤 ຊື່ລູກຄ້າ
            <input type="text" name="customer_name" value={formData.customer_name}
              onChange={handleChange} required placeholder="ຊື່-ນາມສະກຸນ" style={s.input} />
          </label>

          {/* Phone */}
          <label style={s.label}>
            📞 ເບີໂທ
            <input type="tel" name="customer_phone" value={formData.customer_phone}
              onChange={handleChange} required placeholder="020xxxxxxxx" style={s.input} />
          </label>

          {/* Date */}
          <label style={s.label}>
            📅 ວັນທີ
            <input type="date" name="reservation_date" value={formData.reservation_date}
              onChange={handleChange} required min={today} style={s.input} />
          </label>

          {/* Time */}
          <label style={s.label}>
            ⏰ ເວລາ
            <input type="time" name="reservation_time" value={formData.reservation_time}
              onChange={handleChange} required style={s.input} />
          </label>

          {/* Guests */}
          <label style={s.label}>
            👥 ຈຳນວນຄົນ
            <input type="number" name="number_of_guests" value={formData.number_of_guests}
              onChange={handleChange} required min="1" max="20" style={s.input} />
          </label>

          {/* Status */}
          <label style={s.label}>
            📊 ສະຖານະ
            <select name="status" value={formData.status}
              onChange={handleChange} style={s.input}>
              <option value="confirmed">✅ Confirmed</option>
              <option value="pending">⏳ Pending</option>
              <option value="cancelled">❌ Cancelled</option>
              <option value="completed">🔵 Completed</option>
            </select>
          </label>
        </div>

        <div style={s.formActions}>
          <button type="submit" disabled={loading} style={s.submitBtn}>
            {loading ? <Spinner /> : (editingId ? '✏️ ອັບເດດ' : '➕ ສ້າງໃໝ່')}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} style={s.cancelBtn}>
              🔄 ຍົກເລີກ
            </button>
          )}
        </div>
      </form>

      {/* ── Filter Bar ── */}
      <div style={s.filterBar}>
        <label style={{ ...s.label, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          🔍 ກັ່ນຕອງ:
          <select value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            style={{ ...s.input, width: 'auto', padding: '8px 16px' }}>
            <option value="all">ທັງໝົດ</option>
            <option value="confirmed">✅ Confirmed</option>
            <option value="pending">⏳ Pending</option>
            <option value="cancelled">❌ Cancelled</option>
            <option value="completed">🔵 Completed</option>
          </select>
        </label>
      </div>

      {/* ── Table ── */}
      {loading && !editingId ? (
        <div style={s.loadingBox}>
          <Spinner size={24} color="#3b82f6" /> ກຳລັງໂຫຼດຂໍ້ມູນ...
        </div>
      ) : (
        <div style={s.tableWrapper}>
          <table style={s.table}>
            <thead>
              <tr>
                {['ID', 'ໂຕະ', 'ລູກຄ້າ', 'ວັນ / ເວລາ', 'ຄົນ', 'ສະຖານະ', 'ຈັດການ'].map(h => (
                  <th key={h} style={s.th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reservations.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: '#94a3b8' }}>
                    📭 ຍັງບໍ່ມີຂໍ້ມູນການຈອງ
                  </td>
                </tr>
              ) : (
                reservations.map(res => (
                  <tr key={res.id} style={s.tr}>
                    <td style={s.td}><span style={s.idBadge}>#{res.id}</span></td>
                    <td style={s.td}>🪑 #{res.table_number}</td>
                    <td style={s.td}>
                      <strong style={{ display: 'block' }}>{res.customer_name}</strong>
                      <small style={{ color: '#64748b' }}>📞 {res.customer_phone}</small>
                    </td>
                    <td style={s.td}>
                      <span style={{ display: 'block' }}>{res.reservation_date}</span>
                      <small style={{ color: '#64748b' }}>{res.reservation_time?.slice(0, 5)}</small>
                    </td>
                    <td style={s.td}>👥 {res.number_of_guests}</td>
                    <td style={s.td}><StatusBadge status={res.status} /></td>
                    <td style={s.td}>
                      <button onClick={() => handleEdit(res)} style={s.editBtn} title="ແກ້ໄຂ">✏️</button>
                      <button onClick={() => setDeleteConfirm(res.id)} style={s.deleteBtn} title="ລຶບ">🗑️</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Delete Confirm Modal ── */}
      {deleteConfirm && (
        <div style={s.overlay}>
          <div style={s.modal}>
            <h3 style={{ marginTop: 0 }}>🗑️ ຢືນຢັນການລຶບ</h3>
            <p style={{ color: '#475569' }}>ທ່ານຕ້ອງການລຶບການຈອງນີ້ແທ້ຫຼືບໍ່?</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: '1.5rem' }}>
              <button onClick={() => handleDelete(deleteConfirm)} style={s.deleteConfirmBtn}>ລຶບ</button>
              <button onClick={() => setDeleteConfirm(null)} style={s.cancelBtn}>ຍົກເລີກ</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────
const s = {
  container: {
    maxWidth: 1300,
    margin: '2rem auto',
    padding: '0 1.5rem',
    fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
  },
  header: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem',
  },
  headerTitle: { margin: 0, fontSize: '1.4rem', color: '#0f172a' },
  refreshBtn: {
    background: 'linear-gradient(135deg,#1e3c72,#2a5298)',
    color: '#fff', border: 'none', padding: '10px 22px',
    borderRadius: '40px', cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem',
    boxShadow: '0 2px 6px rgba(0,0,0,.15)',
  },
  alert: (type) => ({
    padding: '12px 20px', borderRadius: '12px', marginBottom: '1.2rem', fontWeight: 500,
    borderLeft: `5px solid ${type === 'error' ? '#c62828' : '#2e7d32'}`,
    background: type === 'error' ? '#fff5f5' : '#f0fdf4',
    color: type === 'error' ? '#c62828' : '#2e7d32',
  }),
  card: {
    background: '#fff', borderRadius: '24px',
    boxShadow: '0 8px 30px rgba(0,0,0,.07)', padding: '2rem', marginBottom: '2rem',
    border: '1px solid #eef2f6',
  },
  cardTitle: { margin: '0 0 1.5rem', color: '#0f172a', fontSize: '1.1rem' },
  grid: {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1.2rem',
  },
  label: { fontWeight: 600, fontSize: '0.82rem', color: '#1e293b', display: 'block' },
  input: {
    marginTop: '6px', display: 'block', width: '100%', boxSizing: 'border-box',
    padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '12px',
    fontSize: '0.88rem', background: '#fff', color: '#000',
  },
  formActions: { marginTop: '1.8rem', display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' },
  submitBtn: {
    background: 'linear-gradient(135deg,#2e7d32,#1b5e20)', color: '#fff', border: 'none',
    padding: '11px 26px', borderRadius: '40px', cursor: 'pointer', fontWeight: 600,
    fontSize: '0.9rem', boxShadow: '0 4px 12px rgba(46,125,50,.3)',
    display: 'inline-flex', alignItems: 'center', gap: 8,
  },
  cancelBtn: {
    background: '#e2e8f0', color: '#1e293b', border: 'none',
    padding: '11px 22px', borderRadius: '40px', cursor: 'pointer', fontWeight: 500,
  },
  filterBar: { display: 'flex', justifyContent: 'flex-end', marginBottom: '1.2rem' },
  loadingBox: {
    textAlign: 'center', padding: '3rem', color: '#475569', fontSize: '1rem',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12,
  },
  tableWrapper: {
    overflowX: 'auto', borderRadius: '20px', background: '#fff',
    boxShadow: '0 4px 20px rgba(0,0,0,.06)', border: '1px solid #eef2f6',
  },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' },
  th: {
    textAlign: 'left', padding: '13px 14px',
    background: '#f1f5f9', fontWeight: 700, color: '#0f172a', fontSize: '0.82rem',
  },
  tr: { transition: 'background .12s' },
  td: { padding: '13px 14px', borderBottom: '1px solid #e2e8f0', verticalAlign: 'middle' },
  idBadge: {
    background: '#f1f5f9', color: '#475569', padding: '3px 10px',
    borderRadius: '20px', fontSize: '0.78rem', fontWeight: 600,
  },
  editBtn: {
    background: '#3b82f6', color: '#fff', border: 'none', padding: '6px 12px',
    borderRadius: '30px', cursor: 'pointer', marginRight: 6, fontWeight: 500,
  },
  deleteBtn: {
    background: '#ef4444', color: '#fff', border: 'none', padding: '6px 12px',
    borderRadius: '30px', cursor: 'pointer', fontWeight: 500,
  },
  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)',
    backdropFilter: 'blur(4px)', display: 'flex',
    justifyContent: 'center', alignItems: 'center', zIndex: 1000,
  },
  modal: {
    background: '#fff', padding: '2rem', borderRadius: '24px',
    maxWidth: 400, width: '88%', boxShadow: '0 20px 40px rgba(0,0,0,.2)',
  },
  deleteConfirmBtn: {
    background: '#ef4444', color: '#fff', border: 'none',
    padding: '9px 22px', borderRadius: '40px', cursor: 'pointer', fontWeight: 600,
  },
};

// Inject global keyframes once
if (typeof document !== 'undefined' && !document.getElementById('rm-styles')) {
  const style = document.createElement('style');
  style.id = 'rm-styles';
  style.textContent = `
    @keyframes spin { to { transform: rotate(360deg); } }
    input:focus, select:focus {
      outline: none !important;
      border-color: #3b82f6 !important;
      box-shadow: 0 0 0 3px rgba(59,130,246,.2);
    }
    button { transition: all .15s ease; }
    button:hover:not(:disabled) { filter: brightness(1.07); transform: translateY(-1px); }
    button:active:not(:disabled) { transform: translateY(0); }
    tbody tr:hover { background: #f8fafc; }
  `;
  document.head.appendChild(style);
}

export default ReservationManager;