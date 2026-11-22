const fieldLimits = {
  firstName: 120,
  lastName: 120,
  email: 254,
  availability: 500,
  interest: 2000,
};

export default {
  async fetch(request) {
    if (request.method !== 'POST') {
      return Response.json({ error: 'Method not allowed.' }, { status: 405, headers: { Allow: 'POST' } });
    }

    const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/json') {
      return Response.json({ error: 'Expected a JSON application.' }, { status: 415 });
    }

    const input = await request.json().catch(() => null);
    const application = {};

    for (const [field, limit] of Object.entries(fieldLimits)) {
      const value = typeof input?.[field] === 'string' ? input[field].trim() : '';
      if (!value || value.length > limit) {
        return Response.json({ error: 'Complete every field and stay within its length limit.' }, { status: 400 });
      }
      application[field] = value;
    }

    const { firstName, lastName, email, availability, interest } = application;
    if (/[\r\n]/.test(firstName + lastName) || !/^[^\s@]+@[^\s@]+$/.test(email)) {
      return Response.json({ error: 'Enter a valid name and email address.' }, { status: 400 });
    }

    const apiKey = process.env.RESEND_API_KEY;
    const sender = process.env.INTERNSHIP_FROM_EMAIL;
    if (!apiKey || !sender) {
      return Response.json({ error: 'Email delivery is unavailable.' }, { status: 503 });
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: sender,
          to: ['contact@techawarenessma.com'],
          reply_to: email,
          subject: `Internship Form -- ${firstName} ${lastName}`,
          text: `Name: ${firstName} ${lastName}\nEmail: ${email}\n\nAvailability:\n${availability}\n\nWhy they’re interested:\n${interest}`,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (response.ok) return Response.json({ ok: true });
    } catch {
      // Use the same response for network errors and rejected sends.
    }

    return Response.json({ error: 'Email delivery failed.' }, { status: 502 });
  },
};
