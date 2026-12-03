const Command = require('../../Command');
const deleteRoot = require('../root/delete.cmd');
const { sdk } = require('../../../../logic');
const { toGitTriggerError } = require('./helpers');

const command = new Command({
    command: 'git-trigger <pipeline> <trigger>',
    aliases: ['gt'],
    parent: deleteRoot,
    description: 'Delete a git trigger from a pipeline, without replacing the whole pipeline',
    webDocs: {
        category: 'Pipelines',
        title: 'Delete Git Trigger',
    },
    builder: (yargs) => yargs
        .positional('pipeline', {
            describe: 'Pipeline name or id',
        })
        .positional('trigger', {
            describe: 'Trigger id or name',
        })
        .example(
            'codefresh delete git-trigger my-project/my-pipeline on-push',
            'Delete the git trigger "on-push" from pipeline "my-project/my-pipeline"',
        ),
    handler: async (argv) => {
        const { pipeline, trigger } = argv;

        try {
            await sdk.pipelines.deleteTrigger({ name: pipeline, triggerId: trigger });
        } catch (error) {
            throw toGitTriggerError(error, pipeline);
        }
        console.log(`Git trigger '${trigger}' deleted from pipeline '${pipeline}'.`);
    },
});

module.exports = command;
