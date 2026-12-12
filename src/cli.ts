import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { loadConfig, normalizeConfig, requireConfig } from './config';
import { errorMessage, SyncSession } from './sync';

const usage = 'Usage: koi2notion [--config <file>] [--watch] [--token <token> --database-id <id> --file <path>]';

async function main(): Promise<void> {
  const { values } = parseArgs({ options: {
    config: { type: 'string' },
    token: { type: 'string' },
    'database-id': { type: 'string' },
    file: { type: 'string' },
    watch: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  } });

  if (values.help) {
    console.log(usage);
    return;
  }

  const configFile = resolve(values.config ?? 'config.json');
  const defaults = await loadConfig(configFile).catch(error => {
    const failure = error as NodeJS.ErrnoException;
    if (values.config || failure.code !== 'ENOENT' || failure.path !== configFile) throw error;
    return normalizeConfig({}, process.cwd());
  });
  const config = {
    ...defaults,
    notionToken: values.token ?? defaults.notionToken,
    databaseId: values['database-id'] ?? defaults.databaseId,
    clippingsFile: values.file ? resolve(values.file) : defaults.clippingsFile,
  };
  requireConfig(config);

  const session = new SyncSession(event => {
    switch (event.type) {
      case 'start':
        console.log('Reading ' + config.clippingsFile);
        break;
      case 'parsed':
        console.log('Books found: ' + event.total);
        break;
      case 'result': {
        const { bookTitle, added, skipped, error } = event.result;
        if (error) console.error(bookTitle + ': ' + error);
        else console.log(bookTitle + ': ' + added + ' added, ' + skipped + ' skipped');
        break;
      }
      case 'finish':
        if (event.success) console.log('Sync complete.');
        else console.error('Sync finished with errors.');
        break;
      case 'error':
        console.error(event.message);
        break;
    }
  });

  if (values.watch) {
    console.log('Watching every ' + config.watchInterval + ' seconds. Press Ctrl+C to stop.');
    session.watch(config);
  } else if (!(await session.run(config))) {
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(errorMessage(error));
  console.error(usage);
  process.exitCode = 1;
});
