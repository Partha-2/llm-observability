function validateLog(body) {
  const errors = [];
  const required = ['session_id', 'model', 'provider', 'status', 'timestamp'];
  for (const field of required) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      errors.push(`${field} is required`);
    }
  }
  if (body.latency_ms !== undefined && typeof body.latency_ms !== 'number') {
    errors.push('latency_ms must be a number');
  }
  if (body.status !== undefined && !['success', 'error'].includes(body.status)) {
    errors.push('status must be "success" or "error"');
  }
  return errors;
}

function validateMessage(body) {
  const errors = [];
  if (!body.role || !['user', 'assistant', 'system'].includes(body.role)) {
    errors.push('role must be "user", "assistant", or "system"');
  }
  if (!body.content || typeof body.content !== 'string') {
    errors.push('content is required and must be a string');
  }
  return errors;
}

function validateConversation(body) {
  const errors = [];
  if (!body.title || typeof body.title !== 'string') {
    errors.push('title is required and must be a string');
  }
  return errors;
}

module.exports = { validateLog, validateMessage, validateConversation };
