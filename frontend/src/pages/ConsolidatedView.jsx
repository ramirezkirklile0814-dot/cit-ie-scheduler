import { useState, useEffect, useCallback, useRef } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from 'date-fns';
import * as api from '../api/client';
import { getTrackStyle, TRACK_ABBR } from '../utils/time';
import FacultyFilter from '../components/FacultyFilter';
import EventDetailModal from '../components/EventDetailModal';

export default function ConsolidatedView({ faculty, refreshKey, onEdit, onRefresh }) {
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [teacherFilter, setTeacherFilter] = useState('');
  const [detailEvent, setDetailEvent] = useState(null);
  const [tooltip, setTooltip] = useState(null); // { event, x, y }
  const tooltipRef = useRef(null);

  const fetchEvents = useCallback(async () => {
    try {
      const data = await api.getEvents({
        month: currentMonth.getMonth() + 1,
        year: currentMonth.getFullYear(),
      });
      setEvents(data);
    } catch (err) {
      console.error('Failed to fetch events', err);
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  useEffect(() => {
    setLoading(true);
    fetchEvents();
  }, [fetchEvents, refreshKey]);

  useEffect(() => {
    const interval = setInterval(fetchEvents, 30_000);
    const onFocus = () => fetchEvents();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(interval); window.removeEventListener('focus', onFocus); };
  }, [fetchEvents]);

  // Days in the selected month
  const monthStart = startOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: endOfMonth(currentMonth) });

  // Build lookup: teacherId → { 'yyyy-MM-dd' → [events] }
  const grid = {};
  faculty.forEach(f => { grid[f.id] = {}; });
  events.forEach(ev => {
    if (!grid[ev.teacher_id]) grid[ev.teacher_id] = {};
    (grid[ev.teacher_id][ev.date] ??= []).push(ev);
  });

  // Which faculty to show
  const visibleFaculty = teacherFilter
    ? faculty.filter(f => String(f.id) === teacherFilter)
    : faculty;

  const handleDelete = async (eventId) => {
    if (!window.confirm('Delete this event?')) return;
    try {
      await api.deleteEvent(eventId);
      setDetailEvent(null);
      fetchEvents();
      onRefresh();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="p-4 md:p-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <h1 className="text-xl font-bold text-gray-800">Consolidated View</h1>
        <FacultyFilter faculty={faculty} value={teacherFilter} onChange={setTeacherFilter} />
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setCurrentMonth(d => subMonths(d, 1))}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-600 text-lg"
          >‹</button>
          <button
            onClick={() => setCurrentMonth(startOfMonth(new Date()))}
            className="px-3 py-1 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 text-gray-600"
          >Today</button>
          <button
            onClick={() => setCurrentMonth(d => addMonths(d, 1))}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-600 text-lg"
          >›</button>
          <span className="text-lg font-semibold text-gray-700 ml-1 min-w-36">
            {format(currentMonth, 'MMMM yyyy')}
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 mb-4">
        {[
          ['Cap = Capstone', 'bg-purple-100 text-purple-800 border-purple-300'],
          ['DP = Design Project', 'bg-blue-100 text-blue-800 border-blue-300'],
          ['FS = Feasibility Study', 'bg-green-100 text-green-800 border-green-300'],
          ['IRP', 'bg-rose-100 text-rose-800 border-rose-300'],
          ['OJT', 'bg-amber-100 text-amber-800 border-amber-300'],
          ['Sys = Systems', 'bg-cyan-100 text-cyan-800 border-cyan-300'],
        ].map(([label, cls]) => (
          <span key={label} className={`text-xs px-2 py-0.5 rounded-full border ${cls}`}>{label}</span>
        ))}
        <span className="text-xs px-2 py-0.5 rounded-full border bg-red-100 text-red-800 border-red-400">⚠ = Conflict</span>
      </div>

      {loading ? (
        <div className="py-20 text-center text-gray-400">Loading…</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm bg-white">
          <table className="border-collapse text-xs" style={{ minWidth: `${180 + days.length * 110}px` }}>
            <thead>
              <tr className="bg-gray-50">
                {/* Sticky faculty header */}
                <th
                  className="text-left px-3 py-3 font-semibold text-gray-600 bg-gray-50 border-b border-r border-gray-200 whitespace-nowrap"
                  style={{ position: 'sticky', left: 0, zIndex: 20, minWidth: 180 }}
                >
                  Faculty
                </th>
                {days.map(day => {
                  const isToday = format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
                  const dow = format(day, 'EEE');
                  const isWeekend = dow === 'Sat' || dow === 'Sun';
                  return (
                    <th
                      key={day.toISOString()}
                      className={`text-center px-1 py-2 font-medium border-b border-r border-gray-100 ${
                        isToday ? 'bg-blue-50 text-blue-700' : isWeekend ? 'bg-gray-100 text-gray-400' : 'text-gray-500'
                      }`}
                      style={{ minWidth: 110 }}
                    >
                      <div className={`font-semibold ${isToday ? 'text-blue-700' : ''}`}>{format(day, 'd')}</div>
                      <div className={`text-xs font-normal ${isWeekend ? 'text-gray-400' : 'text-gray-400'}`}>{dow}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visibleFaculty.map((f, fi) => (
                <tr key={f.id} className={fi % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                  {/* Sticky faculty name cell */}
                  <td
                    className={`px-3 py-2 font-medium text-gray-700 border-r border-gray-200 whitespace-nowrap ${fi % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}
                    style={{ position: 'sticky', left: 0, zIndex: 10 }}
                  >
                    {f.name}
                  </td>
                  {days.map(day => {
                    const ds = format(day, 'yyyy-MM-dd');
                    const cellEvents = (grid[f.id]?.[ds]) || [];
                    const hasConflict = cellEvents.some(e => e.has_conflict);
                    const dow = format(day, 'EEE');
                    const isWeekend = dow === 'Sat' || dow === 'Sun';

                    return (
                      <td
                        key={ds}
                        className={`px-1 py-1.5 border-r border-b border-gray-100 align-top ${
                          hasConflict ? 'bg-red-50' : isWeekend ? 'bg-gray-50' : ''
                        }`}
                        style={{ minWidth: 110, verticalAlign: 'top' }}
                      >
                        <div className="space-y-0.5">
                          {cellEvents.map(ev => (
                            <EventChip
                              key={ev.id}
                              event={ev}
                              onClick={() => setDetailEvent(ev)}
                            />
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {visibleFaculty.length === 0 && (
                <tr>
                  <td colSpan={days.length + 1} className="py-12 text-center text-gray-400">
                    No faculty to display.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Event detail modal */}
      {detailEvent && (
        <EventDetailModal
          event={detailEvent}
          onClose={() => setDetailEvent(null)}
          onEdit={() => { onEdit(detailEvent); setDetailEvent(null); }}
          onDelete={() => handleDelete(detailEvent.id)}
        />
      )}
    </div>
  );
}

function EventChip({ event, onClick }) {
  const style = getTrackStyle(event.thesis_track);
  const abbr = TRACK_ABBR[event.thesis_track] || event.thesis_track;

  return (
    <div
      onClick={onClick}
      title={`${event.teacher_name}\n${event.start_time_str}–${event.end_time_str}\n${event.thesis_track} | ${event.activity_type} | Group ${event.group_number} | ${event.approval_status}${event.session_name ? '\n' + event.session_name : ''}`}
      className={`px-1.5 py-1 rounded border cursor-pointer hover:opacity-80 transition-opacity text-xs leading-tight ${
        event.has_conflict
          ? 'bg-red-100 text-red-800 border-red-400'
          : `${style.chip}`
      }`}
    >
      <div className="font-semibold truncate">
        {event.approval_status === 'Not Approved' && '⏳ '}
        {event.status === 'Done' && '✓ '}
        {event.status === 'No Show' && '✗ '}
        {event.start_time_str}–{event.end_time_str}
      </div>
      <div className="text-xs opacity-80 truncate">
        {abbr} · G{event.group_number}
        {event.has_conflict && ' ⚠'}
      </div>
    </div>
  );
}
