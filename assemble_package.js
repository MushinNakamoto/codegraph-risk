const fs = require('fs');
const path = require('path');

async function copyDir(src, dest) {
    await fs.promises.mkdir(dest, { recursive: true });
    const entries = await fs.promises.readdir(src, { withFileTypes: true });

    for (let entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);

        if (entry.isDirectory()) {
            if (entry.name === 'node_modules' || entry.name === '.git') continue;
            await copyDir(srcPath, destPath);
        } else {
            await fs.promises.copyFile(srcPath, destPath);
        }
    }
}

async function main() {
    console.log('Assembling package...');
    
    // 1. Core -> package/node_modules/@codegraph/core
    console.log('Copying core...');
    await copyDir('packages/core', 'package/node_modules/@codegraph/core');
    
    // 2. CLI dist -> package/dist/cli
    console.log('Copying CLI dist...');
    await copyDir('packages/cli/dist', 'package/dist/cli');
    
    // 3. Web UI dist -> package/web/dist
    console.log('Copying Web UI dist...');
    await copyDir('packages/web-ui/dist', 'package/web/dist');
    
    // 4. Web UI public -> package/web/public
    console.log('Copying Web UI public...');
    await copyDir('packages/web-ui/public', 'package/web/public');
    
    console.log('Assembly complete.');
}

main().catch(console.error);

