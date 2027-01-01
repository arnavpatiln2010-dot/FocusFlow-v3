const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const appBuildGradle = path.join(root, 'android', 'app', 'build.gradle');
const NO_COMPRESS_LIST = '["mp4", "webm", "onnx", "wasm", "task", "gz", "woff2", "mjs", "json", "lottie"]';

if (!fs.existsSync(appBuildGradle)) {
  console.log('[patch-gradle] android/app/build.gradle not found yet. Skipping.');
  process.exit(0);
}

let content = fs.readFileSync(appBuildGradle, 'utf8');

// 1. Ensure core AndroidX dependencies (check trailing colon to avoid matching core-splashscreen)
if (!content.includes('androidx.appcompat:appcompat:')) {
  content = content.replace(
    /dependencies\s*\{/,
    'dependencies {\n    implementation "androidx.appcompat:appcompat:1.6.1"'
  );
}
if (!content.includes('androidx.core:core:')) {
  content = content.replace(
    /dependencies\s*\{/,
    'dependencies {\n    implementation "androidx.core:core:1.12.0"'
  );
}

// 2. Always enforce full noCompress list (replaces incomplete blocks cleanly)
const noCompressLine = `noCompress += ${NO_COMPRESS_LIST}`;
if (/noCompress\s*\+?=\s*\[[^\]]*\]/.test(content)) {
  content = content.replace(/noCompress\s*\+?=\s*\[[^\]]*\]/, noCompressLine);
} else if (/androidResources\s*\{/.test(content)) {
  content = content.replace(
    /androidResources\s*\{/,
    `androidResources {\n        ${noCompressLine}`
  );
} else {
  const block = `\n    androidResources {\n        ${noCompressLine}\n    }\n`;
  content = content.replace(/android\s*\{/, (m) => m + block);
}

fs.writeFileSync(appBuildGradle, content, 'utf8');
console.log('[patch-gradle] build.gradle patched cleanly with full noCompress & AndroidX deps.');
