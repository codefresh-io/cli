const CFError = require('cf-errors');
const Command = require('../../Command');
const applyRoot = require('../root/apply.cmd');
const { sdk } = require('../../../../logic');
const Output = require('../../../../output/Output');
const GitTrigger = require('../../../../logic/entities/GitTrigger');
const { toGitTriggerError } = require('./helpers');

const command = new Command({
    command: 'git-trigger <pipeline> <trigger>',
    aliases: ['gt'],
    parent: applyRoot,
    description: 'Enable or disable a git trigger of a pipeline, without replacing the whole pipeline',
    webDocs: {
        category: 'Pipelines',
        title: 'Patch Git Trigger',
    },
    builder: (yargs) => yargs
        .positional('pipeline', {
            describe: 'Pipeline name or id',
        })
        .positional('trigger', {
            describe: 'Trigger id or name',
        })
        .option('enable', {
            describe: 'Enable the trigger',
            type: 'boolean',
        })
        .option('disable', {
            describe: 'Disable the trigger. Its webhook is kept, but pushes do not start builds',
            type: 'boolean',
        })
        .option('output', {
            describe: 'Output format',
            alias: 'o',
            choices: ['yaml', 'json', 'wide', 'name', 'id'],
            group: 'Output Options',
        })
        .example(
            'codefresh patch git-trigger my-project/my-pipeline on-push --disable',
            'Disable the git trigger "on-push" of pipeline "my-project/my-pipeline"',
        )
        .example(
            'codefresh patch git-trigger my-project/my-pipeline on-push --enable',
            'Enable the git trigger "on-push" of pipeline "my-project/my-pipeline"',
        ),
    handler: async (argv) => {
        const { pipeline, trigger, enable, disable } = argv;
        if (Boolean(enable) === Boolean(disable)) {
            throw new CFError('Pass either --enable or --disable');
        }

        let updated;
        try {
            updated = await sdk.pipelines.updateTrigger({ name: pipeline, triggerId: trigger }, { disabled: Boolean(disable) });
        } catch (error) {
            throw toGitTriggerError(error, pipeline);
        }
        Output.print(GitTrigger.fromResponse(updated));
    },
});

module.exports = command;
