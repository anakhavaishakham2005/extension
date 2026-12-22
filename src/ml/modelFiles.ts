import { MODEL_FILES, type ModelFileSpec, type ModelFileStatus } from '../shared/ml';

export type FetchLike = (url: string) => Promise<Response>;

/**
 * Checks which model files are present in the extension, by requesting each one and reading the
 * headers only (the body is cancelled, so the 100 MB file is not downloaded).
 */
export async function checkModelFiles(
  fetchImpl: FetchLike,
  baseUrl: string,
  specs: readonly ModelFileSpec[] = MODEL_FILES,
): Promise<ModelFileStatus[]> {
  return Promise.all(
    specs.map(async (spec): Promise<ModelFileStatus> => {
      try {
        const response = await fetchImpl(`${baseUrl}${spec.path}`);
        const length = Number(response.headers.get('content-length'));
        await response.body?.cancel().catch(() => undefined);
        if (!response.ok) return { path: spec.path, state: 'missing', bytes: null };
        const bytes = Number.isFinite(length) && length > 0 ? length : null;
        if (bytes !== null && bytes < spec.minBytes) return { path: spec.path, state: 'too_small', bytes };
        return { path: spec.path, state: 'ok', bytes };
      } catch {
        return { path: spec.path, state: 'missing', bytes: null };
      }
    }),
  );
}

export function allFilesOk(files: readonly ModelFileStatus[]): boolean {
  return files.length > 0 && files.every((file) => file.state === 'ok');
}