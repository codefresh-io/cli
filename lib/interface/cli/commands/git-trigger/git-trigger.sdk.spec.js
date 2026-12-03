const request = require('requestretry');
const createCmd = require('./create.cmd').toCommand();
const deleteCmd = require('./delete.cmd').toCommand();
const patchCmd = require('./apply.cmd').toCommand();
const { positionalHandler } = require('./pipeline.positional');
const Output = require('../../../../output/Output');
const GitTrigger = require('../../../../logic/entities/GitTrigger');
const { sdk } = require('../../../../logic');

jest.mock('../../completion/helpers', () => ({ // eslint-disable-line
    authContextWrapper: (func) => func,
}));

jest.mock('../../../../logic/entities/Pipeline', () => ({ // eslint-disable-line
    fromResponse: (res) => res,
}));

const PIPELINE = 'my-project/my-pipeline';
const ENCODED_PIPELINE = encodeURIComponent(PIPELINE);

const trigger = {
    name: 'on-push',
    type: 'git',
    repo: 'my-org/my-repo',
    provider: 'github',
    context: 'github',
    events: ['push.heads'],
};

const lastRequest = () => request.mock.calls[request.mock.calls.length - 1][0];
const requestBody = (req) => (typeof req.body === 'string' ? JSON.parse(req.body) : req.body);
// the server sends the error body as a string, and the SDK keeps it unparsed in the error
const serverError = (status, message) => JSON.stringify({ status, message });

describe('git-trigger commands', () => {
    beforeEach(async () => {
        request.__reset();
        request.mockClear();
        Output.print.mockClear();
        await configureSdk(); // eslint-disable-line
    });

    describe('create', () => {
        it('should add the trigger from the file to the pipeline', async () => {
            const created = { ...trigger, id: 'trigger-id', secret: 'shown-once', endpoint: 'https://hook' };
            request.__setResponse({ statusCode: 201, body: created });

            await createCmd.handler({ pipeline: PIPELINE, filename: trigger });

            const req = lastRequest();
            expect(req.method).toBe('POST');
            expect(req.url).toContain(`/pipelines/${ENCODED_PIPELINE}/triggers`);
            expect(requestBody(req)).toEqual(trigger);
            const [printed] = Output.print.mock.calls[0];
            expect(printed).toBeInstanceOf(GitTrigger);
            expect(printed.info).toEqual(created);
        });

        it.each([
            ['no file', undefined],
            ['a list', [trigger]],
            ['a scalar', 'on-push'],
        ])('should fail without a request when the file holds %s', async (_name, filename) => {
            await expect(createCmd.handler({ pipeline: PIPELINE, filename })).rejects.toThrow('The file must contain one git trigger');
            expect(request).not.toHaveBeenCalled();
        });

        it.each([
            ['a pipeline', { kind: 'pipeline', metadata: { name: 'p' }, spec: { triggers: [trigger] } }],
            ['a list of triggers', { triggers: [trigger] }],
        ])('should fail without a request when the file holds %s', async (_name, filename) => {
            await expect(createCmd.handler({ pipeline: PIPELINE, filename }))
                .rejects.toThrow('The file must contain one git trigger, not a pipeline or a list of triggers');
            expect(request).not.toHaveBeenCalled();
        });

        it('should explain the 404 page of a Codefresh version without these endpoints', async () => {
            const page = '<!DOCTYPE html><html><body><pre>Cannot POST /api/pipelines/my-project%2Fmy-pipeline/triggers</pre></body></html>';
            request.__setResponse({ statusCode: 404, body: page });

            const error = await createCmd.handler({ pipeline: PIPELINE, filename: trigger }).catch((e) => e);

            expect(error.message).toBe('This Codefresh version does not support git trigger commands. '
                + `Change the triggers of pipeline '${PIPELINE}' with "codefresh replace pipeline"`);
        });

        it('should explain a 404 that hides disabled endpoints', async () => {
            request.__setResponse({ statusCode: 404, body: serverError(404, 'Object not found') });

            await expect(createCmd.handler({ pipeline: PIPELINE, filename: trigger }))
                .rejects.toThrow(`Pipeline '${PIPELINE}' was not found, or git trigger commands are not enabled for this account`);
        });

        it('should tell how to recover when the trigger is saved without a webhook', async () => {
            const message = 'Trigger trigger-id was saved, but its webhook could not be created';
            request.__setResponse({ statusCode: 400, body: serverError(400, message) });

            const error = await createCmd.handler({ pipeline: PIPELINE, filename: trigger }).catch((e) => e);

            expect(error.message).toBe(`${message}\nCheck that the git context can manage webhooks of the repository, `
                + 'then verify the trigger in the pipeline triggers view');
        });

        it('should show the server message of a 403 instead of the generic one', async () => {
            const message = 'Not enough permissions: trigger trigger-id was saved, but its webhook could not be created';
            request.__setResponse({ statusCode: 403, body: serverError(403, message) });

            await expect(createCmd.handler({ pipeline: PIPELINE, filename: trigger })).rejects.toThrow(message);
        });

        it('should show other server errors by their message only', async () => {
            const message = 'Trigger with name on-push already exists';
            request.__setResponse({ statusCode: 409, body: serverError(409, message) });

            const error = await createCmd.handler({ pipeline: PIPELINE, filename: trigger }).catch((e) => e);

            expect(error.message).toBe(message);
        });

        it('should drop the "Error:" prefix of the server message', async () => {
            request.__setResponse({ statusCode: 409, body: serverError(409, 'Error: Trigger "on-push" already exists in the pipeline') });

            const error = await createCmd.handler({ pipeline: PIPELINE, filename: trigger }).catch((e) => e);

            expect(error.message).toBe('Trigger "on-push" already exists in the pipeline');
        });

        it('should pass an error without a server body as it is', async () => {
            const sdkError = new Error('socket hang up');
            const spy = jest.spyOn(sdk.pipelines, 'addTrigger').mockRejectedValue(sdkError);

            await expect(createCmd.handler({ pipeline: PIPELINE, filename: trigger })).rejects.toBe(sdkError);
            spy.mockRestore();
        });
    });

    describe('delete', () => {
        it('should delete the trigger by id or name', async () => {
            request.__setResponse({ statusCode: 200, body: { ...trigger, id: 'trigger-id' } });

            await deleteCmd.handler({ pipeline: PIPELINE, trigger: 'on push' });

            const req = lastRequest();
            expect(req.method).toBe('DELETE');
            expect(req.url).toContain(`/pipelines/${ENCODED_PIPELINE}/triggers/${encodeURIComponent('on push')}`);
        });

        it('should explain a 404 that hides disabled endpoints', async () => {
            request.__setResponse({ statusCode: 404, body: serverError(404, 'Object not found') });

            await expect(deleteCmd.handler({ pipeline: PIPELINE, trigger: 'on-push' }))
                .rejects.toThrow('git trigger commands are not enabled for this account');
        });

        it('should pass a missing trigger error as it is', async () => {
            const message = 'Trigger on-push was not found in pipeline 123';
            request.__setResponse({ statusCode: 404, body: serverError(404, message) });

            await expect(deleteCmd.handler({ pipeline: PIPELINE, trigger: 'on-push' })).rejects.toThrow(message);
        });
    });

    describe('patch', () => {
        it.each([
            ['disable', { disable: true }, true],
            ['enable', { enable: true }, false],
        ])('should %s the trigger', async (_name, flags, disabled) => {
            const updated = { ...trigger, id: 'trigger-id', disabled };
            request.__setResponse({ statusCode: 200, body: updated });

            await patchCmd.handler({ pipeline: PIPELINE, trigger: 'on-push', ...flags });

            const req = lastRequest();
            expect(req.method).toBe('PATCH');
            expect(req.url).toContain(`/pipelines/${ENCODED_PIPELINE}/triggers/on-push`);
            expect(requestBody(req)).toEqual({ disabled });
            const [printed] = Output.print.mock.calls[0];
            expect(printed).toBeInstanceOf(GitTrigger);
            expect(printed.info).toEqual(updated);
        });

        it.each([
            ['no flag', {}],
            ['both flags', { enable: true, disable: true }],
        ])('should fail without a request when given %s', async (_name, flags) => {
            await expect(patchCmd.handler({ pipeline: PIPELINE, trigger: 'on-push', ...flags }))
                .rejects.toThrow('Pass either --enable or --disable');
            expect(request).not.toHaveBeenCalled();
        });

        it('should explain a 404 that hides disabled endpoints', async () => {
            request.__setResponse({ statusCode: 404, body: serverError(404, 'Object not found') });

            await expect(patchCmd.handler({ pipeline: PIPELINE, trigger: 'on-push', disable: true }))
                .rejects.toThrow('git trigger commands are not enabled for this account');
        });

        it('should show the ABAC message of a 403', async () => {
            const message = "Access denied for action='update' resource='pipeline'";
            request.__setResponse({ statusCode: 403, body: serverError(403, message) });

            await expect(patchCmd.handler({ pipeline: PIPELINE, trigger: 'on-push', disable: true })).rejects.toThrow(message);
        });
    });

    // argv._ is what the completion interface passes: the executable, the verb, the entity and the typed words
    describe('completion', () => {
        it.each([
            ['nothing is typed', '', ['codefresh', 'delete', 'git-trigger', '']],
            ['a part of the pipeline is typed', 'p', ['codefresh', 'delete', 'git-trigger', 'p']],
            ['the alias is used', 'p', ['codefresh', 'patch', 'gt', 'p']],
        ])('should complete the pipeline when %s', async (_name, word, args) => {
            request.__setResponse({ statusCode: 200, body: { docs: [{ name: 'p1' }, { name: 'p2' }] } });

            const names = await positionalHandler({ word, argv: { _: args } });

            expect(names).toEqual(['p1', 'p2']);
        });

        it('should not complete the trigger', async () => {
            const names = await positionalHandler({ word: '', argv: { _: ['codefresh', 'delete', 'git-trigger', PIPELINE, ''] } });

            expect(names).toEqual([]);
            expect(request).not.toHaveBeenCalled();
        });
    });
});
