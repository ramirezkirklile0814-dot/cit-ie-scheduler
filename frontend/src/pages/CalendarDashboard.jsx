import { useState, useEffect, useCallback } from 'react';
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  getDay, isSameDay, addMonths, subMonths,
} from 'date-fns';
import * as api from '../api/client';
import { getTrackStyle, TRACK_ABBR } from '../utils/time';
import FacultyFilter from '../components/FacultyFilter';
import EventDetailModal from '../components/EventDetailModal';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarDashboard({ faculty, refreshKey, onEdit, onRefresh }) {
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [teacherFilter, setTeacherFilter] = useState('');
  const [selectedDay, setSelectedDay] = useState(null);
  const [detailEvent, setDetailEvent] = useState(null);

  const fetchEvents = useCallback(async () => {
    try {
      const data = await api.getEvents({
        month: currentMonth.getMonth() + 1,
        year: currentMonth.getFullYear(),
        teacher_id: teacherFilter || undefined,
      });
      setEvents(data);
    } catch (err) {
      console.error('Failed to fetch events', err);
    } finally {
      setLoading(false);
    }
  }, [currentMonth, teacherFilter]);

  // Fetch on filter/month/external refresh
  useEffect(() => {
    setLoading(true);
    fetchEvents();
  }, [fetchEvents, refreshKey]);

  // Poll every 30 s + refetch on window focus
  useEffect(() => {
    const interval = setInterval(fetchEvents, 30_000);
    const onFocus = () => fetchEvents();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(interval); window.removeEventListener('focus', onFocus); };
  }, [fetchEvents]);

  // Group events by ISO date string
  const byDate = {};
  events.forEach(ev => {
    (byDate[ev.date] ??= []).push(ev);
  });

  const monthStart = startOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: endOfMonth(currentMonth) });
  const startPad = getDay(monthStart); // 0 = Sun

  const selectedDateStr = selectedDay ? format(selectedDay, 'yyyy-MM-dd') : null;
  const dayEvents = selectedDateStr ? (byDate[selectedDateStr] || []) : [];

  const handleDelete = async (eventId) => {
    if (!window.confirm('Delete this event?')) return;
    try {
      await api.deleteEvent(eventId);
      setDetailEvent(null);
      setSelectedDay(null);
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
        <h1 className="text-xl font-bold text-gray-800">Calendar</h1>
        <FacultyFilter faculty={faculty} value={teacherFilter} onChange={v => { setTeacherFilter(v); setSelectedDay(null); }} />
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

      <div className="flex gap-5">
        {/* Calendar grid */}
        <div className="flex-1 min-w-0">
          {/* Day-of-week header */}
          <div className="grid grid-cols-7 mb-1">
            {DOW.map(d => (
              <div key={d} className="text-center text-xs font-semibold text-gray-400 py-2 uppercase tracking-wide">{d}</div>
            ))}
          </div>

          {loading ? (
            <div className="py-20 text-center text-gray-400">Loading…</div>
          ) : (
            <div className="grid grid-cols-7 gap-1">
              {/* Leading empty cells */}
              {Array.from({ length: startPad }).map((_, i) => (
                <div key={`pad-${i}`} className="min-h-28 rounded-xl bg-gray-50 border border-transparent" />
              ))}

              {days.map(day => {
                const ds = format(day, 'yyyy-MM-dd');
                const evs = byDate[ds] || [];
                const hasConflict = evs.some(e => e.has_conflict);
                const isToday = isSameDay(day, new Date());
                const isSelected = selectedDay && isSameDay(day, selectedDay);

                return (
                  <div
                    key={ds}
                    onClick={() => setSelectedDay(isSelected ? null : day)}
                    className={`min-h-28 rounded-xl border cursor-pointer transition-all p-1.5 ${
                      isSelected
                        ? 'border-blue-400 bg-blue-50 ring-1 ring-blue-300'
                        : hasConflict
                        ? 'border-red-300 bg-red-50 hover:bg-red-100'
                        : 'border-gray-100 bg-white hover:bg-gray-50'
                    }`}
                  >
                    {/* Day number */}
                    <div className="flex items-center justify-between mb-0.5 px-0.5">
                      <span className={`text-sm font-medium w-6 h-6 flex items-center justify-center rounded-full ${
                        isToday ? 'bg-blue-600 text-white' : 'text-gray-700'
                      }`}>
                        {format(day, 'd')}
                      </span>
                      {hasConflict && (
                        <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" title="Has conflicts" />
                      )}
                    </div>

                    {/* Event chips */}
                    <div className="space-y-0.5">
                      {evs.slice(0, 3).map(ev => {
                        const style = getTrackStyle(ev.thesis_track);
                        return (
                          <div
                            key={ev.id}
                            onClick={e => { e.stopPropagation(); setDetailEvent(ev); }}
                            title={`${ev.teacher_name} · ${ev.start_time_str}–${ev.end_time_str} · ${ev.thesis_track} · Group ${ev.group_number} · ${ev.approval_status}`}
                            className={`text-xs px-1.5 py-0.5 rounded border truncate cursor-pointer hover:opacity-80 transition-opacity ${
                              ev.has_conflict
                                ? 'bg-red-100 text-red-800 border-red-400'
                                : `${style.chip}`
                            }`}
                          >
                            {ev.approval_status === 'Not Approved' && '⏳ '}
                            {ev.status === 'Done' && '✓ '}
                            {ev.status === 'No Show' && '✗ '}
                            {ev.start_time_str} {ev.teacher_name.split(' ').at(-1)}
                          </div>
                        );
                      })}
                      {evs.length > 3 && (
                        <div className="text-xs text-gray-500 px-1">+{evs.length - 3} more</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-gray-100">
            {[
              ['Capstone', 'bg-purple-100 text-purple-800 border-purple-300'],
              ['Design Project', 'bg-blue-100 text-blue-800 border-blue-300'],
              ['Feasibility Study', 'bg-green-100 text-green-800 border-green-300'],
              ['IRP', 'bg-rose-100 text-rose-800 border-rose-300'],
              ['OJT', 'bg-amber-100 text-amber-800 border-amber-300'],
              ['Systems', 'bg-cyan-100 text-cyan-800 border-cyan-300'],
            ].map(([label, cls]) => (
              <span key={label} className={`text-xs px-2 py-0.5 rounded-full border font-medium ${cls}`}>{label}</span>
            ))}
            <span className="text-xs px-2 py-0.5 rounded-full border font-medium bg-red-100 text-red-800 border-red-400">⚠ Conflict</span>
          </div>
        </div>

        {/* Day detail panel */}
        {selectedDay && (
          <div className="w-72 shrink-0 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col" style={{ maxHeight: 'calc(100vh - 160px)', position: 'sticky', top: '80px' }}>
            <div className="p-4 border-b border-gray-100 flex justify-between items-center">
              <div>
                <div className="font-semibold text-gray-800">{format(selectedDay, 'EEEE')}</div>
                <div className="text-sm text-gray-500">{format(selectedDay, 'MMMM d, yyyy')}</div>
              </div>
              <button onClick={() => setSelectedDay(null)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
            </div>
            <div className="overflow-y-auto flex-1 p-3 space-y-2">
              {dayEvents.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-8">No events scheduled.</p>
              ) : (
                dayEvents.map(ev => <EventCard key={ev.id} event={ev} onEdit={() => onEdit(ev)} onDelete={() => handleDelete(ev.id)} />)
              )}
            </div>
          </div>
        )}
      </div>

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

function EventCard({ event, onEdit, onDelete }) {
  const style = getTrackStyle(event.thesis_track);
  return (
    <div className={`rounded-lg border p-3 ${event.has_conflict ? 'bg-red-50 border-red-300' : `${style.card} border`}`}>
      <div className="flex justify-between items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-gray-800 truncate">{event.teacher_name}</div>
          <div className="text-xs text-gray-600 mt-0.5">{event.start_time_str}–{event.end_time_str}</div>
          <div className="flex flex-wrap gap-1 mt-1">
            <span className={`text-xs px-1.5 py-0.5 rounded border ${event.has_conflict ? 'bg-red-100 text-red-700 border-red-300' : style.chip}`}>
              {TRACK_ABBR[event.thesis_track] || event.thesis_track}
            </span>
            <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200">G{event.group_number}</span>
            <span className={`text-xs px-1.5 py-0.5 rounded border ${
              event.approval_status === 'Approved'
                ? 'bg-green-100 text-green-700 border-green-300'
                : 'bg-amber-100 text-amber-700 border-amber-300'
            }`}>
              {event.approval_status || 'Not Approved'}
            </span>
          </div>
          {event.session_name && <div className="text-xs italic text-gray-400 mt-1 truncate">{event.session_name}</div>}
          {event.has_conflict && <div className="text-xs text-red-600 font-medium mt-1">⚠ Conflict</div>}
        </div>
        <div className="flex flex-col gap-1 shrink-0">
          <button onClick={onEdit} className="text-xs px-2 py-1 text-blue-600 hover:bg-blue-50 rounded border border-blue-200">Edit</button>
          <button onClick={onDelete} className="text-xs px-2 py-1 text-red-600 hover:bg-red-50 rounded border border-red-200">Del</button>
        </div>
      </div>
    </div>
  );
}
