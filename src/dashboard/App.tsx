import { useEffect, useState } from 'react';
import { PlatformsPage } from './pages/PlatformsPage';

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'analytics', label: 'Usage Analytics' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'platforms', label: 'AI Platforms' },
  { id: 'privacy', label: 'Privacy Protection' },
  { id: 'detection', label: 'Detection Settings' },
  { id: 'limits', label: 'Usage Limits' },
  { id: 'model', label: 'Model Management' },
  { id: 'data', label: 'Data Management' },
  { id: 'general', label: 'General Settings' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

function readSection(): SectionId {
  const hash = window.location.hash.slice(1);
  return SECTIONS.find((section) => section.id === hash)?.id ?? 'overview';
}

export function App() {
  const [section, setSection] = useState<SectionId>(readSection);

  useEffect(() => {
    const onHashChange = (): void => setSection(readSection());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const current = SECTIONS.find((s) => s.id === section);

  return (
    <div className="flex min-h-screen">
      <nav className="w-60 border-r border-gray-200 p-4">
        <h1 className="mb-4 text-lg font-semibold">AI Privacy Guard</h1>
        <ul className="space-y-1 text-sm">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className={`block rounded px-2 py-1 hover:bg-gray-100 ${
                  s.id === section ? 'bg-gray-100 font-medium' : ''
                }`}
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <main className="flex-1 p-6">
        {section === 'platforms' ? (
          <PlatformsPage />
        ) : (
          <>
            <h2 className="mb-2 text-xl font-semibold">{current?.label}</h2>
            <p className="text-sm text-gray-600">Coming in a later phase.</p>
          </>
        )}
      </main>
    </div>
  );
}