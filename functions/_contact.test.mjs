import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildZohoMessage, validateContactSubmission } from './_contact.mjs';

describe('validateContactSubmission', () => {
  it('requires the same visible fields used by the current contact form', () => {
    const result = validateContactSubmission({
      'your-name': 'Chris',
      'your-email': 'chris@example.com'
    });

    assert.equal(result.ok, false);
    assert.deepEqual(result.missing, ['your-surname', 'your-phone', 'your-company', 'your-message']);
  });

  it('rejects invalid email addresses', () => {
    const result = validateContactSubmission({
      'your-name': 'Chris',
      'your-surname': 'Mella',
      'your-email': 'not-an-email',
      'your-phone': '+54 11 1234 5678',
      'your-company': '3D',
      'your-message': 'Necesito una impresora.'
    });

    assert.equal(result.ok, false);
    assert.equal(result.error, 'invalid_email');
  });
});

describe('buildZohoMessage', () => {
  it('builds a Zoho-compatible HTML message for ventas', () => {
    const message = buildZohoMessage(
      {
        'your-name': 'Chris',
        'your-surname': 'Mella',
        'your-email': 'chris@example.com',
        'your-phone': '+54 11 1234 5678',
        'your-company': 'Cliente SA',
        'your-industry': 'Manufactura',
        'your-title': 'CEO',
        'your-message': 'Quiero cotizar una impresora.'
      },
      {
        CONTACT_FROM_EMAIL: 'ventas@3dneworld.com',
        CONTACT_TO_EMAIL: 'ventas@3dneworld.com'
      }
    );

    assert.equal(message.fromAddress, 'ventas@3dneworld.com');
    assert.equal(message.toAddress, 'ventas@3dneworld.com');
    assert.equal(message.mailFormat, 'html');
    assert.match(message.subject, /Cliente SA/);
    assert.match(message.content, /chris@example.com/);
    assert.match(message.content, /Quiero cotizar una impresora\./);
  });
});
