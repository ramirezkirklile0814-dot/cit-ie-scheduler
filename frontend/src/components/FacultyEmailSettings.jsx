import { useState } from 'react';
import * as api from '../api/client';

export default function FacultyEmailSettings({ faculty, onClose, onChange }) {
  const [edits, setEdits] = useState(() => Object.fromEntries(faculty.map(f => [f.id, f.email || ''])));
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');

  const handleSave = async (id) => {
    setSavingId(id);
    setError('');
    try {
      await api.updateFacultyEmail(id, edits[id].trim() || null);
      onChange();
    } catch (err) {
      setError(err.message || 'Failed to save email.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-xl font-bold text-gray-800">Faculty Emails</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
          </div>
          <p className="text-sm text-gray-500 mb-5">
            Faculty with an email on file get notified automatically when a new session is booked with them.
          </p>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
          )}

          <div className="space-y-2">
            {faculty.map(f => (
              <div key={f.id} className="flex items-center gap-2">
                <span className="text-sm text-gray-700 w-48 shrink-0 truncate" title={f.name}>{f.name}</span>
                <input
                  type="email"
                  value={edits[f.id] ?? ''}
                  onChange={e => setEdits(prev => ({ ...prev, [f.id]: e.target.value }))}
                  placeholder="name@example.com"
                  className="fe-input flex-1"
                />
                <button
                  type="button"
                  onClick={() => handleSave(f.id)}
                  disabled={savingId === f.id}
                  className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 disabled:opacity-50 transition shrink-0"
                >
                  {savingId === f.id ? 'Saving…' : 'Save'}
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-5 w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-700 text-sm hover:bg-gray-50 transition"
          >
            Close
          </button>
        </div>
      </div>

      <style>{`.fe-input { border: 1px solid #d1d5db; border-radius: 0.5rem; padding: 0.4rem 0.6rem; font-size: 0.8rem; outline: none; } .fe-input:focus { border-color: #3b82f6; box-shadow: 0 0 0 2px rgba(59,130,246,0.2); }`}</style>
    </div>
  );
}
