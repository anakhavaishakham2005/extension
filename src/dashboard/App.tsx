import { useEffect, useState, type ReactNode } from 'react';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CalendarPage } from './pages/CalendarPage';
import { DetectionPlayground } from './pages/DetectionPlayground';
import { ModelPage } from './pages/ModelPage';
import { OverviewPage } from './pages/OverviewPage';
import { PlatformsPage } from './pages/PlatformsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { UsageLimitsPage } from './pages/UsageLimitsPage';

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

function renderSection(id: SectionId, label: string): ReactNode {
  switch (id) {
    case 'overview':
      return <OverviewPage />;
    case 'analytics':
      return <AnalyticsPage />;
    case 'calendar':
      return <CalendarPage />;
    case 'platforms':
      return <PlatformsPage />;
    case 'privacy':
      return <PrivacyPage />;
    case 'detection':
      return <DetectionPlayground />;
    case 'limits':
      return <UsageLimitsPage />;
    case 'model':
      return <ModelPage />;
    default:
      return (
        <>
          <h2 className="mb-2 text-xl font-semibold">{label}</h2>
          <p className="text-sm text-gray-600">Coming in a later phase.</p>
        </>
      );
  }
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
      <nav className="w-60 shrink-0 border-r border-gray-200 p-4">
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
      <main className="min-w-0 flex-1 p-6">{renderSection(section, current?.label ?? '')}</main>
    </div>
  );
}