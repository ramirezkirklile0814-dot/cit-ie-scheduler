import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import CalendarDashboard from './pages/CalendarDashboard';
import ConsolidatedView from './pages/ConsolidatedView';
import EditingSchedule from './pages/EditingSchedule';
import EventForm from './components/EventForm';
import ClassScheduleSettings from './components/ClassScheduleSettings';
import FacultyEmailSettings from './components/FacultyEmailSettings';
import Login from './pages/Login';
import * as api from './api/client';

export default function App() {
  const [auth, setAuth] = useState(null); // null=checking, false=unauthed, true=authed
  const [faculty, setFaculty] = useState([]);
  const [classSchedule, setClassSchedule] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [showClassSchedule, setShowClassSchedule] = useState(false);
  const [showFacultyEmails, setShowFacultyEmails] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    fetch('/api/auth/status', { credentials: 'include' })
      .then(r => r.json())
      .then(data => setAuth(data.authenticated))
      .catch(() => setAuth(false));
  }, []);

  const refreshFaculty = useCallback(() => {
    api.getFaculty().then(setFaculty).catch(console.error);
  }, []);

  const refreshClassSchedule = useCallback(() => {
    api.getClassSchedule().then(setClassSchedule).catch(console.error);
  }, []);

  useEffect(() => {
    if (auth) {
      refreshFaculty();
      refreshClassSchedule();
    }
  }, [auth, refreshFaculty, refreshClassSchedule]);

  const handleEdit = useCallback((event) => {
    setEditingEvent(event);
    setShowForm(true);
  }, []);

  const handleSave = useCallback(() => {
    setShowForm(false);
    setEditingEvent(null);
    setRefreshKey(k => k + 1);
  }, []);

  const handleClose = useCallback(() => {
    setShowForm(false);
    setEditingEvent(null);
  }, []);

  const triggerRefresh = useCallback(() => setRefreshKey(k => k + 1), []);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setAuth(false);
    setFaculty([]);
  }

  if (auth === null) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    );
  }

  if (!auth) {
    return <Login onLogin={() => setAuth(true)} />;
  }

  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        {/* Top Navigation */}
        <nav className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-40">
          <div className="max-w-screen-2xl mx-auto px-4 py-3 flex items-center gap-4">
            {/* Logo */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-xs">IE</div>
              <div className="hidden sm:block">
                <div className="text-sm font-semibold text-gray-800 leading-tight">CIT-U IE Dept</div>
                <div className="text-xs text-gray-500 leading-tight">Faculty Scheduler</div>
              </div>
            </div>

            {/* Page links */}
            <div className="flex gap-1 ml-2">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
                  }`
                }
              >
                Calendar
              </NavLink>
              <NavLink
                to="/consolidated"
                className={({ isActive }) =>
                  `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
                  }`
                }
              >
                Consolidated
              </NavLink>
              <NavLink
                to="/editing-schedule"
                className={({ isActive }) =>
                  `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
                  }`
                }
              >
                Editing Schedule
              </NavLink>
            </div>

            {/* Actions */}
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => setShowClassSchedule(true)}
                className="px-3 py-2 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                title="Set official class hours per Thesis Track"
              >
                Class Schedule
              </button>
              <button
                onClick={() => setShowFacultyEmails(true)}
                className="px-3 py-2 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                title="Set faculty emails for booking notifications"
              >
                Faculty Emails
              </button>
              <button
                onClick={() => { setEditingEvent(null); setShowForm(true); }}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors flex items-center gap-1.5"
              >
                <span className="text-lg leading-none">+</span>
                <span>Add Event</span>
              </button>
              <button
                onClick={handleLogout}
                className="px-3 py-2 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                title="Sign out"
              >
                Sign out
              </button>
            </div>
          </div>
        </nav>

        {/* Pages */}
        <main className="max-w-screen-2xl mx-auto">
          <Routes>
            <Route
              path="/"
              element={
                <CalendarDashboard
                  faculty={faculty}
                  refreshKey={refreshKey}
                  onEdit={handleEdit}
                  onRefresh={triggerRefresh}
                />
              }
            />
            <Route
              path="/consolidated"
              element={
                <ConsolidatedView
                  faculty={faculty}
                  refreshKey={refreshKey}
                  onEdit={handleEdit}
                  onRefresh={triggerRefresh}
                />
              }
            />
            <Route
              path="/editing-schedule"
              element={<EditingSchedule faculty={faculty} />}
            />
          </Routes>
        </main>

        {/* Event Form Modal */}
        {showForm && (
          <EventForm
            event={editingEvent}
            faculty={faculty}
            classSchedule={classSchedule}
            onClose={handleClose}
            onSave={handleSave}
          />
        )}

        {/* Class Schedule Settings Modal */}
        {showClassSchedule && (
          <ClassScheduleSettings
            schedule={classSchedule}
            faculty={faculty}
            onClose={() => setShowClassSchedule(false)}
            onChange={refreshClassSchedule}
          />
        )}

        {/* Faculty Email Settings Modal */}
        {showFacultyEmails && (
          <FacultyEmailSettings
            faculty={faculty}
            onClose={() => setShowFacultyEmails(false)}
            onChange={refreshFaculty}
          />
        )}
      </div>
    </Router>
  );
}
