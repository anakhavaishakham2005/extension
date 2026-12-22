import { describe, expect, it } from 'vitest';
import { find, summary } from '../../test/detect';

describe('payment cards', () => {
  it('needs a valid Luhn checksum', () => {
    expect(summary('pay with 4111 1111 1111 1111', 'credit_card')).toEqual(['4111 1111 1111 1111 (high)']);
    expect(find('4111 1111 1111 1112', 'credit_card')).toEqual([]);
  });

  it('rates unformatted numbers lower unless a card cue is nearby', () => {
    expect(summary('4111111111111111', 'credit_card')).toEqual(['4111111111111111 (medium)']);
    expect(summary('card 5555555555554444', 'credit_card')).toEqual(['5555555555554444 (high)']);
  });

  it('supports Amex formatting and ignores overlong digit groups', () => {
    expect(summary('3782 822463 10005', 'credit_card')).toEqual(['3782 822463 10005 (high)']);
    expect(find('4111 1111 1111 1111 1234 5678', 'credit_card')).toEqual([]);
  });
});

describe('financial identifiers', () => {
  it('detects CVV next to a cue only', () => {
    expect(summary('CVV: 123', 'cvv')).toEqual(['123 (high)']);
    expect(summary('cvv number is 4567', 'cvv')).toEqual(['4567 (high)']);
    expect(find('123', 'cvv')).toEqual([]);
  });

  it('detects bank accounts next to a cue only', () => {
    expect(summary('bank account no: 50100234567890', 'bank_account')).toEqual(['50100234567890 (high)']);
    expect(find('50100234567890', 'bank_account')).toEqual([]);
  });

  it('detects IFSC codes', () => {
    expect(summary('SBIN0001234', 'ifsc')).toEqual(['SBIN0001234 (high)']);
    expect(summary('ifsc: sbin0001234', 'ifsc')).toEqual(['sbin0001234 (medium)']);
    expect(find('sbin0001234', 'ifsc')).toEqual([]);
  });

  it('separates UPI IDs from email addresses', () => {
    expect(summary('pay rahul@oksbi', 'upi_id')).toEqual(['rahul@oksbi (high)']);
    expect(find('rahul@somebank', 'upi_id')).toEqual([]);
    expect(summary('upi id rahul@somebank', 'upi_id')).toEqual(['rahul@somebank (medium)']);
    expect(find('rahul@gmail.com', 'upi_id')).toEqual([]);
    expect(find('rahul@gmail.com', 'email')).toHaveLength(1);
  });

  it('detects UPI references, customer IDs and loan accounts', () => {
    expect(summary('UPI ref no 412345678901', 'upi_ref')).toEqual(['412345678901 (high)']);
    expect(summary('customer id: CUST12345', 'customer_id')).toEqual(['CUST12345 (high)']);
    expect(find('customer id is required', 'customer_id')).toEqual([]);
    expect(summary('loan account no. LN-2023-45678', 'loan_account')).toEqual(['LN-2023-45678 (high)']);
  });

  it('detects demat, trading, insurance and folio identifiers', () => {
    expect(summary('IN30123456789012', 'demat')).toEqual(['IN30123456789012 (high)']);
    expect(summary('demat account 1234 5678 9012 3456', 'demat')).toEqual(['1234 5678 9012 3456 (high)']);
    expect(summary('client code AB12345', 'trading_account')).toEqual(['AB12345 (medium)']);
    expect(summary('policy number POL123456', 'insurance_policy')).toEqual(['POL123456 (high)']);
    expect(summary('folio no 12345678/12', 'folio')).toEqual(['12345678/12 (high)']);
  });
});