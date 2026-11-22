const form = document.querySelector('#internship-form');
const submitButton = form.querySelector('button[type="submit"]');
const submissionStatus = form.querySelector('#internship-status');
const resume = form.elements.resume;

resume.addEventListener('change', () => {
  const file = resume.files[0];
  let error = '';
  if (file && !/\.pdf$/i.test(file.name)) error = 'Choose a PDF résumé.';
  if (file && file.size > Number(resume.dataset.maxBytes)) error = 'Choose a PDF no larger than 3 MB.';
  resume.setCustomValidity(error);
  if (error) resume.reportValidity();
});

async function submitInternshipApplication(event) {
  event.preventDefault();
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

form.addEventListener('submit', submitInternshipApplication);
submitButton.disabled = false;
