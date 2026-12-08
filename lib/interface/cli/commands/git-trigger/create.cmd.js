const CFError = require('cf-errors');
const Command = require('../../Command');
const createRoot = require('../root/create.cmd');
const { crudFilenameOption } = require('../../helpers/general');
const { sdk } = require('../../../../logic');
const Output = require('../../../../output/Output');
const GitTrigger = require('../../../../logic/entities/GitTrigger');
const { toGitTriggerError } = require('./helpers');

const command = new Command({
    command: 'git-trigger <pipeline>',
    aliases: ['gt'],
    parent: createRoot,
    description: 'Add a git trigger to a pipeline, without replacing the whole pipeline',
    webDocs: {
        category: 'Pipelines',
        title: 'Create Git Trigger',
    },
    builder: (yargs) => {
        crudFilenameOption(yargs, {
            describe: 'YAML or JSON file with the git trigger, in the same format as in the pipeline spec',
            required: true,
        });
        return yargs
            .positional('pipeline', {
                describe: 'Pipeline name or id',
            })
            .option('output', {
                describe: 'Output format. The output includes the webhook endpoint and secret',
                alias: 'o',
                choices: ['yaml', 'json', 'name', 'id'],
                default: 'yaml',
                group: 'Output Options',
            })
            .example(
                'codefresh create git-trigger my-project/my-pipeline -f trigger.yaml',
                'Add the git trigger from trigger.yaml to pipeline "my-project/my-pipeline"',
            );
    },
    handler: async (argv) => {
        const { pipeline, filename: trigger } = argv;
        if (!trigger || typeof trigger !== 'object' || Array.isArray(trigger)) {
            throw new CFError('The file must contain one git trigger');
        }
        if (trigger.kind || trigger.spec || trigger.triggers) {
            throw new CFError('The file must contain one git trigger, not a pipeline or a list of triggers');
        }

        let created;
        try {
            created = await sdk.pipelines.addTrigger({ name: pipeline }, trigger);
        } catch (error) {
            throw toGitTriggerError(error, pipeline);
        }
        Output.print(GitTrigger.fromResponse(created));
    },
});

module.exports = command;
