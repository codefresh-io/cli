// loaded lazily to keep the completion path fast
const pipelines = () => require('../../../../logic').sdk.pipelines; // eslint-disable-line global-require
const Pipeline = require('../../../../logic/entities/Pipeline');
const { authContextWrapper } = require('../../completion/helpers');

// argv._ starts with the executable, the verb and the entity, for example ['codefresh', 'delete', 'git-trigger']
const COMMAND_WORDS = 3;

/**
 * Completes only the first positional (the pipeline)
 */
const positionalHandler = async ({ word, argv }) => {
    const typed = ((argv && argv._) || []).slice(COMMAND_WORDS).filter((value) => value && value !== word);
    if (typed.length) {
        return [];
    }
    const result = await pipelines().list({ limit: 25, offset: 0 });
    return ((result && result.docs) || []).map(Pipeline.fromResponse).map((pipeline) => pipeline.name);
};

module.exports = {
    positionalHandler: authContextWrapper(positionalHandler),
};
