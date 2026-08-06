const BASE = '/api';

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  if (res.status === 401) {
    window.location.reload();
    return;
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const getFaculty = () => fetchJson(`${BASE}/faculty`);

export function getEvents(params = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v != null && v !== '')
  );
  return fetchJson(`${BASE}/events?${qs}`);
}

export const createEvent = (data) =>
  fetchJson(`${BASE}/events`, { method: 'POST', body: JSON.stringify(data) });

export const updateEvent = (id, data) =>
  fetchJson(`${BASE}/events/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteEvent = (id) =>
  fetchJson(`${BASE}/events/${id}`, { method: 'DELETE' });

export const checkConflict = (data) =>
  fetchJson(`${BASE}/check-conflict`, { method: 'POST', body: JSON.stringify(data) });

export const getClassSchedule = () => fetchJson(`${BASE}/class-schedule`);

export const createClassSchedule = (data) =>
  fetchJson(`${BASE}/class-schedule`, { method: 'POST', body: JSON.stringify(data) });

export const updateClassSchedule = (id, data) =>
  fetchJson(`${BASE}/class-schedule/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteClassSchedule = (id) =>
  fetchJson(`${BASE}/class-schedule/${id}`, { method: 'DELETE' });

export function getGroups(teacherId, thesisTrack) {
  const qs = new URLSearchParams({ teacher_id: teacherId, thesis_track: thesisTrack });
  return fetchJson(`${BASE}/groups?${qs}`);
}

export const updateFacultyEmail = (id, email) =>
  fetchJson(`${BASE}/faculty/${id}/email`, { method: 'PUT', body: JSON.stringify({ email }) });
