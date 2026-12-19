const SECTIONS = [
  'Overview',
  'Usage Analytics',
  'Calendar',
  'AI Platforms',
  'Privacy Protection',
  'Detection Settings',
  'Usage Limits',
  'Model Management',
  'Data Management',
  'General Settings',
] as const;

export function App() {
  return (
    <div className="flex min-h-screen">
      <nav className="w-60 border-r border-gray-200 p-4">
        <h1 className="mb-4 text-lg font-semibold">AI Privacy Guard</h1>
        <ul className="space-y-1 text-sm">
          {SECTIONS.map((name) => (
            <li key={name} className="rounded px-2 py-1 hover:bg-gray-100">
              {name}
            </li>
          ))}
        </ul>
      </nav>
      <main className="flex-1 p-6">
        <p className="text-sm text-gray-600">Dashboard placeholder (Phase 1).</p>
      </main>
    </div>
  );
}