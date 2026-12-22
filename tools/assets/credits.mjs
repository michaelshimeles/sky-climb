// Writes CREDITS.md from the asset manifest, the notes in docs/credits and the installed packages.
import fs from 'node:fs';
const man = JSON.parse(fs.readFileSync('tools/assets/manifest.json')), pkg = JSON.parse(fs.readFileSync('package.json'));
const row = (file, id) => `| \`${file}\` | [${id}](https://polyhaven.com/a/${id}) |`;
const deps = Object.keys(pkg.dependencies).map((d) => { const p = JSON.parse(fs.readFileSync(`node_modules/${d}/package.json`)); return `| ${d} | ${p.version} | ${typeof p.license === 'string' ? p.license : p.license?.type ?? 'see package'} |`; });
const notes = fs.existsSync('docs/credits') ? fs.readdirSync('docs/credits').filter((f) => f.endsWith('.md')).sort().map((f) => fs.readFileSync(`docs/credits/${f}`, 'utf8').trim()) : [];
fs.writeFileSync('CREDITS.md', `# Credits and licences

Sky Climb uses no assets, script or map data from Only Up! or any other game.

## Textures

From Poly Haven, [CC0 1.0](https://polyhaven.com/license). \`tools/assets/fetch-textures.mjs\` downloads them, scales them to 1024 or 512 pixels and adjusts the colour of some.

| File | Source |
|---|---|
${Object.entries(man.textures).map(([n, id]) => row(`public/textures/${n}_*.webp`, id)).join('\n')}

## Models

From Poly Haven, [CC0 1.0](https://polyhaven.com/license). \`tools/assets/fetch-models.mjs\` downloads them, reduces the triangle count and makes the collision meshes.

| File | Source |
|---|---|
${Object.entries(man.models).map(([n, [id]]) => row(`public/models/${n}.glb`, id)).join('\n')}

## Libraries in the shipped game

| Package | Version | Licence |
|---|---|---|
${deps.join('\n')}

${notes.join('\n\n')}
`);
