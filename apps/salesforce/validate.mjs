import { readFileSync, globSync } from 'node:fs';
import { basename } from 'node:path';
import { transformSync } from '@lwc/compiler';
import { XMLValidator } from 'fast-xml-parser';

const read = (path) => readFileSync(path, 'utf8');
const root = 'force-app/main/default';
const metadata = globSync(root + '/**/*.xml');
for (const path of metadata) {
  const result = XMLValidator.validate(read(path));
  if (result !== true) throw new Error(path + ' ' + result.err.msg);
}

const bundle = root + '/lwc/leadDashboard';
for (const file of [
  'leadDashboard.js',
  'dashboardModel.js',
  'leadDashboard.html',
  'leadDashboard.css',
]) {
  const path = bundle + '/' + file;
  const result = transformSync(read(path), basename(path), {
    namespace: 'c',
    name: 'leadDashboard',
    apiVersion: 64,
  });
  for (const warning of result.warnings ?? []) throw new Error(warning.message);
}
console.log('Compiled leadDashboard and validated ' + metadata.length + ' metadata XML files.');
