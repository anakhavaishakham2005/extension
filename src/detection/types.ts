export type Confidence = "high" | "medium" | "low";

export const CONFIDENCE_RANK: Record<Confidence, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export type CategoryGroup =
  | "indian_id"
  | "financial"
  | "personal"
  | "health"
  | "credentials"
  | "international"
  | "named_entity";

export const CATEGORY_INFO = {
  // Indian government identification
  aadhaar: { label: "Aadhaar number", group: "indian_id" },
  pan: { label: "PAN", group: "indian_id" },
  voter_id: { label: "Voter ID (EPIC)", group: "indian_id" },
  passport: { label: "Passport number", group: "indian_id" },
  driving_licence: { label: "Driving licence", group: "indian_id" },
  ration_card: { label: "Ration card", group: "indian_id" },
  uan: { label: "UAN / EPFO ID", group: "indian_id" },
  esic: { label: "ESIC number", group: "indian_id" },
  abha: { label: "ABHA health ID", group: "indian_id" },
  gstin: { label: "GSTIN", group: "indian_id" },
  // Financial
  credit_card: { label: "Card number", group: "financial" },
  cvv: { label: "CVV", group: "financial" },
  bank_account: { label: "Bank account", group: "financial" },
  ifsc: { label: "IFSC code", group: "financial" },
  upi_id: { label: "UPI ID", group: "financial" },
  upi_ref: { label: "UPI reference", group: "financial" },
  customer_id: { label: "Customer ID", group: "financial" },
  loan_account: { label: "Loan account", group: "financial" },
  demat: { label: "Demat account", group: "financial" },
  trading_account: { label: "Trading account", group: "financial" },
  insurance_policy: { label: "Insurance policy", group: "financial" },
  folio: { label: "Mutual fund folio", group: "financial" },
  // Personal and contact
  name: { label: "Name", group: "personal" },
  dob: { label: "Date of birth", group: "personal" },
  phone: { label: "Phone number", group: "personal" },
  email: { label: "Email address", group: "personal" },
  address: { label: "Address", group: "personal" },
  pin_code: { label: "PIN code", group: "personal" },
  // Healthcare
  patient_id: { label: "Patient ID", group: "health" },
  medical_record: { label: "Medical record number", group: "health" },
  prescription_id: { label: "Prescription ID", group: "health" },
  health_insurance: { label: "Health insurance ID", group: "health" },
  // Credentials
  password: { label: "Password / PIN", group: "credentials" },
  otp: { label: "One-time code", group: "credentials" },
  api_key: { label: "API key", group: "credentials" },
  access_token: { label: "Access token", group: "credentials" },
  private_key: { label: "Private key", group: "credentials" },
  recovery_code: { label: "Recovery code", group: "credentials" },
  session_id: { label: "Session ID", group: "credentials" },
  // International
  us_ssn: { label: "US SSN", group: "international" },
  uk_nino: { label: "UK National Insurance number", group: "international" },
  ca_sin: { label: "Canadian SIN", group: "international" },
  iban: { label: "IBAN", group: "international" },
  swift: { label: "SWIFT/BIC", group: "international" },
  intl_passport: { label: "Passport number (intl)", group: "international" },
  intl_phone: { label: "Phone number (intl)", group: "international" },
  national_id: { label: "National / tax ID", group: "international" },
  // Named entities (model-based, Phase 7)
  location: { label: "Location", group: "named_entity" },
} as const satisfies Record<string, { label: string; group: CategoryGroup }>;

export type PiiCategory = keyof typeof CATEGORY_INFO;

export const PII_CATEGORIES = Object.keys(CATEGORY_INFO) as PiiCategory[];

/** One detected sensitive value. `value` is the original text and must never be logged or stored. */
export interface Detection {
  category: PiiCategory;
  start: number;
  end: number;
  value: string;
  confidence: Confidence;
  detector: string;
}

export interface RawMatch {
  category: PiiCategory;
  start: number;
  end: number;
  confidence: Confidence;
  detector: string;
}

/** Runs on normalized text and returns spans in that text. */
export type DetectorFn = (text: string) => RawMatch[];

export interface DetectorDef {
  id: string;
  categories: readonly PiiCategory[];
  run: DetectorFn;
}

export interface DetectOptions {
  /** Categories to detect. Default: all. */
  enabled?: ReadonlySet<PiiCategory>;
  /** Drop detections below this confidence. Default: 'low' (keep everything). */
  minConfidence?: Confidence;
}
