export function minutesToTime(minutes) {
  if (minutes == null) return '';
  const h = Math.floor(minutes / 60).toString().padStart(2, '0');
  const m = (minutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

export function timeToMinutes(timeStr) {
  if (!timeStr) return null;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

// 06:00 – 22:00 in 30-min steps
export const TIME_OPTIONS = (() => {
  const opts = [];
  for (let h = 6; h <= 22; h++) {
    for (let m = 0; m < 60; m += 30) {
      if (h === 22 && m > 0) break;
      opts.push({
        value: h * 60 + m,
        label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      });
    }
  }
  return opts;
})();

// Alphabetical order
export const THESIS_TRACKS = [
  'Capstone', 'Design Project', 'Feasibility Study', 'IRP', 'OJT', 'Systems',
];

// Alphabetical order
export const ACTIVITY_TYPES = [
  'Consultation', 'Editing', 'Final Defense', 'RPF Defense', 'Revalida',
];

// Consultation and Editing are the "dual-type" weekly-booked sessions:
// flexible-time Consultation vs. fixed-time Editing, capped at one each per group per week.
export const CONSULTATION_TYPES = ['Consultation', 'Editing'];
export const CONSULTATION_WINDOW_START = 8 * 60; // 08:00
export const CONSULTATION_WINDOW_END = 22 * 60; // 22:00

// Alphabetical order
export const STATUS_OPTIONS = ['Done', 'No Show'];

// Alphabetical order
export const APPROVAL_STATUSES = ['Approved', 'Not Approved'];

// Sent as group_number when the user wants a fresh group code auto-assigned server-side
export const NEW_GROUP_SENTINEL = '__new__';

export const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DOW_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const TRACK_ABBR = {
  'Design Project': 'DP',
  'Capstone': 'Cap',
  'Feasibility Study': 'FS',
  'OJT': 'OJT',
  'Systems': 'Sys',
  'IRP': 'IRP',
};

// Explicit class strings — avoids Tailwind JIT purging dynamic names
export const TRACK_STYLES = {
  'Design Project': {
    chip: 'bg-blue-100 text-blue-800 border-blue-300',
    card: 'bg-blue-50 border-blue-200',
    dot: 'bg-blue-500',
  },
  Capstone: {
    chip: 'bg-purple-100 text-purple-800 border-purple-300',
    card: 'bg-purple-50 border-purple-200',
    dot: 'bg-purple-500',
  },
  'Feasibility Study': {
    chip: 'bg-green-100 text-green-800 border-green-300',
    card: 'bg-green-50 border-green-200',
    dot: 'bg-green-500',
  },
  OJT: {
    chip: 'bg-amber-100 text-amber-800 border-amber-300',
    card: 'bg-amber-50 border-amber-200',
    dot: 'bg-amber-500',
  },
  Systems: {
    chip: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    card: 'bg-cyan-50 border-cyan-200',
    dot: 'bg-cyan-500',
  },
  IRP: {
    chip: 'bg-rose-100 text-rose-800 border-rose-300',
    card: 'bg-rose-50 border-rose-200',
    dot: 'bg-rose-500',
  },
};

export function getTrackStyle(track) {
  return TRACK_STYLES[track] || {
    chip: 'bg-gray-100 text-gray-800 border-gray-300',
    card: 'bg-gray-50 border-gray-200',
    dot: 'bg-gray-500',
  };
}
