import { PLATFORMS, PLATFORM_LABELS, type Platform } from '../../shared/platform';
import { useSettings } from '../../ui/useSettings';

export function PlatformsPage() {
  const { settings, error, update } = useSettings();

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!settings) return <p className="text-sm text-gray-600">Loading…</p>;

  const toggle = (platform: Platform): void => {
    void update({
      ...settings,
      enabledPlatforms: {
        ...settings.enabledPlatforms,
        [platform]: !settings.enabledPlatforms[platform],
      },
    });
  };

  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold">AI Platforms</h2>
      <ul className="space-y-2">
        {PLATFORMS.map((platform) => (
          <li key={platform}>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={settings.enabledPlatforms[platform]}
                onChange={() => toggle(platform)}
              />
              {PLATFORM_LABELS[platform]}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}