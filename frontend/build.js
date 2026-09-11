const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');
const distDir = path.join(__dirname, 'dist');
const backendPublicDir = path.join(__dirname, '..', 'backend', 'public');

console.log('[Fusionix Dashboard] Building frontend assets...');

if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}
if (!fs.existsSync(backendPublicDir)) {
  fs.mkdirSync(backendPublicDir, { recursive: true });
}

const files = ['index.html', 'style.css', 'app.js'];

for (const file of files) {
  const srcFile = path.join(srcDir, file);
  if (!fs.existsSync(srcFile)) {
    console.error(`Missing source asset: ${srcFile}`);
    process.exit(1);
  }
  const content = fs.readFileSync(srcFile, 'utf8');
  if (content.length === 0) {
    console.error(`Empty source asset: ${srcFile}`);
    process.exit(1);
  }

  // Copy to dist/
  fs.writeFileSync(path.join(distDir, file), content, 'utf8');
  // Copy to backend/public/
  fs.writeFileSync(path.join(backendPublicDir, file), content, 'utf8');
}

console.log('[Fusionix Dashboard] Build completed successfully! Assets output to dist/ and backend/public/');
