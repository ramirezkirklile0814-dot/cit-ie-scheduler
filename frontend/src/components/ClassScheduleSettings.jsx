import { useState } from 'react';
import { TIME_OPTIONS, THESIS_TRACKS, DOW_ABBR } from '../utils/time';
import * as api from '../api/client';

const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon..Sat, Sun last

const EMPTY_FORM = {
  teacher_id: '', thesis_track: '', days_of_week: [],
  start_time: '', end_time: '', start_date: '', end_date: '',
};

function formatDays(days) {
  return DOW_ORDER.filter(d => days.includes(d)).map(d => DOW_ABBR[d]).join(', ');
}

export default function ClassScheduleSettings({ schedule, faculty, onClose, onChange }) {
  const [formOpen, setFormOpen] = useState(false); // false | 'new' | entry id
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  const toggleDay = (d) => {
    setForm(prev => ({
      ...prev,
      days_of_week: prev.days_of_week.includes(d)
        ? prev.days_of_week.filter(x => x !== d)
        : [...prev.days_of_week, d],
    }));
  };

  const startAdd = () => {
    setForm(EMPTY_FORM);
    setError('');
    setFormOpen('new');
  };

  const startEdit = (entry) => {
    setForm({
      teacher_id: String(entry.teacher_id),
      thesis_track: entry.thesis_track,
      days_of_week: entry.days_of_week,
      start_time: String(entry.start_time),
      end_time: String(entry.end_time),
      start_date: entry.start_date,
      end_date: entry.end_date,
    });
    setError('');
    setFormOpen(entry.id);
  };

  const cancelForm = () => {
    setFormOpen(false);
    setForm(EMPTY_FORM);
    setError('');
  };

  const handleSave = async () => {
    const { teacher_id, thesis_track, days_of_week, start_time, end_time, start_date, end_date } = form;
    if (!teacher_id || !thesis_track || days_of_week.length === 0 || start_time === '' || end_time === '' || !start_date || !end_date) {
      setError('Please fill in all fields, including at least one day of the week.');
      return;
    }
    if (Number(start_time) >= Number(end_time)) {
      setError('Start time must be before end time.');
      return;
    }
    if (start_date > end_date) {
      setError('Start date must be on or before end date.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        teacher_id: Number(teacher_id),
        thesis_track,
        days_of_week,
        start_time: Number(start_time),
        end_time: Number(end_time),
        start_date,
        end_date,
      };
      if (formOpen === 'new') {
        await api.createClassSchedule(payload);
      } else {
        await api.updateClassSchedule(formOpen, payload);
      }
      onChange();
      cancelForm();
    } catch (err) {
      setError(err.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this class schedule entry?')) return;
    try {
      await api.deleteClassSchedule(id);
      onChange();
    } catch (err) {
      alert(err.message || 'Failed to delete.');
    }
  };

  const endTimeOptions = TIME_OPTIONS.filter(o => form.start_time === '' || o.value > Number(form.start_time));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-xl font-bold text-gray-800">Class Schedule</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
          </div>
          <p className="text-sm text-gray-500 mb-5">
            Each instructor's official class hours per track, recurring on the selected days of the week
            within a semester date range. Editing sessions can only be booked within these hours, and this
            schedule also blocks other bookings for that instructor at overlapping times.
          </p>

          <div className="space-y-2 mb-4">
            {schedule.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-6">No class schedule entries yet.</p>
            )}
            {schedule.map(entry => (
              <div key={entry.id} className="border border-gray-200 rounded-lg p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-800">{entry.thesis_track} — {entry.teacher_name}</div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {formatDays(entry.days_of_week)}, {TIME_OPTIONS.find(o => o.value === entry.start_time)?.label}–{TIME_OPTIONS.find(o => o.value === entry.end_time)?.label}
                    {' · '}{entry.start_date} to {entry.end_date}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => startEdit(entry)} className="px-3 py-1.5 text-xs text-blue-600 hover:bg-blue-50 rounded border border-blue-200">Edit</button>
                  <button onClick={() => handleDelete(entry.id)} className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded border border-red-200">Delete</button>
                </div>
              </div>
            ))}
          </div>

          {formOpen ? (
            <div className="border border-gray-200 rounded-lg p-4 space-y-3 bg-gray-50">
              <p className="text-sm font-semibold text-gray-700">{formOpen === 'new' ? 'New Entry' : 'Edit Entry'}</p>
              <div className="grid grid-cols-2 gap-3">
                <select value={form.thesis_track} onChange={e => set('thesis_track', e.target.value)} className="cs-input">
                  <option value="">-- Thesis Track --</option>
                  {THESIS_TRACKS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={form.teacher_id} onChange={e => set('teacher_id', e.target.value)} className="cs-input">
                  <option value="">-- Instructor --</option>
                  {faculty.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1">Days of week</label>
                <div className="flex gap-1.5 flex-wrap">
                  {DOW_ORDER.map(d => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDay(d)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                        form.days_of_week.includes(d)
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      {DOW_ABBR[d]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <select value={form.start_time} onChange={e => set('start_time', e.target.value)} className="cs-input">
                  <option value="">Start --</option>
                  {TIME_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <select value={form.end_time} onChange={e => set('end_time', e.target.value)} className="cs-input">
                  <option value="">End --</option>
                  {endTimeOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Recurs from</label>
                  <input type="date" value={form.start_date} onChange={e => set('start_date', e.target.value)} className="cs-input w-full" />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Recurs until</label>
                  <input type="date" value={form.end_date} onChange={e => set('end_date', e.target.value)} className="cs-input w-full" />
                </div>
              </div>

              {error && (
                <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs">{error}</div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={cancelForm}
                  className="px-4 py-1.5 border border-gray-300 rounded-lg text-xs text-gray-600 hover:bg-gray-100 transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={startAdd}
              className="w-full px-4 py-2 border border-dashed border-gray-300 rounded-lg text-sm text-gray-500 hover:bg-gray-50 hover:border-gray-400 transition"
            >
              + Add Class Schedule Entry
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="mt-5 w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-700 text-sm hover:bg-gray-50 transition"
          >
            Close
          </button>
        </div>
      </div>

      <style>{`.cs-input { border: 1px solid #d1d5db; border-radius: 0.5rem; padding: 0.4rem 0.5rem; font-size: 0.8rem; outline: none; } .cs-input:focus { border-color: #3b82f6; box-shadow: 0 0 0 2px rgba(59,130,246,0.2); }`}</style>
    </div>
  );
}
