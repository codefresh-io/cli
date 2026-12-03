// loaded lazily to keep the completion path fast
const pipelines = () => require('../../../../logic').sdk.pipelines; // eslint-disable-line global-require
const Pipeline = require('../../../../logic/entities/Pipeline');
const { authContextWrapper } = require('../../completion/helpers');

/**
 * Completes only the first positional (the pipeline): argv._ holds the command words, then the positionals already typed
 */
const positionalHandler = async ({ word, argv }) => {
    const typed = ((argv && argv._) || []).slice(2).filter((value) => value !== word);
    if (typed.length) {
        return [];
    }
    const result = await pipelines().list({ limit: 25, offset: 0 });
    return ((result && result.docs) || []).map(Pipeline.fromResponse).map((pipeline) => pipeline.name);
};

module.exports = {
    positionalHandler: authContextWrapper(positionalHandler),
};
