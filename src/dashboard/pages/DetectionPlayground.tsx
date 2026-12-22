import { useMemo, useState } from 'react';
import { detectPii } from '../../detection/engine';
import { redactForDisplay } from '../../detection/redact';
import { CATEGORY_INFO } from '../../detection/types';

// Fake sample data for trying the detector (all values are made up).
const SAMPLE = `Hi, my name is Rahul Menon. Email: rahul.menon@gmail.com, phone +91 98765 43210.
Aadhaar: 2341 2341 2346, PAN ABCPE1234F, DOB: 15/08/1990.
Card 4111 1111 1111 1111 CVV 123, bank account no 50100234567890, IFSC HDFC0001234, UPI rahul@okhdfcbank.
My password is Hunter2! and the OTP is 482913.
Address: 12 MG Road, Kochi, Kerala 682001. GSTIN 27AAPFU0939F1ZV.`;

export function DetectionPlayground() {
  const [text, setText] = useState('');
  const detections = useMemo(() => detectPii(text), [text]);

  return (
    <section className="max-w-4xl space-y-4">
      <h2 className="text-xl font-semibold">Detection Settings</h2>
      <p className="text-sm text-gray-600">
        Category selection arrives in a later phase. For now this page lets you try the detector. Everything runs
        locally in this page: nothing is stored or sent anywhere, and sensitive values are partly hidden below.
      </p>

      <textarea
        className="h-40 w-full rounded border border-gray-300 p-2 text-sm"
        placeholder="Type or paste text to test…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex gap-2 text-sm">
        <button type="button" className="rounded bg-gray-100 px-3 py-1 hover:bg-gray-200" onClick={() => setText(SAMPLE)}>
          Load sample (fake data)
        </button>
        <button type="button" className="rounded bg-gray-100 px-3 py-1 hover:bg-gray-200" onClick={() => setText('')}>
          Clear
        </button>
      </div>

      <p className="text-sm">{detections.length} item(s) found</p>
      {detections.length > 0 && (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500">
              <th className="py-2">Category</th>
              <th>Value (partly hidden)</th>
              <th>Confidence</th>
              <th>Detector</th>
            </tr>
          </thead>
          <tbody>
            {detections.map((d) => (
              <tr key={`${d.start}-${d.end}`} className="border-b border-gray-100">
                <td className="py-2">{CATEGORY_INFO[d.category].label}</td>
                <td className="font-mono">{redactForDisplay(d.value, d.category)}</td>
                <td>{d.confidence}</td>
                <td className="text-gray-500">{d.detector}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}