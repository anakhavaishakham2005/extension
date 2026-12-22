import { useCallback, useEffect, useState } from 'react';
import { MODEL_DIR, MODEL_FILES, formatBytes, modelFileUrl, type ModelState, type ModelStatus } from '../../shared/ml';
import { sendRequest } from '../../shared/client';

const STATE_LABEL: Record<ModelState, string> = {
  files_missing: 'Model files not added yet',
  not_loaded: 'Ready to load (loads automatically when needed)',
  loading: 'Loading…',
  ready: 'Loaded and ready',
  error: 'Could not load',
};

const FILE_LABEL = { ok: 'OK', missing: 'Missing', too_small: 'Too small (incomplete download?)' } as const;

export function ModelPage() {
  const [status, setStatus] = useState<ModelStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async (): Promise<void> => {
    const reply = await sendRequest<'MODEL_STATUS'>({ type: 'MODEL_STATUS' });
    if (reply.ok) {
      setStatus(reply.data);
      setError(null);
    } else {
      setError(reply.error);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (type: 'MODEL_LOAD' | 'MODEL_UNLOAD'): Promise<void> => {
    setBusy(true);
    const reply =
      type === 'MODEL_LOAD'
        ? await sendRequest<'MODEL_LOAD'>({ type: 'MODEL_LOAD' })
        : await sendRequest<'MODEL_UNLOAD'>({ type: 'MODEL_UNLOAD' });
    if (reply.ok) {
      setStatus(reply.data);
      setError(null);
    } else {
      setError(reply.error);
    }
    setBusy(false);
  };

  return (
    <section className="max-w-3xl space-y-6">
      <h2 className="text-xl font-semibold">Model Management</h2>
      <p className="text-sm text-gray-600">
        A small language model (BERT-base-NER) runs only on this computer to find names and places. If it is
        unavailable, detection still works with the pattern rules, just without names and places.
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {status && (
        <div className="space-y-4">
          <div className="rounded-lg border border-gray-200 p-4 text-sm">
            <p className="font-medium">{STATE_LABEL[status.state]}</p>
            {status.error && <p className="mt-1 text-red-600">Problem: {status.error}</p>}
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-gray-600">
              <dt>Model</dt>
              <dd>{status.modelId}</dd>
              <dt>Precision / backend</dt>
              <dd>
                {status.dtype} / {status.device}
              </dd>
              <dt>Runtime</dt>
              <dd>Transformers.js {status.runtimeVersion}</dd>
              <dt>Files found</dt>
              <dd>{formatBytes(status.storageBytes)}</dd>
              <dt>Last load time</dt>
              <dd>{status.loadMs === null ? '—' : `${(status.loadMs / 1000).toFixed(1)} s`}</dd>
            </dl>
          </div>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="py-2">File</th>
                <th>Status</th>
                <th>Size</th>
              </tr>
            </thead>
            <tbody>
              {status.files.map((file) => (
                <tr key={file.path} className="border-b border-gray-100">
                  <td className="py-2 font-mono">{file.path}</td>
                  <td className={file.state === 'ok' ? 'text-green-700' : 'text-red-600'}>{FILE_LABEL[file.state]}</td>
                  <td>{file.bytes === null ? '—' : formatBytes(file.bytes)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex gap-2 text-sm">
            <button type="button" disabled={busy} onClick={() => void refresh()} className="rounded bg-gray-100 px-3 py-1 hover:bg-gray-200 disabled:opacity-50">
              Refresh
            </button>
            <button type="button" disabled={busy || status.state === 'files_missing'} onClick={() => void run('MODEL_LOAD')} className="rounded bg-gray-900 px-3 py-1 text-white hover:bg-gray-700 disabled:opacity-50">
              {busy ? 'Working…' : 'Load model now'}
            </button>
            <button type="button" disabled={busy || status.state !== 'ready'} onClick={() => void run('MODEL_UNLOAD')} className="rounded bg-gray-100 px-3 py-1 hover:bg-gray-200 disabled:opacity-50">
              Unload (free memory)
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2 rounded-lg border border-gray-200 p-4 text-sm">
        <h3 className="font-medium">Adding the model files</h3>
        <p className="text-gray-600">
          Download each file below and save it in your project folder <code>public/{MODEL_DIR}/</code> (put the
          model file inside an <code>onnx</code> subfolder). Then run <code>npm.cmd run build</code> and reload the
          extension.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          {MODEL_FILES.map((file) => (
            <li key={file.path}>
              <a className="text-indigo-600 underline" href={modelFileUrl(file.path)} target="_blank" rel="noreferrer">
                {file.path}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-gray-600">
          Nothing is downloaded or cached by the extension, so there is no cache to clear: the files live in the
          extension folder.
        </p>
      </div>
    </section>
  );
}