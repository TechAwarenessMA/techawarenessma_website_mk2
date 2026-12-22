const laptopSendFailed = 'Your request couldn’t be sent. Please try again, or email contact@techawarenessma.com.';

async function submitLaptopRequest(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  const status = form.querySelector('#laptop-status');
  if (submitButton.disabled) return;

  status.removeAttribute('data-error');
  if (!form.querySelector('input[name="uses"]:checked')) {
    status.setAttribute('data-error', '');
    status.textContent = 'Choose at least one thing the laptop is for.';
    form.querySelector('input[name="uses"]').focus();
    return;
  }

  submitButton.disabled = true;
  status.textContent = 'Sending your request…';
  try {
    const response = await fetch(form.action, { method: 'POST', body: new FormData(form) });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) {
      status.setAttribute('data-error', '');
      status.textContent = response.status === 400 && typeof result?.error === 'string' ? result.error : laptopSendFailed;
      return;
    }
    form.reset();
    status.textContent = `Thanks, we have your request.${result.reference ? ` Your reference is ${result.reference}.` : ''} We will follow up by email.`;
  } catch {
    status.setAttribute('data-error', '');
    status.textContent = laptopSendFailed;
  } finally {
    submitButton.disabled = false;
  }
}

function initializeLaptopForm() {
  const form = document.querySelector('#dc-root #laptop-form');
  if (!form) return;
  laptopRenderObserver.disconnect();

  // The site renderer converts hyphenated attributes, so restore these for assistive technology.
  form.setAttribute('aria-labelledby', 'laptop-form-title');
  form.elements.notes.setAttribute('aria-describedby', 'l-notes-help');
  form.querySelector('.laptop-trap')?.setAttribute('aria-hidden', 'true');
  form.querySelectorAll('[data-labelledby]').forEach((group) => group.setAttribute('aria-labelledby', group.dataset.labelledby));

  form.addEventListener('submit', submitLaptopRequest);
  form.querySelector('button[type="submit"]').disabled = false;
  if (location.hash === '#request') {
    requestAnimationFrame(() => document.querySelector('#dc-root #request')?.scrollIntoView());
  }
}

const laptopRenderObserver = new MutationObserver(initializeLaptopForm);
laptopRenderObserver.observe(document.body, { childList: true, subtree: true });
initializeLaptopForm();
