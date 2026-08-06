import { getTrackStyle } from '../utils/time';

export default function EventDetailModal({ event, onClose, onEdit, onDelete }) {
  const style = getTrackStyle(event.thesis_track);

  const handleDelete = async () => {
    if (!window.confirm('Delete this event?')) return;
    onDelete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
        <div className={`p-4 rounded-t-xl border-b ${style.card} border`}>
          <div className="flex justify-between items-start">
            <div>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${style.chip}`}>
                {event.thesis_track}
              </span>
              <h2 className="text-lg font-bold text-gray-800 mt-1">{event.activity_type}</h2>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none ml-4">&times;</button>
          </div>
        </div>

        <div className="p-5 space-y-3">
          <Row label="Teacher" value={event.teacher_name} />
          <Row label="Date" value={event.date} />
          <Row label="Time" value={`${event.start_time_str} – ${event.end_time_str}`} />
          <Row label="Group" value={`Group ${event.group_number}`} />
          {event.session_name && <Row label="Session" value={event.session_name} />}
          <Row
            label="Approval"
            value={
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                event.approval_status === 'Approved'
                  ? 'bg-green-100 text-green-800 border-green-300'
                  : 'bg-amber-100 text-amber-800 border-amber-300'
              }`}>
                {event.approval_status || 'Not Approved'}
              </span>
            }
          />
          {event.status && (
            <Row
              label="Status"
              value={
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                  event.status === 'Done'
                    ? 'bg-green-100 text-green-800 border-green-300'
                    : 'bg-red-100 text-red-800 border-red-300'
                }`}>
                  {event.status}
                </span>
              }
            />
          )}
          {event.notes && (
            <div className="text-sm">
              <span className="font-medium text-gray-500 block mb-1">Notes</span>
              <p className="text-gray-800 whitespace-pre-wrap bg-gray-50 border border-gray-200 rounded-lg p-2 text-xs">{event.notes}</p>
            </div>
          )}

          {event.has_conflict && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 text-sm font-semibold mb-1">⚠ Conflicts with:</p>
              {event.conflicts.map(c => (
                <p key={c.id} className="text-red-600 text-xs mt-1">
                  • {c.teacher_name} · {c.start_time_str}–{c.end_time_str} · {c.thesis_track} · Group {c.group_number}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-2 p-4 pt-0">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 text-sm hover:bg-gray-50 transition"
          >
            Close
          </button>
          <button
            onClick={onEdit}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition"
          >
            Edit
          </button>
          <button
            onClick={handleDelete}
            className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex gap-2 text-sm">
      <span className="font-medium text-gray-500 w-20 shrink-0">{label}</span>
      <span className="text-gray-800">{value}</span>
    </div>
  );
}
