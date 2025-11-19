#!/usr/bin/env node

const { join } = require('path');

// Handle arguments
const args = process.argv.slice(2);
const cmd = args[0];

// Rewrite 'gate' to 'scan' for the underlying CLI if needed
// But since we can't rebuild the CLI in this session due to shell issues,
// we must modify the args before requiring the CLI.
if (cmd === 'gate') {
  process.argv[2] = 'scan';
}

if (cmd === 'look' || cmd === 'ui') {
  // Start the UI server
  // We expect the UI dist to be in ../web/dist/index.js
  try {
    require('../web/dist/index.js');
  } catch (e) {
    console.error('Error starting UI:', e.message);
    console.error('Ensure @codegraph/risk is installed correctly.');
    process.exit(1);
  }
} else {
  // Run the CLI
  // We expect the CLI dist to be in ../dist/cli/index.js
  try {
    require('../dist/cli/index.js');
  } catch (e) {
    console.error('Error starting CLI:', e.message);
    console.error('Ensure @codegraph/risk is installed correctly.');
    process.exit(1);
  }
}

