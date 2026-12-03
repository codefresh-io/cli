const CFError = require('cf-errors');

// cf-api answers with this generic 404 when the single-trigger endpoints are not enabled for the account
const ENDPOINTS_DISABLED_MESSAGE = 'Object not found';
const WEBHOOK_NOT_CREATED_MESSAGE = 'was saved, but its webhook could not be created';
// a cf-api version without these endpoints answers with the default express 404 page
const ROUTE_NOT_FOUND_PATTERN = /Cannot (POST|PATCH|DELETE) \/api\/pipelines\/[^\s<]*\/triggers/;

/**
 * The SDK puts the response body into the error message as a JSON string, sometimes encoded twice
 */
function _bodyMessage(text) {
    let value = text;
    for (let attempt = 0; attempt < 2 && typeof value === 'string'; attempt += 1) {
        try {
            value = JSON.parse(value);
        } catch (e) {
            return undefined;
        }
    }
    return value && typeof value.message === 'string' ? value.message : undefined;
}

/**
 * For a 403 the SDK replaces the message with a generic one and keeps the response body in the cause
 */
function _serverMessage(error) {
    const causeMessage = error && error.cause && error.cause.message;
    const message = _bodyMessage(causeMessage) || _bodyMessage(error && error.message);
    // the CLI prints its own "Error:" prefix
    return message && message.replace(/^Error: /, '');
}

function toGitTriggerError(error, pipeline) {
    if (ROUTE_NOT_FOUND_PATTERN.test(String(error && error.message))) {
        return new CFError('This Codefresh version does not support git trigger commands. '
            + `Change the triggers of pipeline '${pipeline}' with "codefresh replace pipeline"`);
    }
    const message = _serverMessage(error);
    if (!message) {
        return error;
    }
    if (message === ENDPOINTS_DISABLED_MESSAGE) {
        return new CFError(`Pipeline '${pipeline}' was not found, or git trigger commands are not enabled for this account. `
            + 'If the pipeline exists, change its triggers with "codefresh replace pipeline"');
    }
    if (message.includes(WEBHOOK_NOT_CREATED_MESSAGE)) {
        return new CFError(`${message}\nCheck that the git context can manage webhooks of the repository, `
            + 'then verify the trigger in the pipeline triggers view');
    }
    return new CFError(message);
}

module.exports = {
    toGitTriggerError,
};
