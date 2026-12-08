const Entity = require('./Entity');

class GitTrigger extends Entity {
    constructor(data) {
        super();
        this.entityType = 'git-trigger';
        this.info = data;
        this.name = data.name;
        this.id = data.id;
        this.defaultColumns = ['name', 'repo', 'events', 'disabled', 'status'];
        this.wideColumns = ['id', ...this.defaultColumns, 'provider', 'context', 'branchRegex'];
    }

    static fromResponse(response) {
        return new GitTrigger({ ...response });
    }
}

module.exports = GitTrigger;
