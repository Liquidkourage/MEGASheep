import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const htmlPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'grading-single.html');
let html = fs.readFileSync(htmlPath, 'utf8');

html = html.replace(
    '    <link rel="stylesheet" href="styles.css?v=2026-11-18T14-00-00">',
    '    <link rel="stylesheet" href="styles.css?v=2026-11-18T20-00-00">\n    <link rel="stylesheet" href="grading-board.css?v=2026-11-18T20-00-00">'
);
html = html.replace(
    'apply-state.js?v=2026-11-18T14-00-00',
    'apply-state.js?v=2026-11-18T20-00-00'
);
html = html.replace(
    'id="gradingInterface" class="grading-interface"',
    'id="gradingInterface" class="grading-interface grading-board"'
);

const start = html.indexOf('    <script>\n        let socket = null;');
const end = html.lastIndexOf('    </script>');
if (start < 0 || end < 0) {
    throw new Error(`Could not find inline grading script (start=${start}, end=${end})`);
}
html = html.slice(0, start)
    + '    <script src="grading-board.js?v=2026-11-18T20-00-00"></script>'
    + html.slice(end + '    </script>'.length);

fs.writeFileSync(htmlPath, html);
console.log('Patched grading-single.html, length', html.length);
