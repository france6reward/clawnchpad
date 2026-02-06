const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

try {
  // Check if .prisma/client already exists
  const prismaCachePath = path.join(__dirname, '../node_modules/.prisma/client');
  if (fs.existsSync(prismaCachePath)) {
    console.log('✓ Prisma client already generated');
    process.exit(0);
  }

  console.log('Generating Prisma client...');
  execSync('prisma generate', { stdio: 'inherit', cwd: path.join(__dirname, '..') });
  console.log('✓ Prisma client generated successfully');
} catch (error) {
  console.error('✗ Failed to generate Prisma client:', error.message);
  process.exit(1);
}
