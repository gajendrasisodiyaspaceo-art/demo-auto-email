/**
 * Interview Mailer — Google Apps Script (Email Sender Only)
 *
 * SETUP (one-time, ~5 minutes):
 *  1. script.google.com → New project → paste this file
 *  2. Run → Authorize (allow Gmail access)
 *  3. Deploy → New deployment → Web app
 *     - Execute as: Me
 *     - Who has access: Anyone
 *  4. Copy the Web App URL → paste in mobile app Settings
 *
 * That's it. No Google Sheet needed.
 */

// ──────────────────────────────────────────────────────────────────────────────
// Router
// ──────────────────────────────────────────────────────────────────────────────

function doGet(e) {
  const action = (e.parameter && e.parameter.action) || '';
  if (action === 'health') {
    return jsonResponse({ ok: true, time: new Date().toISOString() });
  }
  return jsonResponse({ ok: true, msg: 'Interview Mailer Script — use POST to send emails.' });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action || 'send';

    if (action === 'health') {
      return jsonResponse({ ok: true, time: new Date().toISOString() });
    }
    if (action === 'send') {
      return handleSend(body);
    }
    return jsonResponse({ error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ error: err.message || String(err) });
  }
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ──────────────────────────────────────────────────────────────────────────────
// Send emails
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Expected body:
 * {
 *   action: 'send',
 *   emails: [{ id, email, company, role }],
 *   subject: 'Application for {{role}} role',
 *   body_text: 'Hi {{company}} team...',
 *   sender_name: 'Your Name',          // optional
 *   resume_base64: '...',              // optional, PDF as base64
 *   resume_filename: 'resume.pdf'      // optional
 * }
 */
function handleSend(body) {
  const emails = body.emails || [];
  if (emails.length === 0) {
    return jsonResponse({ ok: true, processed: 0, results: [] });
  }

  // Prepare resume attachment once (reuse for all emails)
  let attachment = null;
  if (body.resume_base64 && body.resume_filename) {
    try {
      const decoded = Utilities.base64Decode(body.resume_base64);
      attachment = Utilities.newBlob(decoded, 'application/pdf', body.resume_filename);
    } catch (e) {
      // ignore — send without attachment
    }
  }

  const results = [];

  for (const recipient of emails) {
    // Replace {{company}} and {{role}} placeholders
    const replace = function(str) {
      return String(str || '')
        .replace(/\{\{company\}\}/g, recipient.company || '')
        .replace(/\{\{role\}\}/g,    recipient.role    || '')
        .replace(/\{\{email\}\}/g,   recipient.email   || '');
    };

    const subject  = replace(body.subject   || '');
    const bodyText = replace(body.body_text || '');

    try {
      const opts = {};
      if (body.sender_name) opts.name = body.sender_name;
      if (attachment)       opts.attachments = [attachment];

      GmailApp.sendEmail(recipient.email, subject, bodyText, opts);
      results.push({ email: recipient.email, status: 'sent' });
    } catch (err) {
      results.push({
        email:  recipient.email,
        status: 'failed',
        error:  err.message || String(err),
      });
    }
  }

  return jsonResponse({ ok: true, processed: results.length, results: results });
}
