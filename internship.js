async function submitInternshipApplication(event) {
  event.preventDefault();
  const internshipForm = event.currentTarget;
  const submitButton = internshipForm.querySelector('button[type="submit"]');
  const submissionStatus = internshipForm.querySelector('#internship-status');
  if (submitButton.disabled) return;

  const application = Object.fromEntries(new FormData(internshipForm));
  submitButton.disabled = true;
  submissionStatus.removeAttribute('data-error');
  submissionStatus.textContent = 'Sending your application…';

  try {
    const response = await fetch(internshipForm.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(application),
    });

    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) {
      submissionStatus.setAttribute('data-error', '');
      submissionStatus.textContent = response.status === 400 && typeof result?.error === 'string'
        ? result.error
        : 'Your application couldn’t be sent. Please try again.';
      return;
    }

    internshipForm.reset();
    submissionStatus.textContent = 'Thanks! Your internship application was sent.';
  } catch {
    submissionStatus.setAttribute('data-error', '');
    submissionStatus.textContent = 'Your application couldn’t be sent. Please try again.';
  } finally {
    submitButton.disabled = false;
  }
}

function initializeInternshipForm() {
  // The site renderer replaces the source HTML with the interactive page.
  const form = document.querySelector('#dc-root #internship-form');
  if (!form) return;

  internshipRenderObserver.disconnect();
  // Restore accessible names after the renderer converts hyphenated attributes.
  form.closest('#internship').setAttribute('aria-labelledby', 'internship-heading');
  form.setAttribute('aria-labelledby', 'internship-form-heading');
  form.addEventListener('submit', submitInternshipApplication);
  form.querySelector('button[type="submit"]').disabled = false;
}

const internshipRenderObserver = new MutationObserver(initializeInternshipForm);
internshipRenderObserver.observe(document.body, { childList: true, subtree: true });
initializeInternshipForm();
