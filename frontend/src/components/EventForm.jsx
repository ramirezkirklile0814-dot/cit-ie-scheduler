import { useState, useEffect, useCallback, useRef } from 'react';
import {
  TIME_OPTIONS, THESIS_TRACKS, ACTIVITY_TYPES, STATUS_OPTIONS, APPROVAL_STATUSES, NEW_GROUP_SENTINEL,
  CONSULTATION_WINDOW_START, CONSULTATION_WINDOW_END, DOW_ABBR,
} from '../utils/time';
import * as api from '../api/client';

const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon..Sat, Sun last

function formatDays(days) {
  return DOW_ORDER.filter(d => days.includes(d)).map(d => DOW_ABBR[d]).join(', ');
}

const EMPTY_FORM = {
  date: '',
  start_time: '',
  end_time: '',
  thesis_track: '',
  activity_type: '',
  teacher_id: '',
  group_number: '',
  session_name: '',
  notes: '',
  status: '',
  approval_status: 'Not Approved',
};

function sessionHasStarted(date, startTime) {
  if (!date || startTime === '' || startTime == null) return false;
  const [y, m, d] = date.split('-').map(Number);
  const sessionStart = new Date(y, m - 1, d, Math.floor(startTime / 60), startTime % 60);
  return new Date() >= sessionStart;
}

export default function EventForm({ event, faculty, classSchedule = [], onClose, onSave }) {
  const [form, setForm] = useState(() =>
    event
      ? {
          date: event.date,
          start_time: String(event.start_time),
          end_time: String(event.end_time),
          thesis_track: event.thesis_track,
          activity_type: event.activity_type,
          teacher_id: String(event.teacher_id),
          group_number: event.group_number,
          session_name: event.session_name || '',
          notes: event.notes || '',
          status: event.status || '',
          approval_status: event.approval_status || 'Not Approved',
        }
      : EMPTY_FORM
  );

  const [conflict, setConflict] = useState(null);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [groupOptions, setGroupOptions] = useState({ existing: [], next_code: '' });
  const debounceRef = useRef(null);

  const runConflictCheck = useCallback(async (f) => {
    const { date, start_time, end_time, teacher_id, group_number, activity_type, thesis_track } = f;
    if (!date || start_time === '' || end_time === '' || !teacher_id || !group_number) {
      setConflict(null);
      return;
    }
    if (Number(start_time) >= Number(end_time)) {
      setConflict(null);
      return;
    }
    setChecking(true);
    try {
      const result = await api.checkConflict({
        date,
        start_time: Number(start_time),
        end_time: Number(end_time),
        teacher_id: Number(teacher_id),
        group_number,
        activity_type,
        thesis_track,
        exclude_id: event?.id ?? null,
      });
      setConflict(result);
    } catch {
      setConflict(null);
    } finally {
      setChecking(false);
    }
  }, [event?.id]);

  // Debounce conflict check on form changes
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runConflictCheck(form), 450);
    return () => clearTimeout(debounceRef.current);
  }, [form, runConflictCheck]);

  // Group codes are derived from the selected teacher + track, so refetch whenever either changes
  useEffect(() => {
    if (form.teacher_id && form.thesis_track) {
      api.getGroups(form.teacher_id, form.thesis_track)
        .then(setGroupOptions)
        .catch(() => setGroupOptions({ existing: [], next_code: '' }));
    } else {
      setGroupOptions({ existing: [], next_code: '' });
    }
  }, [form.teacher_id, form.thesis_track]);

  const set = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { date, start_time, end_time, thesis_track, activity_type, teacher_id, group_number } = form;
    if (!date || start_time === '' || end_time === '' || !thesis_track || !activity_type || !teacher_id || !group_number) {
      setError('Please fill in all required fields.');
      return;
    }
    if (Number(start_time) >= Number(end_time)) {
      setError('Start time must be before end time.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        date,
        start_time: Number(start_time),
        end_time: Number(end_time),
        thesis_track,
        activity_type,
        teacher_id: Number(teacher_id),
        group_number,
        session_name: form.session_name || null,
        notes: form.notes || null,
        status: form.status || null,
        approval_status: form.approval_status,
      };
      if (event?.id) {
        await api.updateEvent(event.id, payload);
      } else {
        await api.createEvent(payload);
      }
      onSave();
    } catch (err) {
      setError(err.message || 'Failed to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  // This instructor's Class Schedule entries for the selected track (there can be several,
  // e.g. different semester date ranges) — pick the one active on the selected date, else
  // fall back to the first for the "class meets..." hint before a date is chosen.
  const teacherTrackSchedules = form.activity_type === 'Editing' && form.teacher_id && form.thesis_track
    ? classSchedule.filter(c => String(c.teacher_id) === form.teacher_id && c.thesis_track === form.thesis_track)
    : [];
  const editingClass = form.date
    ? teacherTrackSchedules.find(c => form.date >= c.start_date && form.date <= c.end_date) || teacherTrackSchedules[0]
    : teacherTrackSchedules[0];

  let windowStart = null;
  let windowEnd = null;
  if (form.activity_type === 'Consultation') {
    windowStart = CONSULTATION_WINDOW_START;
    windowEnd = CONSULTATION_WINDOW_END;
  } else if (editingClass) {
    windowStart = editingClass.start_time;
    windowEnd = editingClass.end_time;
  }

  const availableTimeOptions = windowStart != null
    ? TIME_OPTIONS.filter(o => o.value >= windowStart && o.value <= windowEnd)
    : TIME_OPTIONS;
  const endTimeOptions = availableTimeOptions.filter(o => o.value > Number(form.start_time));

  const postSessionLocked = !event || !sessionHasStarted(event.date, event.start_time);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-xl font-bold text-gray-800">
              {event ? 'Edit Event' : 'Add New Event'}
            </h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Date *">
              <input
                type="date"
                value={form.date}
                onChange={e => set('date', e.target.value)}
                className="input"
                required
              />
              {form.activity_type === 'Editing' && form.thesis_track && form.teacher_id && (
                editingClass ? (
                  <p className="text-xs text-gray-500 mt-1">
                    {formatDays(editingClass.days_of_week)}, {TIME_OPTIONS.find(o => o.value === editingClass.start_time)?.label}–{TIME_OPTIONS.find(o => o.value === editingClass.end_time)?.label}
                    {' '}({editingClass.start_date} to {editingClass.end_date}).
                  </p>
                ) : (
                  <p className="text-xs text-amber-600 mt-1">
                    No class schedule set for this instructor's {form.thesis_track} yet — set it in Class Schedule before booking.
                  </p>
                )
              )}
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Start Time *">
                <select value={form.start_time} onChange={e => set('start_time', e.target.value)} className="input" required>
                  <option value="">--</option>
                  {availableTimeOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
              <Field label="End Time *">
                <select value={form.end_time} onChange={e => set('end_time', e.target.value)} className="input" required>
                  <option value="">--</option>
                  {endTimeOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
            </div>

            <Field label="Thesis Track *">
              <select value={form.thesis_track} onChange={e => set('thesis_track', e.target.value)} className="input" required>
                <option value="">-- Select Track --</option>
                {THESIS_TRACKS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>

            <Field label="Activity Type *">
              <select value={form.activity_type} onChange={e => set('activity_type', e.target.value)} className="input" required>
                <option value="">-- Select Type --</option>
                {ACTIVITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>

            <Field label="Teacher *">
              <select value={form.teacher_id} onChange={e => set('teacher_id', e.target.value)} className="input" required>
                <option value="">-- Select Teacher --</option>
                {faculty.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>

            <Field label="Group *">
              <select
                value={form.group_number}
                onChange={e => set('group_number', e.target.value)}
                className="input"
                required
                disabled={!form.teacher_id || !form.thesis_track}
              >
                <option value="">-- Select Group --</option>
                {groupOptions.existing.map(code => <option key={code} value={code}>{code}</option>)}
                {groupOptions.next_code && (
                  <option value={NEW_GROUP_SENTINEL}>+ New Group ({groupOptions.next_code})</option>
                )}
              </select>
              {(!form.teacher_id || !form.thesis_track) && (
                <p className="text-xs text-gray-400 mt-1">Pick a teacher and thesis track first — the group code is generated from both.</p>
              )}
            </Field>

            <Field label="Session Name">
              <input
                type="text"
                value={form.session_name}
                onChange={e => set('session_name', e.target.value)}
                placeholder="Optional description"
                className="input"
              />
            </Field>

            <Field label="Approval *">
              <select value={form.approval_status} onChange={e => set('approval_status', e.target.value)} className="input" required>
                {APPROVAL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>

            {event && (
              <div className="border-t border-gray-100 pt-4 space-y-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Post-Session
                  {postSessionLocked && <span className="normal-case font-normal text-gray-400"> — unlocks once the session starts</span>}
                </p>
                <Field label="Status">
                  <select
                    value={form.status}
                    onChange={e => set('status', e.target.value)}
                    className="input"
                    disabled={postSessionLocked}
                  >
                    <option value="">-- Not yet set --</option>
                    {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Notes">
                  <textarea
                    value={form.notes}
                    onChange={e => set('notes', e.target.value)}
                    placeholder="Meeting minutes, feedback, next steps…"
                    className="input"
                    rows={3}
                    disabled={postSessionLocked}
                  />
                </Field>
              </div>
            )}

            {/* Live Conflict Banner */}
            <ConflictBanner conflict={conflict} checking={checking} />

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 text-sm hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {submitting ? 'Saving…' : event ? 'Update Event' : 'Add Event'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <style>{`.input { width: 100%; border: 1px solid #d1d5db; border-radius: 0.5rem; padding: 0.5rem 0.75rem; font-size: 0.875rem; outline: none; } .input:focus { border-color: #3b82f6; box-shadow: 0 0 0 2px rgba(59,130,246,0.2); }`}</style>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  );
}

function ConflictBanner({ conflict, checking }) {
  if (checking) {
    return (
      <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-500 text-sm">
        Checking for conflicts…
      </div>
    );
  }
  if (!conflict) return null;

  const ruleError = conflict.window_error || conflict.weekly_limit_error || conflict.editing_block_error;

  if (!conflict.has_conflict && !ruleError) {
    return (
      <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm font-medium">
        ✓ No conflicts detected
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {ruleError && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-amber-800 text-sm font-medium">
          ⚠ {ruleError}
        </div>
      )}
      {conflict.has_conflict && (
        <div className="p-3 bg-red-50 border border-red-300 rounded-lg">
          <p className="text-red-700 text-sm font-semibold mb-1">
            ⚠ Conflicts with {conflict.conflicts.length} existing event{conflict.conflicts.length > 1 ? 's' : ''}:
          </p>
          <ul className="space-y-1">
            {conflict.conflicts.map(c => (
              <li key={c.id} className="text-red-600 text-xs">
                • {c.teacher_name} · {c.start_time_str}–{c.end_time_str} · {c.thesis_track} · Group {c.group_number}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
