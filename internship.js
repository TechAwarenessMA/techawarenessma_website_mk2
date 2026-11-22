function validateResume(event) {
  const resume = event.currentTarget;
  const file = resume.files[0];
  let error = '';
  if (file && !/\.pdf$/i.test(file.name)) error = 'Choose a PDF résumé.';
  if (file && file.size > 3_000_000) error = 'Choose a PDF no larger than 3 MB.';
  resume.setCustomValidity(error);
  if (error) resume.reportValidity();
}

async function submitInternshipApplication(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  const submissionStatus = form.querySelector('#internship-status');
  if (submitButton.disabled) return;

  const application = new FormData(form);
  submitButton.disabled = true;
  submissionStatus.removeAttribute('data-error');
  submissionStatus.textContent = 'Sending your application…';

  try {
    const response = await fetch(form.action, {
      method: 'POST',
      body: application,
    });

    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) {
      submissionStatus.setAttribute('data-error', '');
      submissionStatus.textContent = response.status === 400 && typeof result?.error === 'string'
        ? result.error
        : 'Your application couldn’t be sent. Please try again.';
      return;
    }

    form.reset();
    submissionStatus.textContent = 'Thanks! Your internship application was sent.';
  } catch {
    submissionStatus.setAttribute('data-error', '');
    submissionStatus.textContent = 'Your application couldn’t be sent. Please try again.';
  } finally {
    submitButton.disabled = false;
  }
}

function initializeInternshipForm() {
  const form = document.querySelector('#dc-root #internship-form');
  if (!form) return;

  internshipRenderObserver.disconnect();
  // The site renderer converts hyphenated attributes, so restore these for assistive technology.
  form.setAttribute('aria-labelledby', 'form-title');
  form.elements.resume.setAttribute('aria-describedby', 'resume-help');
  form.elements.interest.setAttribute('aria-describedby', 'interest-help');
  form.elements.resume.addEventListener('change', validateResume);
  form.addEventListener('submit', submitInternshipApplication);
  form.querySelector('button[type="submit"]').disabled = false;

  if (location.hash === '#internship' || location.hash === '#application') {
    requestAnimationFrame(() => document.querySelector(location.hash)?.scrollIntoView());
  }
}

const internshipRenderObserver = new MutationObserver(initializeInternshipForm);
internshipRenderObserver.observe(document.body, { childList: true, subtree: true });
initializeInternshipForm();
