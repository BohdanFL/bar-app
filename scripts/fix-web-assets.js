const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, '..', 'dist');
const oldDir = path.join(distDir, 'assets', 'node_modules');
const newDir = path.join(distDir, 'assets', 'vendor');

if (fs.existsSync(oldDir)) {
    if (fs.existsSync(newDir)) {
        fs.rmSync(newDir, { recursive: true, force: true });
    }
    fs.cpSync(oldDir, newDir, { recursive: true });
    try {
        fs.rmSync(oldDir, { recursive: true, force: true });
    } catch {
        // Ignore Windows file-handle lock on oldDir; Vercel ignores node_modules anyway
    }
    console.log('Copied dist/assets/node_modules -> dist/assets/vendor');
}

const jsDir = path.join(distDir, '_expo', 'static', 'js', 'web');
if (fs.existsSync(jsDir)) {
    for (const file of fs.readdirSync(jsDir)) {
        if (!file.endsWith('.js')) continue;
        const filePath = path.join(jsDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const updated = content.replaceAll('/assets/node_modules/', '/assets/vendor/');
        if (updated !== content) {
            fs.writeFileSync(filePath, updated, 'utf8');
            console.log('Updated font paths in', file);
        }
    }
}

const rootVercelJson = path.join(__dirname, '..', 'vercel.json');
if (fs.existsSync(rootVercelJson)) {
    fs.copyFileSync(rootVercelJson, path.join(distDir, 'vercel.json'));
    console.log('Copied vercel.json into dist/');
}
