// Last day to apply (Eastern time). Keep in sync with api/fellowship.mjs and Fellowship.dc.html.
const fellowshipDeadline = '2027-02-01';
const fellowshipClosesAt = new Date('2027-02-02T05:00:00Z'); // midnight Eastern after the deadline

function countWords(text) {
  return (text.trim().match(/\S+/g) || []).length;
}

function updateGuardianFields(form) {
  const under18 = form.querySelector('input[name="under18"]:checked')?.value === 'yes';
  const guardian = form.querySelector('[data-guardian]');
  guardian.hidden = !under18 && form.querySelector('input[name="under18"]:checked') !== null;
  form.elements.guardianName.required = under18;
  form.elements.guardianEmail.required = under18;
}

async function submitFellowshipApplication(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  const status = form.querySelector('#fellowship-status');
  if (submitButton.disabled) return;

  submitButton.disabled = true;
  status.removeAttribute('data-error');
  status.textContent = 'Sending your application…';

  try {
    const response = await fetch(form.action, { method: 'POST', body: new FormData(form) });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) {
      status.setAttribute('data-error', '');
      status.textContent = response.status === 400 && typeof result?.error === 'string'
        ? result.error
        : 'Your application couldn’t be sent. Please try again, or email contact@techawarenessma.com.';
      return;
    }
    form.reset();
    updateGuardianFields(form);
    form.querySelector('[data-word-count]').textContent = '0 words';
    status.textContent = 'Thanks! Your fellowship application was sent. We will email you about next steps.';
  } catch {
    status.setAttribute('data-error', '');
    status.textContent = 'Your application couldn’t be sent. Please try again, or email contact@techawarenessma.com.';
  } finally {
    submitButton.disabled = false;
  }
}

function initializeFellowshipForm() {
  const form = document.querySelector('#dc-root #fellowship-form');
  if (!form) return;
  fellowshipRenderObserver.disconnect();

  // The site renderer converts hyphenated attributes, so restore these for assistive technology.
  form.setAttribute('aria-labelledby', 'fellowship-form-title');
  form.elements.essay.setAttribute('aria-describedby', 'f-essay-help');
  form.elements.guardianName.setAttribute('aria-describedby', 'f-guardian-help');
  form.elements.guardianEmail.setAttribute('aria-describedby', 'f-guardian-help');
  form.querySelector('.fellowship-trap')?.setAttribute('aria-hidden', 'true');
  form.querySelector('.choice-row')?.setAttribute('aria-labelledby', 'f-age-label');

  if (fellowshipDeadline) {
    const time = document.querySelector('#dc-root [data-fellowship-deadline]');
    if (time) {
      time.setAttribute('datetime', fellowshipDeadline);
      time.textContent = new Date(fellowshipDeadline + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    }
  }

  const counter = form.querySelector('[data-word-count]');
  form.elements.essay.addEventListener('input', () => {
    const words = countWords(form.elements.essay.value);
    counter.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  });
  form.querySelectorAll('input[name="under18"]').forEach((radio) => radio.addEventListener('change', () => updateGuardianFields(form)));
  if (Date.now() >= fellowshipClosesAt.getTime()) {
    form.querySelector('#fellowship-status').textContent = 'Applications for this round are closed.';
    return;
  }
  form.addEventListener('submit', submitFellowshipApplication);
  form.querySelector('button[type="submit"]').disabled = false;

  if (location.hash === '#application') {
    requestAnimationFrame(() => document.querySelector('#dc-root #application')?.scrollIntoView());
  }
}

const fellowshipRenderObserver = new MutationObserver(initializeFellowshipForm);
fellowshipRenderObserver.observe(document.body, { childList: true, subtree: true });
initializeFellowshipForm();
