const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const packageJsonPath = path.join(rootDir, 'package.json');
const manifestDataPath = path.join(rootDir, 'src', 'extension', 'localeAwareManifestData.json');

const localeVariants = [
  { locale: 'en', suffix: 'uiEn' },
  { locale: 'zh-CN', suffix: 'uiZh' }
];

const aliasCommandPattern = /\.ui(?:En|Zh)$/;

function buildAliasCommandId(commandId, suffix) {
  return `${commandId}.${suffix}`;
}

function buildLocalizedWhen(baseWhen, locale) {
  return `(${baseWhen}) && chatbuddy.locale == '${locale}'`;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

/**
 * 幂等写入：内容与现有一致时跳过，避免 precompile 每次都改写 package.json
 * 产生 mtime/格式化 diff 噪音。
 */
function writeJsonIfChanged(filePath, value) {
  const next = `${JSON.stringify(value, null, 2)}\n`;
  let current;
  try {
    current = fs.readFileSync(filePath, 'utf8');
  } catch {
    current = undefined;
  }
  if (current === next) {
    return false;
  }
  fs.writeFileSync(filePath, next);
  return true;
}

function buildGeneratedCommands(data) {
  return data.commands.flatMap((entry) =>
    localeVariants.map(({ locale, suffix }) => {
      const generated = {
        command: buildAliasCommandId(entry.command, suffix),
        title: entry.titles[locale]
      };
      if (entry.icon) {
        generated.icon = entry.icon;
      }
      return generated;
    })
  );
}

function buildGeneratedMenuEntries(data) {
  const menus = {};
  for (const [location, entries] of Object.entries(data.menus)) {
    menus[location] = entries.flatMap((entry) =>
      localeVariants.map(({ locale, suffix }) => ({
        command: buildAliasCommandId(entry.command, suffix),
        when: buildLocalizedWhen(entry.when, locale),
        group: entry.group
      }))
    );
  }

  menus.commandPalette = data.commands.flatMap((entry) =>
    localeVariants.map(({ suffix }) => ({
      command: buildAliasCommandId(entry.command, suffix),
      when: 'false'
    }))
  );

  return menus;
}

function stripGeneratedCommands(commands) {
  return commands.filter((entry) => !aliasCommandPattern.test(entry.command));
}

function stripGeneratedMenuEntries(entries = []) {
  return entries.filter((entry) => !aliasCommandPattern.test(entry.command));
}

function main() {
  const packageJson = readJson(packageJsonPath);
  const manifestData = readJson(manifestDataPath);

  packageJson.contributes.commands = [
    ...stripGeneratedCommands(packageJson.contributes.commands),
    ...buildGeneratedCommands(manifestData)
  ];

  const generatedMenus = buildGeneratedMenuEntries(manifestData);
  for (const [location, generatedEntries] of Object.entries(generatedMenus)) {
    packageJson.contributes.menus[location] = [
      ...stripGeneratedMenuEntries(packageJson.contributes.menus[location]),
      ...generatedEntries
    ];
  }

  const written = writeJsonIfChanged(packageJsonPath, packageJson);
  if (!written) {
    console.log('[generateLocaleAwareManifest] package.json unchanged, skip write');
  }
}

main();
