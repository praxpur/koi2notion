import fs from 'fs';
import path from 'path';
import { parseClippings } from '@/utils/parser';
import { NotionClient, syncBookToNotion } from '@/utils/notion';
import { Config } from '@/types';

function parseArgs() {
  const args = process.argv.slice(2);
  const options: Record<string, string> = {};
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      options[key] = args[i + 1] || '';
      i++;
    }
  }
  
  return options;
}

async function main() {
  const options = parseArgs();
  
  let configPath = options.config || 'config.json';
  if (!path.isAbsolute(configPath)) {
    configPath = path.resolve(process.cwd(), configPath);
  }

  let config: Partial<Config> = {};
  try {
    if (fs.existsSync(configPath)) {
      console.log(`Reading config from ${configPath}`);
      config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch (error) {
    console.error(`Failed to read config file ${configPath}:`, error);
  }

  const notionToken = options.token || config.notionToken;
  const databaseId = options['database-id'] || config.databaseId;
  let clippingsFile = options.file || config.clippingsFile;

  if (!notionToken || !databaseId || !clippingsFile) {
    console.error('Missing required parameters.');
    console.error('Usage: koi2notion --token <token> --database-id <id> --file <path/to/My Clippings.txt>');
    console.error('Or use a config.json file with --config <path/to/config.json>');
    process.exit(1);
  }

  if (!path.isAbsolute(clippingsFile)) {
    clippingsFile = path.resolve(process.cwd(), clippingsFile);
  }

  if (!fs.existsSync(clippingsFile)) {
    console.error(`Clippings file not found: ${clippingsFile}`);
    process.exit(1);
  }

  console.log(`Reading clippings from ${clippingsFile}...`);
  const rawText = fs.readFileSync(clippingsFile, 'utf-8');
  
  console.log('Parsing clippings...');
  const books = parseClippings(rawText);
  console.log(`Found ${books.length} books with highlights.`);

  console.log('Connecting to Notion...');
  const client = new NotionClient(notionToken);
  const isConnected = await client.testConnection();
  if (!isConnected) {
    console.error('Failed to connect to Notion. Please check your token.');
    process.exit(1);
  }

  console.log('Connected successfully. Starting sync...');
  let totalAdded = 0;
  let totalSkipped = 0;

  for (const book of books) {
    console.log(`\nSyncing: ${book.title} (Highlights: ${book.highlights.length})`);
    try {
      const result = await syncBookToNotion(book, client, databaseId, config.titleAlias || undefined);
      console.log(`  Added: ${result.added}`);
      console.log(`  Skipped: ${result.skipped}`);
      if (result.error) {
        console.error(`  Error: ${result.error}`);
      }
      totalAdded += result.added;
      totalSkipped += result.skipped;
    } catch (error) {
      console.error(`  Failed to sync book: ${book.title}`, error);
    }
  }

  console.log('\n--- Sync Complete ---');
  console.log(`Total highlights added: ${totalAdded}`);
  console.log(`Total highlights skipped (already exist): ${totalSkipped}`);
}

main().catch(error => {
  console.error('An unexpected error occurred:', error);
  process.exit(1);
});
