import { randomInt } from 'node:crypto';
import { put } from '@vercel/blob';

// Applications are saved as private text files in the "taa-volunteers" Vercel Blob store,
// kept apart from the laptop requests. Never log answers: most applicants are minors.
const storeId = 'store_bICkD4FxIDqLiz9a';
const required = {
  fullName: 160,
  email: 254,
  school: 160,
  location: 200,
  why: 3000,
  ref1Name: 160,
  ref1Relationship: 160,
  ref1Contact: 254,
  ref2Name: 160,
  ref2Relationship: 160,
  ref2Contact: 254,
};
const maxBodyBytes = 32 * 1024;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(input, field) {
  const entry = input.get(field);
  return typeof entry === 'string' ? entry.trim() : '';
}

const bad = (error) => Response.json({ error }, { status: 400 });
const isEmailOrPhone = (value) => emailPattern.test(value) || (/^[\d\s()+.x-]+$/i.test(value) && value.replace(/\D/g, '').length >= 10);

function makeReference() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join('');
}

async function save(request, pathname, record) {
  // Passed explicitly so a missing token fails here instead of falling back to the laptop store.
  const oidcToken = request.headers.get('x-vercel-oidc-token');
  if (!oidcToken) throw new Error('no OIDC token');
  await put(pathname, record, {
    access: 'private',
    contentType: 'text/plain; charset=utf-8',
    oidcToken,
    storeId,
    abortSignal: AbortSignal.timeout(10000),
  });
}

// Tells TAA an application is waiting. Holds no answers. Best effort: the application is already saved.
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
        subject: `New volunteer application ${reference}`,
        text: `Volunteer application ${reference} is saved in Vercel: Storage, taa-volunteers, applications folder.`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.warn(`volunteer: notice email not sent (${response.status}); application ${reference} is saved`);
  } catch {
    console.warn(`volunteer: notice email not sent; application ${reference} is saved`);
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
      if (field !== 'why' && /[\r\n]/.test(value)) return bad('Complete every required field.');
      a[field] = value;
    }
    if (!emailPattern.test(a.email)) return bad('Enter a valid email address for yourself.');
    if (!isEmailOrPhone(a.ref1Contact) || !isEmailOrPhone(a.ref2Contact)) {
      return bad('Give an email address or a phone number with area code for each reference.');
    }

    const age = text(input, 'age');
    if (!/^1[3-9]$/.test(age)) return bad('Volunteers need to be 13 to 19 years old.');
    let guardian = '(18 or older, not asked)';
    if (Number(age) < 18) {
      const name = text(input, 'guardianName');
      const email = text(input, 'guardianEmail');
      if (!name || name.length > 160 || email.length > 254 || /[\r\n]/.test(name) || !emailPattern.test(email)) {
        return bad('If you are under 18, add a parent or guardian’s name and email.');
      }
      guardian = `${name}, ${email}`;
    }

    const now = new Date();
    const reference = makeReference();
    const received = now.toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'long', timeStyle: 'short' });
    const record = [
      `Volunteer application ${reference}`,
      `Received: ${received} Eastern`,
      '',
      `Name: ${a.fullName}`,
      `Email: ${a.email}`,
      `Age: ${age}`,
      `School: ${a.school}`,
      `Library or town: ${a.location}`,
      '',
      `Parent or guardian: ${guardian}`,
      'Parent permission: NOT given by this form. Ask the parent or guardian directly.',
      '',
      `Reference 1: ${a.ref1Name} (${a.ref1Relationship}), ${a.ref1Contact}`,
      `Reference 2: ${a.ref2Name} (${a.ref2Relationship}), ${a.ref2Contact}`,
      '',
      'Why they want to volunteer:',
      a.why,
      '',
    ].join('\n');

    try {
      const day = now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
      await save(request, `applications/${day}-${reference}.txt`, record);
    } catch (error) {
      console.error(`volunteer: save failed: ${error?.name ?? 'unknown error'}: ${error?.message ?? ''}`);
      return Response.json({ error: 'Your application could not be saved.' }, { status: 502 });
    }
    console.log(`volunteer: saved ${reference}`);
    await notify(reference);
    return Response.json({ ok: true, reference });
  },
};
