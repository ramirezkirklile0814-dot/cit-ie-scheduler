export default function FacultyFilter({ faculty, value, onChange }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      <option value="">All Faculty</option>
      {faculty.map(f => (
        <option key={f.id} value={String(f.id)}>{f.name}</option>
      ))}
    </select>
  );
}
