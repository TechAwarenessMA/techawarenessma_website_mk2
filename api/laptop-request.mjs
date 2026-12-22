import { randomInt } from 'node:crypto';
import { put } from '@vercel/blob';

// Requests are saved as private text files in the "taa-laptop-requests" Vercel Blob store.
// Never log answers: people applying may be in financial hardship.
const required = { firstName: 120, lastName: 120, email: 254, town: 120, state: 40 };
const optional = { phone: 40, neededBy: 120, notes: 1500 };
const choices = {
  recipient: {
    me: 'The person sending this request',
    household: 'Someone in their household',
    other: 'Someone else they are helping',
  },
  computer: {
    none: 'No',
    limited: 'Shared, or not working well',
    yes: 'Yes',
  },
};
const uses = {
  school: 'School, classes or training',
  jobs: 'Job search or remote work',
  everyday: 'Everyday tasks',
  other: 'Something else',
};
const maxBodyBytes = 32 * 1024;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(input, field) {
  const entry = input.get(field);
  return typeof entry === 'string' ? entry.trim() : '';
}

const bad = (error) => Response.json({ error }, { status: 400 });

function makeReference() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join('');
}

// Tells TAA a request is waiting. Holds no answers. Best effort: the request is already saved.
async function notify(reference) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'contact@techawarenessma.com',
        to: ['contact@techawarenessma.com'],
        subject: `New laptop request ${reference}`,
        text: `Laptop request ${reference} is saved in Vercel: Storage, taa-laptop-requests, requests folder.`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.warn(`laptop-request: notice email not sent (${response.status}); request ${reference} is saved`);
  } catch {
    console.warn(`laptop-request: notice email not sent; request ${reference} is saved`);
  }
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') {
      return Response.json({ error: 'Method not allowed.' }, { status: 405, headers: { Allow: 'POST' } });
    }
    if (Number(request.headers.get('content-length')) > maxBodyBytes) return bad('Your answers are too long.');

    const input = await request.formData().catch(() => null);
    if (!input) return bad('Complete every required field.');

    // Spam trap: real people never see or fill this field.
    if (text(input, 'website')) return Response.json({ ok: true });

    const a = {};
    for (const [field, limit] of Object.entries(required)) {
      const value = text(input, field);
      if (!value || value.length > limit) return bad('Complete every required field and stay within its length limit.');
      a[field] = value;
    }
    for (const [field, limit] of Object.entries(optional)) {
      const value = text(input, field);
      if (value.length > limit) return bad('One of your answers is too long.');
      a[field] = value;
    }
    const singleLine = [a.firstName, a.lastName, a.email, a.town, a.state, a.phone, a.neededBy].join('');
    if (/[\r\n]/.test(singleLine) || !emailPattern.test(a.email)) return bad('Enter a valid name and email address.');

    for (const [field, options] of Object.entries(choices)) {
      const value = text(input, field);
      if (!Object.hasOwn(options, value)) return bad('Complete every required field.');
      a[field] = options[value];
    }
    const picked = Object.keys(uses).filter((use) => input.getAll('uses').includes(use));
    if (!picked.length) return bad('Choose at least one thing the laptop is for.');
    if (text(input, 'understands') !== 'yes') return bad('Please confirm that you understand a request does not guarantee a laptop.');

    const now = new Date();
    const reference = makeReference();
    const received = now.toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'long', timeStyle: 'short' });
    const record = [
      `Laptop request ${reference}`,
      `Received: ${received} Eastern`,
      '',
      `Name: ${a.firstName} ${a.lastName}`,
      `Email: ${a.email}`,
      `Phone: ${a.phone || '(none given)'}`,
      `Town: ${a.town}, ${a.state}`,
      '',
      `Who the laptop is for: ${a.recipient}`,
      `Has a computer now: ${a.computer}`,
      `Needed for: ${picked.map((use) => uses[use]).join('; ')}`,
      `Needed by: ${a.neededBy || '(no date given)'}`,
      'Understands a request does not guarantee a laptop: yes',
      '',
      'Notes:',
      a.notes || '(none)',
      '',
    ].join('\n');

    try {
      const day = now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
      await put(`requests/${day}-${reference}.txt`, record, {
        access: 'private',
        contentType: 'text/plain; charset=utf-8',
        abortSignal: AbortSignal.timeout(10000),
      });
    } catch (error) {
      console.error(`laptop-request: save failed: ${error?.name ?? 'unknown error'}`);
      return Response.json({ error: 'Your request could not be saved.' }, { status: 502 });
    }
    console.log(`laptop-request: saved ${reference}`);
    await notify(reference);
    return Response.json({ ok: true, reference });
  },
};
