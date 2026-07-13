import { useState } from 'react';
import { TIME_OPTIONS, DOW_NAMES } from '../utils/time';
import * as api from '../api/client';

export default function ClassScheduleSettings({ schedule, onClose, onChange }) {
  const [rows, setRows] = useState(() =>
    Object.fromEntries(schedule.map(s => [s.thesis_track, {
      day_of_week: s.day_of_week != null ? String(s.day_of_week) : '',
      start_time: s.start_time != null ? String(s.start_time) : '',
      end_time: s.end_time != null ? String(s.end_time) : '',
    }]))
  );
  const [savingTrack, setSavingTrack] = useState(null);
  const [error, setError] = useState('');

  const setField = (track, field, value) =>
    setRows(prev => ({ ...prev, [track]: { ...prev[track], [field]: value } }));

  const handleSave = async (track) => {
    const row = rows[track];
    if (row.day_of_week === '' || row.start_time === '' || row.end_time === '') {
      setError(`Fill in day, start, and end time for ${track}.`);
      return;
    }
    if (Number(row.start_time) >= Number(row.end_time)) {
      setError(`${track}: start time must be before end time.`);
      return;
    }
    setSavingTrack(track);
    setError('');
    try {
      await api.setClassSchedule(track, {
        day_of_week: Number(row.day_of_week),
        start_time: Number(row.start_time),
        end_time: Number(row.end_time),
      });
      onChange();
    } catch (err) {
      setError(err.message || `Failed to save ${track}.`);
    } finally {
      setSavingTrack(null);
    }
  };

  const handleClear = async (track) => {
    setSavingTrack(track);
    setError('');
    try {
      await api.clearClassSchedule(track);
      setRows(prev => ({ ...prev, [track]: { day_of_week: '', start_time: '', end_time: '' } }));
      onChange();
    } catch (err) {
      setError(err.message || `Failed to clear ${track}.`);
    } finally {
      setSavingTrack(null);
    }
  };

  const endOptionsFor = (row) =>
    TIME_OPTIONS.filter(o => row.start_time === '' || o.value > Number(row.start_time));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-xl font-bold text-gray-800">Class Schedule</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
          </div>
          <p className="text-sm text-gray-500 mb-5">
            Set each Thesis Track's official weekly class meeting time. Editing sessions can only be booked within these hours.
          </p>

          <div className="space-y-3">
            {Object.keys(rows).map(track => {
              const row = rows[track];
              return (
                <div key={track} className="border border-gray-200 rounded-lg p-3">
                  <div className="font-medium text-gray-800 text-sm mb-2">{track}</div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={row.day_of_week}
                      onChange={e => setField(track, 'day_of_week', e.target.value)}
                      className="cs-input"
                    >
                      <option value="">Day --</option>
                      {DOW_NAMES.map((d, i) => <option key={d} value={i}>{d}</option>)}
                    </select>
                    <select
                      value={row.start_time}
                      onChange={e => setField(track, 'start_time', e.target.value)}
                      className="cs-input"
                    >
                      <option value="">Start --</option>
                      {TIME_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <select
                      value={row.end_time}
                      onChange={e => setField(track, 'end_time', e.target.value)}
                      className="cs-input"
                    >
                      <option value="">End --</option>
                      {endOptionsFor(row).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="flex gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => handleSave(track)}
                      disabled={savingTrack === track}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 disabled:opacity-50 transition"
                    >
                      {savingTrack === track ? 'Saving…' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleClear(track)}
                      disabled={savingTrack === track}
                      className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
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
