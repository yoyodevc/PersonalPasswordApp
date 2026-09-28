import { readFile } from 'node:fs/promises';

const config = JSON.parse(await readFile(new URL('../app.json', import.meta.url), 'utf8')).expo;
const android = config.android;
const blocked = new Set(android.blockedPermissions ?? []);
const required = [
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.WRITE_EXTERNAL_STORAGE',
];

if (android.allowBackup !== false) throw new Error('Android backup must stay disabled');
if (config.updates?.enabled !== false) throw new Error('Over-the-air updates must stay disabled');
if (config.userInterfaceStyle !== 'automatic') throw new Error('System theme must stay enabled');
if (blocked.has('android.permission.INTERNET') || !android.permissions?.includes('android.permission.INTERNET')) throw new Error('Opt-in breach checks require Internet permission');
if (!android.package || !/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(android.package)) throw new Error('Invalid Android package');
for (const permission of required) if (!blocked.has(permission)) throw new Error(`Missing blocked permission: ${permission}`);

console.log('Expo security config okay');
