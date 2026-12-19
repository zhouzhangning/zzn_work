import { lstatSync, readFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';

const files = ['SKILL.md', 'agents/openai.yaml', 'references/usage.md', 'scripts/handoff.mjs', 'scripts/check_rules.py'];
const source = new URL('../integrations/orbit-handoff/', import.meta.url);
const prefix = '.agents/skills/orbit-handoff/';

// A fixed allowlist, DOS date and LF text make the ZIP reproducible
// across Windows and Linux. Never enumerate a working directory for a public download.
export function buildHandoffZip() {
  const body = [], directory = [];
  let offset = 0;
  for (const file of files) {
    const url = new URL(file, source);
    if (!lstatSync(url).isFile()) throw new Error('Expected a regular skill file: ' + file);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(url));
    const content = Buffer.from(text.replace(/\r\n?/g, '\n'));
    const name = Buffer.from(prefix + file);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x0800, 6); // UTF-8
    header.writeUInt16LE(0x0021, 12); // 1980-01-01
    header.writeUInt32LE(crc32(content), 14);
    header.writeUInt32LE(content.length, 18);
    header.writeUInt32LE(content.length, 22);
    header.writeUInt16LE(name.length, 26);
    body.push(header, name, content);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    header.copy(entry, 6, 4); // Version through extra field length
    entry.writeUInt32LE(offset, 42);
    directory.push(entry, name);
    offset += header.length + name.length + content.length;
  }

  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...body, central, end]);
}
