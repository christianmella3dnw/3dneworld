const REQUIRED_FIELDS = ['your-name', 'your-surname', 'your-email', 'your-phone', 'your-company', 'your-message'];

export async function handleContactRequest({ request, env }) {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
  }

  const formData = await request.formData();
  const submission = formDataToObject(formData);
  const validation = validateContactSubmission(submission);

  if (!validation.ok) {
    return jsonResponse(validation, 400);
  }

  const message = buildZohoMessage(submission, env);
  await sendZohoMail(message, env);

  return jsonResponse({ ok: true });
}

export function validateContactSubmission(submission) {
  if (String(submission.website ?? '').trim() !== '') {
    return { ok: false, error: 'spam_detected' };
  }

  const missing = REQUIRED_FIELDS.filter((field) => String(submission[field] ?? '').trim() === '');
  if (missing.length > 0) {
    return { ok: false, error: 'missing_fields', missing };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(submission['your-email']).trim())) {
    return { ok: false, error: 'invalid_email' };
  }

  return { ok: true };
}

export function buildZohoMessage(submission, env) {
  const name = `${submission['your-name']} ${submission['your-surname']}`.trim();
  const company = String(submission['your-company']).trim();
  const subjectSuffix = company || name || 'Consulta web';
  const rows = [
    ['Nombre', name],
    ['Email', submission['your-email']],
    ['Telefono', submission['your-phone']],
    ['Empresa', submission['your-company']],
    ['Industria', submission['your-industry']],
    ['Cargo', submission['your-title']],
    ['Mensaje', submission['your-message']]
  ];

  return {
    fromAddress: requiredEnv(env, 'CONTACT_FROM_EMAIL'),
    toAddress: env.CONTACT_TO_EMAIL || 'ventas@3dneworld.com',
    subject: `[3D Neworld] Consulta web - ${subjectSuffix}`,
    mailFormat: 'html',
    content: `
      <h2>Nueva consulta desde 3dneworld.com</h2>
      <table cellpadding="6" cellspacing="0" border="0">
        ${rows
          .filter(([, value]) => String(value ?? '').trim() !== '')
          .map(
            ([label, value]) =>
              `<tr><th align="left">${escapeHtml(label)}</th><td>${escapeHtml(String(value))}</td></tr>`
          )
          .join('')}
      </table>
    `
  };
}

export async function sendZohoMail(message, env, fetchFn = fetch) {
  const accessToken = await fetchZohoAccessToken(env, fetchFn);
  const apiBaseUrl = env.ZOHO_API_BASE_URL || 'https://mail.zoho.com';
  const accountId = requiredEnv(env, 'ZOHO_ACCOUNT_ID');
  const response = await fetchFn(`${apiBaseUrl}/api/accounts/${accountId}/messages`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Zoho-oauthtoken ${accessToken}`
    },
    body: JSON.stringify(message)
  });

  if (!response.ok) {
    throw new Error(`Zoho send failed: HTTP ${response.status} ${await safeResponseText(response)}`);
  }
}

async function fetchZohoAccessToken(env, fetchFn) {
  const accountsBaseUrl = env.ZOHO_ACCOUNTS_BASE_URL || 'https://accounts.zoho.com';
  const params = new URLSearchParams({
    refresh_token: requiredEnv(env, 'ZOHO_REFRESH_TOKEN'),
    client_id: requiredEnv(env, 'ZOHO_CLIENT_ID'),
    client_secret: requiredEnv(env, 'ZOHO_CLIENT_SECRET'),
    grant_type: 'refresh_token'
  });
  const response = await fetchFn(`${accountsBaseUrl}/oauth/v2/token`, {
    method: 'POST',
    body: params
  });

  if (!response.ok) {
    throw new Error(`Zoho token failed: HTTP ${response.status} ${await safeResponseText(response)}`);
  }

  const payload = await response.json();
  if (!payload.access_token) {
    throw new Error('Zoho token response did not include access_token');
  }

  return payload.access_token;
}

function formDataToObject(formData) {
  return Object.fromEntries(Array.from(formData.entries(), ([key, value]) => [key, String(value)]));
}

function requiredEnv(env, name) {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value;
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8'
    }
  });
}

async function safeResponseText(response) {
  try {
    return await response.text();
  } catch {
    return '';
  }
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
