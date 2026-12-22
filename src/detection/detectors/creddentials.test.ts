import { describe, expect, it } from 'vitest';
import { find, summary } from '../../test/detect';

describe('passwords and PINs', () => {
  it('detects explicit passwords', () => {
    expect(summary('my password is Hunter2!', 'password')).toEqual(['Hunter2! (high)']);
    expect(summary('password: abc123', 'password')).toEqual(['abc123 (high)']);
  });

  it('ignores ordinary sentences about passwords', () => {
    expect(find('the password is required', 'password')).toEqual([]);
    expect(find('password reset link', 'password')).toEqual([]);
  });

  it('detects ATM and UPI PINs', () => {
    expect(summary('my ATM pin is 4821', 'password')).toEqual(['4821 (high)']);
  });
});

describe('one-time codes', () => {
  it('detects codes after and before a cue', () => {
    expect(summary('Your OTP is 482913', 'otp')).toEqual(['482913 (high)']);
    expect(summary('verification code: 123 456', 'otp')).toEqual(['123 456 (high)']);
    expect(summary('482913 is your OTP', 'otp')).toEqual(['482913 (high)']);
  });

  it('does not take a phone number as an OTP', () => {
    expect(find('OTP sent to 9876543210', 'otp')).toEqual([]);
  });
});

describe('keys, tokens and secrets', () => {
  it('detects well-known API key formats', () => {
    expect(find('key sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789', 'api_key')).toHaveLength(1);
    expect(find('AKIAIOSFODNN7EXAMPLE', 'api_key')).toHaveLength(1);
    expect(find(`ghp_${'a'.repeat(36)}`, 'api_key')).toHaveLength(1);
  });

  it('detects a labelled API key', () => {
    expect(summary('api_key = "abcd1234efgh5678ijkl"', 'api_key')).toEqual(['abcd1234efgh5678ijkl (high)']);
  });

  it('detects JWTs and bearer tokens', () => {
    const jwt =
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    expect(find(`token ${jwt}`, 'access_token')[0]?.value).toBe(jwt);
    expect(find('Authorization: Bearer abcdefghijklmnopqrstuvwxyz123456', 'access_token')).toHaveLength(1);
  });

  it('detects private key blocks, including unterminated ones', () => {
    const pem = '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkq\n-----END PRIVATE KEY-----';
    expect(find(`here:\n${pem}\nthanks`, 'private_key')[0]?.value).toBe(pem);
    const partial = '-----BEGIN RSA PRIVATE KEY-----\nMIIEvQIBADANBgkq';
    expect(find(partial, 'private_key')[0]?.value).toBe(partial);
  });

  it('detects session cookies and recovery codes', () => {
    expect(summary('Cookie: JSESSIONID=ABCDEF1234567890ABCD', 'session_id')).toEqual(['ABCDEF1234567890ABCD (high)']);
    expect(summary('recovery code: abcd-1234-efgh', 'recovery_code')).toEqual(['abcd-1234-efgh (high)']);
    const words = 'one two three four five six seven eight nine ten eleven twelve';
    expect(find(`seed phrase: ${words}`, 'recovery_code')[0]?.value).toBe(words);
  });
});