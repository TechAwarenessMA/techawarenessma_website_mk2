const required = {
  firstName: 120,
  lastName: 120,
  email: 254,
  school: 160,
  town: 120,
  state: 40,
  essay: 4000,
};
const optional = {
  guardianName: 160,
  guardianEmail: 254,
  guardianPhone: 40,
  venueIdea: 200,
  heardFrom: 200,
};
const closesAt = Date.parse('2027-02-02T05:00:00Z'); // end of Feb 1, 2027, Eastern
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(input, field) {
  const entry = input.get(field);
  return typeof entry === 'string' ? entry.trim() : '';
}

const bad = (error) => Response.json({ error }, { status: 400 });

export default {
  async fetch(request) {
    if (request.method !== 'POST') {
      return Response.json({ error: 'Method not allowed.' }, { status: 405, headers: { Allow: 'POST' } });
    }

    if (Date.now() >= closesAt) return Response.json({ error: 'Applications for this round are closed.' }, { status: 400 });

    const input = await request.formData().catch(() => null);
    if (!input) return bad('Complete every required field.');

    // Spam trap: real applicants never see or fill this field.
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

    const grade = text(input, 'grade');
    if (!['10', '11', '12'].includes(grade)) return bad('The fellowship is open to students in grades 10 to 12.');
    const under18 = text(input, 'under18');
    if (!['yes', 'no'].includes(under18)) return bad('Tell us whether you are under 18.');
    if (text(input, 'understands') !== 'yes') return bad('Please confirm you understand how selection works.');

    const singleLine = [a.firstName, a.lastName, a.school, a.town, a.state, a.guardianName, a.guardianPhone].join('');
    if (/[\r\n]/.test(singleLine) || !emailPattern.test(a.email)) return bad('Enter a valid name and email address.');
    if (under18 === 'yes' && (!a.guardianName || !emailPattern.test(a.guardianEmail))) {
      return bad('If you are under 18, add a parent or guardian name and email.');
    }
    if (a.guardianEmail && !emailPattern.test(a.guardianEmail)) return bad('Enter a valid parent or guardian email.');

    const words = (a.essay.match(/\S+/g) || []).length;
    if (words < 50) return bad('Your essay is too short. Aim for about 300 words.');

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error('fellowship: RESEND_API_KEY is not set for this environment');
      return Response.json({ error: 'Email delivery is unavailable.' }, { status: 503 });
    }

    const lines = [
      'TAA Fellowship application (stage 1)',
      '',
      `Name: ${a.firstName} ${a.lastName}`,
      `Email: ${a.email}`,
      `School: ${a.school}`,
      `Grade: ${grade}`,
      `Chapter town: ${a.town}, ${a.state}`,
      `Under 18: ${under18}`,
      `Parent or guardian: ${a.guardianName || '(none given)'}`,
      `Parent or guardian email: ${a.guardianEmail || '(none given)'}`,
      `Parent or guardian phone: ${a.guardianPhone || '(none given)'}`,
      `Venue idea: ${a.venueIdea || '(none given)'}`,
      `Heard about it from: ${a.heardFrom || '(none given)'}`,
      `Understands the trial project decides: yes`,
      '',
      `Essay (${words} words):`,
      a.essay,
      '',
      'Next step: log this applicant in the TAA Fellowship Tracker sheet.',
    ];

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'contact@techawarenessma.com',
          to: ['contact@techawarenessma.com'],
          reply_to: a.email,
          subject: `Fellowship Application -- ${a.firstName} ${a.lastName} (${a.town}, ${a.state})`,
          text: lines.join('\n'),
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok) return Response.json({ ok: true });
      const detail = await response.text().catch(() => '');
      console.error(`fellowship: Resend rejected the send (${response.status}): ${detail.slice(0, 300)}`);
    } catch (error) {
      console.error(`fellowship: send failed: ${error?.message ?? error}`);
    }
    return Response.json({ error: 'Email delivery failed.' }, { status: 502 });
  },
};
