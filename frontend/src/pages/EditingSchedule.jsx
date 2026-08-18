import { useState, useEffect, useCallback } from 'react';
import * as api from '../api/client';
import { THESIS_TRACKS, TIME_OPTIONS, DOW_NAMES, DOW_ABBR } from '../utils/time';
import FacultyFilter from '../components/FacultyFilter';

const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon..Sat, Sun last

function formatDays(days) {
  return DOW_ORDER.filter(d => days.includes(d)).map(d => DOW_ABBR[d]).join(', ');
}

export default function EditingSchedule({ faculty }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [teacherFilter, setTeacherFilter] = useState('');
  const [trackFilter, setTrackFilter] = useState('');
  const [dayFilter, setDayFilter] = useState('');

  const fetchEntries = useCallback(async () => {
    try {
      const data = await api.getClassSchedule();
      setEntries(data);
    } catch (err) {
      console.error('Failed to fetch class schedule', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const rows = entries
    .filter(e => !teacherFilter || String(e.teacher_id) === teacherFilter)
    .filter(e => !trackFilter || e.thesis_track === trackFilter)
    .filter(e => dayFilter === '' || e.days_of_week.includes(Number(dayFilter)))
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.start_time - b.start_time);

  const timeLabel = v => TIME_OPTIONS.find(o => o.value === v)?.label ?? '';

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <h1 className="text-xl font-bold text-gray-800">Editing Schedule</h1>
        <span className="text-sm text-gray-400">Read-only — recurring Editing blocks</span>
        <div className="ml-auto flex items-center gap-2">
          <FacultyFilter faculty={faculty} value={teacherFilter} onChange={setTeacherFilter} />
          <select
            value={trackFilter}
            onChange={e => setTrackFilter(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Courses</option>
            {THESIS_TRACKS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select
            value={dayFilter}
            onChange={e => setDayFilter(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Days</option>
            {DOW_ORDER.map(d => <option key={d} value={d}>{DOW_NAMES[d]}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-gray-400">Loading…</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-2.5 font-semibold text-gray-600">Instructor</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-600">Course</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-600">Days</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-600">Start Time</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-600">End Time</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-600">Date Range</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e, i) => (
                <tr key={e.id} className={`border-b border-gray-100 ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                  <td className="px-4 py-2.5 text-gray-800">{e.teacher_name}</td>
                  <td className="px-4 py-2.5 text-gray-800">{e.thesis_track}</td>
                  <td className="px-4 py-2.5 text-gray-800">{formatDays(e.days_of_week)}</td>
                  <td className="px-4 py-2.5 text-gray-600">{timeLabel(e.start_time)}</td>
                  <td className="px-4 py-2.5 text-gray-600">{timeLabel(e.end_time)}</td>
                  <td className="px-4 py-2.5 text-gray-500 text-xs">{e.start_date} – {e.end_date}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">No editing blocks scheduled.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
