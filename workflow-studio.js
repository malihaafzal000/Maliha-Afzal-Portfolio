const services = {
  website: { label: 'Website design', queue: 'Web projects' },
  automation: { label: 'CRM & automation', queue: 'Systems & automation' },
  brand: { label: 'Brand direction', queue: 'Creative direction' },
};

const examples = {
  priority: { email: 'jordan@example.com', service: 'website', timeline: 'urgent' },
  standard: { email: 'sam@example.com', service: 'automation', timeline: 'standard' },
  invalid: { email: '', service: 'brand', timeline: 'standard' },
  manual: { email: 'taylor@example.com', service: '', timeline: 'standard' },
};

const stateLabels = { routed: 'Routed', review: 'Manual review', blocked: 'Blocked' };
const step = (title, detail, state = 'complete') => ({ title, detail, state });

export function simulateInquiry(inquiry, rules) {
  const intake = step('Capture inquiry', 'A website form submission starts the workflow.');
  const skipped = title => step(title, 'Skipped for this inquiry.', 'skipped');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email.trim())) {
    return {
      state: 'blocked',
      summary: 'A valid contact email is needed before this inquiry can move forward.',
      steps: [
        intake, step('Validate contact', 'The email is missing or invalid.', 'blocked'),
        skipped('Assign a queue'), skipped('Schedule follow-up'),
      ],
    };
  }

  const validation = step('Validate contact', 'The contact email passed validation.');
  if (!Object.hasOwn(services, inquiry.service)) {
    return {
      state: 'review',
      summary: 'A team member needs to choose a service before automated follow-up.',
      steps: [
        intake, validation, step('Assign a queue', 'Send to the manual review queue.', 'review'),
        skipped('Schedule follow-up'),
      ],
    };
  }

  const urgent = inquiry.timeline === 'urgent';
  const queue = rules.queues[inquiry.service];
  const hours = urgent ? rules.urgentHours : rules.standardHours;
  const time = `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return {
    state: 'routed',
    summary: `Assigned to ${queue}. Follow-up is due within ${time}.`,
    steps: [
      intake, validation,
      step('Assign a queue', `${services[inquiry.service].label} goes to ${queue}.`),
      step('Schedule follow-up', `${urgent ? 'Urgent' : 'Standard'} queue task due within ${time}.`),
    ],
  };
}

function markdownText(text) {
  return text.replace(/[\\`*_{}\[\]<>()#+\-.!|&>~]/g, '\\$&');
}

export function createBrief(rules, result) {
  return [
    '# Website inquiry routing brief',
    '',
    'Trigger: New website inquiry form submission.',
    '',
    '## Routing rules',
    '',
    ...Object.entries(services).map(([key, service]) => `- ${service.label}: ${markdownText(rules.queues[key])}`),
    '- Missing or invalid email: stop and flag the submission.',
    '- No service selected: assign to manual review and skip automated follow-up.',
    `- Flexible timeline: create a queue task due within ${rules.standardHours}h.`,
    `- Within 7 days: create a priority queue task due within ${rules.urgentHours}h.`,
    '',
    '## Latest test run',
    '',
    `**Result:** ${stateLabels[result.state]}. ${markdownText(result.summary)}`,
    '',
    ...result.steps.map((item, index) => `${index + 1}. **${item.title}** — ${markdownText(item.detail)}`),
    '',
    '## Implementation checklist',
    '',
    '- Map form fields for contact email, requested service, and timeline.',
    '- Create the assignment queues and connect them to the service rules.',
    '- Set up the standard and priority task deadlines.',
    '- Re-run a test for each route, missing email, and manual review before enabling the workflow.',
    '',
  ].join('\n');
}

function startStudio(studio) {
  const form = studio.querySelector('form');
  const fields = form.elements;
  const example = studio.querySelector('#studio-example');
  const download = studio.querySelector('.studio-download');
  const trace = studio.querySelector('.studio-trace');
  const status = studio.querySelector('.studio-status');
  const summary = studio.querySelector('.studio-result');
  let briefUrl;

  function showResult(state, label, message, steps = []) {
    status.dataset.state = state;
    status.textContent = label;
    summary.textContent = message;
    trace.replaceChildren(...steps.map(item => {
      const row = document.createElement('li');
      const copy = document.createElement('div');
      const name = document.createElement('strong');
      const detail = document.createElement('p');
      row.dataset.step = item.state;
      name.textContent = item.title;
      detail.textContent = item.detail;
      copy.append(name, detail);
      row.append(copy);
      return row;
    }));
    if (briefUrl) {
      URL.revokeObjectURL(briefUrl);
      briefUrl = undefined;
      download.removeAttribute('href');
    }
    download.hidden = true;
  }

  example.addEventListener('change', () => {
    const inquiry = examples[example.value];
    if (!inquiry) return;
    Object.entries(inquiry).forEach(([name, value]) => {
      fields.namedItem(name).value = value;
    });
    form.requestSubmit();
  });

  form.addEventListener('input', event => {
    if (['email', 'service', 'timeline'].includes(event.target.name)) example.value = '';
    if (!download.hidden) showResult('ready', 'Ready', 'Inputs changed. Run again for an updated trace and brief.');
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const rulesPanel = studio.querySelector('.studio-rules');
    for (const name of ['standardHours', 'urgentHours']) {
      const field = fields.namedItem(name);
      if (field.value === '' || !field.validity.valid) {
        showResult('blocked', 'Check rules', 'Enter a whole number from 1 to 168 for each follow-up window.');
        rulesPanel.open = true;
        field.focus();
        return;
      }
    }

    const inputs = new FormData(form);
    const rules = {
      queues: Object.fromEntries(Object.entries(services).map(([key, service]) => [
        key, inputs.get(`${key}Owner`).trim() || service.queue,
      ])),
      standardHours: Number(inputs.get('standardHours')),
      urgentHours: Number(inputs.get('urgentHours')),
    };
    const result = simulateInquiry(Object.fromEntries(inputs), rules);
    showResult(result.state, stateLabels[result.state], result.summary, result.steps);
    briefUrl = URL.createObjectURL(new Blob([createBrief(rules, result)], { type: 'text/markdown;charset=utf-8' }));
    download.href = briefUrl;
    download.hidden = false;
  });

  studio.querySelector('.studio-console').hidden = false;
}

if (typeof document !== 'undefined') {
  const studio = document.querySelector('.workflow-studio');
  if (studio) startStudio(studio);
}
