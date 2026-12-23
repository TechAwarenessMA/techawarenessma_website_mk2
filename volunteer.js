const volunteerSendFailed = 'Your application couldn’t be sent. Please try again, or email contact@techawarenessma.com.';

function updateVolunteerGuardian(form) {
  const adult = Number(form.elements.age.value) >= 18;
  form.querySelector('[data-guardian]').hidden = adult;
  form.elements.guardianName.required = !adult;
  form.elements.guardianEmail.required = !adult;
}

async function submitVolunteerApplication(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  const status = form.querySelector('#volunteer-status');
  if (submitButton.disabled) return;

  submitButton.disabled = true;
  status.removeAttribute('data-error');
  status.textContent = 'Sending your application…';
  try {
    const response = await fetch(form.action, { method: 'POST', body: new FormData(form) });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) {
      status.setAttribute('data-error', '');
      status.textContent = response.status === 400 && typeof result?.error === 'string' ? result.error : volunteerSendFailed;
      return;
    }
    form.reset();
    updateVolunteerGuardian(form);
    status.textContent = `Thanks, we have your application.${result.reference ? ` Your reference is ${result.reference}.` : ''} We will follow up by email.`;
  } catch {
    status.setAttribute('data-error', '');
    status.textContent = volunteerSendFailed;
  } finally {
    submitButton.disabled = false;
  }
}

function initializeVolunteerForm() {
  const form = document.querySelector('#dc-root #volunteer-form');
  if (!form) return;
  volunteerRenderObserver.disconnect();

  // The site renderer converts hyphenated attributes, so restore these for assistive technology.
  form.setAttribute('aria-labelledby', 'volunteer-form-title');
  form.elements.location.setAttribute('aria-describedby', 'v-location-help');
  form.elements.why.setAttribute('aria-describedby', 'v-why-help');
  form.elements.guardianName.setAttribute('aria-describedby', 'v-guardian-help');
  form.elements.guardianEmail.setAttribute('aria-describedby', 'v-guardian-help');
  form.querySelector('.volunteer-trap')?.setAttribute('aria-hidden', 'true');

  form.elements.age.addEventListener('change', () => updateVolunteerGuardian(form));
  updateVolunteerGuardian(form);
  form.addEventListener('submit', submitVolunteerApplication);
  form.querySelector('button[type="submit"]').disabled = false;
}

const volunteerRenderObserver = new MutationObserver(initializeVolunteerForm);
volunteerRenderObserver.observe(document.body, { childList: true, subtree: true });
initializeVolunteerForm();
