import { useState, useEffect, useCallback } from 'react';
import * as api from '../api/client';
import { THESIS_TRACKS, DOW_NAMES } from '../utils/time';
import FacultyFilter from '../components/FacultyFilter';

const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon..Sat, Sun last

export default function EditingSchedule({ faculty }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [teacherFilter, setTeacherFilter] = useState('');
  const [trackFilter, setTrackFilter] = useState('');
  const [dayFilter, setDayFilter] = useState('');

  const fetchEvents = useCallback(async () => {
    try {
      const data = await api.getEvents({ activity_type: 'Editing' });
      setEvents(data);
    } catch (err) {
      console.error('Failed to fetch editing schedule', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchEvents(); }, [fetchEvents]);

  const rows = events
    .filter(ev => !teacherFilter || String(ev.teacher_id) === teacherFilter)
    .filter(ev => !trackFilter || ev.thesis_track === trackFilter)
    .map(ev => ({ ...ev, day_of_week: new Date(ev.date + 'T00:00:00').getDay() }))
    .filter(ev => dayFilter === '' || ev.day_of_week === Number(dayFilter))
    .sort((a, b) => {
      const dowDiff = DOW_ORDER.indexOf(a.day_of_week) - DOW_ORDER.indexOf(b.day_of_week);
      if (dowDiff !== 0) return dowDiff;
      return a.start_time - b.start_time;
    });

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <h1 className="text-xl font-bold text-gray-800">Editing Schedule</h1>
        <span className="text-sm text-gray-400">Read-only — recurring weekly Editing blocks</span>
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
                <th className="text-left px-4 py-2.5 font-semibold text-gray-600">Day</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-600">Start Time</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-600">End Time</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((ev, i) => (
                <tr key={ev.id} className={`border-b border-gray-100 ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                  <td className="px-4 py-2.5 text-gray-800">{ev.teacher_name}</td>
                  <td className="px-4 py-2.5 text-gray-800">{ev.thesis_track}</td>
                  <td className="px-4 py-2.5 text-gray-800">{DOW_NAMES[ev.day_of_week]}</td>
                  <td className="px-4 py-2.5 text-gray-600">{ev.start_time_str}</td>
                  <td className="px-4 py-2.5 text-gray-600">{ev.end_time_str}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">No editing blocks scheduled.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
