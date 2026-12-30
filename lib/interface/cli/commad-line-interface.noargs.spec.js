const { spawnSync } = require('child_process');
const path = require('path');

const bin = path.join(__dirname, 'codefresh');

describe('CLI bare invocation exit code (#107)', () => {
    it('exits 0 and prints help when run with no arguments', () => {
        const res = spawnSync(process.execPath, [bin], {
            encoding: 'utf8',
            env: { ...process.env, CF_ARG_: undefined },
        });
        const out = `${res.stdout || ''}${res.stderr || ''}`;
        expect(res.status).toBe(0);
        expect(out).toMatch(/codefresh <command>/);
        expect(out).toMatch(/Commands:/);
    });

    it('still exits 0 for --help', () => {
        const res = spawnSync(process.execPath, [bin, '--help'], { encoding: 'utf8' });
        expect(res.status).toBe(0);
        expect(`${res.stdout || ''}${res.stderr || ''}`).toMatch(/Commands:/);
    });
});
