const fieldLimits = {
  firstName: 120,
  lastName: 120,
  email: 254,
  availability: 500,
  interest: 2000,
};
const maxResumeBytes = 3_000_000;

function isWebUrl(value) {
  try {
    const { protocol, username, password } = new URL(value);
    return ['https:', 'http:'].includes(protocol) && !username && !password;
  } catch {
    return false;
  }
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') {
      return Response.json({ error: 'Method not allowed.' }, { status: 405, headers: { Allow: 'POST' } });
    }

    const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (contentType !== 'multipart/form-data') {
      return Response.json({ error: 'Expected an application with a PDF résumé.' }, { status: 415 });
    }

    const input = await request.formData().catch(() => null);
    const application = {};

    for (const [field, limit] of Object.entries(fieldLimits)) {
      const entry = input?.get(field);
      const value = typeof entry === 'string' ? entry.trim() : '';
      if (!value || value.length > limit) {
        return Response.json({ error: 'Complete every field and stay within its length limit.' }, { status: 400 });
      }
      application[field] = value;
    }

    const { firstName, lastName, email, availability, interest } = application;
    if (/[\r\n]/.test(firstName + lastName) || !/^[^\s@]+@[^\s@]+$/.test(email)) {
      return Response.json({ error: 'Enter a valid name and email address.' }, { status: 400 });
    }

    const portfolioEntry = input.get('portfolio') ?? '';
    const portfolio = typeof portfolioEntry === 'string' ? portfolioEntry.trim() : '';
    if (typeof portfolioEntry !== 'string' || (portfolio && (portfolio.length > 500 || !isWebUrl(portfolio)))) {
      return Response.json({ error: 'Enter a valid web address for your portfolio or LinkedIn, or leave it blank.' }, { status: 400 });
    }

    const resume = input.get('resume');
    if (!(resume instanceof File) || !/\.pdf$/i.test(resume.name) || resume.size < 5 || resume.size > maxResumeBytes) {
      return Response.json({ error: 'Upload a PDF résumé up to 3 MB.' }, { status: 400 });
    }
    const pdf = Buffer.from(await resume.arrayBuffer());
    if (pdf.toString('ascii', 0, 5) !== '%PDF-') {
      return Response.json({ error: 'Choose a valid PDF for your résumé.' }, { status: 400 });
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
          text: `Name: ${firstName} ${lastName}\nEmail: ${email}${portfolio ? `\nPortfolio or LinkedIn: ${portfolio}` : ''}\n\nAvailability:\n${availability}\n\nWhy they’re interested:\n${interest}`,
          attachments: [{ filename: 'resume.pdf', content: pdf.toString('base64') }],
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
