import { describe, expect, it } from 'vitest';
import { find, summary } from '../../test/detect';

describe('email', () => {
  it('detects addresses and trims trailing punctuation', () => {
    expect(summary('mail rahul@gmail.com', 'email')).toEqual(['rahul@gmail.com (high)']);
    expect(summary('Contact rahul.k+test@mail.example.co.in.', 'email')).toEqual([
      'rahul.k+test@mail.example.co.in (high)',
    ]);
    expect(summary('ñandú@correo.es', 'email')).toEqual(['ñandú@correo.es (high)']);
  });

  it('ignores incomplete addresses', () => {
    expect(find('user@localhost and a@b', 'email')).toEqual([]);
  });
});

describe('phone numbers', () => {
  it('detects Indian mobile numbers in common formats', () => {
    expect(summary('9876543210', 'phone')).toEqual(['9876543210 (medium)']);
    expect(summary('+91 98765 43210', 'phone')).toEqual(['+91 98765 43210 (high)']);
    expect(summary('call 98765-43210', 'phone')).toEqual(['98765-43210 (high)']);
    expect(summary('mobile: 9876543210', 'phone')).toEqual(['9876543210 (high)']);
  });

  it('does not treat every long number as a phone number', () => {
    expect(find('5876543210', 'phone')).toEqual([]);
    expect(find('1234567890', 'phone')).toEqual([]);
    expect(find('9876543210123', 'phone')).toEqual([]);
    expect(find('order 12345678', 'phone')).toEqual([]);
  });

  it('detects Indian landlines and international numbers', () => {
    expect(summary('0484-2345678', 'phone')).toEqual(['0484-2345678 (medium)']);
    expect(summary('011 23456789', 'phone')).toEqual(['011 23456789 (medium)']);
    expect(summary('+1 (415) 555-2671', 'intl_phone')).toEqual(['+1 (415) 555-2671 (high)']);
    expect(summary('+44 20 7946 0958', 'intl_phone')).toEqual(['+44 20 7946 0958 (high)']);
    expect(find('+91 98765 43210', 'intl_phone')).toEqual([]);
  });
});

describe('date of birth', () => {
  it('detects dates next to a birth cue', () => {
    expect(summary('DOB: 15/08/1990', 'dob')).toEqual(['15/08/1990 (high)']);
    expect(summary('date of birth is 1990-08-15', 'dob')).toEqual(['1990-08-15 (high)']);
    expect(summary('born on 15 August 1990', 'dob')).toEqual(['15 August 1990 (high)']);
  });

  it('ignores impossible dates and dates without a cue', () => {
    expect(find('dob 32/13/1990', 'dob')).toEqual([]);
    expect(find('on 15/08/1990 we met', 'dob')).toEqual([]);
  });
});

describe('PIN code', () => {
  it('needs a PIN/postal cue', () => {
    expect(summary('pincode: 682001', 'pin_code')).toEqual(['682001 (high)']);
    expect(summary('PIN code 682 001', 'pin_code')).toEqual(['682 001 (high)']);
    expect(find('682001', 'pin_code')).toEqual([]);
  });
});

describe('names from explicit cues', () => {
  it('detects names after "my name is" and stops at the sentence', () => {
    expect(summary('my name is Rahul Menon and I live in Kochi', 'name')).toEqual(['Rahul Menon (medium)']);
    expect(summary('my name is rahul', 'name')).toEqual(['rahul (medium)']);
    expect(summary('my name is Rahul.', 'name')).toEqual(['Rahul (medium)']);
    expect(summary('my name is Dr. Anil Rao', 'name')).toEqual(['Anil Rao (medium)']);
    expect(summary('Hi, my name is Rahul Menon. Email: x', 'name')).toEqual(['Rahul Menon (medium)']);
    expect(summary('my name is Anil K. Rao', 'name')).toEqual(['Anil K. Rao (medium)']);
  });

  it('detects labelled and relative names', () => {
    expect(summary('Name: Priya Nair, age 30', 'name')).toEqual(['Priya Nair (medium)']);
    expect(summary("Father's name: Suresh Kumar", 'name')).toEqual(['Suresh Kumar (medium)']);
    expect(summary('S/O Ramesh Kumar', 'name')).toEqual(['Ramesh Kumar (medium)']);
  });

  it('is conservative for labels followed by lower-case words', () => {
    expect(find('name: python', 'name')).toEqual([]);
    expect(find('username: bob', 'name')).toEqual([]);
  });
});

describe('addresses from explicit cues', () => {
  it('detects address lines with enough structure', () => {
    expect(summary('Address: 12 MG Road, Kochi, Kerala 682001', 'address')).toEqual([
      '12 MG Road, Kochi, Kerala 682001 (medium)',
    ]);
    expect(find('address: please email me', 'address')).toEqual([]);
  });

  it('stops at the end of the sentence but keeps abbreviations like "St."', () => {
    expect(summary('Address: 12 MG Road, Kochi, Kerala 682001. Please reply.', 'address')).toEqual([
      '12 MG Road, Kochi, Kerala 682001 (medium)',
    ]);
    expect(summary('Address: H.No. 12, St. Mary Road, Kochi', 'address')).toEqual([
      'H.No. 12, St. Mary Road, Kochi (medium)',
    ]);
  });
});