const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const www = path.join(root, 'www');

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    if (path.resolve(src) === path.resolve(dest)) return;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function buildThemeManifest() {
  const THEME_MATCHERS = [
    { id: 'none', keys: ['palette-pure', 'palette_pure', 'palettepure', 'obsidian-monolith', 'obsidian_monolith', 'obsidianmonolith', 'none', 'default'] },
    { id: 'f1-pitwall', keys: ['f1-pitwall', 'f1_pitwall', 'f1pitwall', 'apex-pit-wall', 'apexpitwall', 'pitwall', 'f1'] },
    { id: 'porsche-gt', keys: ['porsche-gt', 'porsche_gt', 'porschegt', 'porsche'] },
    { id: 'f22-stealth', keys: ['f22-stealth', 'f22_stealth', 'f22stealth', 'f-22', 'f22', 'raptor'] },
    { id: 'mission-control', keys: ['mission-control', 'mission_control', 'missioncontrol', 'orbital', 'mission'] },
    { id: 'spider-man', keys: ['spider-man', 'spider_man', 'spiderman', 'spider'] },
    { id: 'crimson-alloy', keys: ['crimson-alloy', 'crimson_alloy', 'crimsonalloy', 'stark-alloy', 'starkalloy', 'stark', 'mark85', 'ironman'] },
    { id: 'crimson-tactical', keys: ['crimson-tactical', 'crimson_tactical', 'crimsontactical', 'deadpool', 'tactical'] },
    { id: 'noir-kevlar', keys: ['noir-kevlar', 'noir_kevlar', 'noirkevlar', 'waynetech', 'batman', 'kevlar', 'noir'] },
    { id: 'velvet-coin', keys: ['velvet-coin', 'velvet_coin', 'velvetcoin', 'continental', 'johnwick', 'velvet', 'coin'] },
    { id: 'liquid-obsidian', keys: ['liquid-obsidian', 'liquid_obsidian', 'liquidobsidian', 'symbiote', 'venom', 'liquid'] },
    { id: 'swiss-horology', keys: ['swiss-horology', 'swiss_horology', 'swisshorology', 'horology', 'swiss', 'tourbillon'] },
    { id: 'rangefinder-brass', keys: ['rangefinder-brass', 'rangefinder_brass', 'rangefinderbrass', 'rangefinder', 'leica', 'brass'] },
    { id: 'nixie-lab', keys: ['nixie-lab', 'nixie_lab', 'nixielab', 'nixie'] },
    { id: 'titanium-studio', keys: ['titanium-studio', 'titanium_studio', 'titaniumstudio', 'titanium', 'dieter'] },
    { id: 'event-horizon', keys: ['event-horizon', 'event_horizon', 'eventhorizon', 'gargantua', 'interstellar', 'horizon'] },
    { id: 'damascus-forge', keys: ['damascus-forge', 'damascus_forge', 'damascusforge', 'damascus', 'beskar', 'forge'] },
    { id: 'obsidian-iron', keys: ['obsidian-iron', 'obsidian_iron', 'obsidianiron', 'ironworks'] },
    { id: 'amber-dune', keys: ['amber-dune', 'amber_dune', 'amberdune', 'arrakis', 'dune', 'amber'] },
    { id: 'kyoto-bamboo', keys: ['kyoto-bamboo', 'kyoto_bamboo', 'kyotobamboo', 'kyoto', 'bamboo'] },
    { id: 'abyssal-monarch', keys: ['abyssal-monarch', 'abyssal_monarch', 'abyssalmonarch', 'monarch', 'abyssal', 'solo'] }
  ];

  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const assetsDir = path.join(root, 'assets');
  const allFiles = walkFiles(assetsDir);
  const manifest = {};
  THEME_MATCHERS.forEach((m) => {
    manifest[m.id] = { briefings: [], wallpapers: [], zen: [], textures: [], videos: [], launchVideos: [] };
  });

  const imgRe = /\.(png|jpe?g|webp)$/i;
  const vidRe = /\.(mp4|webm|m4v)$/i;

  for (const abs of allFiles) {
    const relFromRoot = path.relative(root, abs).replace(/\\/g, '/');
    const relLower = relFromRoot.toLowerCase();
    if (!relLower.startsWith('assets/themes/') && !/briefing/i.test(relLower)) continue;

    let matchedId = null;
    const parts = relLower.split('/');
    if (parts[0] === 'assets' && parts[1] === 'themes' && parts[2]) {
      const exact = THEME_MATCHERS.find((m) => m.id === parts[2]);
      if (exact) matchedId = exact.id;
    }

    if (!matchedId) {
      const cleanPath = norm(relLower);
      let bestLen = 0;
      for (const m of THEME_MATCHERS) {
        for (const k of m.keys) {
          const nk = norm(k);
          if (nk.length > bestLen && cleanPath.includes(nk)) {
            bestLen = nk.length;
            matchedId = m.id;
          }
        }
      }
    }

    if (!matchedId) continue;
    const webUrl = `./${relFromRoot}`;
    const baseName = path.basename(relLower);

    if (imgRe.test(baseName)) {
      if (baseName.includes('briefing')) {
        manifest[matchedId].briefings.push(webUrl);
      } else if (baseName.includes('wallpaper') || baseName.includes('bg')) {
        manifest[matchedId].wallpapers.push(webUrl);
      } else if (baseName.includes('zen')) {
        manifest[matchedId].zen.push(webUrl);
      } else if (baseName.includes('texture')) {
        manifest[matchedId].textures.push(webUrl);
      }
    } else if (vidRe.test(baseName)) {
      if (baseName.includes('launch')) {
        manifest[matchedId].launchVideos.push(webUrl);
      } else {
        manifest[matchedId].videos.push(webUrl);
      }
    }
  }

  Object.values(manifest).forEach((entry) => {
    entry.briefings.sort((a, b) => (a.toLowerCase().endsWith('.png') ? -1 : 1) - (b.toLowerCase().endsWith('.png') ? -1 : 1));
    entry.wallpapers.sort((a, b) => (a.toLowerCase().includes('wallpaper') ? -1 : 1) - (b.toLowerCase().includes('wallpaper') ? -1 : 1));
    entry.videos.sort((a, b) => (a.toLowerCase().includes('loop') ? -1 : 1) - (b.toLowerCase().includes('loop') ? -1 : 1));
    entry.launchVideos.sort((a, b) => (a.toLowerCase().includes('launch.mp4') ? -1 : 1) - (b.toLowerCase().includes('launch.mp4') ? -1 : 1));
  });

  const mappedCount = Object.values(manifest).filter((e) => e.briefings.length || e.wallpapers.length || e.zen.length || e.videos.length).length;
  const outPath = path.join(www, 'js', 'theme-manifest.js');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    `/* Auto-generated by prepare-www.js */\nwindow.NX_THEME_ASSETS = ${JSON.stringify(manifest, null, 2)};\n`,
    'utf8'
  );
  console.log(`[Nexora Prepare] Generated www/js/theme-manifest.js (${mappedCount}/${THEME_MATCHERS.length} themes mapped)`);
}

console.log('[Nexora Prepare] Rebuilding www/ directory...');

if (fs.existsSync(www)) {
  fs.rmSync(www, { recursive: true, force: true });
}
fs.mkdirSync(www, { recursive: true });

// 1. Copy root web files
['index.html', 'manifest.json', 'sw.js'].forEach((file) => {
  const src = path.join(root, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(www, file));
    console.log(`[Copied] ${file}`);
  }
});

// 2. Mirror css/, js/, and all assets/ subfolders cleanly
['css', 'js', 'assets'].forEach((dir) => {
  const srcDir = path.join(root, dir);
  const destDir = path.join(www, dir);
  if (fs.existsSync(srcDir)) {
    copyRecursive(srcDir, destDir);
    console.log(`[Mirrored] ${dir}/ -> www/${dir}/`);
  }
});

// 2b. Scan assets/ for *_Briefing.png, wallpapers & background videos
buildThemeManifest();

// 3. Auto-detect master icon safely (fixes self-copy error)
const iconCandidates = [
  'icon-512.png', 'icon512.png', 'icon-192.png', 'icon192.png', 'logo.png', 'icon.png'
];
let masterIcon = null;
const iconsDir = path.join(root, 'assets', 'icons');
for (const name of iconCandidates) {
  const candidate = path.join(iconsDir, name);
  if (fs.existsSync(candidate)) {
    masterIcon = candidate;
    break;
  }
}

if (masterIcon) {
  const wwwIconsDir = path.join(www, 'assets', 'icons');
  fs.mkdirSync(wwwIconsDir, { recursive: true });
  for (const target of ['icon-512.png', 'icon-192.png', 'icon512.png', 'icon192.png']) {
    const dest = path.join(wwwIconsDir, target);
    if (path.resolve(masterIcon) !== path.resolve(dest)) {
      fs.copyFileSync(masterIcon, dest);
    }
  }
  console.log(`[Icon Synced] ${path.basename(masterIcon)} -> www/assets/icons/`);
}

// 4. Synchronize Android Native project when present
const androidMain = path.join(root, 'android', 'app', 'src', 'main');
if (fs.existsSync(androidMain)) {
  const oldFocusFlowJava = path.join(androidMain, 'java', 'com', 'focusflow');
  if (fs.existsSync(oldFocusFlowJava)) {
    fs.rmSync(oldFocusFlowJava, { recursive: true, force: true });
  }

  const nativeJavaDest = path.join(androidMain, 'java', 'com', 'nexora', 'app');
  const nativeResDest = path.join(androidMain, 'res');
  const nativeValuesDest = path.join(nativeResDest, 'values');

  fs.mkdirSync(nativeJavaDest, { recursive: true });
  fs.mkdirSync(nativeValuesDest, { recursive: true });

  copyRecursive(path.join(root, 'android-native', 'java'), nativeJavaDest);
  copyRecursive(path.join(root, 'android-native', 'res'), nativeResDest);

  const manifestSrc = path.join(root, 'android-native', 'AndroidManifest.xml');
  if (fs.existsSync(manifestSrc)) {
    fs.copyFileSync(manifestSrc, path.join(androidMain, 'AndroidManifest.xml'));
  }

  const stringsSrc = path.join(root, 'android-native', 'strings.xml');
  if (fs.existsSync(stringsSrc)) {
    fs.copyFileSync(stringsSrc, path.join(nativeValuesDest, 'strings.xml'));
  }

  [
    path.join(nativeResDest, 'drawable', 'ic_launcher_foreground.xml'),
    path.join(nativeResDest, 'drawable-v24', 'ic_launcher_foreground.xml')
  ].forEach((f) => {
    if (fs.existsSync(f)) fs.rmSync(f, { force: true });
  });

  fs.writeFileSync(
    path.join(nativeValuesDest, 'ic_launcher_background.xml'),
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#08090C</color>\n</resources>\n',
    'utf8'
  );

  const drawableDir = path.join(nativeResDest, 'drawable');
  fs.mkdirSync(drawableDir, { recursive: true });

  if (masterIcon) {
    fs.writeFileSync(
      path.join(drawableDir, 'ic_launcher_foreground_inset.xml'),
      '<?xml version="1.0" encoding="utf-8"?>\n<inset xmlns:android="http://schemas.android.com/apk/res/android"\n    android:drawable="@mipmap/ic_launcher_foreground"\n    android:inset="16%" />\n',
      'utf8'
    );
  } else {
    fs.writeFileSync(
      path.join(drawableDir, 'ic_launcher_foreground_inset.xml'),
      '<?xml version="1.0" encoding="utf-8"?>\n<inset xmlns:android="http://schemas.android.com/apk/res/android"\n    android:drawable="@drawable/ff_icon_fg"\n    android:inset="8%" />\n',
      'utf8'
    );
  }

  const anyDpiDir = path.join(nativeResDest, 'mipmap-anydpi-v26');
  fs.mkdirSync(anyDpiDir, { recursive: true });
  const adaptiveXml =
    '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
    '    <background android:drawable="@color/ic_launcher_background" />\n' +
    '    <foreground android:drawable="@drawable/ic_launcher_foreground_inset" />\n' +
    '</adaptive-icon>\n';
  fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
  fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');

  if (masterIcon) {
    const mipmapDirs = [
      'mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'
    ];
    mipmapDirs.forEach((dirName) => {
      const targetDir = path.join(nativeResDest, dirName);
      fs.mkdirSync(targetDir, { recursive: true });
      ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png'].forEach((name) => {
        const dest = path.join(targetDir, name);
        if (path.resolve(masterIcon) !== path.resolve(dest)) {
          fs.copyFileSync(masterIcon, dest);
        }
      });
    });
    console.log('[Nexora Prepare] Master icon applied across all 5 mipmap densities.');
  }

  console.log('[Nexora Prepare] Android native Java, res, strings.xml & Manifest synced.');
}

console.log('[Nexora Prepare] Done.');
