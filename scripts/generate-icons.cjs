const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const root = path.resolve(__dirname, "..");
const source = path.join(root, "branding", "zcu-helper-icon.svg");
const compactSource = path.join(root, "branding", "zcu-helper-icon-compact.svg");
const output = path.join(root, "branding", "icons");
const sizes = [16, 32, 48, 128];
const extensionDirs = process.argv.length > 2
  ? process.argv.slice(2).map((dir) => path.resolve(root, dir))
  : [path.join(root, "zcu-helper-chrome")];

async function main() {
  const svg = fs.readFileSync(source);
  const compactSvg = fs.readFileSync(compactSource);
  fs.mkdirSync(output, { recursive: true });

  for (const size of sizes) {
    await sharp(size < 48 ? compactSvg : svg, { density: 384 })
      .resize(size, size)
      .png({ compressionLevel: 9 })
      .toFile(path.join(output, `icon-${size}.png`));
  }

  for (const extensionDir of extensionDirs) {
    if (!fs.existsSync(path.join(extensionDir, "manifest.json"))) {
      throw new Error(`Missing manifest.json in ${extensionDir}`);
    }
    const iconDir = path.join(extensionDir, "icons");
    fs.mkdirSync(iconDir, { recursive: true });
    for (const size of sizes) {
      fs.copyFileSync(
        path.join(output, `icon-${size}.png`),
        path.join(iconDir, `icon-${size}.png`),
      );
    }
    process.stdout.write(`Updated icons in ${iconDir}\n`);
  }
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
